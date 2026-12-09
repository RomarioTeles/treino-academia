import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Alert, Button, Col, Form, ListGroup, Modal, Row, Spinner } from 'react-bootstrap';
import type { BodyPart, CatalogExercise, Muscle } from '../models/exercise';
import {
  type ExerciseCursor, type ExerciseSearch, muscleLabels, searchExercises,
} from '../services/exerciseCatalogService';
import { firestoreErrorMessage } from '../services/workoutService';
import { GifPreview } from './GifPreview';

const PAGE_SIZE = 20;

interface Props {
  show: boolean;
  /** Nome da divisão que recebe os exercícios. */
  divisionName: string;
  muscles: Muscle[];
  bodyParts: BodyPart[];
  onClose: () => void;
  onAdd: (exercise: CatalogExercise) => void;
  values: CatalogExercise[];
}

/** Pesquisa no catálogo `exercises` por nome (prefixo) e grupo muscular; permite adicionar vários seguidos. */
export function ExercisePickerModal({ show, divisionName, muscles, bodyParts, onClose, onAdd, values = [] }: Props) {
  const [form, setForm] = useState<ExerciseSearch>({ search: '', muscle: '', bodyPart: ''});
  const [filters, setFilters] = useState<ExerciseSearch>({ search: '', muscle: '', bodyPart: '' });
  const [items, setItems] = useState<CatalogExercise[]>([]);
  const [last, setLast] = useState<ExerciseCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState<string[]>([]);

  const load = useCallback(async (current: ExerciseSearch, after: ExerciseCursor | null) => {
    setLoading(true);
    setError('');
    try {
      const page = await searchExercises(current, PAGE_SIZE, after);
      setItems((prev) => (after ? [...prev, ...page.items] : page.items));
      setLast(page.last);
      setHasMore(page.hasMore);
    } catch (e) {
      setError(`Erro ao pesquisar exercícios: ${firestoreErrorMessage(e)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (show) void load(filters, null);
  }, [show, filters, load]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFilters({ ...form });
  };

  const add = (exercise: CatalogExercise) => {
    onAdd(exercise);
    setAdded((prev) => [...prev, exercise.id]);
  };

  const close = () => {
    setAdded([]);
    onClose();
  };

  return (
    <Modal show={show} onHide={close} size="lg" scrollable>
      <Modal.Header closeButton>
        <Modal.Title>Adicionar exercícios · Divisão {divisionName}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form onSubmit={submit} className="mb-3">
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Form.Label htmlFor="exercise-search">Nome</Form.Label>
              <Form.Control id="exercise-search" placeholder="Começo do nome, ex.: Supino" value={form.search}
                onChange={(e) => setForm({ ...form, search: e.target.value })} />
            </Col>
            <Col md={3}>
              <Form.Label htmlFor="exercise-bodyparts">Parte do corpo</Form.Label>
              <Form.Select disabled={!!form.muscle} id="exercise-bodyparts" value={form.bodyPart}
                onChange={(e) => setForm({ ...form, bodyPart: e.target.value })}>
                <option value="">Todos</option>
                {bodyParts.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label htmlFor="exercise-muscle">Grupo muscular</Form.Label>
              <Form.Select disabled={!!form.bodyPart} id="exercise-muscle" value={form.muscle}
                onChange={(e) => setForm({ ...form, muscle: e.target.value })}>
                <option value="">Todos</option>
                {muscles.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Form.Select>
            </Col>
            <Col md={2} className="d-grid">
              <Button type="submit" disabled={loading}>Buscar</Button>
            </Col>
          </Row>
        </Form>

        {error && <Alert variant="danger" className="py-2">{error}</Alert>}
        <ListGroup>
          {items
          .map((exercise) => {
            const count = added.filter((id) => id === exercise.id).length + values.filter(({id}) => id === exercise.id).length;
            return (
              <ListGroup.Item key={exercise.id} className="d-flex align-items-center gap-3">
                <GifPreview url={exercise.gifUrl} alt={exercise.name} size={64} />
                <div className="flex-grow-1">
                  <div className="fw-semibold">{exercise.name}</div>
                  <small className="text-muted">{muscleLabels(muscles, exercise.primaryMuscles)}</small>
                </div>
                <Button size="sm" disabled={!!count} variant={count ? 'outline-success' : 'outline-primary'} onClick={() => add(exercise)}>
                  {count ? `Adicionado` : 'Adicionar'}
                </Button>
              </ListGroup.Item>
            );
          })}
        </ListGroup>
        {loading && <div className="text-center my-3"><Spinner /></div>}
        {!loading && items.length === 0 && !error && <p className="text-center text-muted my-4">Nenhum exercício encontrado.</p>}
        {!loading && hasMore && (
          <div className="text-center mt-3">
            <Button variant="outline-secondary" onClick={() => void load(filters, last)}>Carregar mais</Button>
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button onClick={close}>Concluir</Button>
      </Modal.Footer>
    </Modal>
  );
}
