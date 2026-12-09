/** Mesma estrutura gravada pelo app-personal na coleção `workouts` (somente leitura no app-aluno). */
export type WorkoutStatus = 'DRAFT' | 'PUBLISHED' | 'SUSPENDED';

/** Exercício da ficha: referência ao documento de `exercises`. */
export interface WorkoutExercise {
  exerciseId: string;
  sets: number;
  /** Texto, ex.: "12" ou "8-10". */
  reps: string;
  /** Vazio = sem carga definida. */
  load: string;
  restSeconds: number;
  notes: string;
  supersetExerciseId?: string | null;
}

export interface WorkoutDivision {
  name: string;
  exercises: WorkoutExercise[];
}

/** Documento de `workouts`. Datas em milissegundos. */
export interface Workout {
  id: string;
  /** ID do documento do personal em `users`. */
  personalId: string;
  /** ID do documento do aluno em `users`. */
  studentId: string;
  name: string;
  description: string;
  status: WorkoutStatus;
  divisions: WorkoutDivision[];
  createdAt: number | null;
  updatedAt: number | null;
}

export function exerciseCount(workout: Pick<Workout, 'divisions'>): number {
  return workout.divisions.reduce((total, d) => total + d.exercises.length, 0);
}

/** Descanso legível: "45 s", "1 min", "1 min 30 s". */
export function formatRest(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Sem descanso';
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  if (!min) return `${sec} s`;
  return sec ? `${min} min ${sec} s` : `${min} min`;
}
