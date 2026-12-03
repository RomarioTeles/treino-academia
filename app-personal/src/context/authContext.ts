import { createContext, useContext } from 'react';
import type { PersonalProfile } from '../models/personal';
import type { User } from '../services/authService';
/**
 * - unverified: logado, e-mail ainda não verificado.
 * - unauthorized: e-mail verificado, mas sem pré-cadastro ativo de personal (ou conta inativa).
 */
export type AuthStatus = 'loading' | 'signed-out' | 'unverified' | 'unauthorized' | 'error' | 'ready';
export interface AuthState {
  status: AuthStatus;
  user: User | null;
  profile: PersonalProfile | null;
  error: string;
}
export interface AuthContextValue extends AuthState {
  /** Recarrega o usuário (e-mail verificado) e reavalia o acesso. */
  refresh: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
}
export const AuthContext = createContext<AuthContextValue | null>(null);
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return value;
}
