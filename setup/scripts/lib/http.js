/**
 * Requisição HTTP com timeout rígido.
 *
 * `AbortSignal.timeout()` não interrompeu de forma confiável algumas requisições presas no Node 20
 * (observado com a API do MyMemory). Por isso usamos um AbortController com setTimeout explícito
 * e um Promise.race, que cobrem conexão, cabeçalhos e leitura do corpo.
 *
 * @returns {Promise<{ status: number, headers: Headers, ok: boolean, body: string }>}
 */
export async function requestText(url, init = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`Timeout após ${timeoutMs}ms`);
      error.name = 'TimeoutError';
      controller.abort(error);
      reject(error);
    }, timeoutMs);
  });

  const run = (async () => {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await response.text();
    return { status: response.status, ok: response.ok, headers: response.headers, body };
  })();

  try {
    return await Promise.race([run, timeout]);
  } finally {
    clearTimeout(timer);
    run.catch(() => {}); // evita unhandled rejection após o abort
  }
}
