/** Músculos do exercício (valores categóricos, ex.: "GLUTEOS"). */
export interface Muscles {
  primary: string[];
  secondary: string[];
}

/** Informações de tradução. Campos extras existentes no documento são preservados na edição. */
export interface Translations {
  language: string;
  translated: boolean;
  pending: string[];
  /** Marcado pela rotina de revisão do setup quando a tradução precisa ser conferida por uma pessoa. */
  needsManualReview?: boolean;
  reviewed?: boolean;
  reviewVersion?: number;
}

/** Documento da coleção `exercises` (o ID do documento é igual a `id`). */
export interface Exercise {
  id: string;
  name: string;
  originalName?: string;
  gifUrl: string;
  muscles: Muscles;
  bodyParts: string[];
  equipment: string[];
  instructions: string[];
  translations: Translations;
  active?: boolean;
}

/** Documento das coleções auxiliares `muscles`, `bodyParts` e `equipment` (ID do documento = `id`). */
export interface CatalogItem {
  id: string;
  name: string;
  active?: boolean;
}

export type CatalogName = 'muscles' | 'bodyParts' | 'equipment';

export const CATALOG_LABELS: Record<CatalogName, { plural: string; singular: string }> = {
  muscles: { plural: 'Músculos', singular: 'músculo' },
  bodyParts: { plural: 'Partes do corpo', singular: 'parte do corpo' },
  equipment: { plural: 'Equipamentos', singular: 'equipamento' },
};

export type Catalogs = Record<CatalogName, CatalogItem[]>;

export type SortDirection = 'asc' | 'desc';

export interface ExerciseFilters {
  search: string;
  primaryMuscle: string;
  /** Somente exercícios com `translations.needsManualReview == true`. */
  needsReview: boolean;
  sort: SortDirection;
}
