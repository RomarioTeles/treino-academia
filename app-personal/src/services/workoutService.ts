import {
  type DocumentData,
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Workout, WorkoutInput, WorkoutStatus } from '../models/workout';

/**
 * Fichas de treino direto no Firestore. As Security Rules garantem que o personal (documento de
 * `users` com o UID autenticado) só lê e altera as próprias fichas, e só grava fichas de alunos com
 * vínculo ativo em `personal_students`.
 */
const workoutsRef = collection(db, 'workouts');

function millis(value: unknown): number | null {
  return value instanceof Timestamp ? value.toMillis() : null;
}

function fromDoc(id: string, data: DocumentData): Workout {
  return {
    id,
    personalId: data.personalId,
    studentId: data.studentId,
    name: data.name ?? '',
    description: data.description ?? '',
    status: data.status,
    divisions: Array.isArray(data.divisions) ? data.divisions : [],
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  };
}

/** Somente os campos aceitos pelas regras, já normalizados. */
function toData(input: WorkoutInput) {
  return {
    studentId: input.studentId,
    name: input.name.trim(),
    description: input.description.trim(),
    status: input.status,
    divisions: input.divisions.map((division) => ({
      name: division.name.trim(),
      exercises: division.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets,
        reps: e.reps.trim(),
        load: e.load.trim(),
        restSeconds: e.restSeconds,
        notes: e.notes.trim(),
        supersetExerciseId: e.supersetExerciseId ?? ''
      })),
    })),
  };
}

/** Fichas do personal, da alteração mais recente para a mais antiga. */
export async function listWorkouts(personalId: string): Promise<Workout[]> {
  const snapshot = await getDocs(query(workoutsRef, where('personalId', '==', personalId)));
  return snapshot.docs.map((d) => fromDoc(d.id, d.data())).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function getWorkout(id: string): Promise<Workout | null> {
  const snapshot = await getDoc(doc(workoutsRef, id));
  return snapshot.exists() ? fromDoc(snapshot.id, snapshot.data()) : null;
}

export async function createWorkout(personalId: string, input: WorkoutInput): Promise<string> {
  const ref = doc(workoutsRef);
  await setDoc(ref, { personalId, ...toData(input), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

export async function updateWorkout(id: string, input: WorkoutInput): Promise<void> {
  await updateDoc(doc(workoutsRef, id), { ...toData(input), updatedAt: serverTimestamp() });
}

/** Disponibiliza, volta para rascunho ou suspende a ficha sem alterar o conteúdo. */
export async function setWorkoutStatus(id: string, status: WorkoutStatus): Promise<void> {
  await updateDoc(doc(workoutsRef, id), { status, updatedAt: serverTimestamp() });
}

/** Mensagem legível para erros do Firestore. */
export function firestoreErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: string }).code) : '';
  if (code === 'permission-denied') {
    return 'Operação não permitida. Verifique se o aluno ainda está vinculado a você.';
  }
  if (code === 'unavailable') return 'Serviço indisponível no momento. Tente novamente.';
  return error instanceof Error ? error.message : String(error);
}
