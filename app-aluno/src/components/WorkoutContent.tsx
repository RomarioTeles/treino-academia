import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Nav } from 'react-bootstrap';
import { useCatalog } from '../hooks/useCatalog';
import type { WorkoutSession } from '../models/session';
import type { Workout } from '../models/workout';
import { ExercisePrescription } from './ExercisePrescription';

interface Props {
  workout: Workout;
  /** Ação exibida no topo da divisão selecionada (ex.: "Iniciar treino B"). */
  divisionAction?: (index: number) => ReactNode;
  /** Índice da divisão com sessão em andamento (marcada na aba). */
  inProgressIndex?: number;
  lastSession?: WorkoutSession | null | undefined;
}

/** Divisões (abas) e exercícios da ficha, na ordem definida pelo personal. Somente leitura. */
export function WorkoutContent({ workout, divisionAction, inProgressIndex, lastSession }: Props) {
  const { catalog, muscles, error } = useCatalog(workout.divisions.flatMap((d) => d.exercises.map((e) => e.exerciseId)));

  const nextDivisionIndex = useMemo(() => {
    console.log(lastSession)
    return lastSession
      ? ((lastSession.divisionIndex ?? -1) + 1) % workout.divisions.length
      : 0;
  }, [lastSession, workout])

  const [active, setActive] = useState(inProgressIndex ?? 0);

  useEffect(() => {
    setActive(inProgressIndex || nextDivisionIndex);
  }, [inProgressIndex, nextDivisionIndex]);

  if (workout.divisions.length === 0) return <Alert variant="info" className="mt-3">Esta ficha ainda não tem divisões.</Alert>;

  const index = Math.min(active, workout.divisions.length - 1);
  const division = workout.divisions[index];

  const exerciseGroups = division.exercises.reduce<typeof division.exercises[]>(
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
      {error && <Alert variant="danger">{error}</Alert>}
      <Nav fill variant="pills" className="my-3 flex-nowrap overflow-auto" activeKey={String(index)}
        onSelect={(key) => setActive(Number(key))}>
        {workout.divisions.map((d, i) => (
          <Nav.Item key={`${i}-${d.name}`} className='mx-1'>
            <Nav.Link eventKey={String(i)}
              className={`text-nowrap text-dark fw-bold ${index === i ? 'bg-warning' : 'bg-dark text-white'}`}>
              {d.name}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>

      {divisionAction?.(index)}

      {division.exercises.length === 0 && <p className="text-muted">Nenhum exercício nesta divisão.</p>}
      {exerciseGroups.map((group, gi) => {
        const isSuperset = !!group[0].supersetExerciseId;

        return (
          <div
            key={`${index}-${gi}`}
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

            {group.map((item, i) => {
              const position = division.exercises.indexOf(item);

              return (
                <ExercisePrescription
                  key={`${index}-${item.exerciseId}-${item.supersetExerciseId ?? position}`}
                  position={position + 1}
                  item={item}
                  exercise={catalog.get(item.exerciseId)}
                  muscles={muscles}
                  mode="itemlist"
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
}
