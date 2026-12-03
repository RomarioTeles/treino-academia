import type { CatalogItem } from '../models/exercise';

/** Nome legível de um valor categórico; usa o próprio valor quando não está no catálogo. */
export function labelOf(items: CatalogItem[], id: string): string {
  return items.find((item) => item.id === id)?.name ?? id;
}

export function labelsOf(items: CatalogItem[], ids: string[]): string {
  return ids.length ? ids.map((id) => labelOf(items, id)).join(', ') : '—';
}

/** Mensagem legível para erros do Firebase. */
export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const { code, message } = error as { code: string; message?: string };
    if (code === 'permission-denied') {
      return 'Permissão negada pelas Security Rules do Firestore (veja o README).';
    }
    return message ? `${code}: ${message}` : code;
  }
  return error instanceof Error ? error.message : String(error);
}
