/**
 * Cliente da ExerciseDB V1 (https://oss.exercisedb.dev/api/v1/exercises).
 *
 * Mecanismo real de paginação (verificado na API):
 *  - `limit`: máximo efetivo de 25 por requisição (valores maiores são limitados a 25).
 *  - `after=<cursor>`: retorna os itens posteriores ao cursor.
 *  - resposta: { success, meta: { total, hasNextPage, hasPreviousPage, nextCursor, previousCursor }, data: [...] }
 *  - Os parâmetros `page`, `offset`, `skip` e `cursor` são ignorados pela API.
 */

import { requestText } from './http.js';

const BASE_URL = 'https://oss.exercisedb.dev/api/v1/exercises';

export const PAGE_SIZE = 25;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class HttpError extends Error {
  constructor(status, retryAfterMs) {
    super(`HTTP ${status}`);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function parseRetryAfter(value) {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function isRetryable(error) {
  if (error instanceof HttpError) return error.status === 429 || error.status >= 500;
  // Erros de rede, timeout, JSON inválido etc.
  return true;
}

/** GET JSON com timeout e novas tentativas (backoff exponencial, respeitando Retry-After). */
async function fetchJsonWithRetry(url, { retries = 5, baseDelayMs = 1000, timeoutMs = 20000, onRetry } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await requestText(url, { headers: { accept: 'application/json' } }, timeoutMs);
      if (!response.ok) {
        throw new HttpError(response.status, parseRetryAfter(response.headers.get('retry-after')));
      }
      return JSON.parse(response.body);
    } catch (error) {
      lastError = error;
      if (attempt === retries || !isRetryable(error)) break;
      const backoff = baseDelayMs * 2 ** attempt;
      const delay = Math.max(backoff, error.retryAfterMs ?? 0);
      onRetry?.({ attempt: attempt + 1, retries, delay, error, url });
      await sleep(delay);
    }
  }
  throw lastError;
}

/**
 * Itera sobre todas as páginas da API até `hasNextPage` ser falso.
 * Gera objetos `{ items, meta }` por página.
 */
export async function* fetchExercisePages({ pageSize = PAGE_SIZE, requestDelayMs = 250, onRetry } = {}) {
  let cursor;
  const seenCursors = new Set();
  while (true) {
    const params = new URLSearchParams({ limit: String(pageSize) });
    if (cursor) params.set('after', cursor);
    const body = await fetchJsonWithRetry(`${BASE_URL}?${params}`, { onRetry });

    if (!body?.success || !Array.isArray(body.data) || !body.meta) {
      throw new Error(`Resposta inesperada da API: ${JSON.stringify(body).slice(0, 200)}`);
    }
    yield { items: body.data, meta: body.meta };

    const next = body.meta.nextCursor;
    if (!body.meta.hasNextPage || !next) return;
    if (seenCursors.has(next)) throw new Error(`Cursor repetido (${next}); abortando para evitar loop infinito.`);
    seenCursors.add(next);
    cursor = next;
    await sleep(requestDelayMs);
  }
}
