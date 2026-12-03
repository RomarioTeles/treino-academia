import { useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Spinner, Table } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExercisePrescription } from '../components/ExercisePrescription';
import { RestTimer } from '../components/RestTimer';
import { useCatalog } from '../hooks/useCatalog';
import {
  type ExerciseProgress, type SetProgress, type WorkoutSession, emptyProgress, isLegacySession,
} from '../models/session';
import { cancelLegacySession, saveProgress, watchSession } from '../services/sessionService';
import { loadErrorMessage, watchWorkout } from '../services/workoutService';

const VALUE_MAX = 20;

function formatDateTime(value: number | null): string {
  return value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
}

/** Progresso salvo, completado com séries vazias se faltar algo (mesma posição dos exercícios). */
function initialProgress(session: WorkoutSession): ExerciseProgress[] {
  const base = emptyProgress(session.exercises ?? []);
  return base.map((exercise, i) => ({
    sets: exercise.sets.map((set, j) => ({ ...set, ...(session.progress?.[i]?.sets?.[j] ?? {}) })),
  }));
}

/** Execução de UMA divisão: somente os exercícios copiados para a sessão ao iniciá-la. */
export function SessionPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  /** `undefined` = carregando; `null` = inexistente ou sem acesso. */
  const [session, setSession] = useState<WorkoutSession | null | undefined>(undefined);
  const [workoutName, setWorkoutName] = useState('');
  const [progress, setProgress] = useState<ExerciseProgress[]>([]);
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState<{ status: 'idle' | 'saving' | 'saved' | 'error'; message?: string }>({ status: 'idle' });
  const [canceling, setCanceling] = useState(false);
  /** O progresso local é iniciado uma vez por sessão; depois a tela é a fonte (evita sobrescrever o que está sendo digitado). */
  const initializedFor = useRef('');
  const latest = useRef<ExerciseProgress[]>([]);
  /** Há valores digitados ainda não gravados. */
  const dirty = useRef(false);

  useEffect(() => watchSession(id, (s) => {
    setSession(s);
    if (s && !isLegacySession(s) && initializedFor.current !== s.id) {
      initializedFor.current = s.id;
      const initial = initialProgress(s);
      latest.current = initial;
      setProgress(initial);
    }
  }, (e) => setError(`Erro ao carregar o treino: ${loadErrorMessage(e)}`)), [id]);

  /** Nome da ficha (apenas exibição; a prescrição vem da cópia na sessão). */
  const workoutId = session?.workoutId ?? '';
  useEffect(() => {
    if (!workoutId) return undefined;
    return watchWorkout(workoutId, (w) => setWorkoutName(w?.name ?? ''), () => setWorkoutName(''));
  }, [workoutId]);

  const exercises = session?.exercises ?? [];
  const { catalog, muscles, error: catalogError } = useCatalog(exercises.map((e) => e.exerciseId));

  const persist = async (next: ExerciseProgress[]) => {
    setSaveState({ status: 'saving' });
    try {
      await saveProgress(id, next);
      setSaveState({ status: 'saved' });
    } catch (e) {
      setSaveState({ status: 'error', message: loadErrorMessage(e) });
    }
  };

  const updateSet = (exerciseIndex: number, setIndex: number, patch: Partial<SetProgress>, save: boolean) => {
    const next = latest.current.map((exercise, i) => (i !== exerciseIndex ? exercise : {
      sets: exercise.sets.map((set, j) => (j === setIndex ? { ...set, ...patch } : set)),
    }));
    latest.current = next;
    setProgress(next);
    if (save) {
      dirty.current = false;
      void persist(next);
    } else {
      dirty.current = true;
    }
  };

  /** Marca ou desmarca todas as séries do exercício, preservando repetições e cargas digitadas. */
  const setAllSets = (exerciseIndex: number, done: boolean) => {
    const next = latest.current.map((exercise, i) => (i !== exerciseIndex ? exercise : {
      sets: exercise.sets.map((set) => ({ ...set, done })),
    }));
    latest.current = next;
    setProgress(next);
    dirty.current = false;
    void persist(next);
  };

  const persistTyped = () => {
    if (!dirty.current) return;
    dirty.current = false;
    void persist(latest.current);
  };

  const cancelLegacy = async () => {
    setCanceling(true);
    try {
      await cancelLegacySession(id);
      navigate('/treinos');
    } catch (e) {
      setError(`Não foi possível encerrar a sessão: ${loadErrorMessage(e)}`);
      setCanceling(false);
    }
  };

  const back = <Link className="btn btn-link px-0" to="/treinos">‹ Meus treinos</Link>;

  if (error) return <>{back}<Alert variant="danger">{error}</Alert></>;
  if (session === undefined) return <div className="text-center my-5"><Spinner /></div>;
  if (session === null) return <>{back}<Alert variant="warning">Treino não encontrado.</Alert></>;

  if (isLegacySession(session)) {
    return (
      <>
        {back}
        <Alert variant="warning">
          <p className="mb-2">
            Esta sessão foi iniciada para a ficha inteira, antes da execução por divisão, e não indica qual divisão
            estava sendo executada. Por isso ela não pode ser continuada.
          </p>
          {session.status === 'IN_PROGRESS' ? (
            <>
              <p className="mb-2">Encerre-a para iniciar o treino de uma divisão. O registro é mantido como cancelado.</p>
              <Button variant="warning" onClick={() => void cancelLegacy()} disabled={canceling}>
                {canceling && <Spinner size="sm" className="me-2" />}Encerrar sessão antiga
              </Button>
            </>
          ) : <p className="mb-0">Sessão encerrada.</p>}
        </Alert>
      </>
    );
  }

  if (session.status !== 'IN_PROGRESS') return <>{back}<Alert variant="info">Esta sessão não está mais em andamento.</Alert></>;

  const doneCount = progress.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);
  const totalCount = progress.reduce((t, e) => t + e.sets.length, 0);

  return (
    <>
      {back}
      <Card className="mb-3 border-primary">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div className="small text-muted">Treino em andamento{workoutName && ` · ${workoutName}`}</div>
              <h1 className="h4 mb-1">Divisão {session.divisionName}</h1>
              <div className="small text-muted">Início: {formatDateTime(session.startedAt)}</div>
            </div>
            <Badge bg="success">Em andamento</Badge>
          </div>
          <div className="small mt-2">
            {doneCount} de {totalCount} série(s) concluída(s)
            <span className="text-muted ms-2">
              {saveState.status === 'saving' && 'Salvando…'}
              {saveState.status === 'saved' && 'Progresso salvo'}
            </span>
          </div>
        </Card.Body>
      </Card>

      {saveState.status === 'error' && <Alert variant="danger">Erro ao salvar o progresso: {saveState.message}</Alert>}
      {catalogError && <Alert variant="danger">{catalogError}</Alert>}
      {exercises.length === 0 && <p className="text-muted">Nenhum exercício nesta divisão.</p>}

      {exercises.map((item, ei) => {
        const sets = progress[ei]?.sets ?? [];
        /** Derivado das séries: não há campo próprio de conclusão do exercício. */
        const completed = sets.length > 0 && sets.every((s) => s.done);
        const anyDone = sets.some((s) => s.done);
        return (
        <ExercisePrescription key={`${ei}-${item.exerciseId}`} position={ei + 1} item={item}
          exercise={catalog.get(item.exerciseId)} muscles={muscles} completed={completed}>
          <Table size="sm" className="align-middle mt-3 mb-0">
            <thead>
              <tr className="small text-muted">
                <th style={{ width: '30%' }}>Série</th>
                <th>Repetições feitas</th>
                <th>Carga usada</th>
              </tr>
            </thead>
            <tbody>
              {sets.map((set, si) => (
                <tr key={si} className={set.done ? 'table-success' : undefined}>
                  <td>
                    <Form.Check id={`set-${ei}-${si}`} label={`${si + 1}ª`} checked={set.done}
                      onChange={(e) => updateSet(ei, si, { done: e.target.checked }, true)} />
                  </td>
                  <td>
                    <Form.Control size="sm" inputMode="numeric" maxLength={VALUE_MAX} placeholder={item.reps}
                      aria-label={`Repetições feitas na série ${si + 1}`} value={set.reps}
                      onChange={(e) => updateSet(ei, si, { reps: e.target.value }, false)}
                      onBlur={persistTyped} />
                  </td>
                  <td>
                    <Form.Control size="sm" maxLength={VALUE_MAX} placeholder={item.load?.trim() || 'kg'}
                      aria-label={`Carga usada na série ${si + 1}`} value={set.load}
                      onChange={(e) => updateSet(ei, si, { load: e.target.value }, false)}
                      onBlur={persistTyped} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {sets.length > 0 && (
            <div className="d-flex flex-wrap gap-2 mt-2">
              <Button size="sm" variant="success" disabled={completed} onClick={() => setAllSets(ei, true)}>
                Concluir exercício
              </Button>
              <Button size="sm" variant="outline-secondary" disabled={!anyDone} onClick={() => setAllSets(ei, false)}>
                Desfazer
              </Button>
            </div>
          )}
          <RestTimer seconds={item.restSeconds} />
        </ExercisePrescription>
        );
      })}
    </>
  );
}
