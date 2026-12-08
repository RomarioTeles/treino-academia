import {
  Timestamp, collection, doc, getDocs,
  limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where, writeBatch
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { type ExerciseProgress, type WorkoutSession, emptyProgress } from '../models/session';
import type { Workout } from '../models/workout';

/**
 * Sessões de treino por divisão. A sessão é criada junto com `active_workout_sessions/{studentId}`
 * (mesmo batch): as Security Rules só deixam o marcador apontar para uma nova sessão quando a anterior
 * não está mais IN_PROGRESS, então duas sessões simultâneas são recusadas no servidor.
 */
const sessionsRef = collection(db, 'workout_sessions');
const activeRef = collection(db, 'active_workout_sessions');

/** ID da sessão apontada pelo marcador do aluno (`null` se não houver), em tempo real. */
export function watchActiveSessionId(
  studentId: string,
  onNext: (sessionId: string | null) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(doc(activeRef, studentId), (snapshot) => {
    onNext(snapshot.exists() ? String(snapshot.data().sessionId) : null);
  }, onError);
}

export function watchSession(
  id: string,
  onNext: (session: WorkoutSession | null) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(doc(sessionsRef, id), (snapshot) => {
    if (!snapshot.exists()) return onNext(null);
    const data = snapshot.data();
    onNext({
      id: snapshot.id,
      studentId: data.studentId,
      personalId: data.personalId,
      workoutId: data.workoutId,
      status: data.status,
      startedAt: data.startedAt instanceof Timestamp ? data.startedAt.toMillis() : null,
      finishedAt: data.finishedAt instanceof Timestamp ? data.finishedAt.toMillis() : null,
      divisionIndex: typeof data.divisionIndex === 'number' ? data.divisionIndex : undefined,
      divisionName: typeof data.divisionName === 'string' ? data.divisionName : undefined,
      exercises: Array.isArray(data.exercises) ? data.exercises : undefined,
      progress: Array.isArray(data.progress) ? data.progress : undefined,
    });
  }, onError);
}

/**
 * Inicia a sessão de UMA divisão. Os exercícios são copiados exatamente como estão na ficha (as regras
 * comparam com a divisão). Falha (permission-denied) se já houver sessão em andamento ou se a ficha
 * mudou nesse meio-tempo.
 */
export async function startSession(studentId: string, workout: Workout, divisionIndex: number): Promise<string> {
  const division = workout.divisions[divisionIndex];
  if (!division) throw new Error('Divisão não encontrada.');
  const sessionRef = doc(sessionsRef);
  const batch = writeBatch(db);
  batch.set(sessionRef, {
    studentId,
    personalId: workout.personalId,
    workoutId: workout.id,
    divisionIndex,
    divisionName: division.name,
    exercises: division.exercises,
    progress: emptyProgress(division.exercises),
    status: 'IN_PROGRESS',
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(activeRef, studentId), { sessionId: sessionRef.id });
  await batch.commit();
  return sessionRef.id;
}

/** Grava o progresso (séries marcadas, repetições e cargas realizadas). */
export async function saveProgress(sessionId: string, progress: ExerciseProgress[]): Promise<void> {
  await updateDoc(doc(sessionsRef, sessionId), { progress, updatedAt: serverTimestamp() });
}

/**
 * Finaliza a sessão (COMPLETED), gravando junto o progresso atual. Com a sessão concluída, o marcador
 * `active_workout_sessions` pode apontar para uma nova sessão (as regras checam o status da anterior).
 */
export async function completeSession(sessionId: string, progress: ExerciseProgress[]): Promise<void> {
  await updateDoc(doc(sessionsRef, sessionId), {
    progress,
    status: 'COMPLETED',
    finishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/** Encerra uma sessão antiga (sem divisão) sem apagá-la, liberando o início de um novo treino. */
export async function cancelLegacySession(sessionId: string): Promise<void> {
  await updateDoc(doc(sessionsRef, sessionId), { status: 'CANCELED' });
}

/**
 * Busca as últimas sessões concluídas do aluno, da mais recente para a mais antiga.
 */
export async function getLastCompletedSessions(
  studentId: string,
  maxResults = 10,
): Promise<WorkoutSession[]> {
  const q = query(
    sessionsRef,
    where('studentId', '==', studentId),
    where('status', '==', 'COMPLETED'),
    orderBy('startedAt', 'desc'),
    limit(maxResults),
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((snapshot) => {
    const data = snapshot.data();

    return {
      id: snapshot.id,
      studentId: data.studentId,
      personalId: data.personalId,
      workoutId: data.workoutId,
      status: data.status,
      startedAt: data.startedAt instanceof Timestamp
        ? data.startedAt.toMillis()
        : null,
      finishedAt: data.finishedAt instanceof Timestamp
        ? data.finishedAt.toMillis()
        : null,
      divisionIndex: typeof data.divisionIndex === 'number'
        ? data.divisionIndex
        : undefined,
      divisionName: typeof data.divisionName === 'string'
        ? data.divisionName
        : undefined,
      exercises: Array.isArray(data.exercises) ? data.exercises : undefined,
      progress: Array.isArray(data.progress) ? data.progress : undefined,
    };
  });
}