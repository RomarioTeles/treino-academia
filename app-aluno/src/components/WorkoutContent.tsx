import { type ReactNode, useState } from 'react';
import { Alert, Badge, Nav } from 'react-bootstrap';
import { useCatalog } from '../hooks/useCatalog';
import type { Workout } from '../models/workout';
import { ExercisePrescription } from './ExercisePrescription';

interface Props {
  workout: Workout;
  /** Ação exibida no topo da divisão selecionada (ex.: "Iniciar treino B"). */
  divisionAction?: (index: number) => ReactNode;
  /** Índice da divisão com sessão em andamento (marcada na aba). */
  inProgressIndex?: number;
}

/** Divisões (abas) e exercícios da ficha, na ordem definida pelo personal. Somente leitura. */
export function WorkoutContent({ workout, divisionAction, inProgressIndex }: Props) {
  const [active, setActive] = useState(inProgressIndex ?? 0);
  const { catalog, muscles, error } = useCatalog(workout.divisions.flatMap((d) => d.exercises.map((e) => e.exerciseId)));

  if (workout.divisions.length === 0) return <Alert variant="info" className="mt-3">Esta ficha ainda não tem divisões.</Alert>;

  const index = Math.min(active, workout.divisions.length - 1);
  const division = workout.divisions[index];

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      <Nav variant="pills" className="my-3 flex-nowrap overflow-auto" activeKey={String(index)}
        onSelect={(key) => setActive(Number(key))}>
        {workout.divisions.map((d, i) => (
          <Nav.Item key={`${i}-${d.name}`}>
            <Nav.Link eventKey={String(i)} className="text-nowrap">
              {d.name}
              {i === inProgressIndex && <Badge bg="success" className="ms-2">em andamento</Badge>}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      {divisionAction?.(index)}

      {division.exercises.length === 0 && <p className="text-muted">Nenhum exercício nesta divisão.</p>}
      {division.exercises.map((item, i) => (
        <ExercisePrescription key={`${index}-${i}-${item.exerciseId}`} position={i + 1} item={item}
          exercise={catalog.get(item.exerciseId)} muscles={muscles} mode="detailed" />
      ))}
    </>
  );
}
