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
export type { User };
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
 * Cria a conta com o e-mail do convite e envia a verificação. A associação ao cadastro em `users`
 * acontece depois, pela Cloud Function `acceptStudentInvite`, com o e-mail já verificado.
 */
export async function registerFromInvite(name: string, email: string, password: string): Promise<void> {
  const { user } = await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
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
      return 'Já existe uma conta com este e-mail. Entre com ela para aceitar o convite.';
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
