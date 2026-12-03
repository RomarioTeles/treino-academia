import type { PersonalProfile } from '../models/personal';
/**
 * Ponto de extensão da assinatura mensal (ainda não implementada). Quando existir, consultar aqui o
 * estado da assinatura (preenchido somente por Cloud Functions/webhook, nunca pelo cliente).
 */
export function hasAppAccess(_profile: PersonalProfile): boolean {
  return true;
}
