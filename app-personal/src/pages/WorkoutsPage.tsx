import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { formatDate } from '../components/InviteModal';
import { useAuth } from '../context/authContext';
import type { Student } from '../models/student';
import { WORKOUT_STATUS, type Workout, type WorkoutStatus, exerciseCount } from '../models/workout';
import { functionErrorMessage, listMyStudents } from '../services/studentService';
import { firestoreErrorMessage, listWorkouts, setWorkoutStatus } from '../services/workoutService';

interface Feedback {
  variant: 'success' | 'danger';
  message: string;
}

export function WorkoutsPage() {
  const { profile } = useAuth();
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [studentFilter, setStudentFilter] = useState('');
  const [search, setSearch] = useState('');
  const [changing, setChanging] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [loadedWorkouts, loadedStudents] = await Promise.all([
        listWorkouts(profile.id),
        listMyStudents().catch((e) => {
          setFeedback({ variant: 'danger', message: `Erro ao carregar alunos: ${functionErrorMessage(e)}` });
          return [] as Student[];
        }),
      ]);
      setWorkouts(loadedWorkouts);
      setStudents(loadedStudents);
    } catch (e) {
      setFeedback({ variant: 'danger', message: `Erro ao carregar fichas: ${firestoreErrorMessage(e)}` });
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Nome do aluno vindo de `users` (via listMyStudents); não é copiado para a ficha. */
  const studentName = (id: string) => students.find((s) => s.id === id)?.name;

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const visible = workouts.filter((w) => (!studentFilter || w.studentId === studentFilter)
    && (!term || w.name.toLocaleLowerCase('pt-BR').includes(term)));
  /** Alunos com fichas, mas sem vínculo ativo (o nome não é mais acessível ao personal). */
  const unlinkedIds = [...new Set(workouts.map((w) => w.studentId))].filter((id) => !studentName(id));

  const changeStatus = async (workout: Workout, status: WorkoutStatus) => {
    if (status === 'PUBLISHED' && exerciseCount(workout) === 0) {
      setFeedback({ variant: 'danger', message: `Adicione exercícios à ficha "${workout.name}" antes de disponibilizá-la.` });
      return;
    }
    setChanging(workout.id);
    try {
      await setWorkoutStatus(workout.id, status);
      setFeedback({
        variant: 'success',
        message: status === 'PUBLISHED' ? `Ficha "${workout.name}" disponibilizada para o aluno.` : `Disponibilização de "${workout.name}" suspensa.`,
      });
      await reload();
    } catch (e) {
      setFeedback({ variant: 'danger', message: `Erro ao alterar a ficha "${workout.name}": ${firestoreErrorMessage(e)}` });
    } finally {
      setChanging(null);
    }
  };

  return (
    <>
      {feedback && (
        <Alert variant={feedback.variant} dismissible onClose={() => setFeedback(null)}>{feedback.message}</Alert>
      )}
      <Card>
        <Card.Body>
          <Row className="g-2 align-items-end mb-3">
            <Col md={4}>
              <Form.Label htmlFor="workout-student">Aluno</Form.Label>
              <Form.Select id="workout-student" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)}>
                <option value="">Todos os alunos</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {unlinkedIds.map((id) => <option key={id} value={id}>Aluno não vinculado ({id.slice(0, 6)}…)</option>)}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label htmlFor="workout-search">Pesquisar</Form.Label>
              <Form.Control id="workout-search" placeholder="Nome da ficha" value={search}
                onChange={(e) => setSearch(e.target.value)} />
            </Col>
            <Col md={4} className="text-md-end">
              <Link className="btn btn-primary" to="/treinos/nova">+ Nova ficha</Link>
            </Col>
          </Row>

          <Table responsive hover className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Ficha</th>
                <th>Aluno</th>
                <th>Divisões</th>
                <th>Exercícios</th>
                <th>Situação</th>
                <th>Atualizada em</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((workout) => {
                const status = WORKOUT_STATUS[workout.status] ?? WORKOUT_STATUS.DRAFT;
                const name = studentName(workout.studentId);
                return (
                  <tr key={workout.id}>
                    <td className="fw-semibold">{workout.name}</td>
                    <td>{name ?? <span className="text-muted">Aluno não vinculado</span>}</td>
                    <td>{workout.divisions.map((d) => d.name).join(', ') || '—'}</td>
                    <td>{exerciseCount(workout)}</td>
                    <td><Badge bg={status.bg} text={workout.status === 'SUSPENDED' ? 'dark' : undefined}>{status.label}</Badge></td>
                    <td>{formatDate(workout.updatedAt)}</td>
                    <td className="text-end text-nowrap">
                      <ButtonGroup size="sm">
                        <Link className="btn btn-outline-primary" to={`/treinos/${workout.id}`}>Editar</Link>
                        {workout.status === 'PUBLISHED' ? (
                          <Button variant="outline-warning" disabled={changing !== null}
                            onClick={() => void changeStatus(workout, 'SUSPENDED')}>
                            {changing === workout.id && <Spinner size="sm" className="me-1" />}Suspender
                          </Button>
                        ) : (
                          <Button variant="outline-success" disabled={changing !== null || !name}
                            title={name ? undefined : 'O aluno não está mais vinculado a você.'}
                            onClick={() => void changeStatus(workout, 'PUBLISHED')}>
                            {changing === workout.id && <Spinner size="sm" className="me-1" />}Disponibilizar
                          </Button>
                        )}
                      </ButtonGroup>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {loading && <div className="text-center my-3"><Spinner /></div>}
          {!loading && visible.length === 0 && <p className="text-center text-muted my-4">Nenhuma ficha encontrada.</p>}
          <small className="text-muted d-block mt-3">{visible.length} de {workouts.length} ficha(s)</small>
        </Card.Body>
      </Card>
    </>
  );
}
