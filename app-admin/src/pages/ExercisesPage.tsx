import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import { ExerciseFormModal } from '../components/ExerciseFormModal';
import { ExerciseTable } from '../components/ExerciseTable';
import { ExerciseViewModal } from '../components/ExerciseViewModal';
import type { Catalogs, Exercise, ExerciseFilters } from '../models/exercise';
import {
  type PageCursor,
  countExercises,
  deleteExercise,
  fetchExercisePage,
} from '../services/exerciseService';
import { errorMessage } from '../utils/labels';

const PAGE_SIZE = 20;

interface Feedback {
  variant: 'success' | 'danger' | 'warning';
  message: string;
}

export function ExercisesPage({ catalogs }: { catalogs: Catalogs }) {
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState<ExerciseFilters>({
    search: '', primaryMuscle: '', needsReview: false, sort: 'asc',
  });

  const [exercises, setExercises] = useState<Exercise[]>([]);
  /** cursors[i] = último documento da página i-1 (cursors[0] = null: primeira página). */
  const cursors = useRef<(PageCursor | null)[]>([null]);
  const requestId = useRef(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [viewing, setViewing] = useState<Exercise | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [deleting, setDeleting] = useState<Exercise | null>(null);

  /** Toda mudança de filtro ou ordenação volta para a primeira página. */
  const changeFilters = useCallback((changes: Partial<ExerciseFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    cursors.current = [null];
    setPage(0);
  }, []);

  // Busca com atraso para não consultar o Firestore a cada tecla.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) changeFilters({ search: searchInput });
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, filters.search, changeFilters]);

  useEffect(() => {
    setTotal(null);
    countExercises(filters).then(setTotal).catch(() => setTotal(null));
  }, [filters, reloadKey]);

  useEffect(() => {
    const request = ++requestId.current;
    setLoading(true);
    fetchExercisePage(filters, PAGE_SIZE, cursors.current[page] ?? null)
      .then((result) => {
        if (request !== requestId.current) return; // resposta de uma consulta antiga
        if (result.items.length === 0 && page > 0) {
          setPage(page - 1); // a página ficou vazia (ex.: após exclusão)
          return;
        }
        setExercises(result.items);
        setHasMore(result.hasMore);
        cursors.current = cursors.current.slice(0, page + 1);
        cursors.current[page + 1] = result.last;
      })
      .catch((error) => {
        if (request !== requestId.current) return;
        setExercises([]);
        setHasMore(false);
        setFeedback({ variant: 'danger', message: `Erro ao carregar exercícios: ${errorMessage(error)}` });
      })
      .finally(() => {
        if (request === requestId.current) setLoading(false);
      });
  }, [filters, page, reloadKey]);

  const refresh = () => setReloadKey((key) => key + 1);

  const openForm = (exercise: Exercise | null) => {
    setViewing(null);
    setEditing(exercise);
    setFormKey((key) => key + 1); // novo formulário a cada abertura
    setFormOpen(true);
  };
  const openCreate = () => openForm(null);
  const openEdit = (exercise: Exercise) => openForm(exercise);

  const handleSaved = (exercise: Exercise, created: boolean) => {
    setFormOpen(false);
    setFeedback({
      variant: 'success',
      message: created ? `Exercício "${exercise.name}" cadastrado.` : `Exercício "${exercise.name}" atualizado.`,
    });
    refresh();
  };

  const handleDelete = async (exercise: Exercise) => {
    try {
      await deleteExercise(exercise.id);
      setFeedback({ variant: 'success', message: `Exercício "${exercise.name}" (${exercise.id}) excluído.` });
      refresh();
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Erro ao excluir "${exercise.name}": ${errorMessage(error)}` });
    } finally {
      setDeleting(null);
    }
  };

  const totalPages = total === null ? null : Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
        {feedback && (
          <Alert variant={feedback.variant} dismissible onClose={() => setFeedback(null)}>
            {feedback.message}
          </Alert>
        )}

        <Card>
          <Card.Body>
            <Row className="g-2 align-items-end mb-3">
              <Col lg={4} md={6}>
                <Form.Label htmlFor="search">Pesquisar por nome</Form.Label>
                <Form.Control id="search" placeholder="Início do nome, ex.: Rosca" value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)} />
              </Col>
              <Col lg={3} md={6}>
                <Form.Label htmlFor="muscle">Músculo principal</Form.Label>
                <Form.Select id="muscle" value={filters.primaryMuscle}
                  onChange={(e) => changeFilters({ primaryMuscle: e.target.value })}>
                  <option value="">Todos</option>
                  {catalogs.muscles.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Form.Select>
              </Col>
              <Col lg={3} md={6}>
                <Form.Check type="switch" id="needs-review" className="mb-2"
                  label="Somente com revisão manual da tradução"
                  checked={filters.needsReview}
                  onChange={(e) => changeFilters({ needsReview: e.target.checked })} />
              </Col>
              <Col lg={2} md={6} className="text-md-end">
                <Button onClick={openCreate}>+ Adicionar exercício</Button>
              </Col>
            </Row>

            <div className="position-relative">
              {loading && (
                <div className="position-absolute top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center bg-white bg-opacity-75" style={{ zIndex: 1 }}>
                  <Spinner />
                </div>
              )}
              <ExerciseTable
                exercises={exercises}
                catalogs={catalogs}
                sort={filters.sort}
                onToggleSort={() => changeFilters({ sort: filters.sort === 'asc' ? 'desc' : 'asc' })}
                onView={setViewing}
                onEdit={openEdit}
                onDelete={setDeleting}
              />
              {!loading && exercises.length === 0 && (
                <p className="text-center text-muted my-4">Nenhum exercício encontrado.</p>
              )}
            </div>

            <div className="d-flex justify-content-between align-items-center mt-3">
              <small className="text-muted">
                {total === null ? '' : `${total} exercício(s)`}
              </small>
              <div className="d-flex align-items-center gap-2">
                <Button size="sm" variant="outline-secondary" disabled={page === 0 || loading}
                  onClick={() => setPage(page - 1)}>‹ Anterior</Button>
                <span className="small">Página {page + 1}{totalPages ? ` de ${totalPages}` : ''}</span>
                <Button size="sm" variant="outline-secondary" disabled={!hasMore || loading}
                  onClick={() => setPage(page + 1)}>Próxima ›</Button>
              </div>
            </div>
          </Card.Body>
        </Card>

      <ExerciseViewModal exercise={viewing} catalogs={catalogs} onClose={() => setViewing(null)} onEdit={openEdit} />
      <ExerciseFormModal key={formKey} show={formOpen} exercise={editing} catalogs={catalogs}
        onClose={() => setFormOpen(false)} onSaved={handleSaved} />
      <DeleteConfirmModal
        target={deleting}
        title="Excluir exercício"
        warning="A exclusão é definitiva. Se o JSON de origem ainda existir, a próxima importação recriará o exercício."
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
