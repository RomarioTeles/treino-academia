import type { ReactNode } from 'react';
import { Badge, Card } from 'react-bootstrap';
import type { CatalogExercise, Muscle } from '../models/exercise';
import { type WorkoutExercise, formatRest } from '../models/workout';
import { muscleLabels } from '../services/exerciseCatalogService';
import { GifPreview } from './GifPreview';

interface Props {
  position: number;
  item: WorkoutExercise;
  exercise: CatalogExercise | undefined;
  muscles: Muscle[];
  /** Conteúdo extra (ex.: séries realizadas e temporizador na execução). */
  children?: ReactNode;
  /** Destaque de exercício concluído (estado calculado por quem usa o componente). */
  completed?: boolean;
  onClick?: () => void;
  mode: 'itemlist' | 'detailed' | null
}

/** Exercício com a prescrição do personal: nome, GIF, grupo muscular, séries, repetições, carga, descanso e observações. */
export function ExercisePrescription({ position, item, exercise, muscles, children, completed, onClick, mode }: Props) {
  return (
    <Card className={`mb-3 ${completed && mode === 'itemlist' ? 'border-success border-2' : ''}`} onClick={onClick}>
      <Card.Body>
        <div className="fw-semibold">
          {position}. {exercise?.name ?? <span className="text-muted">Exercício indisponível no catálogo</span>}
          {completed && <Badge bg="success" className="ms-2">Concluído</Badge>}
        </div>
        {
          mode === 'detailed' &&
          <div className="d-flex gap-3 justify-content-center mt-2">
            <GifPreview url={exercise?.gifUrl ?? ''} alt={exercise?.name ?? 'Exercício'} size={300} />
          </div>
        }
        <div className="d-flex gap-3 align-items-stretch">
          {mode === "itemlist" && <GifPreview url={exercise?.gifUrl ?? ''} alt={exercise?.name ?? 'Exercício'} size={150} />}
          <div className="flex-grow-1">
            <div className="small text-muted">{exercise ? muscleLabels(muscles, exercise.primaryMuscles) : '—'}</div>
            <div className="d-flex flex-wrap gap-1 mt-2">
              <Badge bg="primary">{item.sets} série(s)</Badge>
              <Badge bg="primary">{item.reps} repetições</Badge>
              {item.load?.trim() && <Badge bg="secondary">Carga: {item.load}</Badge>}
              <Badge bg="light" text="dark" className="border">Descanso: {formatRest(item.restSeconds)}</Badge>
            </div>
          </div>
        </div>
        {item.notes?.trim() && (
          <div className="small mt-2 p-2 bg-light rounded" style={{ whiteSpace: 'pre-line' }}>{item.notes}</div>
        )}
        {children}
        {
          mode === 'detailed' &&
          <>
            <label className='fw-bold mt-4'>Instruções</label>
            <ul>
              {exercise?.instructions?.map((instruction, idx) => (
                <li key={idx}>{instruction}</li>
              ))}
            </ul>
          </>
        }
        {mode === 'itemlist' && onClick && <div className='text-primary fw-bold mt-3 d-flex align-items-center justify-content-end'>Detalhes</div>}
      </Card.Body>
    </Card>
  );
}
