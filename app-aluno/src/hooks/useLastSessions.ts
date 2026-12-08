import { useEffect, useState } from 'react';
import type { WorkoutSession } from '../models/session';
import { getLastCompletedSessions } from '../services/sessionService';


export function useLastSessions(
  studentId: string | undefined,
): { sessions: WorkoutSession[] | []; last: WorkoutSession | null | undefined, error: unknown } {
  const [sessions, setSessions] = useState<WorkoutSession[] | []>([]);
  const [last, setLast] = useState<WorkoutSession | undefined | null>(undefined);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    console.log(studentId)
    if (!studentId) {
      setSessions([]);
      setError(null);
      setLast(null)
      return;
    }

    let cancelled = false;

    setSessions([]);
    setError(null);
    setLast(null);
    console.log(1)
    getLastCompletedSessions(studentId, 10)
      .then((sessions) => {
        if (!cancelled) {
          setSessions(sessions);
          setLast(sessions[0]);
        }
      })
      .catch((err) => {
        console.log(err)
        if (!cancelled) {
          setError(err);
          setSessions([]);
          setLast(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [studentId]);
  

  return { sessions, last, error };
}
