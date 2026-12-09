import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { WorkoutContent } from '../components/WorkoutContent';
import { useAuth } from '../context/authContext';
import { useActiveSession } from '../hooks/useActiveSession';
import { useLastSessions } from '../hooks/useLastSessions';
import { isLegacySession } from '../models/session';
import type { Workout } from '../models/workout';
import { cancelLegacySession, startSession } from '../services/sessionService';
import { listWorkoutPersonals, loadErrorMessage, watchWorkout } from '../services/workoutService';

/** Detalhes da ficha disponibilizada (somente leitura); cada divisão tem o próprio "Iniciar treino". */
export function WorkoutViewPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  /** `undefined` = carregando; `null` = inexistente ou não disponível. */
  const [workout, setWorkout] = useState<Workout | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [personalName, setPersonalName] = useState('');
  const { session: activeSession, error: activeError } = useActiveSession(profile?.id);
  const [starting, setStarting] = useState<number | null>(null);
  const [startError, setStartError] = useState('');
  const [canceling, setCanceling] = useState(false);
  const { last: lastSession } = useLastSessions(workout?.studentId);

  useEffect(() => watchWorkout(id, (w) => {
    setWorkout(w);
    setError('');
  }, (e) => setError(`Erro ao carregar a ficha: ${loadErrorMessage(e)}`)), [id]);

  const personalId = workout?.personalId ?? '';
  useEffect(() => {
    if (!personalId) return;
    listWorkoutPersonals().then((m) => setPersonalName(m.get(personalId) ?? '')).catch(() => setPersonalName(''));
  }, [personalId]);

  const start = async (divisionIndex: number) => {
    if (!profile || !workout) return;
    setStarting(divisionIndex);
    setStartError('');
    try {
      const sessionId = await startSession(profile.id, workout, divisionIndex);
      navigate(`/sessao/${sessionId}`);
    } catch (e) {
      setStartError(`Não foi possível iniciar o treino: ${loadErrorMessage(e)} A ficha pode ter sido alterada pelo personal; tente novamente.`);
      setStarting(null);
    }
  };

  const cancelLegacy = async (sessionid: any) => {
    setCanceling(true);
    try {
      await cancelLegacySession(sessionid);
      navigate('/treinos/' + id);
    } catch (e) {
      console.log(e)
      setError(`Não foi possível encerrar a sessão: ${loadErrorMessage(e)}`);
      setCanceling(false);
    }
  };


  if (error) return <><Alert variant="danger">{error}</Alert></>;
  if (workout === undefined) return <div className="text-center my-5"><Spinner /></div>;
  if (workout === null) {
    return <><Alert variant="warning">Esta ficha não está disponível.</Alert></>;
  }

  /** Divisão desta ficha em andamento (localizada pelo nome, que é único na ficha). */
  const inProgressIndex = activeSession && !isLegacySession(activeSession) && activeSession.workoutId === workout.id
    ? workout.divisions.findIndex((d) => d.name === activeSession.divisionName)
    : -1;

  const divisionAction = (index: number) => {
    const division = workout.divisions[index];
    if (activeSession === undefined) return <div className="text-center my-3"><Spinner size="sm" /></div>;
    if (activeSession) {
      return (
        <Alert variant="warning" className="my-3 d-flex flex-wrap align-items-center justify-content-center gap-2">
          <span>
            Você já tem um treino em andamento
            {!isLegacySession(activeSession) && <> (divisão {activeSession.divisionName})</>}. Conclua-o antes de iniciar outro.
          </span>
          <Button size='sm' variant='dark' onClick={() => cancelLegacy(activeSession.id)}>{canceling && <Spinner size="sm" className="me-2" />}Encerrar treino</Button>
          <Link className="btn btn-sm btn-warning" to={`/sessao/${activeSession.id}`}>Continuar treinando</Link>
        </Alert>
      );
    }
    return (
      <div className="d-grid my-3">
        <Button variant='warning' size="lg" onClick={() => void start(index)} disabled={starting !== null || division.exercises.length === 0}>
          {starting === index && <Spinner size="sm" className="me-2" />}Iniciar treino {division.name}
        </Button>
      </div>
    );
  };

  return (
    <>
      <Card>
        <Card.Body>
          <h1 className="h4 mb-1">{workout.name}</h1>
          {personalName && <div className="small text-muted">Personal: {personalName}</div>}
          {workout.description && <p className="mt-2 mb-3" style={{ whiteSpace: 'pre-line' }}>{workout.description}</p>}
          {lastSession && <div className="small text-muted">Último treino: <Badge bg='dark'>{lastSession.divisionName}</Badge> em {new Date(lastSession.startedAt!).toLocaleString('pt-BR')}</div>}
          {activeError ? <Alert variant="danger" className="mt-3">Erro ao verificar treino em andamento: {loadErrorMessage(activeError)}</Alert> : null}
          {startError && <Alert variant="danger" className="mt-3">{startError}</Alert>}
          {workout.divisions.length > 1 && <p className="small text-muted mb-0">Escolha a divisão que deseja executar.</p>}
        </Card.Body>
      </Card>
      <h2 className="h5 my-2">Divisões:</h2>
      <WorkoutContent workout={workout} divisionAction={divisionAction} lastSession={lastSession}
        inProgressIndex={inProgressIndex >= 0 ? inProgressIndex : undefined} />
      <div className="d-flex gap-2 justify-content-end mt-3">
        <Button variant='outline-secondary' size='lg'
          onClick={() => navigate(-1)}>
          Voltar
        </Button>
      </div>
    </>
  );
}
