/** Campos de `exercises` usados na montagem das fichas (somente leitura; o catálogo é do admin). */
export interface CatalogExercise {
  id: string;
  name: string;
  gifUrl: string;
  /** IDs de `muscles` (ex.: "PEITORAL"). */
  primaryMuscles: string[];
  active: boolean;
}

/** Documento de `muscles` (ID = valor usado em `exercises.muscles`). */
export interface Muscle {
  id: string;
  name: string;
}
