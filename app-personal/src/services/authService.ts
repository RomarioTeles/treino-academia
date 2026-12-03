import {
  type User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { isPreRegistered } from './profileService';
export type { User };
export class NotAuthorizedError extends Error {
  constructor() {
    super('E-mail não autorizado.');
    this.name = 'NotAuthorizedError';
  }
}
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
export function watchAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}
export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
}
export function logout(): Promise<void> {
  return signOut(auth);
}
export function resetPassword(email: string): Promise<void> {
  return sendPasswordResetEmail(auth, normalizeEmail(email));
}
/**
 * Cadastro: só cria a conta se houver pré-cadastro ativo de personal para o e-mail, depois envia o
 * e-mail de verificação. A associação ao documento de `users` acontece após a verificação.
 */
export async function register(name: string, email: string, password: string): Promise<void> {
  const normalized = normalizeEmail(email);
  if (!(await isPreRegistered(normalized))) throw new NotAuthorizedError();
  const { user } = await createUserWithEmailAndPassword(auth, normalized, password);
  await updateProfile(user, { displayName: name.trim() }).catch(() => undefined);
  await sendEmailVerification(user);
}
export function resendVerification(user: User): Promise<void> {
  return sendEmailVerification(user);
}
/** Mensagens em português para os erros mais comuns do Firebase Auth. */
export function authErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: string }).code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos.';
    case 'auth/invalid-email':
      return 'E-mail inválido.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta com este e-mail. Entre ou redefina a senha.';
    case 'auth/weak-password':
      return 'Senha fraca. Use pelo menos 8 caracteres.';
    case 'auth/user-disabled':
      return 'Usuário desativado.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    case 'auth/network-request-failed':
      return 'Falha de rede. Verifique a conexão.';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail e senha não está ativado no Firebase (Authentication → Método de login).';
    case 'auth/missing-email':
      return 'Informe o e-mail.';
    default:
      return error instanceof Error ? error.message : String(error);
  }
}
