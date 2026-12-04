/** Campos de `exercises` exibidos nas fichas (somente leitura). */
export interface CatalogExercise {
  id: string;
  name: string;
  gifUrl: string;
  /** IDs de `muscles` (ex.: "PEITORAL"). */
  primaryMuscles: string[];
  instructions?: string[];
}

/** Documento de `muscles` (ID = valor usado em `exercises.muscles`). */
export interface Muscle {
  id: string;
  name: string;
}
