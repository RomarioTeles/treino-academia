import { useEffect, useState } from 'react';
import type { CatalogExercise, Muscle } from '../models/exercise';
import { getExercisesByIds, listMuscles } from '../services/exerciseCatalogService';
import { loadErrorMessage } from '../services/workoutService';

/** Dados do catálogo (nome, GIF, grupo muscular) para os exercícios informados. */
export function useCatalog(exerciseIds: string[]) {
  const [catalog, setCatalog] = useState<Map<string, CatalogExercise>>(new Map());
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listMuscles().then(setMuscles).catch(() => setMuscles([]));
  }, []);

  const key = [...new Set(exerciseIds)].sort().join(',');
  useEffect(() => {
    if (!key) return;
    getExercisesByIds(key.split(','))
      .then(setCatalog)
      .catch((e) => setError(`Erro ao carregar os exercícios: ${loadErrorMessage(e)}`));
  }, [key]);

  return { catalog, muscles, error };
}
