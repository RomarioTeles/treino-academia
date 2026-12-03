import { BODY_PARTS, EQUIPMENT, MUSCLES, SUSPECT_ENGLISH, SUSPECT_LITERAL, lookupCategory } from './glossary.js';
import { normalizeEnumValue } from './normalize.js';
import { stripStepPrefix } from './text-translator.js';

const asArray = (value) => (Array.isArray(value) ? value : []);

/**
 * Traduz e normaliza uma lista categórica.
 * Valor sem entrada no dicionário => pendente (usa o original em inglês normalizado como identificador provisório).
 */
function mapCategory(values, dictionary, fieldPath, categoryKey, ctx) {
  const ids = [];
  asArray(values).forEach((original, index) => {
    const translated = lookupCategory(dictionary, original);
    const label = translated ?? original;
    const id = normalizeEnumValue(label);
    if (!translated) ctx.pending.push({ field: `${fieldPath}[${index}]`, text: original, reason: 'categoria sem tradução no dicionário' });
    ctx.categories.record(categoryKey, original, translated ?? null, id);
    if (id && !ids.includes(id)) ids.push(id);
  });
  return ids;
}

/**
 * Transforma um exercício original da ExerciseDB na estrutura pt-BR.
 * @param original  objeto original da API
 * @param translateFromCache  (texto) => string | null  (tradução já disponível)
 * @param categories  coletor de valores categóricos { record(category, original, translated, id) }
 */
export function transformExercise(original, translateFromCache, categories) {
  const ctx = { pending: [], review: [], categories };

  const translateText = (text, field) => {
    const translated = translateFromCache(text);
    if (!translated) {
      ctx.pending.push({ field, text, reason: 'sem tradução disponível' });
      return text; // mantém o original; o campo fica marcado como pendente
    }
    if (SUSPECT_ENGLISH.test(translated)) {
      ctx.review.push({ field, original: text, translated, reason: 'possível trecho em inglês' });
    } else if (SUSPECT_LITERAL.test(translated)) {
      ctx.review.push({ field, original: text, translated, reason: 'possível tradução literal' });
    }
    return translated;
  };

  const name = translateText(original.name ?? '', 'name');
  const instructions = asArray(original.instructions).map((raw, index) =>
    translateText(stripStepPrefix(raw), `instructions[${index}]`),
  );

  const exercise = {
    id: original.exerciseId,
    name,
    originalName: original.name,
    gifUrl: original.gifUrl,
    muscles: {
      primary: mapCategory(original.targetMuscles, MUSCLES, 'muscles.primary', 'muscles.primary', ctx),
      secondary: mapCategory(original.secondaryMuscles, MUSCLES, 'muscles.secondary', 'muscles.secondary', ctx),
    },
    bodyParts: mapCategory(original.bodyParts, BODY_PARTS, 'bodyParts', 'bodyParts', ctx),
    equipment: mapCategory(original.equipments, EQUIPMENT, 'equipment', 'equipment', ctx),
    instructions,
    translations: {
      language: 'pt-BR',
      translated: ctx.pending.length === 0,
      pending: ctx.pending.map((p) => p.field),
    },
  };

  return { exercise, pending: ctx.pending, review: ctx.review };
}

/** Coletor dos valores categóricos distintos, com detecção de colisões de normalização. */
export function createCategoryCollector() {
  // categoria -> id -> { originals:Set, translations:Set, count }
  const data = {};

  return {
    record(category, original, translated, id) {
      const byId = (data[category] ??= {});
      const entry = (byId[id] ??= { originals: new Set(), translations: new Set(), count: 0 });
      entry.originals.add(original);
      entry.translations.add(translated ?? `(sem tradução) ${original}`);
      entry.count++;
    },

    toReport() {
      const categories = {};
      const collisions = [];
      const inconsistencies = [];

      for (const [category, byId] of Object.entries(data)) {
        const values = [];
        for (const [id, entry] of Object.entries(byId)) {
          const originals = [...entry.originals].sort();
          const translations = [...entry.translations].sort();
          values.push({ id, translations, originals, occurrences: entry.count });
          if (!id) inconsistencies.push({ category, issue: 'identificador vazio após normalização', originals });
          if (originals.length > 1 || translations.length > 1) {
            collisions.push({ category, id, originals, translations });
          }
          if (id && !/^[A-Z][A-Z0-9_]*$/.test(id)) {
            inconsistencies.push({ category, id, issue: 'identificador inválido como enum Java', originals });
          }
        }
        values.sort((a, b) => a.id.localeCompare(b.id));
        categories[category] = values;
      }

      // Músculos primários e secundários costumam compartilhar o mesmo enum Java.
      const muscleIds = new Map();
      for (const key of ['muscles.primary', 'muscles.secondary']) {
        for (const value of categories[key] ?? []) {
          const existing = muscleIds.get(value.id);
          muscleIds.set(value.id, {
            id: value.id,
            translations: [...new Set([...(existing?.translations ?? []), ...value.translations])].sort(),
            originals: [...new Set([...(existing?.originals ?? []), ...value.originals])].sort(),
            occurrences: (existing?.occurrences ?? 0) + value.occurrences,
          });
        }
      }
      categories.musclesCombined = [...muscleIds.values()].sort((a, b) => a.id.localeCompare(b.id));
      for (const value of categories.musclesCombined) {
        if (value.originals.length > 1) {
          collisions.push({ category: 'musclesCombined', id: value.id, originals: value.originals, translations: value.translations });
        }
      }

      return { categories, collisions, inconsistencies };
    },
  };
}
