import { createContext, useContext } from 'react';
import type { StudentProfile } from '../models/student';
import type { User } from '../services/authService';
/**
 * - unverified: logado, e-mail ainda não verificado.
 * - unlinked: e-mail verificado, mas a conta não está associada a um cadastro de aluno.
 */
export type AuthStatus = 'loading' | 'signed-out' | 'unverified' | 'unlinked' | 'error' | 'ready';
export interface AuthState {
  status: AuthStatus;
  user: User | null;
  profile: StudentProfile | null;
  /** Motivo de `unlinked` ou `error`. */
  error: string;
}
export interface AuthContextValue extends AuthState {
  /** Recarrega o usuário (e-mail verificado) e reavalia o acesso. */
  refresh: () => Promise<void>;
}
export const AuthContext = createContext<AuthContextValue | null>(null);
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return value;
}
