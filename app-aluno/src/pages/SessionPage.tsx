import { useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import { ExercisePrescription } from '../components/ExercisePrescription';
import { RestTimer } from '../components/RestTimer';
import { useCatalog } from '../hooks/useCatalog';
import {
  type ExerciseProgress, type SetProgress, type WorkoutSession, allSetsDone, emptyProgress, isLegacySession,
} from '../models/session';
import { cancelLegacySession, completeSession, saveProgress, watchSession } from '../services/sessionService';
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

/**
 * Execução de UMA divisão: somente os exercícios copiados para a sessão ao iniciá-la. A sessão é
 * finalizada automaticamente quando todas as séries são marcadas, ou pelo botão "Finalizar treino".
 */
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
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [finishing, setFinishing] = useState(false);
  /** O progresso local é iniciado uma vez por sessão; depois a tela é a fonte (evita sobrescrever o que está sendo digitado). */
  const initializedFor = useRef('');
  const latest = useRef<ExerciseProgress[]>([]);
  /** Há valores digitados ainda não gravados. */
  const dirty = useRef(false);
  /** Evita gravações depois da finalização (a sessão concluída não aceita alterações). */
  const finished = useRef(false);

  const [selectedExercise, setSelectedExercise] = useState<{ item: any; ei: any } | null>(null);

  useEffect(() => watchSession(id, (s) => {
    setSession(s);
    finished.current = Boolean(s && s.status !== 'IN_PROGRESS');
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

  /** Finaliza a sessão gravando o progresso atual. */
  const finish = async () => {
    if (finished.current) return;
    finished.current = true;
    dirty.current = false;
    setFinishing(true);
    setSaveState({ status: 'saving' });
    try {
      await completeSession(id, latest.current);
      setSaveState({ status: 'saved' });
      setConfirmFinish(false);
    } catch (e) {
      finished.current = false;
      setSaveState({ status: 'error', message: loadErrorMessage(e) });
    } finally {
      setFinishing(false);
    }
  };

  /** Grava o progresso; com todas as séries marcadas, finaliza a sessão automaticamente. */
  const persist = async (next: ExerciseProgress[]) => {
    if (finished.current) return;
    if (allSetsDone(next)) {
      await finish();
      return;
    }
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

  /**
   * Função de renderização (chamada como `renderExercise()`), não componente: um componente declarado
   * dentro de SessionPage seria um tipo novo a cada render, e o React remontaria os inputs (perdendo o
   * foco a cada tecla) e o temporizador.
   */
  const renderExercise = () => {
    const { item, ei } = selectedExercise!;
    const sets = progress[ei]?.sets ?? [];
    /** Derivado das séries: não há campo próprio de conclusão do exercício. */
    const completed = sets.length > 0 && sets.every((s) => s.done);
    const exercise = catalog.get(item.exerciseId);

    return (
      <ExercisePrescription key={`${ei}-${item.exerciseId}`} position={ei + 1} item={item}
        exercise={exercise} muscles={muscles} completed={completed} mode="detailed">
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
                  <Form.Check id={`set-${ei}-${si}`} label={`${si + 1}ª`} checked={set.done} disabled={completedSession}
                    onChange={(e) => updateSet(ei, si, { done: e.target.checked }, true)} />
                </td>
                <td>
                  <Form.Control size="sm" type='number' maxLength={VALUE_MAX} placeholder={item.reps}
                    aria-label={`Repetições feitas na série ${si + 1}`} value={set.reps} disabled={completedSession}
                    onChange={(e) => updateSet(ei, si, { reps: e.target.value }, false)}
                    onBlur={persistTyped} />
                </td>
                <td>
                  <Form.Control size="sm" type='number' maxLength={VALUE_MAX} placeholder={item.load?.trim() || 'kg'}
                    aria-label={`Carga usada na série ${si + 1}`} value={set.load} disabled={completedSession}
                    onChange={(e) => updateSet(ei, si, { load: e.target.value }, false)}
                    onBlur={persistTyped} />
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        {!completedSession && <div className='ms-auto border-bottom'><RestTimer seconds={item.restSeconds} /></div>}
        {!completedSession && sets.length > 0 && (
          <div className="d-flex mt-3 justify-content-end gap-2">
            <Button variant="outline-secondary" onClick={() => {
              setAllSets(ei, completed);
              setSelectedExercise(null);
            }}>
              Fechar
            </Button>
            <Button variant="warning" disabled={completed} onClick={() => {
              setAllSets(ei, true);
              setSelectedExercise(null);
            }}>
              Concluir exercício
            </Button>

          </div>
        )}
      </ExercisePrescription>
    );
  }

  if (error) return <><Alert variant="danger">{error}</Alert></>;
  if (session === undefined) return <div className="text-center my-5"><Spinner /></div>;
  if (session === null) return <><Alert variant="warning">Treino não encontrado.</Alert></>;

  if (isLegacySession(session)) {
    return (
      <>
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

  if (session.status !== 'IN_PROGRESS' && session.status !== 'COMPLETED') {
    return <><Alert variant="info">Esta sessão não está mais em andamento.</Alert></>;
  }

  const completedSession = session.status === 'COMPLETED';
  const doneCount = progress.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);
  const totalCount = progress.reduce((t, e) => t + e.sets.length, 0);
  const pendingCount = totalCount - doneCount;

  if (selectedExercise) {
    return (
      <>
        {renderExercise()}
      </>
    )
  }

  const exerciseGroups = exercises.reduce<typeof exercises[]>(
    (groups, exercise) => {
      const lastGroup = groups[groups.length - 1];

      if (
        exercise.supersetExerciseId != null &&
        lastGroup?.[0]?.supersetExerciseId === exercise.supersetExerciseId
      ) {
        lastGroup.push(exercise);
      } else {
        groups.push([exercise]);
      }

      return groups;
    },
    []
  );

  return (
    <>
      <Card className={`mb-3 ${completedSession ? 'border-success' : 'border-warning'}`}>
        <Card.Body>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div className="small text-muted">
                {completedSession ? 'Treino concluído' : 'Treino em andamento'}{workoutName && ` · ${workoutName}`}
              </div>
              <h1 className="h4 mb-1">Divisão {session.divisionName}</h1>
              <div className="small text-muted">
                Início: {formatDateTime(session.startedAt)}
                {completedSession && <> · Fim: {formatDateTime(session.finishedAt)}</>}
              </div>
            </div>
            {completedSession ? <Badge bg="success">Concluído</Badge> : <Badge bg="warning">Em andamento</Badge>}
          </div>
          <div className="small mt-2">
            {doneCount} de {totalCount} série(s) concluída(s)
            <span className="text-muted ms-2">
              {saveState.status === 'saving' && 'Salvando…'}
              {saveState.status === 'saved' && !completedSession && 'Progresso salvo'}
            </span>
          </div>
        </Card.Body>
      </Card>

      {saveState.status === 'error' && <Alert variant="danger">Erro ao salvar: {saveState.message}</Alert>}
      {catalogError && <Alert variant="danger">{catalogError}</Alert>}
      {exercises.length === 0 && <p className="text-muted">Nenhum exercício nesta divisão.</p>}

      {!selectedExercise && exerciseGroups.map((group, gi) => {
        const isSuperset = !!group[0].supersetExerciseId;
        return (
          <div
            key={`${gi}`}
            className={isSuperset ? 'border border-warning rounded p-2 mb-3' : 'mb-3'}
          >
            {isSuperset && (
              <div className="mb-2">
                <Badge bg="warning">SUPER SÉRIE</Badge>
                <small className="text-muted ms-2">
                  {group.length} exercícios
                </small>
              </div>
            )}

            {group.map((item) => {
              // Índice real do exercício na lista completa, não dentro do grupo
              const exerciseIndex = exercises.indexOf(item);

              const sets = progress[exerciseIndex]?.sets ?? [];
              const completed = sets.length > 0 && sets.every((s) => s.done);

              return (
                <ExercisePrescription
                  key={`${exerciseIndex}-${item.exerciseId}`}
                  position={exerciseIndex + 1}
                  item={item}
                  exercise={catalog.get(item.exerciseId)}
                  muscles={muscles}
                  completed={completed}
                  onClick={() => setSelectedExercise({ item, ei: exerciseIndex })}
                  mode="itemlist"
                />
              );
            })}
          </div>
        )
      })}


      {!completedSession && (
        <div className="d-flex gap-2 justify-content-end mt-3">
          <Button variant='outline-secondary' size='lg'
            onClick={() => navigate(-1)}>
            Voltar
          </Button>
          <Button variant='warning' size='lg' disabled={finishing}
            onClick={() => (pendingCount > 0 ? setConfirmFinish(true) : void finish())}>
            {finishing && <Spinner className="me-2" />}Finalizar treino
          </Button>
        </div>
      )}

      <Modal show={confirmFinish} onHide={finishing ? undefined : () => setConfirmFinish(false)} centered>
        <Modal.Header closeButton={!finishing}>
          <Modal.Title>Finalizar treino</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Ainda há {pendingCount} série(s) não marcada(s). Deseja finalizar o treino da divisão {session.divisionName} mesmo assim?
          Depois de finalizado, o treino não pode mais ser alterado.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setConfirmFinish(false)} disabled={finishing}>Continuar treinando</Button>
          <Button variant="warning" onClick={() => void finish()} disabled={finishing}>
            {finishing && <Spinner size="sm" className="me-2" />}Finalizar
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
