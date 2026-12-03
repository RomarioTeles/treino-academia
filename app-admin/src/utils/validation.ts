import type { CatalogItem, Exercise } from '../models/exercise';
import type { UserInput } from '../models/user';

/** Formato dos valores categóricos: MAIÚSCULAS, sem acentos, com underscore. */
export const ENUM_VALUE = /^[A-Z][A-Z0-9_]*$/;

export type FormErrors = Partial<Record<string, string>>;

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** Restrições do Firestore para IDs de documento. */
function documentIdError(id: string): string | undefined {
  if (!id.trim()) return 'Informe o ID.';
  if (id !== id.trim()) return 'O ID não pode ter espaços no início ou no fim.';
  if (id.includes('/')) return 'O ID não pode conter "/".';
  if (id === '.' || id === '..' || /^__.*__$/.test(id)) return 'ID reservado pelo Firestore.';
  if (new TextEncoder().encode(id).length > 1500) return 'O ID é longo demais.';
  return undefined;
}

function enumListError(values: string[], required: boolean, label: string): string | undefined {
  if (required && values.length === 0) return `Informe pelo menos um valor em ${label}.`;
  const invalid = values.find((value) => !ENUM_VALUE.test(value));
  return invalid ? `Valor inválido em ${label}: "${invalid}" (use MAIÚSCULAS e underscore).` : undefined;
}

/** Mesma regra do `normalizeEnumValue` do setup: "Posterior de coxa" → "POSTERIOR_DE_COXA". */
export function toEnumValue(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[\s\-\u2010-\u2015]+/g, '_')
    .replace(/[^A-Z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function validateCatalogItem(item: CatalogItem): FormErrors {
  const errors: FormErrors = {};
  if (!item.id) errors.id = 'Informe o ID.';
  else if (!ENUM_VALUE.test(item.id)) errors.id = 'Use MAIÚSCULAS, sem acentos, com underscore (ex.: POSTERIOR_DE_COXA).';
  if (!item.name.trim()) errors.name = 'Informe o nome.';
  return errors;
}

const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

export function validateUser(input: UserInput): FormErrors {
  const errors: FormErrors = {};
  if (!input.name.trim()) errors.name = 'Informe o nome.';
  if (!input.email.trim()) errors.email = 'Informe o e-mail.';
  else if (!EMAIL.test(input.email.trim())) errors.email = 'Informe um e-mail válido.';
  if (input.roles.length === 0) errors.roles = 'Selecione pelo menos um papel.';
  return errors;
}

/** Valida o exercício; retorna um erro por campo (vazio quando válido). */
export function validateExercise(exercise: Exercise): FormErrors {
  const errors: FormErrors = {};
  const set = (field: string, message: string | undefined) => {
    if (message) errors[field] = message;
  };

  set('id', documentIdError(exercise.id));
  set('name', exercise.name.trim() ? undefined : 'Informe o nome.');
  set('gifUrl', !exercise.gifUrl.trim()
    ? 'Informe a URL do GIF.'
    : isValidHttpUrl(exercise.gifUrl.trim()) ? undefined : 'Informe uma URL http(s) válida.');
  set('primary', enumListError(exercise.muscles.primary, true, 'músculos primários'));
  set('secondary', enumListError(exercise.muscles.secondary, false, 'músculos secundários'));
  set('bodyParts', enumListError(exercise.bodyParts, true, 'partes do corpo'));
  set('equipment', enumListError(exercise.equipment, true, 'equipamentos'));
  set('instructions', exercise.instructions.length === 0
    ? 'Informe pelo menos uma instrução.'
    : exercise.instructions.some((step) => !step.trim()) ? 'Remova ou preencha as instruções vazias.' : undefined);
  set('language', exercise.translations.language.trim() ? undefined : 'Informe o idioma.');
  set('pending', exercise.translations.pending.some((item) => !item.trim())
    ? 'Remova ou preencha os itens vazios.' : undefined);
  return errors;
}
