import {
  type DocumentData,
  type QueryDocumentSnapshot,
  addDoc,
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { AppUser, UserInput } from '../models/user';

const usersRef = collection(db, 'users');
const linksRef = collection(db, 'personal_students');

/** Sem 0/O e 1/I/L, para evitar confusão ao digitar o código. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export class DuplicateEmailError extends Error {
  constructor(email: string) {
    super(`Já existe um usuário com o e-mail "${email}".`);
    this.name = 'DuplicateEmailError';
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'PER-' + Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** Gera um `personalCode` ainda não usado por nenhum usuário. */
async function uniquePersonalCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const taken = await getDocs(query(usersRef, where('personalCode', '==', code), limit(1)));
    if (taken.empty) return code;
  }
  throw new Error('Não foi possível gerar um código de personal único. Tente novamente.');
}

/** Falha se outro documento (diferente de `exceptId`) já usa o e-mail. */
async function assertEmailAvailable(email: string, exceptId?: string): Promise<void> {
  const found = await getDocs(query(usersRef, where('email', '==', email), limit(2)));
  if (found.docs.some((d) => d.id !== exceptId)) throw new DuplicateEmailError(email);
}

function toUser(d: QueryDocumentSnapshot<DocumentData>): AppUser {
  const data = d.data();
  return {
    id: d.id,
    uid: data.uid ?? null,
    name: data.name ?? '',
    email: data.email ?? '',
    roles: Array.isArray(data.roles) ? data.roles : [],
    personalCode: data.personalCode,
    active: data.active !== false,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

/**
 * Migração única: documentos antigos usavam o e-mail como ID. Cada um é copiado para um documento
 * com ID aleatório (mesmos dados) e as referências em `personal_students` são atualizadas, tudo em
 * um único lote atômico por usuário. Idempotente: IDs aleatórios nunca coincidem com o e-mail.
 */
async function migrateLegacyIds(docs: QueryDocumentSnapshot<DocumentData>[]): Promise<boolean> {
  const legacy = docs.filter((d) => d.id === normalizeEmail(String(d.data().email ?? '')));
  for (const old of legacy) {
    const newRef = doc(usersRef);
    const batch = writeBatch(db);
    batch.set(newRef, old.data());
    for (const field of ['personalId', 'studentId']) {
      const links = await getDocs(query(linksRef, where(field, '==', old.id)));
      links.docs.forEach((link) => batch.update(link.ref, { [field]: newRef.id }));
    }
    batch.delete(old.ref);
    await batch.commit();
  }
  return legacy.length > 0;
}

/** Lista todos os usuários, ordenados por nome (filtros e pesquisa são feitos na tela). */
export async function listUsers(): Promise<AppUser[]> {
  let snapshot = await getDocs(query(usersRef, orderBy('name')));
  if (await migrateLegacyIds(snapshot.docs)) {
    snapshot = await getDocs(query(usersRef, orderBy('name')));
  }
  return snapshot.docs.map(toUser);
}

/** Cria o usuário com ID aleatório (sem conta no Firebase Authentication: `uid` nulo). */
export async function createUser(input: UserInput): Promise<void> {
  const email = normalizeEmail(input.email);
  await assertEmailAvailable(email);
  const personalCode = input.roles.includes('PERSONAL') ? await uniquePersonalCode() : undefined;
  await addDoc(usersRef, {
    uid: null,
    name: input.name.trim(),
    email,
    roles: input.roles,
    ...(personalCode ? { personalCode } : {}),
    active: input.active,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Atualiza o usuário pelo ID do documento. O código é gerado ao ganhar o papel PERSONAL (o existente
 * nunca é trocado) e removido ao perdê-lo.
 */
export async function updateUser(user: AppUser, input: UserInput): Promise<void> {
  const email = normalizeEmail(input.email);
  if (email !== user.email) await assertEmailAvailable(email, user.id);
  const isPersonal = input.roles.includes('PERSONAL');
  const personalCode = isPersonal ? (user.personalCode ?? await uniquePersonalCode()) : deleteField();
  await updateDoc(doc(usersRef, user.id), {
    name: input.name.trim(),
    email,
    roles: input.roles,
    personalCode,
    active: input.active,
    updatedAt: serverTimestamp(),
  });
}

export async function setUserActive(user: AppUser, active: boolean): Promise<void> {
  await updateDoc(doc(usersRef, user.id), { active, updatedAt: serverTimestamp() });
}
