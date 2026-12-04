import {
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { BodyPart, CatalogExercise, Muscle } from '../models/exercise';

const exercisesRef = collection(db, 'exercises');

export type ExerciseCursor = QueryDocumentSnapshot<DocumentData>;

export interface ExerciseSearch {
  search: string;
  /** ID de `muscles`; vazio = todos. */
  muscle: string;
  bodyPart: string;
}

export interface ExerciseSearchPage {
  items: CatalogExercise[];
  last: ExerciseCursor | null;
  hasMore: boolean;
}

function toExercise(id: string, data: DocumentData): CatalogExercise {
  return {
    id,
    name: data.name ?? '',
    gifUrl: data.gifUrl ?? '',
    primaryMuscles: Array.isArray(data.muscles?.primary) ? data.muscles.primary : [],
    active: data.active !== false,
    bodyParts: data.bodyParts,
    equipment: data.equipment
  };
}

/** Busca por prefixo do nome (como no painel admin), com a primeira letra em maiúscula. */
function searchPrefix(search: string): string {
  const term = search.trim();
  return term ? term.charAt(0).toLocaleUpperCase('pt-BR') + term.slice(1) : '';
}

/** Uma página do catálogo, ordenada por nome. Usa os índices já existentes (muscles.primary + name). */
export async function searchExercises(
  filters: ExerciseSearch,
  pageSize: number,
  after: ExerciseCursor | null,
): Promise<ExerciseSearchPage> {
  const constraints: QueryConstraint[] = [];
  if (filters.muscle && !filters.bodyPart) constraints.push(where('muscles.primary', 'array-contains', filters.muscle));
  if (filters.bodyPart && !filters.muscle) constraints.push(where('bodyParts', 'array-contains', filters.bodyPart));
  const prefix = searchPrefix(filters.search);
  if (prefix) constraints.push(where('name', '>=', prefix), where('name', '<=', `${prefix}\uf8ff`));
  constraints.push(orderBy('name'));
  if (after) constraints.push(startAfter(after));
  constraints.push(limit(pageSize + 1));

  const snapshot = await getDocs(query(exercisesRef, ...constraints));
  const docs = snapshot.docs.slice(0, pageSize);
  return {
    items: docs.map((d) => toExercise(d.id, d.data())).filter((e) => e.active),
    last: docs.length ? docs[docs.length - 1] : null,
    hasMore: snapshot.docs.length > pageSize,
  };
}

/** Exercícios das fichas, por ID (consultas `in` de até 30 IDs). Exercícios removidos do catálogo ficam de fora. */
export async function getExercisesByIds(ids: string[]): Promise<Map<string, CatalogExercise>> {
  const unique = [...new Set(ids)];
  const result = new Map<string, CatalogExercise>();
  for (let i = 0; i < unique.length; i += 30) {
    const chunk = unique.slice(i, i + 30);
    const snapshot = await getDocs(query(exercisesRef, where(documentId(), 'in', chunk)));
    snapshot.docs.forEach((d) => result.set(d.id, toExercise(d.id, d.data())));
  }
  return result;
}

/** Grupos musculares ativos de `muscles`, por nome. */
export async function listMuscles(): Promise<Muscle[]> {
  const snapshot = await getDocs(collection(db, 'muscles'));
  return snapshot.docs
    .filter((d) => d.data().active !== false)
    .map((d) => ({ id: d.id, name: d.data().name ?? d.id }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Nomes legíveis dos grupos musculares (usa o próprio ID quando não está em `muscles`). */
export function muscleLabels(muscles: Muscle[], ids: string[]): string {
  return ids.length ? ids.map((id) => muscles.find((m) => m.id === id)?.name ?? id).join(', ') : '—';
}

export async function listBodyParts(): Promise<BodyPart[]> {
  const snapshot = await getDocs(collection(db, 'bodyParts'));
  return snapshot.docs
    .filter((d) => d.data().active !== false)
    .map((d) => ({ id: d.id, name: d.data().name ?? d.id }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
