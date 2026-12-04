import type { WorkoutExercise } from './workout';

/**
 * - IN_PROGRESS: em andamento.
 * - COMPLETED: treino da divisão finalizado (todas as séries marcadas ou pelo botão "Finalizar treino").
 * - CANCELED: sessão antiga (criada antes da execução por divisão) encerrada pelo aluno.
 */
export type SessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED';

/** Série realizada (valores digitados pelo aluno; vazios = não informados). */
export interface SetProgress {
  done: boolean;
  reps: string;
  load: string;
}

/** Progresso de um exercício da sessão (mesma posição de `exercises`). */
export interface ExerciseProgress {
  sets: SetProgress[];
}

/**
 * Documento de `workout_sessions` (ID aleatório). Uma sessão = uma divisão da ficha.
 * `divisionIndex` + `divisionName` identificam a divisão; `exercises` é a cópia da prescrição da divisão
 * no início (os valores do personal ficam preservados mesmo se a ficha mudar depois).
 */
export interface WorkoutSession {
  id: string;
  studentId: string;
  personalId: string;
  workoutId: string;
  status: SessionStatus;
  startedAt: number | null;
  /** Preenchido ao finalizar (COMPLETED). */
  finishedAt: number | null;
  /** Ausentes nas sessões antigas (ficha inteira, sem divisão). */
  divisionIndex?: number;
  divisionName?: string;
  exercises?: WorkoutExercise[];
  progress?: ExerciseProgress[];
}

/** Sessão antiga, sem divisão: não é executável e não recebe divisão arbitrária. */
export function isLegacySession(session: WorkoutSession): boolean {
  return typeof session.divisionName !== 'string' || !Array.isArray(session.exercises);
}

/** Todas as séries de todos os exercícios marcadas (derivado do progresso). */
export function allSetsDone(progress: ExerciseProgress[]): boolean {
  const sets = progress.flatMap((e) => e.sets);
  return sets.length > 0 && sets.every((s) => s.done);
}

/** Progresso inicial: uma série não marcada para cada série prescrita. */
export function emptyProgress(exercises: WorkoutExercise[]): ExerciseProgress[] {
  return exercises.map((e) => ({
    sets: Array.from({ length: Math.max(0, Math.floor(e.sets)) }, () => ({ done: false, reps: '', load: '' })),
  }));
}
