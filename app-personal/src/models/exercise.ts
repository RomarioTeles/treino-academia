/** Campos de `exercises` usados na montagem das fichas (somente leitura; o catálogo é do admin). */
export interface CatalogExercise {
  id: string;
  name: string;
  gifUrl: string;
  /** IDs de `muscles` (ex.: "PEITORAL"). */
  primaryMuscles: string[];
  active: boolean;
  equipment: string[];
  bodyParts: string[];
}

/** Documento de `muscles` (ID = valor usado em `exercises.muscles`). */
export interface Muscle {
  id: string;
  name: string;
}

export interface BodyPart {
  id: string;
  name: string;
}

export interface Equipment {
  id: string;
  name: string;
}

