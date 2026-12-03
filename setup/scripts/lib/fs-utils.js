import fs from 'node:fs/promises';
import path from 'node:path';

export async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

export async function fileExists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

/** Lê e interpreta um JSON. Lança erro se o arquivo for inválido. */
export async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

/** Retorna true se o arquivo existe e contém JSON válido. */
export async function isValidJsonFile(file) {
  try {
    await readJson(file);
    return true;
  } catch {
    return false;
  }
}

/** Escrita atômica (arquivo temporário + rename) para nunca deixar JSON truncado. */
export async function writeJsonAtomic(file, data) {
  await ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await fs.rename(tmp, file);
}

export async function listJsonFiles(dir) {
  const entries = await fs.readdir(dir);
  return entries.filter((f) => f.endsWith('.json')).sort();
}
