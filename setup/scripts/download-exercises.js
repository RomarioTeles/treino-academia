import path from 'node:path';
import { fetchExercisePages } from './lib/exercisedb-client.js';
import { ORIGINAL_DIR, REPORTS_DIR, ROOT_DIR } from './lib/paths.js';
import { ensureDir, isValidJsonFile, writeJsonAtomic } from './lib/fs-utils.js';

const rel = (p) => path.relative(ROOT_DIR, p).replaceAll('\\', '/');

async function main() {
  await ensureDir(ORIGINAL_DIR);
  await ensureDir(REPORTS_DIR);

  const seen = new Set();
  const failedIds = [];
  const errors = [];
  let apiTotal = null;
  let downloaded = 0;
  let skipped = 0;
  let duplicatesInApi = 0;
  let pagesFetched = 0;
  let aborted = false;

  console.log('Baixando exercícios da ExerciseDB V1...');

  try {
    const pages = fetchExercisePages({
      onRetry: ({ attempt, retries, delay, error }) =>
        console.warn(`\n  ! Falha (${error.message}). Tentativa ${attempt}/${retries} em ${delay}ms...`),
    });

    for await (const { items, meta } of pages) {
      pagesFetched++;
      apiTotal = meta.total ?? apiTotal;

      for (const exercise of items) {
        const id = exercise?.exerciseId;
        if (!id || typeof id !== 'string' || !/^[\w-]+$/.test(id)) {
          failedIds.push(String(id));
          errors.push({ id: String(id), error: 'exerciseId ausente ou inválido' });
          continue;
        }
        if (seen.has(id)) {
          duplicatesInApi++;
          continue;
        }
        seen.add(id);

        const file = path.join(ORIGINAL_DIR, `${id}.json`);
        try {
          if (await isValidJsonFile(file)) {
            skipped++;
          } else {
            await writeJsonAtomic(file, exercise);
            downloaded++;
          }
        } catch (error) {
          failedIds.push(id);
          errors.push({ id, error: error.message });
        }
      }

      process.stdout.write(
        `\r  Página ${pagesFetched} | únicos: ${seen.size}/${apiTotal ?? '?'} | baixados: ${downloaded} | existentes: ${skipped} | falhas: ${failedIds.length}   `,
      );
    }
    process.stdout.write('\n');
  } catch (error) {
    aborted = true;
    process.stdout.write('\n');
    errors.push({ id: null, error: `Paginação interrompida: ${error.message}` });
    console.error(`Erro fatal na paginação: ${error.message}`);
  }

  const report = {
    executedAt: new Date().toISOString(),
    source: 'https://oss.exercisedb.dev/api/v1/exercises',
    totalReportedByApi: apiTotal,
    totalFound: seen.size,
    totalDownloaded: downloaded,
    totalSkippedAlreadyExisting: skipped,
    totalFailed: failedIds.length,
    failedIds,
    duplicatesInApiIgnored: duplicatesInApi,
    pagesFetched,
    completed: !aborted && (apiTotal === null || seen.size >= apiTotal),
    errors,
    outputDir: rel(ORIGINAL_DIR),
  };
  await writeJsonAtomic(path.join(REPORTS_DIR, 'download-report.json'), report);

  console.log('\nResumo');
  console.log(`  Total informado pela API : ${apiTotal}`);
  console.log(`  Total encontrado         : ${report.totalFound}`);
  console.log(`  Baixados                 : ${downloaded}`);
  console.log(`  Já existentes            : ${skipped}`);
  console.log(`  Falhas                   : ${failedIds.length}`);
  console.log(`  Arquivos em              : ${ORIGINAL_DIR}`);
  console.log(`  Relatório                : ${path.join(REPORTS_DIR, 'download-report.json')}`);

  if (aborted || failedIds.length > 0 || !report.completed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
