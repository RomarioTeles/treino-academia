import { buildName } from './name-builder.js';
import { lookupOverride } from './sentence-overrides.js';
import { fixInstruction, fixName } from './text-rules.js';
import { checkConsistency } from './consistency.js';
import { normalizeEnumValue } from '../normalize.js';
import { stripStepPrefix } from '../text-translator.js';

export const REVIEW_VERSION = 1;

const ENGLISH = /(^|[^\p{L}])(the|your|with|and|until|then|barbell|dumbbell|cable|squeeze|keep|hold)([^\p{L}]|$)/iu;
const LITERAL = /(^|[^\p{L}])(campainha|chaleira|ferreiro|núcleo|porta-malas|reputação|representante|cacho|pastor|pregador(?:es)?|buraco|pulmão|baile|enforcamento|elevador|chumbo|viajam|viaja|empilhad[oa]s?|macios?|tome conta|trecho|vaso sanitário|empurrador|cabos?|bezerros?|armadilhas?|corte médio|treinador de suspensão|aterrados?|bunda|ombro dos pés|roldana|mentir|palcos|pivô)([^\p{L}]|$)/iu;
const INFINITIVE_START = /^(?!Para\b)\p{Lu}\p{Ll}+(?:ar|er|ir)(?:-se)?\b/u;

function instructionIssues(pt, en, fromOverride) {
  const issues = [];
  if (ENGLISH.test(pt)) issues.push('possível trecho em inglês');
  const lit = pt.match(LITERAL);
  if (lit) issues.push(`possível tradução literal ("${lit[2]}")`);
  if (!fromOverride && en && pt.length < en.length * 0.6) issues.push('possível perda de conteúdo na tradução (texto bem menor que o original)');
  if (INFINITIVE_START.test(pt)) issues.push('frase começa com verbo no infinitivo');
  return issues;
}

/**
 * Revisa um exercício pt-BR. Não altera id, originalName, gifUrl nem os campos categóricos.
 * @returns {{ exercise: object, changes: object[], issues: object }}
 */
export function reviewExercise(original, current) {
  const changes = [];
  const translationIssues = [];
  const manualReasons = [];
  const pending = new Set(current.translations?.pending ?? []);
  const originalName = current.originalName ?? original.name;

  // ----- Nome
  let name = current.name;
  let nameSource;
  const built = buildName(originalName);
  if (built.name) {
    name = built.name;
    nameSource = 'name-builder';
    pending.delete('name');
  } else if (pending.has('name') || name.trim().toLowerCase() === originalName.trim().toLowerCase()) {
    nameSource = 'untranslated';
    manualReasons.push('nome sem tradução para pt-BR');
  } else {
    name = fixName(name, originalName);
    nameSource = 'name-rules';
    const lit = name.match(LITERAL);
    if (lit) {
      translationIssues.push({ field: 'name', text: name, issue: `possível tradução literal ("${lit[2]}")` });
      manualReasons.push('nome com possível tradução literal');
    }
  }
  if (name !== current.name) changes.push({ field: 'name', before: current.name, after: name, source: nameSource });

  // ----- Instruções
  const sources = { override: 0, rules: 0, untranslated: 0 };
  const instructions = current.instructions.map((text, i) => {
    const field = `instructions[${i}]`;
    const en = original.instructions?.[i] != null ? stripStepPrefix(original.instructions[i]) : null;
    const override = en ? lookupOverride(en) : null;
    let next;
    let source;
    if (override) {
      next = override;
      source = 'sentence-override';
      sources.override++;
      pending.delete(field);
    } else if (pending.has(field)) {
      next = text;
      source = 'untranslated';
      sources.untranslated++;
      translationIssues.push({ field, text, issue: 'instrução sem tradução' });
    } else {
      next = fixInstruction(text);
      source = 'instruction-rules';
      sources.rules++;
    }
    if (source === 'instruction-rules') {
      for (const issue of instructionIssues(next, en, source === 'sentence-override')) {
        translationIssues.push({ field, text: next, original: en, issue });
      }
    }
    if (next !== text) changes.push({ field, before: text, after: next, source });
    return next;
  });
  if (sources.untranslated) manualReasons.push(`${sources.untranslated} instrução(ões) sem tradução`);
  if (translationIssues.some((t) => t.field.startsWith('instructions'))) manualReasons.push('instruções com possíveis problemas de tradução');

  // ----- Classificações (somente verificação)
  const consistency = checkConsistency(current, originalName);
  const categoricalOk = [...current.muscles.primary, ...current.muscles.secondary, ...current.bodyParts, ...current.equipment]
    .every((v) => v === normalizeEnumValue(v) && v.length > 0);
  if (!categoricalOk) consistency.structural.push({ issue: 'identificador categórico fora do padrão de enum' });
  if (consistency.biomechanical.length) manualReasons.push('possível inconsistência biomecânica');
  if (consistency.structural.length) manualReasons.push('possível inconsistência de classificação');

  // ----- Montagem (mesma ordem de campos; id, originalName, gifUrl e categorias intactos)
  const pendingList = [...pending].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const translations = {
    ...current.translations,
    translated: pendingList.length === 0,
    pending: pendingList,
    reviewed: true,
    reviewVersion: REVIEW_VERSION,
    needsManualReview: manualReasons.length > 0,
  };
  const exercise = { ...current, name, instructions, translations };

  for (const key of ['translated', 'pending', 'needsManualReview']) {
    if (JSON.stringify(current.translations?.[key]) !== JSON.stringify(translations[key])) {
      changes.push({ field: `translations.${key}`, before: current.translations?.[key], after: translations[key], source: 'metadata' });
    }
  }

  return {
    exercise,
    changes,
    stats: { nameSource, instructionSources: sources, nameBuildReason: built.reason, nameUnknown: built.unknown },
    issues: { translation: translationIssues, manualReasons, ...consistency },
  };
}
