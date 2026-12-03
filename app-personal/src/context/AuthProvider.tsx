import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../config/firebase';
import { type User, watchAuth } from '../services/authService';
import { findProfile, isLinkRefused, linkAccount, updateProfileName } from '../services/profileService';
import { hasAppAccess } from '../services/subscriptionService';
import { errorMessage } from '../utils/validation';
import { AuthContext, type AuthContextValue, type AuthState } from './authContext';
/** Sessão: Firebase Auth + documento de `users` associado ao UID (associado sob demanda após verificar o e-mail). */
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
      if (!profile) {
        try {
          await linkAccount();
        } catch (error) {
          if (isLinkRefused(error)) return set({ status: 'unauthorized' });
          throw error;
        }
        profile = await findProfile(user.uid);
      }
      if (!profile || !profile.active || !profile.roles.includes('PERSONAL') || !hasAppAccess(profile)) {
        return set({ status: 'unauthorized' });
      }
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
    await current.getIdToken(true);
    await evaluate(auth.currentUser);
  }, [evaluate]);
  const updateName = useCallback(async (name: string) => {
    const profile = state.profile;
    if (!profile) return;
    await updateProfileName(profile.id, name);
    setState((s) => (s.profile ? { ...s, profile: { ...s.profile, name } } : s));
  }, [state.profile]);
  const value = useMemo<AuthContextValue>(() => ({ ...state, refresh, updateName }), [state, refresh, updateName]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
