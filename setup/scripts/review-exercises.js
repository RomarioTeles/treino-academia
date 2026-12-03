/**
 * Revisão de qualidade dos exercícios traduzidos (data/exercises/pt-BR).
 *
 *   node scripts/review-exercises.js            # revisa, faz backup e grava
 *   node scripts/review-exercises.js --dry-run  # só gera os relatórios, sem alterar arquivos
 *
 * - Nunca altera data/exercises/original.
 * - Antes de gravar, copia todo o pt-BR para data/exercises/backups/pt-BR-<data>/.
 * - É idempotente: uma segunda execução não encontra nada para corrigir.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { EXERCISES_DIR, ORIGINAL_DIR, PT_BR_DIR, REPORTS_DIR, ROOT_DIR } from './lib/paths.js';
import { ensureDir, fileExists, listJsonFiles, readJson, writeJsonAtomic } from './lib/fs-utils.js';
import { REVIEW_VERSION, reviewExercise } from './lib/review/review.js';

const BACKUPS_DIR = path.join(EXERCISES_DIR, 'backups');
const rel = (p) => path.relative(ROOT_DIR, p).replaceAll('\\', '/');

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  await ensureDir(REPORTS_DIR);

  const files = await listJsonFiles(PT_BR_DIR);
  if (!files.length) throw new Error(`Nenhum exercício em ${PT_BR_DIR}. Rode a tradução primeiro.`);

  const results = [];
  const loadErrors = [];
  for (const file of files) {
    try {
      const current = await readJson(path.join(PT_BR_DIR, file));
      const originalFile = path.join(ORIGINAL_DIR, file);
      if (!(await fileExists(originalFile))) {
        loadErrors.push({ file, error: 'arquivo original correspondente não encontrado' });
        continue;
      }
      const original = await readJson(originalFile);
      results.push({ file, current, ...reviewExercise(original, current) });
    } catch (error) {
      loadErrors.push({ file, error: error.message });
    }
  }

  const changed = results.filter((r) => JSON.stringify(r.exercise) !== JSON.stringify(r.current));
  let backupDir = null;
  if (changed.length && !dryRun) {
    backupDir = path.join(BACKUPS_DIR, `pt-BR-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    await fs.cp(PT_BR_DIR, backupDir, { recursive: true });
    for (const r of changed) await writeJsonAtomic(path.join(PT_BR_DIR, r.file), r.exercise);
  }

  // ----- Relatórios
  const allChanges = changed.flatMap((r) => r.changes.map((c) => ({ id: r.exercise.id, ...c })));
  const textChanges = allChanges.filter((c) => c.source !== 'metadata');
  const bySource = {};
  for (const c of textChanges) bySource[c.source] = (bySource[c.source] ?? 0) + 1;

  const count = (fn) => results.filter(fn).length;
  const sumInstr = (key) => results.reduce((s, r) => s + r.stats.instructionSources[key], 0);
  const brief = (r) => ({ id: r.exercise.id, name: r.exercise.name, originalName: r.exercise.originalName });

  const unknownTerms = {};
  for (const r of results) for (const t of r.stats.nameUnknown ?? []) unknownTerms[t] = (unknownTerms[t] ?? 0) + 1;

  const report = {
    executedAt: new Date().toISOString(),
    mode: dryRun ? 'dry-run' : 'write',
    reviewVersion: REVIEW_VERSION,
    backupDir: backupDir ? rel(backupDir) : null,
    totalAnalyzed: results.length,
    totalReviewed: changed.length,
    totalCorrections: textChanges.length,
    correctionsBySource: bySource,
    names: {
      builtFromVocabulary: count((r) => r.stats.nameSource === 'name-builder'),
      machineTranslatedReviewed: count((r) => r.stats.nameSource === 'name-rules'),
      untranslated: count((r) => r.stats.nameSource === 'untranslated'),
      topUnrecognizedTerms: Object.entries(unknownTerms).sort((a, b) => b[1] - a[1]).slice(0, 40),
    },
    instructions: {
      total: sumInstr('override') + sumInstr('rules') + sumInstr('untranslated'),
      fromReviewedSentences: sumInstr('override'),
      machineTranslatedReviewed: sumInstr('rules'),
      untranslated: sumInstr('untranslated'),
    },
    totalNeedingManualReview: count((r) => r.issues.manualReasons.length > 0),
    biomechanicalInconsistencies: results
      .filter((r) => r.issues.biomechanical.length)
      .map((r) => ({ ...brief(r), muscles: r.exercise.muscles, bodyParts: r.exercise.bodyParts, issues: r.issues.biomechanical })),
    classificationInconsistencies: results
      .filter((r) => r.issues.structural.length)
      .map((r) => ({ ...brief(r), equipment: r.exercise.equipment, issues: r.issues.structural })),
    manualReview: results
      .filter((r) => r.issues.manualReasons.length)
      .map((r) => ({ ...brief(r), reasons: r.issues.manualReasons })),
    translationIssues: results.flatMap((r) => r.issues.translation.map((t) => ({ id: r.exercise.id, ...t }))),
    loadErrors,
    changesFile: 'quality-changes.json',
  };

  // Execução sem alterações (ex.: reexecução) preserva o registro da última execução que corrigiu algo.
  const reportFile = path.join(REPORTS_DIR, dryRun ? 'quality-report.preview.json' : 'quality-report.json');
  const changesFile = path.join(REPORTS_DIR, dryRun ? 'quality-changes.preview.json' : 'quality-changes.json');
  const previous = (await fileExists(path.join(REPORTS_DIR, 'quality-report.json')))
    ? await readJson(path.join(REPORTS_DIR, 'quality-report.json')).catch(() => null)
    : null;
  const wroteChanges = changed.length > 0 && !dryRun;
  report.lastModifyingRun = wroteChanges
    ? {
      executedAt: report.executedAt,
      totalReviewed: report.totalReviewed,
      totalCorrections: report.totalCorrections,
      correctionsBySource: bySource,
      backupDir: report.backupDir,
    }
    : previous?.lastModifyingRun ?? null;
  report.changesFile = path.basename(changesFile);

  await writeJsonAtomic(reportFile, report);
  if (wroteChanges || dryRun) {
    await writeJsonAtomic(changesFile, {
      executedAt: report.executedAt,
      mode: report.mode,
      totalChanges: allChanges.length,
      changes: allChanges,
    });
  }

  console.log(`Revisão de qualidade (${report.mode})`);
  console.log(`  Analisados               : ${report.totalAnalyzed}`);
  console.log(`  Revisados (alterados)    : ${report.totalReviewed}`);
  console.log(`  Correções de texto       : ${report.totalCorrections} ${JSON.stringify(bySource)}`);
  console.log(`  Nomes pelo vocabulário   : ${report.names.builtFromVocabulary} | revisados: ${report.names.machineTranslatedReviewed} | sem tradução: ${report.names.untranslated}`);
  console.log(`  Instruções revisadas     : ${report.instructions.fromReviewedSentences} manuais + ${report.instructions.machineTranslatedReviewed} por regras`);
  console.log(`  Inconsistências biomec.  : ${report.biomechanicalInconsistencies.length}`);
  console.log(`  Inconsist. classificação : ${report.classificationInconsistencies.length}`);
  console.log(`  Para revisão manual      : ${report.totalNeedingManualReview}`);
  console.log(`  Problemas de tradução    : ${report.translationIssues.length}`);
  if (backupDir) console.log(`  Backup                   : ${backupDir}`);
  if (!changed.length) console.log('  Nada a corrigir: os arquivos já estão revisados (nenhum backup criado).');
  console.log(`  Relatório                : ${reportFile}`);
  if (loadErrors.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
