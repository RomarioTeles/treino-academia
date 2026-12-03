import { requestText } from '../http.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Requisição com timeout rígido e novas tentativas para erros transitórios (5xx, rede, timeout).
 * HTTP 429 é devolvido ao chamador (tratado como cota esgotada).
 * @returns {Promise<{ status: number, ok: boolean, headers: Headers, body: string }>}
 */
export async function fetchWithRetry(url, init = {}, { retries = 3, baseDelayMs = 1000, timeoutMs = 15000 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await requestText(url, init, timeoutMs);
      if (response.status >= 500 && attempt < retries) {
        await sleep(baseDelayMs * 2 ** attempt);
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
  throw lastError ?? new Error('Falha de rede');
}
