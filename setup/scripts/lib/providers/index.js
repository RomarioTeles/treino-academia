/**
 * Provedores de tradução de texto livre (nomes e instruções).
 *
 * Contrato de um provedor:
 *   { name: string, translate(text: string): Promise<string> }
 * Para parar o processamento por limite de cota, lance `QuotaExceededError`.
 *
 * Provedores disponíveis (todos gratuitos; nenhum pago):
 *   - mymemory      API pública do MyMemory (cota diária; MYMEMORY_EMAIL amplia a cota)
 *   - libretranslate  Instância LibreTranslate sua (LIBRETRANSLATE_URL, LIBRETRANSLATE_API_KEY opcional)
 *   - none          Não traduz textos livres (somente dicionário de categorias)
 */
import { createMyMemoryProvider } from './mymemory.js';
import { createLibreTranslateProvider } from './libretranslate.js';

export { QuotaExceededError } from './errors.js';

export function createProvider(name, env = process.env) {
  switch (name) {
    case 'mymemory':
      return createMyMemoryProvider({ email: env.MYMEMORY_EMAIL });
    case 'libretranslate':
      return createLibreTranslateProvider({
        url: env.LIBRETRANSLATE_URL,
        apiKey: env.LIBRETRANSLATE_API_KEY,
        target: env.LIBRETRANSLATE_TARGET,
      });
    case 'none':
      return null;
    default:
      throw new Error(`Provedor desconhecido: "${name}". Use mymemory, libretranslate ou none.`);
  }
}
