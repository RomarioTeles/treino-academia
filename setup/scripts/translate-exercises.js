import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { ORIGINAL_DIR, PT_BR_DIR, REPORTS_DIR } from './lib/paths.js';
import { ensureDir, listJsonFiles, readJson, writeJsonAtomic } from './lib/fs-utils.js';
import { createProvider } from './lib/providers/index.js';
import { createTextTranslator, stripStepPrefix } from './lib/text-translator.js';
import { createCategoryCollector, transformExercise } from './lib/transform.js';

function parseArgs(argv) {
  const args = { provider: process.env.TRANSLATION_PROVIDER || 'mymemory', limit: Infinity, concurrency: 3, scope: 'all' };
  for (const arg of argv) {
    const [key, value] = arg.replace(/^--/, '').split('=');
    if (key === 'provider') args.provider = value;
    else if (key === 'limit') args.limit = Number(value);
    else if (key === 'scope') {
      if (!['all', 'names', 'instructions'].includes(value)) throw new Error('--scope deve ser all, names ou instructions');
      args.scope = value;
    } else if (key === 'concurrency') args.concurrency = Math.min(8, Math.max(1, Number(value) || 1));
  }
  return args;
}

async function loadOriginals() {
  const files = await listJsonFiles(ORIGINAL_DIR);
  const exercises = [];
  const loadErrors = [];
  for (const file of files) {
    try {
      exercises.push(await readJson(path.join(ORIGINAL_DIR, file)));
    } catch (error) {
      loadErrors.push({ file, error: error.message });
    }
  }
  return { exercises, loadErrors };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const provider = createProvider(args.provider);
  const { exercises, loadErrors } = await loadOriginals();
  if (exercises.length === 0) throw new Error(`Nenhum exercício em ${ORIGINAL_DIR}. Rode o download primeiro.`);

  await ensureDir(PT_BR_DIR);
  await ensureDir(REPORTS_DIR);

  // Log também em arquivo: útil para acompanhar execuções longas.
  const logFile = path.join(REPORTS_DIR, 'translation-run.log');
  await fs.writeFile(logFile, '', 'utf8');
  const log = (message) => {
    console.log(message);
    fsSync.appendFileSync(logFile, `[${new Date().toISOString()}] ${message.trim()}\n`, 'utf8');
  };

  log(`Exercícios lidos: ${exercises.length} | provedor: ${provider?.name ?? 'nenhum (apenas dicionário)'}`);
  const translator = await createTextTranslator({ provider, log });
  // Ctrl+C: grava o cache antes de sair para não perder traduções já obtidas.
  process.once('SIGINT', async () => {
    console.log('\nInterrompido. Salvando cache de traduções...');
    await translator.save();
    process.exit(130);
  });

  // 1) Textos únicos: nomes primeiro (mais valiosos), depois instruções.
  //    --scope limita o que é enviado ao provedor; o restante só é lido do cache.
  const uniqueTexts = new Set();
  if (args.scope !== 'instructions') for (const e of exercises) if (e.name) uniqueTexts.add(e.name);
  if (args.scope !== 'names') {
    for (const e of exercises) for (const i of e.instructions ?? []) uniqueTexts.add(stripStepPrefix(i));
  }
  const queue = [...uniqueTexts].slice(0, args.limit);
  log(`Escopo: ${args.scope} | textos únicos na fila: ${queue.length}`);

  // 2) Traduz o que ainda não está em cache.
  //    Pool de N workers consumindo a mesma fila (padrão 3 requisições simultâneas).
  let done = 0;
  let next = 0;
  const startedAt = Date.now();
  const worker = async () => {
    while (next < queue.length) {
      // Cota esgotada ou falhas consecutivas: o restante só pode vir do cache (lido na etapa 3).
      if (translator.state.quotaExhausted || translator.state.aborted) return;
      const text = queue[next++];
      await translator.translate(text);
      done++;
      if (done % 50 === 0 || done === queue.length) {
        const { fromCache, translatedNow, failed, skipped } = translator.stats;
        const elapsed = Math.round((Date.now() - startedAt) / 1000);
        log(
          `  Textos ${done}/${queue.length} | cache: ${fromCache} | traduzidos agora: ${translatedNow} | falhas: ${failed} | pendentes: ${skipped} | ${elapsed}s`,
        );
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, args.concurrency) }, worker));
  await translator.save();

  // 3) Transforma todos os exercícios (sempre, mesmo com textos pendentes).
  const categories = createCategoryCollector();
  const pendingTexts = [];
  const reviewTexts = [];
  let translatedCount = 0;
  let writeErrors = 0;
  let namesTranslated = 0;
  let instructionsTotal = 0;
  let instructionsTranslated = 0;

  for (const original of exercises) {
    const { exercise, pending, review } = transformExercise(original, translator.lookup, categories);
    try {
      await writeJsonAtomic(path.join(PT_BR_DIR, `${exercise.id}.json`), exercise);
    } catch (error) {
      writeErrors++;
      console.error(`Falha ao gravar ${exercise.id}: ${error.message}`);
      continue;
    }
    if (exercise.translations.translated) translatedCount++;
    if (!exercise.translations.pending.includes('name')) namesTranslated++;
    const instructionFields = exercise.instructions.length;
    const pendingInstructions = exercise.translations.pending.filter((f) => f.startsWith('instructions')).length;
    instructionsTotal += instructionFields;
    instructionsTranslated += instructionFields - pendingInstructions;
    for (const p of pending) pendingTexts.push({ id: exercise.id, ...p });
    for (const r of review) reviewTexts.push({ id: exercise.id, ...r });
  }

  const processed = exercises.length - writeErrors;
  const categoryReport = categories.toReport();
  const report = {
    executedAt: new Date().toISOString(),
    provider: provider?.name ?? 'none',
    quotaExhausted: translator.state.quotaExhausted,
    totalProcessed: processed,
    totalTranslated: translatedCount,
    totalPending: processed - translatedCount,
    fieldCoverage: {
      names: { translated: namesTranslated, total: processed },
      instructions: { translated: instructionsTranslated, total: instructionsTotal },
    },
    uniqueTextsToTranslate: uniqueTexts.size,
    textStats: translator.stats,
    untranslatedTexts: pendingTexts,
    textsForReview: reviewTexts,
    translationErrors: translator.state.errors,
    loadErrors,
    categoryValues: categoryReport.categories,
    normalizationCollisions: categoryReport.collisions,
    normalizationInconsistencies: categoryReport.inconsistencies,
  };
  await writeJsonAtomic(path.join(REPORTS_DIR, 'translation-report.json'), report);

  console.log('\nResumo');
  console.log(`  Processados        : ${report.totalProcessed}`);
  console.log(`  Traduzidos         : ${report.totalTranslated}`);
  console.log(`  Com pendências     : ${report.totalPending}`);
  console.log(`  Nomes traduzidos   : ${namesTranslated}/${processed}`);
  console.log(`  Instruções traduz. : ${instructionsTranslated}/${instructionsTotal}`);
  console.log(`  Para revisão       : ${reviewTexts.length} textos`);
  console.log(`  Colisões de enum   : ${report.normalizationCollisions.length}`);
  console.log(`  Saída              : ${PT_BR_DIR}`);
  console.log(`  Relatório          : ${path.join(REPORTS_DIR, 'translation-report.json')}`);
  if (translator.state.quotaExhausted) {
    console.log('\n  Cota do provedor esgotada. Rode novamente depois (o cache evita retraduzir) ou veja o README.');
  }
  console.log('\n  Os arquivos pt-BR foram regerados a partir do cache, sem a revisão de qualidade.');
  console.log('  Rode agora: npm run review   (reaplica as correções de forma determinística)');
  if (writeErrors > 0 || loadErrors.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
