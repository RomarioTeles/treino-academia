export const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
export const PASSWORD_MIN_LENGTH = 8;
export const NAME_MAX_LENGTH = 100;
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
export function nameError(name: string): string | undefined {
  if (!name.trim()) return 'Informe o nome.';
  if (name.trim().length > NAME_MAX_LENGTH) return `O nome deve ter até ${NAME_MAX_LENGTH} caracteres.`;
  return undefined;
}
export function emailError(email: string): string | undefined {
  if (!email.trim()) return 'Informe o e-mail.';
  if (!EMAIL.test(email.trim())) return 'Informe um e-mail válido.';
  return undefined;
}
export function passwordError(password: string): string | undefined {
  if (password.length < PASSWORD_MIN_LENGTH) return `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  return undefined;
}
