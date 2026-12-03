import { fetchWithRetry } from './http.js';
import { QuotaExceededError } from './errors.js';

const ENDPOINT = 'https://api.mymemory.translated.net/get';
const MAX_QUERY_CHARS = 450; // limite da API: 500 bytes por consulta

const hasLetters = (s) => /\p{L}/u.test(s);
const isAllUpper = (s) => hasLetters(s) && s === s.toUpperCase() && s !== s.toLowerCase();

/** Divide um texto longo em partes <= MAX_QUERY_CHARS, quebrando em fim de frase. */
function chunkText(text) {
  if (text.length <= MAX_QUERY_CHARS) return [text];
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && `${current} ${sentence}`.length > MAX_QUERY_CHARS) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Escolhe a melhor tradução entre as candidatas. A memória de tradução do MyMemory às vezes
 * devolve texto em CAIXA ALTA (ou parcialmente em inglês); nesses casos preferimos um
 * candidato em caixa mista.
 */
function pickTranslation(source, body) {
  const main = body?.responseData?.translatedText;
  // Só aceita alternativas cujo segmento de origem seja o mesmo texto (ignorando caixa/pontuação),
  // para não usar a tradução de uma frase apenas parecida.
  const key = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const sameSegment = (body?.matches ?? []).filter((m) => key(m.segment) === key(source));
  const candidates = [main, ...sameSegment.map((m) => m.translation)].filter(
    (t) => typeof t === 'string' && t.trim(),
  );
  if (candidates.length === 0) return null;
  const sourceIsUpper = isAllUpper(source);
  const preferred = candidates.find((t) => sourceIsUpper || !isAllUpper(t));
  return (preferred ?? candidates[0]).trim();
}

export function createMyMemoryProvider({ email } = {}) {
  async function translateChunk(text) {
    const params = new URLSearchParams({ q: text, langpair: 'en|pt-BR' });
    if (email) params.set('de', email);
    const response = await fetchWithRetry(`${ENDPOINT}?${params}`, {}, { retries: 2, timeoutMs: 10000 });
    if (response.status === 429) throw new QuotaExceededError('MyMemory: HTTP 429 (cota diária esgotada)');
    if (!response.ok) throw new Error(`MyMemory: HTTP ${response.status}`);

    const body = JSON.parse(response.body);
    const details = `${body?.responseDetails ?? ''} ${body?.responseData?.translatedText ?? ''}`;
    if (body?.quotaFinished === true || /MYMEMORY WARNING|USED ALL AVAILABLE FREE/i.test(details)) {
      throw new QuotaExceededError('MyMemory: cota diária esgotada');
    }
    if (Number(body?.responseStatus) === 429) throw new QuotaExceededError('MyMemory: cota esgotada');
    if (Number(body?.responseStatus) !== 200) {
      throw new Error(`MyMemory: ${body?.responseStatus} ${body?.responseDetails ?? ''}`.trim());
    }

    const picked = pickTranslation(text, body);
    if (!picked) throw new Error('MyMemory: resposta sem tradução');
    return picked;
  }

  return {
    name: 'mymemory',
    async translate(text) {
      const parts = [];
      for (const chunk of chunkText(text)) parts.push(await translateChunk(chunk));
      return parts.join(' ');
    },
  };
}
