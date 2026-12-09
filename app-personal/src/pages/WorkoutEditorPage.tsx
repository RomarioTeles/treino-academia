import { faArrowDown, faArrowUp, faCloudUpload, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, ListGroup, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { GifPreview } from '../components/GifPreview';
import { useAuth } from '../context/authContext';
import { type BodyPart, type CatalogExercise, type Muscle } from '../models/exercise';
import type { Student } from '../models/student';
import {
  DIVISION_NAME_MAX, DIVISIONS_MAX,
  exerciseCount,
  LOAD_MAX, NOTES_MAX, REPS_MAX, WORKOUT_DESCRIPTION_MAX, WORKOUT_NAME_MAX,
  WORKOUT_STATUS, type WorkoutInput, type WorkoutStatus,
} from '../models/workout';
import { getExercisesByIds, listBodyParts, listMuscles, muscleLabels } from '../services/exerciseCatalogService';
import { functionErrorMessage, listMyStudents } from '../services/studentService';
import { createWorkout, firestoreErrorMessage, getWorkout, updateWorkout } from '../services/workoutService';

const SETS_MAX = 99;
const REST_MAX = 3600;

/** Valores do formulário (números como texto enquanto são digitados); `key` é só para a renderização. */
interface ExerciseForm {
  key: number;
  exerciseId: string;
  sets: string;
  reps: string;
  load: string;
  restSeconds: string;
  notes: string;
  supersetExerciseId?: string | null | undefined;
}

type EditableField = 'sets' | 'reps' | 'load' | 'restSeconds' | 'notes';

interface DivisionForm {
  key: number;
  name: string;
  exercises: ExerciseForm[];
}

interface WorkoutForm {
  studentId: string;
  name: string;
  description: string;
  status: WorkoutStatus;
  divisions: DivisionForm[];
}

type Errors = Record<string, string>;

let nextKey = 1;
const newKey = () => nextKey++;

function nextDivisionName(divisions: DivisionForm[]): string {
  const used = new Set(divisions.map((d) => d.name.trim().toUpperCase()));
  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    if (!used.has(letter)) return letter;
  }
  return '';
}

function isInt(value: string, min: number, max: number): boolean {
  if (!/^\d+$/.test(value.trim())) return false;
  const n = Number(value);
  return n >= min && n <= max;
}

function validate(form: WorkoutForm, students: Student[]): Errors {
  const errors: Errors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Informe o nome da ficha.';
  else if (name.length > WORKOUT_NAME_MAX) errors.name = `O nome deve ter até ${WORKOUT_NAME_MAX} caracteres.`;
  if (form.description.trim().length > WORKOUT_DESCRIPTION_MAX) {
    errors.description = `A descrição deve ter até ${WORKOUT_DESCRIPTION_MAX} caracteres.`;
  }
  if (!form.studentId) errors.studentId = 'Selecione o aluno.';
  else if (!students.some((s) => s.id === form.studentId)) errors.studentId = 'Selecione um aluno ativo vinculado a você.';
  if (form.divisions.length === 0) errors.divisions = 'Inclua pelo menos uma divisão.';
  const names = form.divisions.map((d) => d.name.trim().toUpperCase());
  form.divisions.forEach((division, i) => {
    const dn = division.name.trim();
    if (!dn) errors[`d${division.key}`] = 'Informe o nome da divisão.';
    else if (dn.length > DIVISION_NAME_MAX) errors[`d${division.key}`] = `Até ${DIVISION_NAME_MAX} caracteres.`;
    else if (names.indexOf(names[i]) !== i) errors[`d${division.key}`] = 'Já existe uma divisão com este nome.';
    division.exercises.forEach((e) => {
      const k = `e${e.key}`;
      if (!isInt(e.sets, 1, SETS_MAX)) errors[`${k}.sets`] = `1 a ${SETS_MAX}.`;
      if (!e.reps.trim()) errors[`${k}.reps`] = 'Obrigatório.';
      else if (e.reps.trim().length > REPS_MAX) errors[`${k}.reps`] = `Até ${REPS_MAX} caracteres.`;
      if (e.load.trim().length > LOAD_MAX) errors[`${k}.load`] = `Até ${LOAD_MAX} caracteres.`;
      if (!isInt(e.restSeconds, 0, REST_MAX)) errors[`${k}.restSeconds`] = `0 a ${REST_MAX} s.`;
      if (e.notes.trim().length > NOTES_MAX) errors[`${k}.notes`] = `Até ${NOTES_MAX} caracteres.`;
    });
  });
  if (form.status === 'PUBLISHED' && exerciseCount(form) === 0) {
    errors.status = 'Adicione exercícios antes de disponibilizar a ficha.';
  }
  return errors;
}

