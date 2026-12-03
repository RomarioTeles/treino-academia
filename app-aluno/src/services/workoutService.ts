import {
  type DocumentData,
  Timestamp,
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../config/firebase';
import type { Workout } from '../models/workout';

/**
 * Fichas do aluno, somente leitura e em tempo real (as alterações do personal aparecem sem recarregar).
 * As Security Rules só liberam ao aluno as fichas PUBLISHED do próprio documento de `users`; as
 * consultas repetem esses filtros porque o Firestore exige que a consulta respeite a regra.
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

/** Fichas disponibilizadas ao aluno, por nome. Devolve a função para encerrar a escuta. */
export function watchMyWorkouts(
  studentId: string,
  onNext: (workouts: Workout[]) => void,
  onError: (error: unknown) => void,
): () => void {
  const q = query(workoutsRef, where('studentId', '==', studentId), where('status', '==', 'PUBLISHED'));
  return onSnapshot(q, (snapshot) => {
    onNext(snapshot.docs.map((d) => fromDoc(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
  }, onError);
}

/**
 * Uma ficha. `null` quando não existe ou deixou de estar disponível: ao ser suspensa, a regra passa a
 * negar a leitura e a escuta termina com permission-denied.
 */
export function watchWorkout(
  id: string,
  onNext: (workout: Workout | null) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(doc(workoutsRef, id), (snapshot) => {
    const workout = snapshot.exists() ? fromDoc(snapshot.id, snapshot.data()) : null;
    onNext(workout && workout.status === 'PUBLISHED' ? workout : null);
  }, (error) => (isPermissionDenied(error) ? onNext(null) : onError(error)));
}

/** Nomes dos personais das fichas disponibilizadas (Cloud Function; o aluno não lê `users` de terceiros). */
export async function listWorkoutPersonals(): Promise<Map<string, string>> {
  const call = httpsCallable<void, { personals: { id: string; name: string }[] }>(functions, 'listMyWorkoutPersonals');
  const { personals } = (await call()).data;
  return new Map(personals.map((p) => [p.id, p.name]));
}

function isPermissionDenied(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && (error as { code: string }).code === 'permission-denied');
}

/** Mensagem legível para erros do Firestore/Functions. */
export function loadErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: string }).code) : '';
  if (code === 'permission-denied') return 'Acesso não permitido.';
  if (code === 'unavailable' || code === 'functions/unavailable' || code === 'functions/internal') {
    return 'Serviço indisponível no momento. Tente novamente.';
  }
  return error instanceof Error ? error.message : String(error);
}
