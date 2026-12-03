import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.resolve(here, '..', '..');
export const EXERCISES_DIR = path.join(ROOT_DIR, 'data', 'exercises');
export const ORIGINAL_DIR = path.join(EXERCISES_DIR, 'original');
export const PT_BR_DIR = path.join(EXERCISES_DIR, 'pt-BR');
export const REPORTS_DIR = path.join(EXERCISES_DIR, 'reports');
export const CACHE_DIR = path.join(ROOT_DIR, 'data', '.cache');
