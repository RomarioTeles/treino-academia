import path from 'node:path';
import { CACHE_DIR } from './paths.js';
import { ensureDir, fileExists, readJson, writeJsonAtomic } from './fs-utils.js';
import { applyTermFixes } from './glossary.js';
import { QuotaExceededError } from './providers/errors.js';

const CACHE_FILE = path.join(CACHE_DIR, 'translations.json');
const SAVE_EVERY = 20;
const MAX_CONSECUTIVE_ERRORS = 15;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Remove o prefixo "Step:N" das instruções da ExerciseDB (a ordem do array já indica o passo). */
export function stripStepPrefix(instruction) {
  return instruction.replace(/^\s*step\s*:?\s*\d+\s*[:.\-)]?\s*/i, '').trim();
}

function capitalizeFirst(text) {
  return text.replace(/^(\P{L}*)(\p{L})/u, (_, lead, letter) => lead + letter.toUpperCase());
}

const hasLetters = (s) => /\p{L}/u.test(s);
const isAllUpper = (s) => hasLetters(s) && s === s.toUpperCase() && s !== s.toLowerCase();

/**
 * Pós-processamento: remove marcadores espúrios no início (#, *, •), converte saídas em
 * CAIXA ALTA para caixa natural, aplica terminologia de musculação e capitaliza a primeira letra.
 */
export function postProcess(text, source = '') {
  let result = text.replace(/\s+/g, ' ').trim().replace(/^[#*•>\-–—\s]+/u, '');
  if (isAllUpper(result) && !isAllUpper(source)) result = result.toLowerCase();
  return capitalizeFirst(applyTermFixes(result));
}

/**
 * Tradutor de texto livre com cache persistente em disco.
 * - Textos já traduzidos nunca são enviados novamente ao provedor.
 * - Ao esgotar a cota (QuotaExceededError) deixa de chamar o provedor; o restante fica pendente.
 */
export async function createTextTranslator({ provider, delayMs = 150, log = () => {} } = {}) {
  await ensureDir(CACHE_DIR);
  const cache = (await fileExists(CACHE_FILE)) ? await readJson(CACHE_FILE) : {};
  let unsaved = 0;
  let consecutiveErrors = 0;
  const state = { quotaExhausted: false, aborted: false, errors: [] };
  const stats = { fromCache: 0, translatedNow: 0, failed: 0, skipped: 0 };

  // Gravações serializadas: com vários workers, duas chamadas simultâneas não podem
  // disputar o mesmo arquivo temporário.
  let saving = Promise.resolve();
  function save() {
    saving = saving.then(async () => {
      if (unsaved === 0) return;
      const pending = unsaved;
      unsaved = 0;
      try {
        await writeJsonAtomic(CACHE_FILE, cache);
      } catch (error) {
        unsaved += pending; // tenta de novo na próxima gravação
        log(`  ! Falha ao gravar o cache: ${error.message}`);
      }
    });
    return saving;
  }

  /**
   * Retorna a tradução já disponível (cache) ou null.
   * O cache guarda a saída bruta do provedor (`raw`); o pós-processamento é aplicado na leitura,
   * então mudanças no glossário valem sem retraduzir. (`text` = formato antigo, já pós-processado.)
   */
  function lookup(text) {
    const entry = cache[text];
    const value = entry?.raw ?? entry?.text;
    return value ? postProcess(value, text) : null;
  }

  /** Traduz (se necessário) e devolve o texto traduzido ou null se indisponível. */
  async function translate(text) {
    const cached = lookup(text);
    if (cached) {
      stats.fromCache++;
      return cached;
    }
    if (!provider || state.quotaExhausted || state.aborted) {
      stats.skipped++;
      return null;
    }
    try {
      const started = Date.now();
      const raw = await provider.translate(text);
      const took = Date.now() - started;
      if (took > 5000) log(`  ~ Tradução lenta (${took}ms): "${text.slice(0, 50)}"`);
      const result = postProcess(raw, text);
      const unchanged = result.toLowerCase() === text.toLowerCase();
      if (unchanged && text.trim().split(/\s+/).length > 1) {
        throw new Error('Provedor devolveu o texto sem traduzir');
      }
      cache[text] = { raw: raw.trim(), provider: provider.name };
      stats.translatedNow++;
      consecutiveErrors = 0;
      if (++unsaved >= SAVE_EVERY) await save();
      if (delayMs) await sleep(delayMs);
      return result;
    } catch (error) {
      if (error instanceof QuotaExceededError) {
        state.quotaExhausted = true;
        log(`\n  ! ${error.message}. Os textos restantes ficarão pendentes.`);
      } else {
        stats.failed++;
        state.errors.push({ text, error: error.message });
        log(`  ! Falha ao traduzir "${text.slice(0, 50)}": ${error.message}`);
        if (++consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          state.aborted = true;
          log(`\n  ! ${MAX_CONSECUTIVE_ERRORS} falhas consecutivas; interrompendo chamadas ao provedor.`);
        }
      }
      stats.skipped++;
      return null;
    }
  }

  return { translate, lookup, save, state, stats };
}
