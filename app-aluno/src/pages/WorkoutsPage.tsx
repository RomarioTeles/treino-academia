import { faChevronRight, faDumbbell } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import { Alert, Card, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { useActiveSession } from '../hooks/useActiveSession';
import { isLegacySession } from '../models/session';
import { type Workout, exerciseCount } from '../models/workout';
import { listWorkoutPersonals, loadErrorMessage, watchMyWorkouts } from '../services/workoutService';

/** Fichas disponibilizadas ao aluno, atualizadas em tempo real. */
export function WorkoutsPage() {
  const { profile } = useAuth();
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [personals, setPersonals] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState('');
  const { session: activeSession } = useActiveSession(profile?.id);

  useEffect(() => {
    if (!profile) return undefined;
    return watchMyWorkouts(profile.id, (list) => {
      setWorkouts(list);
      setError('');
    }, (e) => setError(`Erro ao carregar seus treinos: ${loadErrorMessage(e)}`));
  }, [profile]);

  /** Recarrega os nomes quando aparece uma ficha de outro personal. */
  const personalKey = [...new Set((workouts ?? []).map((w) => w.personalId))].sort().join(',');
  useEffect(() => {
    if (!personalKey) return;
    listWorkoutPersonals().then(setPersonals).catch(() => setPersonals(new Map()));
  }, [personalKey]);

  if (error) return <Alert variant="danger">{error}</Alert>;
  if (workouts === null) return <div className="text-center my-5"><Spinner /></div>;

  return (
    <>
      <h1 className="h4 mb-3">Meus treinos</h1>
      {activeSession && (
        <Alert variant="info" className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span>
            Você tem um treino em andamento
            {isLegacySession(activeSession) ? ' (sessão antiga, sem divisão)' : `: divisão ${activeSession.divisionName}`}.
          </span>
          <Link className="btn btn-sm btn-primary" to={`/sessao/${activeSession.id}`}>Continuar</Link>
        </Alert>
      )}
      {workouts.length > 0 && <p className="small text-muted">Selecione uma ficha para ver as divisões e iniciar o treino de uma delas.</p>}
      {workouts.length === 0 ? (
        <Card>
          <Card.Body className="text-center text-muted py-5">
            Você ainda não tem treinos disponíveis. Quando seu personal disponibilizar uma ficha, ela aparecerá aqui.
          </Card.Body>
        </Card>
      ) : (
        <div className="list-group">
          {workouts.map((workout) => (
            <Link key={workout.id} to={`/treinos/${workout.id}`} className="list-group-item list-group-item-action py-3">
              <div className="d-flex justify-content-between align-items-center align-items-center gap-2">
                <div className="d-flex align-items-center align-items-center gap-2">
                  <div>
                    <div className="fw-semibold"><FontAwesomeIcon icon={faDumbbell} /> {workout.name}</div>
                    {workout.description && <div className="small mt-1">{workout.description}</div>}
                    <div className="small text-muted mt-1">
                      Personal: {personals.get(workout.personalId) ?? '—'}
                    </div>
                    <div className="small text-muted mt-2">
                      {workout.divisions.length} divisão(ões): {workout.divisions.map((d) => d.name).join(', ') || '—'}
                      {' · '}{exerciseCount(workout)} exercício(s)
                    </div>
                  </div>
                </div>
                <div className='text-end'>
                  <span className="text-primary fs-4" aria-hidden><FontAwesomeIcon icon={faChevronRight} /></span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
