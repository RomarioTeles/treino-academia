import { Badge, Button, ButtonGroup, Table } from 'react-bootstrap';
import type { Catalogs, Exercise, SortDirection } from '../models/exercise';
import { labelsOf } from '../utils/labels';
import { GifPreview } from './GifPreview';

interface Props {
  exercises: Exercise[];
  catalogs: Catalogs;
  sort: SortDirection;
  onToggleSort: () => void;
  onView: (exercise: Exercise) => void;
  onEdit: (exercise: Exercise) => void;
  onDelete: (exercise: Exercise) => void;
}

export function ExerciseTable({ exercises, catalogs, sort, onToggleSort, onView, onEdit, onDelete }: Props) {
  return (
    <Table responsive hover className="align-middle mb-0">
      <thead className="table-light">
        <tr>
          <th style={{ width: 80 }}>GIF</th>
          <th role="button" onClick={onToggleSort} className="user-select-none" title="Ordenar por nome">
            Nome {sort === 'asc' ? '▲' : '▼'}
          </th>
          <th>Nome original</th>
          <th>Músculo principal</th>
          <th>Parte do corpo</th>
          <th>Equipamentos</th>
          <th className="text-end">Ações</th>
        </tr>
      </thead>
      <tbody>
        {exercises.map((exercise) => (
          <tr key={exercise.id}>
            <td><GifPreview url={exercise.gifUrl} alt={exercise.name} size={56} /></td>
            <td>
              <div className="fw-semibold">
                {exercise.name}
                {exercise.translations?.needsManualReview && (
                  <Badge bg="warning" text="dark" className="ms-2 fw-normal">Revisar tradução</Badge>
                )}
              </div>
              <small className="text-muted">{exercise.id}</small>
            </td>
            <td>{exercise.originalName || '—'}</td>
            <td>{labelsOf(catalogs.muscles, exercise.muscles?.primary ?? [])}</td>
            <td>{labelsOf(catalogs.bodyParts, exercise.bodyParts ?? [])}</td>
            <td>{labelsOf(catalogs.equipment, exercise.equipment ?? [])}</td>
            <td className="text-end text-nowrap">
              <ButtonGroup size="sm">
                <Button variant="outline-secondary" onClick={() => onView(exercise)}>Ver</Button>
                <Button variant="outline-primary" onClick={() => onEdit(exercise)}>Editar</Button>
                <Button variant="outline-danger" onClick={() => onDelete(exercise)}>Excluir</Button>
              </ButtonGroup>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
