import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../config/firebase';
import type { InviteCheck, StudentProfile } from '../models/student';

/** Token do convite guardado até a conta ser verificada e associada (sobrevive ao login). */
const TOKEN_KEY = 'app-aluno:invite-token';

export const pendingToken = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Consulta a situação do convite (Cloud Function pública; não altera nada). */
export async function checkInvite(token: string): Promise<InviteCheck> {
  const call = httpsCallable<{ token: string }, InviteCheck>(functions, 'checkStudentInvite');
  return (await call({ token })).data;
}

/** Associa o UID logado ao cadastro do aluno. Toda a validação é feita pela Cloud Function. */
export async function acceptInvite(token: string): Promise<void> {
  await httpsCallable(functions, 'acceptStudentInvite')({ token });
}

/** A função recusou o convite de forma definitiva (não adianta tentar de novo). */
export function isInviteRefused(error: unknown): boolean {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: string }).code) : '';
  return ['functions/not-found', 'functions/permission-denied', 'functions/already-exists',
    'functions/failed-precondition', 'functions/invalid-argument'].includes(code);
}

/** Cadastro de `users` associado ao UID (as regras só permitem ler o próprio documento). */
export async function findProfile(uid: string): Promise<StudentProfile | null> {
  const snapshot = await getDocs(query(collection(db, 'users'), where('uid', '==', uid), limit(1)));
  if (snapshot.empty) return null;
  const d = snapshot.docs[0];
  const data = d.data();
  return {
    id: d.id,
    uid,
    name: data.name ?? '',
    email: data.email ?? '',
    active: data.active !== false,
    roles: Array.isArray(data.roles) ? data.roles : [],
  };
}
