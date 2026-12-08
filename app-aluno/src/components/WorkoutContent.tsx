import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Badge, Nav } from 'react-bootstrap';
import { useCatalog } from '../hooks/useCatalog';
import { useLastSessions } from '../hooks/useLastSessions';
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
  const { last: lastSession } = useLastSessions(workout?.studentId);
  const { catalog, muscles, error } = useCatalog(workout.divisions.flatMap((d) => d.exercises.map((e) => e.exerciseId)));

  const nextDivisionIndex = lastSession
    ? ((lastSession.divisionIndex ?? -1) + 1) % workout.divisions.length
    : 0;

  const [active, setActive] = useState(inProgressIndex ?? 0);

  useEffect(() => {
    setActive(inProgressIndex ?? nextDivisionIndex);
  }, [inProgressIndex, nextDivisionIndex]);
  
  if (workout.divisions.length === 0) return <Alert variant="info" className="mt-3">Esta ficha ainda não tem divisões.</Alert>;

  const index = Math.min(active, workout.divisions.length - 1);
  const division = workout.divisions[index];

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      {lastSession && <div className="small text-muted">Último treino: <Badge>{lastSession.divisionName}</Badge> em {new Date(lastSession.startedAt!).toLocaleString('pt-BR')}</div>}
      <Nav fill variant="pills" className="my-3 flex-nowrap overflow-auto" activeKey={String(index)}
        onSelect={(key) => setActive(Number(key))}>
        {workout.divisions.map((d, i) => (
          <Nav.Item key={`${i}-${d.name}`}>
            <Nav.Link eventKey={String(i)} 
              className={`text-nowrap ${i === inProgressIndex ? 'fw-bold text-success' : ''} ${i === inProgressIndex && index === inProgressIndex ? 'bg-success text-white' : ''}`}>
              {d.name}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      {divisionAction?.(index)}

      {division.exercises.length === 0 && <p className="text-muted">Nenhum exercício nesta divisão.</p>}
      {division.exercises.map((item, i) => (
        <ExercisePrescription key={`${index}-${i}-${item.exerciseId}`} position={i + 1} item={item}
          exercise={catalog.get(item.exerciseId)} muscles={muscles} mode="itemlist" />
      ))}
    </>
  );
}
