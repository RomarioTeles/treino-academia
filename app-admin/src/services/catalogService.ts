import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { CatalogItem, CatalogName, Catalogs } from '../models/exercise';
import { DuplicateIdError } from './exerciseService';

const CATALOGS: CatalogName[] = ['muscles', 'bodyParts', 'equipment'];

/** Campos de `exercises` que referenciam cada catálogo. */
const USAGE_FIELDS: Record<CatalogName, string[]> = {
  muscles: ['muscles.primary', 'muscles.secondary'],
  bodyParts: ['bodyParts'],
  equipment: ['equipment'],
};

/** Coleções pequenas (dezenas de itens): carregadas por inteiro, ordenadas pelo nome. */
export async function loadCatalog(name: CatalogName): Promise<CatalogItem[]> {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs
    .map((d) => {
      const data = d.data();
      return { id: d.id, name: String(data.name ?? d.id), active: data.active !== false };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function loadCatalogs(): Promise<Catalogs> {
  const [muscles, bodyParts, equipment] = await Promise.all(CATALOGS.map(loadCatalog));
  return { muscles, bodyParts, equipment };
}

function toDocument(item: CatalogItem) {
  return { id: item.id, name: item.name.trim(), active: item.active ?? true };
}

/** Cria o item; falha com {@link DuplicateIdError} se o ID já existir. */
export async function createCatalogItem(catalog: CatalogName, item: CatalogItem): Promise<void> {
  const ref = doc(db, catalog, item.id);
  await runTransaction(db, async (transaction) => {
    if ((await transaction.get(ref)).exists()) throw new DuplicateIdError(item.id);
    transaction.set(ref, toDocument(item));
  });
}

/** Atualiza nome e situação; merge preserva `_metadata`, usado pelo importador. */
export async function updateCatalogItem(catalog: CatalogName, item: CatalogItem): Promise<void> {
  await setDoc(doc(db, catalog, item.id), toDocument(item), { merge: true });
}

export async function deleteCatalogItem(catalog: CatalogName, id: string): Promise<void> {
  await deleteDoc(doc(db, catalog, id));
}

/**
 * Quantos exercícios usam o valor (consultas de agregação, sem ler documentos). Para músculos,
 * soma primários e secundários (um exercício com o valor nos dois conta duas vezes).
 */
export async function countUsage(catalog: CatalogName, id: string): Promise<number> {
  const exercises = collection(db, 'exercises');
  const counts = await Promise.all(USAGE_FIELDS[catalog].map(async (field) =>
    (await getCountFromServer(query(exercises, where(field, 'array-contains', id)))).data().count));
  return counts.reduce((sum, count) => sum + count, 0);
}
