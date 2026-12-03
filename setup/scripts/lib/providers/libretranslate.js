import { fetchWithRetry } from './http.js';
import { QuotaExceededError } from './errors.js';
import { fixOutput, hasLeftoverPlaceholder, prepareSource, restoreTranslation } from './mt-terms.js';

/**
 * Integração com uma instância LibreTranslate.
 *
 * Instância local (gratuita, sem cota), com o modelo de português do Brasil:
 *   docker run -d --name academia-libretranslate -p 5000:5000 \
 *     -v academia-lt-models:/home/libretranslate/.local \
 *     libretranslate/libretranslate --load-only en,pt,pb
 *
 * Variáveis:
 *   LIBRETRANSLATE_URL      padrão http://localhost:5000
 *   LIBRETRANSLATE_API_KEY  opcional (só se a instância exigir)
 *   LIBRETRANSLATE_TARGET   código do idioma de destino (padrão "pt-BR"; "pt" = português europeu)
 *
 * Termos de academia passam por pré/pós-processamento (ver mt-terms.js).
 */
export function createLibreTranslateProvider({ url, apiKey, target } = {}) {
  const baseUrl = (url || 'http://localhost:5000').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/translate`;
  const targetLang = target || 'pt-BR';

  return {
    name: 'libretranslate',
    async translate(text) {
      const payload = { q: prepareSource(text), source: 'en', target: targetLang, format: 'text' };
      if (apiKey) payload.api_key = apiKey;
      // Modelo local: a primeira chamada pode demorar (carregamento do modelo), então o timeout é maior.
      const response = await fetchWithRetry(
        endpoint,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) },
        { retries: 3, timeoutMs: 60000 },
      );
      if (response.status === 429) throw new QuotaExceededError('LibreTranslate: HTTP 429');
      if (!response.ok) throw new Error(`LibreTranslate: HTTP ${response.status} ${response.body.slice(0, 200)}`);
      const body = JSON.parse(response.body);
      if (typeof body?.translatedText !== 'string' || !body.translatedText.trim()) {
        throw new Error('LibreTranslate: resposta sem tradução');
      }
      const result = fixOutput(restoreTranslation(body.translatedText.trim()));
      if (hasLeftoverPlaceholder(result)) {
        throw new Error(`LibreTranslate: marcador não restaurado em "${result}"`);
      }
      return result;
    },
  };
}
