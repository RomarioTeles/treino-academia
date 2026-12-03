import { collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../config/firebase';
import type { PersonalProfile } from '../models/personal';
const usersRef = collection(db, 'users');
/** Documento de `users` já associado ao UID (a regra só permite ler o próprio). */
export async function findProfile(uid: string): Promise<PersonalProfile | null> {
  const snapshot = await getDocs(query(usersRef, where('uid', '==', uid), limit(1)));
  if (snapshot.empty) return null;
  const d = snapshot.docs[0];
  const data = d.data();
  return {
    id: d.id,
    uid,
    name: data.name ?? '',
    email: data.email ?? '',
    personalCode: data.personalCode ?? '',
    active: data.active !== false,
    roles: Array.isArray(data.roles) ? data.roles : [],
  };
}
/** Pergunta à Cloud Function se o e-mail tem pré-cadastro ativo de personal ainda não associado. */
export async function isPreRegistered(email: string): Promise<boolean> {
  const call = httpsCallable<{ email: string }, { authorized: boolean }>(functions, 'checkPersonalPreRegistration');
  return (await call({ email })).data.authorized;
}
/** Associa o UID logado (com e-mail verificado) ao pré-cadastro. A validação é feita no servidor. */
export async function linkAccount(): Promise<void> {
  await httpsCallable(functions, 'linkPersonalAccount')();
}
/** A função recusou a associação (sem pré-cadastro ativo, ou já associado a outra conta). */
export function isLinkRefused(error: unknown): boolean {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: string }).code) : '';
  return ['functions/permission-denied', 'functions/not-found', 'functions/already-exists'].includes(code);
}
/** Somente `name` e `updatedAt` são aceitos pelas Security Rules para o próprio personal. */
export async function updateProfileName(profileId: string, name: string): Promise<void> {
  await updateDoc(doc(usersRef, profileId), { name, updatedAt: serverTimestamp() });
}
