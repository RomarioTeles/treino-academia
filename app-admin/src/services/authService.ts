import {
  type User,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

export type { User };

export function watchAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signIn(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export function logout(): Promise<void> {
  return signOut(auth);
}

export function resetPassword(email: string): Promise<void> {
  return sendPasswordResetEmail(auth, email.trim());
}

/**
 * Administrador = existe `admins/{uid}`. As Security Rules usam a mesma verificação para liberar
 * escrita; esta consulta só decide o que mostrar na tela.
 */
export async function isAdmin(user: User): Promise<boolean> {
  return (await getDoc(doc(db, 'admins', user.uid))).exists();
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
    case 'auth/user-disabled':
      return 'Usuário desativado.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Aguarde alguns minutos ou redefina a senha.';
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
