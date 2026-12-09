/**
 * - DRAFT: rascunho, visível só para o personal.
 * - PUBLISHED: disponibilizada para o aluno.
 * - SUSPENDED: disponibilização suspensa (a ficha é mantida).
 */
export type WorkoutStatus = 'DRAFT' | 'PUBLISHED' | 'SUSPENDED';

/** Exercício da ficha: referência ao documento de `exercises` (o catálogo não é copiado). */
export interface WorkoutExercise {
  exerciseId: string;
  sets: number;
  /** Texto para aceitar faixas, ex.: "12" ou "8-10". */
  reps: string;
  /** Opcional (vazio = sem carga definida), ex.: "20 kg". */
  load: string;
  restSeconds: number;
  /** Opcional. */
  notes: string;
  supersetExerciseId?: string | null | undefined;
}

/** Divisão da ficha (A, B, C ou nome definido pelo personal), com os exercícios na ordem de execução. */
export interface WorkoutDivision {
  name: string;
  exercises: WorkoutExercise[];
}

/** Campos editáveis da ficha. */
export interface WorkoutInput {
  /** ID do documento do aluno em `users` (dados pessoais não são copiados). */
  studentId: string;
  name: string;
  description: string;
  status: WorkoutStatus;
  divisions: WorkoutDivision[];
}

/** Documento de `workouts` (ID aleatório). Datas em milissegundos. */
export interface Workout extends WorkoutInput {
  id: string;
  /** ID do documento do personal em `users`. */
  personalId: string;
  createdAt: number | null;
  updatedAt: number | null;
}

export const WORKOUT_NAME_MAX = 100;
export const WORKOUT_DESCRIPTION_MAX = 1000;
export const DIVISION_NAME_MAX = 30;
export const DIVISIONS_MAX = 20;
export const REPS_MAX = 20;
export const LOAD_MAX = 30;
export const NOTES_MAX = 300;

export function exerciseCount(workout: { divisions: { exercises: unknown[] }[] }): number {
  return workout.divisions.reduce((total, d) => total + d.exercises.length, 0);
}

export const WORKOUT_STATUS: Record<WorkoutStatus, { bg: string; label: string }> = {
  DRAFT: { bg: 'secondary', label: 'Rascunho' },
  PUBLISHED: { bg: 'success', label: 'Disponível' },
  SUSPENDED: { bg: 'warning', label: 'Suspensa' },
};
