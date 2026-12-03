import { useEffect, useState } from 'react';
import type { WorkoutSession } from '../models/session';
import { watchActiveSessionId, watchSession } from '../services/sessionService';

/**
 * Sessão em andamento do aluno: `undefined` enquanto verifica; `null` se não houver (o marcador pode
 * apontar para uma sessão já encerrada).
 */
export function useActiveSession(studentId: string | undefined): { session: WorkoutSession | null | undefined; error: unknown } {
  const [sessionId, setSessionId] = useState<string | null | undefined>(undefined);
  /** Último resultado de `watchSession`, com o ID consultado (evita usar o resultado de outra sessão). */
  const [loaded, setLoaded] = useState<{ id: string; session: WorkoutSession | null } | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!studentId) return undefined;
    return watchActiveSessionId(studentId, setSessionId, setError);
  }, [studentId]);

  useEffect(() => {
    if (!sessionId) return undefined;
    return watchSession(sessionId, (session) => setLoaded({ id: sessionId, session }), setError);
  }, [sessionId]);

  if (sessionId === undefined) return { session: undefined, error };
  if (sessionId === null) return { session: null, error };
  if (!loaded || loaded.id !== sessionId) return { session: undefined, error };
  return { session: loaded.session?.status === 'IN_PROGRESS' ? loaded.session : null, error };
}
