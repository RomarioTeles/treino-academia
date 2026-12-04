import { type DocumentData, collection, documentId, getDocs, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { CatalogExercise, Muscle } from '../models/exercise';

const exercisesRef = collection(db, 'exercises');

function toExercise(id: string, data: DocumentData): CatalogExercise {
  return {
    id,
    name: data.name ?? '',
    gifUrl: data.gifUrl ?? '',
    primaryMuscles: Array.isArray(data.muscles?.primary) ? data.muscles.primary : [],
    instructions: Array.isArray(data.instructions) ? data.instructions : []
  };
}

/** Exercícios das fichas, por ID (consultas `in` de até 30 IDs). Exercícios removidos do catálogo ficam de fora. */
export async function getExercisesByIds(ids: string[]): Promise<Map<string, CatalogExercise>> {
  const unique = [...new Set(ids)];
  const result = new Map<string, CatalogExercise>();
  for (let i = 0; i < unique.length; i += 30) {
    const snapshot = await getDocs(query(exercisesRef, where(documentId(), 'in', unique.slice(i, i + 30))));
    snapshot.docs.forEach((d) => result.set(d.id, toExercise(d.id, d.data())));
  }
  return result;
}

/** Grupos musculares de `muscles`. */
export async function listMuscles(): Promise<Muscle[]> {
  const snapshot = await getDocs(collection(db, 'muscles'));
  return snapshot.docs.map((d) => ({ id: d.id, name: d.data().name ?? d.id }));
}

/** Nomes legíveis dos grupos musculares (usa o próprio ID quando não está em `muscles`). */
export function muscleLabels(muscles: Muscle[], ids: string[]): string {
  return ids.length ? ids.map((id) => muscles.find((m) => m.id === id)?.name ?? id).join(', ') : '—';
}
