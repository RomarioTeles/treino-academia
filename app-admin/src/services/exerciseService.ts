import {
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
  startAfter,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Exercise, ExerciseFilters } from '../models/exercise';

const COLLECTION = 'exercises';
const exercisesRef = collection(db, COLLECTION);

export type PageCursor = QueryDocumentSnapshot<DocumentData>;

export interface ExercisePage {
  items: Exercise[];
  /** Último documento da página: cursor para a próxima. */
  last: PageCursor | null;
  hasMore: boolean;
}

export class DuplicateIdError extends Error {
  constructor(id: string) {
    super(`Já existe um exercício com o ID "${id}".`);
    this.name = 'DuplicateIdError';
  }
}

/**
 * A busca é por prefixo do nome (o Firestore não tem busca "contém"). A primeira letra é
 * colocada em maiúscula porque os nomes do catálogo começam assim.
 */
function searchPrefix(search: string): string {
  const term = search.trim();
  return term ? term.charAt(0).toLocaleUpperCase('pt-BR') + term.slice(1) : '';
}

function filterConstraints(filters: ExerciseFilters): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];
  if (filters.primaryMuscle) {
    constraints.push(where('muscles.primary', 'array-contains', filters.primaryMuscle));
  }
  if (filters.needsReview) {
    constraints.push(where('translations.needsManualReview', '==', true));
  }
  const prefix = searchPrefix(filters.search);
  if (prefix) {
    constraints.push(where('name', '>=', prefix), where('name', '<=', `${prefix}\uf8ff`));
  }
  return constraints;
}

/** Uma página da listagem, ordenada por nome. */
export async function fetchExercisePage(
  filters: ExerciseFilters,
  pageSize: number,
  after: PageCursor | null,
): Promise<ExercisePage> {
  const constraints = [...filterConstraints(filters), orderBy('name', filters.sort)];
  if (after) constraints.push(startAfter(after));
  // Lê um item a mais para saber se existe próxima página.
  constraints.push(limit(pageSize + 1));

  const snapshot = await getDocs(query(exercisesRef, ...constraints));
  const docs = snapshot.docs.slice(0, pageSize);
  return {
    items: docs.map((d) => ({ ...(d.data() as Exercise), id: d.id })),
    last: docs.length ? docs[docs.length - 1] : null,
    hasMore: snapshot.docs.length > pageSize,
  };
}

/** Total de exercícios para os filtros (consulta de agregação, sem ler os documentos). */
export async function countExercises(filters: ExerciseFilters): Promise<number> {
  const snapshot = await getCountFromServer(query(exercisesRef, ...filterConstraints(filters)));
  return snapshot.data().count;
}

/** Campos na ordem usada pelo importador. */
function toDocument(exercise: Exercise) {
  const originalName = exercise.originalName?.trim();
  return {
    id: exercise.id,
    name: exercise.name.trim(),
    ...(originalName ? { originalName } : {}),
    gifUrl: exercise.gifUrl.trim(),
    muscles: { primary: exercise.muscles.primary, secondary: exercise.muscles.secondary },
    bodyParts: exercise.bodyParts,
    equipment: exercise.equipment,
    instructions: exercise.instructions.map((step) => step.trim()),
    translations: {
      language: exercise.translations.language.trim(),
      translated: exercise.translations.translated,
      pending: exercise.translations.pending.map((item) => item.trim()),
      needsManualReview: exercise.translations.needsManualReview ?? false,
    },
  };
}

/** Cria o exercício; falha com {@link DuplicateIdError} se o ID já existir. */
export async function createExercise(exercise: Exercise): Promise<void> {
  const ref = doc(db, COLLECTION, exercise.id);
  await runTransaction(db, async (transaction) => {
    const existing = await transaction.get(ref);
    if (existing.exists()) throw new DuplicateIdError(exercise.id);
    transaction.set(ref, { ...toDocument(exercise), active: exercise.active ?? true });
  });
}

/**
 * Atualiza os campos editáveis. Usa merge para preservar campos que o formulário não edita
 * (ex.: `active`, `_metadata`, `translations.reviewed`).
 */
export async function updateExercise(exercise: Exercise): Promise<void> {
  const data = toDocument(exercise);
  await setDoc(
    doc(db, COLLECTION, exercise.id),
    { ...data, ...(data.originalName ? {} : { originalName: deleteField() }) },
    { merge: true },
  );
}

export async function deleteExercise(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, id));
}