function toInput(form: WorkoutForm): WorkoutInput {
  return {
    studentId: form.studentId,
    name: form.name,
    description: form.description,
    status: form.status,
    divisions: form.divisions.map((d) => ({
      name: d.name,
      exercises: d.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: Number(e.sets),
        reps: e.reps,
        load: e.load,
        restSeconds: Number(e.restSeconds),
        notes: e.notes,
        supersetExerciseId: e.supersetExerciseId ?? ""
      })),
    })),
  };
}

function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

/** Criação (`/treinos/nova`) e edição (`/treinos/:id`) de fichas. */
export function WorkoutEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [form, setForm] = useState<WorkoutForm>({
    studentId: '', name: '', description: '', status: 'DRAFT',
    divisions: [{ key: newKey(), name: 'A', exercises: [] }, { key: newKey(), name: 'B', exercises: [] }, { key: newKey(), name: 'C', exercises: [] }],
  });
  const [students, setStudents] = useState<Student[]>([]);
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [bodyParts, setBodyParts] = useState<BodyPart[]>([]);
  const [catalog, setCatalog] = useState<Map<string, CatalogExercise>>(new Map());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'danger'; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const loadedId = useRef<string | undefined>(undefined);
  const [supersetExerciseId, setSupersetExerciseId] = useState<string | null>(null);

  useEffect(() => {
    // Após criar, a URL muda para /treinos/:id: o formulário já está atualizado.
    if (loadedId.current !== undefined && loadedId.current === id) return;
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [loadedStudents, loadedMuscles, loadedBodyParts, workout] = await Promise.all([
          listMyStudents().catch((e) => { throw new Error(`Erro ao carregar alunos: ${functionErrorMessage(e)}`); }),
          listMuscles(),
          listBodyParts(),
          id ? getWorkout(id) : Promise.resolve(null),
        ]);
        if (!active) return;
        setStudents(loadedStudents.filter((s) => s.active && s.linkActive));
        setMuscles(loadedMuscles);
        setBodyParts(loadedBodyParts);
        if (id) {
          if (!workout) throw new Error('Ficha não encontrada.');
          const ids = workout.divisions.flatMap((d) => d.exercises.map((e) => e.exerciseId));
          setCatalog(await getExercisesByIds(ids));
          if (!active) return;
          setForm({
            studentId: workout.studentId,
            name: workout.name,
            description: workout.description,
            status: workout.status,
            divisions: workout.divisions.map((d) => ({
              key: newKey(),
              name: d.name,
              exercises: d.exercises.map((e) => ({
                key: newKey(),
                exerciseId: e.exerciseId,
                sets: String(e.sets),
                reps: e.reps,
                load: e.load ?? '',
                restSeconds: String(e.restSeconds),
                notes: e.notes ?? '',
                supersetExerciseId: e.supersetExerciseId ?? ''
              })),
            })),
          });
        }
        loadedId.current = id;
      } catch (e) {
        if (active) setLoadError(e instanceof Error && !('code' in e) ? e.message : firestoreErrorMessage(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  const setDivisions = (update: (divisions: DivisionForm[]) => DivisionForm[]) =>
    setForm((f) => ({ ...f, divisions: update(f.divisions) }));

  const updateDivision = (key: number, patch: Partial<DivisionForm>) =>
    setDivisions((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  const updateExercise = (divisionKey: number, exerciseKey: number, patch: Partial<ExerciseForm>) =>
    setDivisions((ds) => ds.map((d) => (d.key !== divisionKey ? d : {
      ...d, exercises: d.exercises.map((e) => (e.key === exerciseKey ? { ...e, ...patch } : e)),
    })));

  const addExercise = (exercise: CatalogExercise) => {
    if (pickerFor === null) return;

    setCatalog((c) => new Map(c).set(exercise.id, exercise));

    setDivisions((ds) => ds.map((d) => {
      if (d.key !== pickerFor || d.exercises.some((e) => e.exerciseId === exercise.id)) {
        return d;
      }

      const key = newKey();

      const newExercise: ExerciseForm = {
        key,
        exerciseId: exercise.id,
        sets: '3',
        reps: '12',
        load: '',
        restSeconds: '60',
        notes: '',
        supersetExerciseId
      };

      console.log(newExercise)

      if (!supersetExerciseId) {
        return { ...d, exercises: [...d.exercises, newExercise] };
      }

      const groupIndexes = d.exercises
        .map((e, i) => e.supersetExerciseId === supersetExerciseId ? i : -1)
        .filter((i) => i !== -1);

      if (groupIndexes.length === 0) {
        return { ...d, exercises: [...d.exercises, newExercise] };
      }

      const lastIndex = Math.max(...groupIndexes);

      const exercises = [...d.exercises];
      exercises.splice(lastIndex + 1, 0, newExercise);

      return { ...d, exercises };
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validate(form, students);
    setErrors(validation);
    setFeedback(null);
    if (Object.keys(validation).length) {
      setFeedback({ variant: 'danger', message: 'Corrija os campos destacados.' });
      return;
    }
    if (!profile) return;
    setSaving(true);
    try {
      if (id) {
        await updateWorkout(id, toInput(form));
      } else {
        const created = await createWorkout(profile.id, toInput(form));
        loadedId.current = created;
        navigate(`/treinos/${created}`, { replace: true });
      }
      setFeedback({ variant: 'success', message: `Ficha "${form.name.trim()}" salva (${WORKOUT_STATUS[form.status].label.toLowerCase()}).` });
    } catch (e) {
      setFeedback({ variant: 'danger', message: `Erro ao salvar a ficha: ${firestoreErrorMessage(e)}` });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-center my-5"><Spinner /></div>;
  if (loadError) {
    return (
      <Alert variant="danger">
        {loadError}
        <div className="mt-2"><Link className="btn btn-sm btn-outline-danger" to="/treinos">Voltar para as fichas</Link></div>
      </Alert>
    );
  }

  const studentMissing = Boolean(form.studentId) && !students.some((s) => s.id === form.studentId);
  const pickerDivision = form.divisions.find((d) => d.key === pickerFor);

  function getGroupRange(exercises: ExerciseForm[], index: number) {
    const exercise = exercises[index];
    const groupId = exercise.supersetExerciseId;

    let start = index;
    let end = index;

    if (groupId != null) {
      while (
        start > 0 &&
        exercises[start - 1].supersetExerciseId === groupId
      ) {
        start--;
      }

      while (
        end < exercises.length - 1 &&
        exercises[end + 1].supersetExerciseId === groupId
      ) {
        end++;
      }
    }

    return { start, end };
  }

  function moveExerciseGroup(
    exercises: ExerciseForm[],
    index: number,
    direction: -1 | 1
  ) {
    const { start, end } = getGroupRange(exercises, index);

    const currentGroup = exercises.slice(start, end + 1);

    if (direction === -1) {
      if (start === 0) return exercises;

      const previousRange = getGroupRange(exercises, start - 1);
      const previousGroup = exercises.slice(
        previousRange.start,
        previousRange.end + 1
      );

      return [
        ...exercises.slice(0, previousRange.start),
        ...currentGroup,
        ...previousGroup,
        ...exercises.slice(end + 1),
      ];
    }

    if (end === exercises.length - 1) return exercises;

    const nextRange = getGroupRange(exercises, end + 1);
    const nextGroup = exercises.slice(
      nextRange.start,
      nextRange.end + 1
    );

    return [
      ...exercises.slice(0, start),
      ...nextGroup,
      ...currentGroup,
      ...exercises.slice(nextRange.end + 1),
    ];
  }

  return (
    <Form noValidate onSubmit={submit}>
      <div className="d-flex justify-content-start align-items-center mb-3">
        <h1 className="h4 mb-0">{id ? 'Editar ficha' : 'Nova ficha'}</h1>
      </div>
      {feedback && (
        <Alert variant={feedback.variant} dismissible onClose={() => setFeedback(null)}>{feedback.message}</Alert>
      )}

      <Card className="mb-3">
        <Card.Body>
          <Row className="g-3">
            <Col md={6}>
              <Form.Group controlId="workout-name">
                <Form.Label>Nome da ficha</Form.Label>
                <Form.Control value={form.name} maxLength={WORKOUT_NAME_MAX} isInvalid={Boolean(errors.name)} disabled={saving}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="workout-student">
                <Form.Label>Aluno</Form.Label>
                <Form.Select value={form.studentId} isInvalid={Boolean(errors.studentId)} disabled={saving}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                  <option value="">Selecione…</option>
                  {studentMissing && <option value={form.studentId} disabled>Aluno não vinculado</option>}
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
                </Form.Select>
                <Form.Control.Feedback type="invalid">{errors.studentId}</Form.Control.Feedback>
                {students.length === 0 && <Form.Text>Nenhum aluno ativo vinculado. Cadastre alunos na área Alunos.</Form.Text>}
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group controlId="workout-description">
                <Form.Label>Descrição <span className="text-muted">(opcional)</span></Form.Label>
                <Form.Control as="textarea" rows={2} value={form.description} maxLength={WORKOUT_DESCRIPTION_MAX}
                  isInvalid={Boolean(errors.description)} disabled={saving}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
                <Form.Control.Feedback type="invalid">{errors.description}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Label className="d-block">Situação</Form.Label>
              {(Object.keys(WORKOUT_STATUS) as WorkoutStatus[]).map((status) => (
                <Form.Check key={status} inline type="radio" id={`status-${status}`} name="workout-status"
                  label={WORKOUT_STATUS[status].label} checked={form.status === status} disabled={saving}
                  isInvalid={Boolean(errors.status)} onChange={() => setForm({ ...form, status })} />
              ))}
              {errors.status && <div className="text-danger small">{errors.status}</div>}
              <Form.Text className="d-block">
                Rascunho: só você vê. Disponível: liberada para o aluno. Suspensa: deixa de estar disponível, sem excluir a ficha.
              </Form.Text>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {errors.divisions && <Alert variant="danger" className="py-2">{errors.divisions}</Alert>}
      {form.divisions.map((division, di) => (
        <Card key={division.key} className="mb-3">
          <Card.Header className="d-flex flex-wrap gap-2 align-items-center">
            <span className="fw-semibold">Divisão</span>
            <div style={{ width: 160 }}>
              <Form.Control size="sm" value={division.name} maxLength={DIVISION_NAME_MAX} aria-label="Nome da divisão"
                isInvalid={Boolean(errors[`d${division.key}`])} disabled={saving}
                onChange={(e) => updateDivision(division.key, { name: e.target.value })} />
              <Form.Control.Feedback type="invalid">{errors[`d${division.key}`]}</Form.Control.Feedback>
            </div>
            <Badge bg="light" text="dark">{division.exercises.length} exercício(s)</Badge>
            <div className="ms-auto d-flex gap-1">
              <Button size={'sm'} variant="outline-secondary" disabled={saving || di === 0} title="Mover divisão para cima"
                onClick={() => setDivisions((ds) => move(ds, di, -1))}><FontAwesomeIcon icon={faArrowUp} /></Button>
              <Button size={'sm'} variant="outline-secondary" disabled={saving || di === form.divisions.length - 1} title="Mover divisão para baixo"
                onClick={() => setDivisions((ds) => move(ds, di, 1))}><FontAwesomeIcon icon={faArrowDown} /></Button>
              <Button size={'sm'} variant="outline-primary" disabled={saving} onClick={() => setPickerFor(division.key)}><FontAwesomeIcon icon={faPlus} /> Exercícios</Button>
              <Button size={'sm'} variant="outline-danger" disabled={saving}
                onClick={() => {
                  setDivisions((ds) => {
                    const updatedDivisions = ds.filter((d) => d.key !== division.key);

                    // Exercícios que continuam sendo utilizados nas outras divisões
                    const usedExerciseIds = new Set(
                      updatedDivisions.flatMap((d) =>
                        d.exercises.map((e) => e.exerciseId)
                      )
                    );

                    setCatalog((c) => {
                      const updated = new Map(c);

                      // Remove do catálogo somente os exercícios que não são mais utilizados
                      division.exercises.forEach((e) => {
                        if (!usedExerciseIds.has(e.exerciseId)) {
                          updated.delete(e.exerciseId);
                        }
                      });

                      return updated;
                    });

                    return updatedDivisions;
                  });
                }}><FontAwesomeIcon icon={faTrash} /> Remover divisão</Button>
            </div>
          </Card.Header>
          <ListGroup variant="flush">
            {division.exercises.length === 0 && (
              <ListGroup.Item className="text-muted text-center py-3">Nenhum exercício nesta divisão.</ListGroup.Item>
            )}
            {division.exercises.map((item, ei) => {
              const exercise = catalog.get(item.exerciseId);
              const k = `e${item.key}`;

              const isSuperset = !!item.supersetExerciseId;

              const previous = division.exercises[ei - 1];
              //const next = division.exercises[ei + 1];

              const isFirstSuperset =
                isSuperset && previous?.supersetExerciseId !== item.supersetExerciseId;

              /*const isLastSuperset =
                isSuperset && next?.supersetExerciseId !== item.supersetExerciseId;*/


              const field = (name: EditableField) => ({
                value: item[name],
                isInvalid: Boolean(errors[`${k}.${name}`]),
                disabled: saving,
                onChange: (e: { target: { value: string } }) =>
                  updateExercise(division.key, item.key, { [name]: e.target.value } as Partial<ExerciseForm>),
              });

              const { start, end } = getGroupRange(division.exercises, ei);

              return (
                <ListGroup.Item
                  key={item.key}
                  className={`${isSuperset ? 'border-3 border-top-0 border-bottom-0 border-end-0 border-warning bg-warning-subtle' : ''}`}
                >
                  <div className="d-flex gap-3 align-items-start">
                    <div className="flex-grow-1">
                      {isFirstSuperset && (
                        <div className="mb-2 d-flex align-items-center gap-2">
                          <Badge bg="warning">SUPER SÉRIE</Badge>
                          <small className="text-muted">
                            {division.exercises.filter(
                              e => e.supersetExerciseId === item.supersetExerciseId
                            ).length} exercícios
                          </small>
                        </div>
                      )}
                      <Row>
                        <Col xs={2}><span className="text-muted fw-semibold pt-1">{ei + 1}.</span></Col>
                        <Col xs={10} className='d-flex justify-content-end align-items-baseline gap-2'>
                          {(!isSuperset || isFirstSuperset) &&
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              disabled={saving || start === 0}
                              title="Mover para cima"
                              onClick={() =>
                                updateDivision(division.key, {
                                  exercises: moveExerciseGroup(division.exercises, ei, -1),
                                })
                              }
                            >
                              <FontAwesomeIcon icon={faArrowUp} />
                            </Button>
                          }

                          {(!isSuperset || isFirstSuperset) &&
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              disabled={saving || end === division.exercises.length - 1}
                              title="Mover para baixo"
                              onClick={() =>
                                updateDivision(division.key, {
                                  exercises: moveExerciseGroup(division.exercises, ei, 1),
                                })
                              }
                            >
                              <FontAwesomeIcon icon={faArrowDown} />
                            </Button>
                          }
                          {(!isSuperset || isFirstSuperset) &&
                            <Button size={'sm'} variant="outline-primary" disabled={saving} onClick={() => {
                              const groupId = item.supersetExerciseId ?? item.exerciseId;
                              updateExercise(division.key, item.key, {
                                supersetExerciseId: groupId,
                              });
                              setSupersetExerciseId(groupId);
                              setPickerFor(division.key);
                            }}><FontAwesomeIcon icon={faPlus} /> super série</Button>
                          }
                          <Button size='sm' variant="outline-danger" disabled={saving} title="Remover da ficha"
                            onClick={() => {
                              updateDivision(division.key, { exercises: division.exercises.filter((e) => e.key !== item.key) });
                              setCatalog((c) => {
                                const updated = new Map(c);
                                updated.delete(item.exerciseId);
                                return updated;
                              });
                            }}>
                            <FontAwesomeIcon icon={faTrash} />
                          </Button>
                        </Col>
                        <Col xs={3} lg={1} md={2}>
                          <GifPreview url={exercise?.gifUrl ?? ''} alt={exercise?.name ?? item.exerciseId} size={72} />
                        </Col>
                        <Col xs={9}>
                          <div className="fw-semibold">
                            {exercise?.name ?? <span className="text-danger">Exercício não encontrado no catálogo ({item.exerciseId})</span>}
                          </div>
                          <small className="text-muted">{exercise ? muscleLabels(muscles, exercise.primaryMuscles) : '—'}</small>
                        </Col>
                      </Row>
                      <Row className="g-2 mt-1">
                        <Col xs={6} md={2}>
                          <Form.Label className="small mb-0" htmlFor={`${k}-sets`}>Séries</Form.Label>
                          <Form.Control id={`${k}-sets`} size="sm" type="number" min={1} max={SETS_MAX} {...field('sets')} />
                          <Form.Control.Feedback type="invalid">{errors[`${k}.sets`]}</Form.Control.Feedback>
                        </Col>
                        <Col xs={6} md={2}>
                          <Form.Label className="small mb-0" htmlFor={`${k}-reps`}>Repetições</Form.Label>
                          <Form.Control id={`${k}-reps`} size="sm" placeholder="12 ou 8-10" maxLength={REPS_MAX} {...field('reps')} />
                          <Form.Control.Feedback type="invalid">{errors[`${k}.reps`]}</Form.Control.Feedback>
                        </Col>
                        <Col xs={6} md={2}>
                          <Form.Label className="small mb-0" htmlFor={`${k}-load`}>Carga <span className="text-muted">(opc.)</span></Form.Label>
                          <Form.Control id={`${k}-load`} size="sm" placeholder="ex.: 20 kg" maxLength={LOAD_MAX} {...field('load')} />
                          <Form.Control.Feedback type="invalid">{errors[`${k}.load`]}</Form.Control.Feedback>
                        </Col>
                        <Col xs={6} md={2}>
                          <Form.Label className="small mb-0" htmlFor={`${k}-rest`}>Descanso (s)</Form.Label>
                          <Form.Control id={`${k}-rest`} size="sm" type="number" min={0} max={REST_MAX} {...field('restSeconds')} />
                          <Form.Control.Feedback type="invalid">{errors[`${k}.restSeconds`]}</Form.Control.Feedback>
                        </Col>
                        <Col xs={12} md={4}>
                          <Form.Label className="small mb-0" htmlFor={`${k}-notes`}>Observações <span className="text-muted">(opc.)</span></Form.Label>
                          <Form.Control id={`${k}-notes`} size="sm" maxLength={NOTES_MAX} {...field('notes')} />
                          <Form.Control.Feedback type="invalid">{errors[`${k}.notes`]}</Form.Control.Feedback>
                        </Col>
                      </Row>
                    </div>
                  </div>
                </ListGroup.Item>
              );
            })}
          </ListGroup>
        </Card>
      ))}

      <div className="d-flex flex-wrap gap-2 justify-content-between mb-4">
        <Button variant="outline-secondary" disabled={saving || form.divisions.length >= DIVISIONS_MAX}
          onClick={() => setDivisions((ds) => [...ds, { key: newKey(), name: nextDivisionName(ds), exercises: [] }])}>
          <FontAwesomeIcon icon={faPlus} /> Divisão
        </Button>
        <Button type="submit" variant='warning' disabled={saving}>
          {saving ? <Spinner size="sm" className="me-2" /> : <FontAwesomeIcon icon={faCloudUpload} />} Salvar ficha
        </Button>
      </div>

      <ExercisePickerModal show={pickerFor !== null} divisionName={pickerDivision?.name ?? ''} muscles={muscles} values={[...catalog.values()]}
        onClose={() => { setPickerFor(null); setSupersetExerciseId(null) }} onAdd={addExercise} bodyParts={bodyParts} />

    </Form>
  );
}
