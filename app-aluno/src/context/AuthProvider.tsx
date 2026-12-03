import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../config/firebase';
import { type User, watchAuth } from '../services/authService';
import { acceptInvite, findProfile, isInviteRefused, pendingToken } from '../services/inviteService';
import { errorMessage } from '../utils/validation';
import { AuthContext, type AuthContextValue, type AuthState } from './authContext';
/**
 * Sessão: Firebase Auth + cadastro de `users` associado ao UID. Com o e-mail verificado e sem cadastro
 * associado, consome o convite guardado (se houver) pela Cloud Function `acceptStudentInvite`.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null, profile: null, error: '' });
  const run = useRef(0);
  const evaluate = useCallback(async (user: User | null) => {
    const id = ++run.current;
    const set = (next: Partial<AuthState> & Pick<AuthState, 'status'>) => {
      if (id === run.current) setState({ user, profile: null, error: '', ...next });
    };
    if (!user) return set({ status: 'signed-out' });
    if (!user.emailVerified) return set({ status: 'unverified' });
    set({ status: 'loading' });
    try {
      let profile = await findProfile(user.uid);
      const token = pendingToken.get();
      if (!profile && token) {
        try {
          await acceptInvite(token);
          pendingToken.clear();
        } catch (error) {
          if (isInviteRefused(error)) {
            pendingToken.clear();
            return set({ status: 'unlinked', error: errorMessage(error) });
          }
          throw error;
        }
        profile = await findProfile(user.uid);
      }
      if (!profile || !profile.roles.includes('STUDENT')) return set({ status: 'unlinked' });
      if (token) pendingToken.clear();
      set({ status: 'ready', profile });
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
    }
  }, []);
  useEffect(() => watchAuth((user) => void evaluate(user)), [evaluate]);
  const refresh = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    await current.reload();
    await current.getIdToken(true); // o token precisa refletir email_verified para a Cloud Function
    await evaluate(auth.currentUser);
  }, [evaluate]);
  const value = useMemo<AuthContextValue>(() => ({ ...state, refresh }), [state, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
