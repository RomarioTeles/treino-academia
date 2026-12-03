/**
 * Gera os catálogos auxiliares (bodyParts, equipment, muscles) a partir dos exercícios pt-BR.
 *
 * - IDs: exatamente os valores usados nos exercícios (ex.: "DELTOIDE").
 * - name: rótulo legível do glossário (ex.: "Deltoide"), localizado pelo mesmo
 *   normalizeEnumValue que gerou os IDs na tradução.
 * - Um valor sem rótulo no glossário interrompe a geração (nada é inventado).
 *
 * Saída: data/exercises/taxonomy/{bodyParts,equipment,muscles}.json
 * Uso:   npm run taxonomy
 */
import path from 'node:path';
import { BODY_PARTS, EQUIPMENT, MUSCLES } from './lib/glossary.js';
import { normalizeEnumValue } from './lib/normalize.js';
import { listJsonFiles, readJson, writeJsonAtomic } from './lib/fs-utils.js';
import { EXERCISES_DIR, PT_BR_DIR } from './lib/paths.js';

const TAXONOMY_DIR = path.join(EXERCISES_DIR, 'taxonomy');

const CATALOGS = [
  { name: 'bodyParts', glossary: BODY_PARTS, values: (e) => e.bodyParts ?? [] },
  { name: 'equipment', glossary: EQUIPMENT, values: (e) => e.equipment ?? [] },
  {
    name: 'muscles',
    glossary: MUSCLES,
    values: (e) => [...(e.muscles?.primary ?? []), ...(e.muscles?.secondary ?? [])],
  },
];

function labelsById(glossary) {
  const labels = new Map();
  for (const label of Object.values(glossary)) {
    labels.set(normalizeEnumValue(label), label);
  }
  return labels;
}

async function main() {
  const files = await listJsonFiles(PT_BR_DIR);
  const used = new Map(CATALOGS.map((c) => [c.name, new Set()]));
  for (const file of files) {
    const exercise = await readJson(path.join(PT_BR_DIR, file));
    for (const catalog of CATALOGS) {
      for (const value of catalog.values(exercise)) used.get(catalog.name).add(value);
    }
  }

  const missing = [];
  const outputs = [];
  for (const catalog of CATALOGS) {
    const labels = labelsById(catalog.glossary);
    const entries = [...used.get(catalog.name)].sort().map((id) => {
      const name = labels.get(id);
      if (!name) missing.push(`${catalog.name}: ${id}`);
      return { id, name, active: true };
    });
    outputs.push({ catalog, entries });
  }

  if (missing.length > 0) {
    console.error(`ERRO: ${missing.length} valor(es) sem rótulo no glossário (scripts/lib/glossary.js):`);
    for (const item of missing) console.error(`  - ${item}`);
    process.exit(1);
  }

  for (const { catalog, entries } of outputs) {
    const file = path.join(TAXONOMY_DIR, `${catalog.name}.json`);
    await writeJsonAtomic(file, entries);
    console.log(`${catalog.name}: ${entries.length} item(ns) -> ${path.relative(process.cwd(), file)}`);
  }
  console.log(`Origem: ${files.length} exercício(s) em ${path.relative(process.cwd(), PT_BR_DIR)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
