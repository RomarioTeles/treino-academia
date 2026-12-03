import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createHash, createHmac } from 'node:crypto';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
initializeApp();
const users = getFirestore().collection('users');
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
function isActivePersonal(data: FirebaseFirestore.DocumentData): boolean {
  return Array.isArray(data.roles) && data.roles.includes('PERSONAL') && data.active !== false;
}
/**
 * Público (antes da criação da conta): informa se o e-mail tem pré-cadastro ativo de personal ainda
 * não associado a um UID. Devolve apenas um booleano.
 */
export const checkPersonalPreRegistration = onCall({ maxInstances: 10 }, async (request) => {
  const email = typeof request.data?.email === 'string' ? request.data.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email)) throw new HttpsError('invalid-argument', 'E-mail inválido.');
  const found = await users.where('email', '==', email).limit(5).get();
  const authorized = found.docs.some((d) => isActivePersonal(d.data()) && d.data().uid == null);
  return { authorized };
});
/**
 * Associa o UID autenticado ao pré-cadastro de personal com o mesmo e-mail. O e-mail é lido da conta
 * no Firebase Auth (nunca do cliente) e precisa estar verificado. Só altera `uid` e `updatedAt`,
 * preservando nome, código público, papéis e situação definidos pelo administrador.
 */
export const linkPersonalAccount = onCall({ maxInstances: 10 }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Faça login para continuar.');
  const uid = request.auth.uid;
  const account = await getAuth().getUser(uid);
  if (!account.email || !account.emailVerified) {
    throw new HttpsError('failed-precondition', 'Verifique o e-mail antes de concluir o cadastro.');
  }
  const email = account.email.trim().toLowerCase();
  await users.firestore.runTransaction(async (tx) => {
    const mine = await tx.get(users.where('uid', '==', uid).limit(1));
    if (!mine.empty) {
      if (!isActivePersonal(mine.docs[0].data())) throw new HttpsError('permission-denied', 'Cadastro inativo.');
      return; // já associado: idempotente
    }
    const found = await tx.get(users.where('email', '==', email).limit(5));
    const candidates = found.docs.filter((d) => Array.isArray(d.data().roles) && d.data().roles.includes('PERSONAL'));
    if (candidates.length === 0) throw new HttpsError('permission-denied', 'Sem pré-cadastro de personal.');
    if (candidates.length > 1) throw new HttpsError('failed-precondition', 'Pré-cadastro duplicado. Contate o administrador.');
    const doc = candidates[0];
    if (!isActivePersonal(doc.data())) throw new HttpsError('permission-denied', 'Cadastro inativo.');
    if (doc.data().uid != null) throw new HttpsError('already-exists', 'Cadastro já associado a outra conta.');
    tx.update(doc.ref, { uid, updatedAt: FieldValue.serverTimestamp() });
  });
  return { linked: true };
});

// ---------------------------------------------------------------------------------------------
// Gestão de alunos pelo personal (app-personal). Rodam com Admin SDK porque envolvem documentos de
// outros usuários (busca por e-mail, inclusão do papel STUDENT); a autorização é feita aqui:
// o chamador precisa ser um personal ativo, com e-mail verificado, e só acessa os próprios vínculos.
// ---------------------------------------------------------------------------------------------

const links = getFirestore().collection('personal_students');
const NAME_MAX = 100;

function linkIdOf(personalId: string, studentId: string): string {
  return `${personalId}_${studentId}`;
}

function cleanName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > NAME_MAX) throw new HttpsError('invalid-argument', `Informe um nome de 1 a ${NAME_MAX} caracteres.`);
  return name;
}

/** Documento de `users` do personal autenticado (ativo, papel PERSONAL, e-mail verificado). */
async function requirePersonal(auth: { uid: string; token: { email_verified?: boolean } } | undefined) {
  if (!auth) throw new HttpsError('unauthenticated', 'Faça login para continuar.');
  if (auth.token.email_verified !== true) throw new HttpsError('failed-precondition', 'Verifique o e-mail.');
  const found = await users.where('uid', '==', auth.uid).limit(1).get();
  if (found.empty || !isActivePersonal(found.docs[0].data())) {
    throw new HttpsError('permission-denied', 'Acesso restrito a personais ativos.');
  }
  return found.docs[0];
}

/** Vínculo ativo do personal com o aluno; falha se não existir (evita acesso a alunos de outros). */
async function requireActiveLink(personalId: string, studentId: unknown) {
  if (typeof studentId !== 'string' || !studentId) throw new HttpsError('invalid-argument', 'Aluno inválido.');
  const link = await links.doc(linkIdOf(personalId, studentId)).get();
  if (!link.exists || link.data()?.active !== true) throw new HttpsError('not-found', 'Aluno não vinculado a você.');
  return link;
}

/** Alunos com vínculo ativo do personal autenticado. */
export const listMyStudents = onCall({ maxInstances: 10 }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const active = await links.where('personalId', '==', personal.id).where('active', '==', true).get();
  const studentIds = active.docs.map((d) => String(d.data().studentId));
  const docs = studentIds.length ? await getFirestore().getAll(...studentIds.map((id) => users.doc(id))) : [];
  const students = docs.filter((d) => d.exists).map((d) => {
    const data = d.data()!;
    return {
      id: d.id,
      name: data.name ?? '',
      email: data.email ?? '',
      active: data.active !== false,
      linkActive: true,
      hasAccount: data.uid != null,
      editable: data.uid == null && !(Array.isArray(data.roles) && data.roles.includes('PERSONAL')),
    };
  });
  return { students };
});

/**
 * Pré-cadastro: reaproveita o usuário com o mesmo e-mail (incluindo o papel STUDENT sem remover os
 * demais) ou cria um novo com ID aleatório, e cria/reativa o vínculo `{personalId}_{studentId}`.
 */
export const preRegisterStudent = onCall({ maxInstances: 10 }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const name = cleanName(request.data?.name);
  const email = typeof request.data?.email === 'string' ? request.data.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email)) throw new HttpsError('invalid-argument', 'E-mail inválido.');

  return getFirestore().runTransaction(async (tx) => {
    const found = await tx.get(users.where('email', '==', email).limit(2));
    if (found.size > 1) throw new HttpsError('failed-precondition', 'E-mail duplicado no cadastro. Contate o administrador.');

    let studentRef = users.doc();
    let created = true;
    if (!found.empty) {
      const existing = found.docs[0];
      if (existing.id === personal.id) throw new HttpsError('invalid-argument', 'Você não pode se vincular como seu próprio aluno.');
      if (existing.data().active === false) throw new HttpsError('failed-precondition', 'Este aluno está inativo. Contate o administrador.');
      studentRef = existing.ref;
      created = false;
    }

    const linkRef = links.doc(linkIdOf(personal.id, studentRef.id));
    const link = await tx.get(linkRef);
    if (link.exists && link.data()?.active === true) throw new HttpsError('already-exists', 'Este aluno já está vinculado a você.');

    const now = FieldValue.serverTimestamp();
    if (created) {
      tx.create(studentRef, { uid: null, name, email, roles: ['STUDENT'], active: true, createdAt: now, updatedAt: now });
    } else if (!(found.docs[0].data().roles ?? []).includes('STUDENT')) {
      tx.update(studentRef, { roles: FieldValue.arrayUnion('STUDENT'), updatedAt: now });
    }
    if (link.exists) {
      tx.update(linkRef, { active: true, updatedAt: now });
    } else {
      tx.create(linkRef, { personalId: personal.id, studentId: studentRef.id, active: true, createdAt: now, updatedAt: now });
    }
    return { studentId: studentRef.id, created, reactivated: link.exists };
  });
});

/**
 * Altera somente o nome de um aluno vinculado. Recusado se o aluno já tem conta própria ou também é
 * personal: nesses casos o nome pertence à própria pessoa (ou ao administrador).
 */
export const updateStudentName = onCall({ maxInstances: 10 }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const name = cleanName(request.data?.name);
  await requireActiveLink(personal.id, request.data?.studentId);
  const ref = users.doc(String(request.data.studentId));
  await getFirestore().runTransaction(async (tx) => {
    const student = await tx.get(ref);
    if (!student.exists) throw new HttpsError('not-found', 'Aluno não encontrado.');
    const data = student.data()!;
    if (data.uid != null || (Array.isArray(data.roles) && data.roles.includes('PERSONAL'))) {
      throw new HttpsError('permission-denied', 'O nome deste aluno é gerenciado pela própria pessoa ou pelo administrador.');
    }
    tx.update(ref, { name, updatedAt: FieldValue.serverTimestamp() });
  });
  return { updated: true };
});

// ---------------------------------------------------------------------------------------------
// Convites de alunos (student_invites). O token do link é HMAC-SHA256(INVITE_TOKEN_SECRET, inviteId):
// imprevisível sem o segredo (Secret Manager) e recalculável pelo servidor, o que permite reexibir o
// link de um convite pendente sem guardar o token. No Firestore fica apenas SHA-256(token).
// ---------------------------------------------------------------------------------------------

const invites = getFirestore().collection('student_invites');
const inviteSecret = defineSecret('INVITE_TOKEN_SECRET');
/** URL base do app-aluno (ex.: https://aluno.exemplo.com), definida em functions/.env.<projeto>. */
const appAlunoUrl = defineString('APP_ALUNO_URL');
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type InviteStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'CANCELED';

function inviteToken(inviteId: string): string {
  return createHmac('sha256', inviteSecret.value()).update(inviteId).digest('base64url');
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function inviteLink(token: string): string {
  const base = appAlunoUrl.value().trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s]+$/.test(base)) throw new HttpsError('internal', 'APP_ALUNO_URL não configurada.');
  return `${base}/convite?token=${encodeURIComponent(token)}`;
}

function millis(value: unknown): number | null {
  return value instanceof Timestamp ? value.toMillis() : null;
}

/** Dados expostos ao cliente (sem tokenHash). PENDING vencido é exibido como EXPIRED. */
function inviteView(doc: FirebaseFirestore.DocumentSnapshot) {
  const data = doc.data()!;
  const expiresAt = millis(data.expiresAt);
  const status: InviteStatus = data.status === 'PENDING' && expiresAt !== null && expiresAt <= Date.now()
    ? 'EXPIRED' : data.status;
  return {
    id: doc.id,
    studentId: data.studentId,
    status,
    createdAt: millis(data.createdAt),
    expiresAt,
    usedAt: millis(data.usedAt),
  };
}

/**
 * Gera o convite do aluno vinculado ao personal autenticado. Se já houver convite pendente e válido
 * para o vínculo (e o mesmo e-mail), devolve o link dele em vez de criar outro.
 */
export const createStudentInvite = onCall({ maxInstances: 10, secrets: [inviteSecret] }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const studentId = request.data?.studentId;
  if (typeof studentId !== 'string' || !studentId) throw new HttpsError('invalid-argument', 'Aluno inválido.');
  const studentRef = users.doc(studentId);
  const linkRef = links.doc(linkIdOf(personal.id, studentId));
  const pendingQuery = invites.where('personalId', '==', personal.id)
    .where('studentId', '==', studentId).where('status', '==', 'PENDING');

  return getFirestore().runTransaction(async (tx) => {
    const [student, link, pending] = await Promise.all([tx.get(studentRef), tx.get(linkRef), tx.get(pendingQuery)]);
    if (!link.exists || link.data()?.active !== true) throw new HttpsError('not-found', 'Aluno não vinculado a você.');
    if (!student.exists) throw new HttpsError('not-found', 'Aluno não encontrado.');
    const data = student.data()!;
    if (data.active === false) throw new HttpsError('failed-precondition', 'Este aluno está inativo.');
    if (!Array.isArray(data.roles) || !data.roles.includes('STUDENT')) {
      throw new HttpsError('failed-precondition', 'Este usuário não tem o papel de aluno.');
    }
    if (data.uid != null) throw new HttpsError('failed-precondition', 'Este aluno já possui conta no app; o convite não é necessário.');
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    if (!EMAIL.test(email)) throw new HttpsError('failed-precondition', 'O aluno não tem e-mail válido cadastrado.');

    for (const doc of pending.docs) {
      const view = inviteView(doc);
      if (view.status === 'PENDING' && doc.data().studentEmail === email) {
        return { invite: view, link: inviteLink(inviteToken(doc.id)), reused: true };
      }
      // Vencido, ou e-mail do aluno alterado desde a geração: deixa de valer.
      tx.update(doc.ref, { status: view.status === 'EXPIRED' ? 'EXPIRED' : 'CANCELED' });
    }

    const ref = invites.doc();
    const token = inviteToken(ref.id);
    const expiresAt = Timestamp.fromMillis(Date.now() + INVITE_TTL_MS);
    tx.create(ref, {
      personalId: personal.id,
      studentId,
      studentEmail: email,
      tokenHash: hashToken(token),
      status: 'PENDING',
      expiresAt,
      createdAt: FieldValue.serverTimestamp(),
      usedAt: null,
    });
    return {
      invite: { id: ref.id, studentId, status: 'PENDING', createdAt: Date.now(), expiresAt: expiresAt.toMillis(), usedAt: null },
      link: inviteLink(token),
      reused: false,
    };
  });
});

/** Convites do personal autenticado, do mais recente para o mais antigo. */
export const listStudentInvites = onCall({ maxInstances: 10 }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const found = await invites.where('personalId', '==', personal.id).get();
  const list = found.docs.map(inviteView).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  return { invites: list };
});

/** Cancela um convite pendente do personal autenticado. */
export const cancelStudentInvite = onCall({ maxInstances: 10 }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const inviteId = request.data?.inviteId;
  if (typeof inviteId !== 'string' || !inviteId) throw new HttpsError('invalid-argument', 'Convite inválido.');
  const ref = invites.doc(inviteId);
  await getFirestore().runTransaction(async (tx) => {
    const invite = await tx.get(ref);
    if (!invite.exists || invite.data()?.personalId !== personal.id) throw new HttpsError('not-found', 'Convite não encontrado.');
    const status = inviteView(invite).status;
    if (status !== 'PENDING') throw new HttpsError('failed-precondition', 'Somente convites pendentes podem ser cancelados.');
    tx.update(ref, { status: 'CANCELED' });
  });
  return { canceled: true };
});

/**
 * Público (app-aluno, antes de criar a conta): situação do convite do token. Devolve o e-mail somente
 * se o convite estiver pendente e válido, para o cadastro usar exatamente esse e-mail. Só consulta;
 * a validação definitiva é a de `acceptStudentInvite`.
 */
export const checkStudentInvite = onCall({ maxInstances: 10 }, async (request) => {
  const token = request.data?.token;
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) return { status: 'INVALID' };
  const found = await invites.where('tokenHash', '==', hashToken(token)).limit(1).get();
  if (found.empty) return { status: 'INVALID' };
  const status = inviteView(found.docs[0]).status;
  return status === 'PENDING' ? { status, email: found.docs[0].data().studentEmail } : { status };
});

/**
 * Consome o convite (uso futuro pelo app-aluno): associa o UID autenticado ao documento existente do
 * aluno em `users` e marca o convite como USED, na mesma transação. Não cria usuários.
 */
export const acceptStudentInvite = onCall({ maxInstances: 10 }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Faça login para continuar.');
  if (request.auth.token.email_verified !== true) throw new HttpsError('failed-precondition', 'Verifique o e-mail antes de aceitar o convite.');
  const uid = request.auth.uid;
  const authEmail = typeof request.auth.token.email === 'string' ? request.auth.token.email.trim().toLowerCase() : '';
  const token = request.data?.token;
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) throw new HttpsError('invalid-argument', 'Convite inválido.');

  const tokenHash = hashToken(token);
  return getFirestore().runTransaction(async (tx) => {
    const found = await tx.get(invites.where('tokenHash', '==', tokenHash).limit(1));
    if (found.empty) throw new HttpsError('not-found', 'Convite inválido.');
    const inviteDoc = found.docs[0];
    const invite = inviteDoc.data();
    const status = inviteView(inviteDoc).status;
    if (status !== 'PENDING') {
      throw new HttpsError('failed-precondition', status === 'EXPIRED' ? 'Convite expirado.' : 'Este convite não está mais disponível.');
    }
    if (!authEmail || authEmail !== invite.studentEmail) {
      throw new HttpsError('permission-denied', 'Este convite foi enviado para outro e-mail.');
    }

    const studentRef = users.doc(String(invite.studentId));
    const [student, link, mine] = await Promise.all([
      tx.get(studentRef),
      tx.get(links.doc(linkIdOf(String(invite.personalId), String(invite.studentId)))),
      tx.get(users.where('uid', '==', uid).limit(2)),
    ]);
    if (!student.exists) throw new HttpsError('not-found', 'Cadastro do aluno não encontrado.');
    const data = student.data()!;
    if (data.active === false || !Array.isArray(data.roles) || !data.roles.includes('STUDENT')) {
      throw new HttpsError('permission-denied', 'Cadastro de aluno inativo.');
    }
    if (String(data.email ?? '').toLowerCase() !== invite.studentEmail) {
      throw new HttpsError('failed-precondition', 'O e-mail do aluno mudou. Peça um novo convite ao personal.');
    }
    if (!link.exists || link.data()?.active !== true) throw new HttpsError('failed-precondition', 'O vínculo com o personal foi encerrado.');
    if (data.uid != null && data.uid !== uid) throw new HttpsError('already-exists', 'Cadastro já associado a outra conta.');
    if (mine.docs.some((d) => d.id !== studentRef.id)) {
      throw new HttpsError('already-exists', 'Esta conta já está associada a outro cadastro.');
    }

    if (data.uid == null) tx.update(studentRef, { uid, updatedAt: FieldValue.serverTimestamp() });
    tx.update(inviteDoc.ref, { status: 'USED', usedAt: FieldValue.serverTimestamp() });
    return { studentId: studentRef.id };
  });
});

/**
 * App-aluno: nomes dos personais responsáveis pelas fichas disponibilizadas (status PUBLISHED) ao aluno
 * autenticado. Devolve somente `id` e `name`; o aluno não tem leitura direta dos documentos de `users`
 * de outras pessoas.
 */
export const listMyWorkoutPersonals = onCall({ maxInstances: 10 }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Faça login para continuar.');
  if (request.auth.token.email_verified !== true) throw new HttpsError('failed-precondition', 'Verifique o e-mail.');
  const found = await users.where('uid', '==', request.auth.uid).limit(1).get();
  const student = found.docs[0];
  const data = student?.data();
  if (!student || data?.active === false || !Array.isArray(data?.roles) || !data.roles.includes('STUDENT')) {
    throw new HttpsError('permission-denied', 'Acesso restrito a alunos ativos.');
  }
  const workouts = await getFirestore().collection('workouts')
    .where('studentId', '==', student.id).where('status', '==', 'PUBLISHED').get();
  const personalIds = [...new Set(workouts.docs.map((d) => String(d.data().personalId)))];
  const docs = personalIds.length ? await getFirestore().getAll(...personalIds.map((id) => users.doc(id))) : [];
  const personals = docs.filter((d) => d.exists).map((d) => ({ id: d.id, name: String(d.data()?.name ?? '') }));
  return { personals };
});

/** Desvincula: apenas `active: false` no vínculo; o usuário e os demais vínculos não mudam. */
export const unlinkStudent = onCall({ maxInstances: 10 }, async (request) => {
  const personal = await requirePersonal(request.auth);
  const link = await requireActiveLink(personal.id, request.data?.studentId);
  await link.ref.update({ active: false, updatedAt: FieldValue.serverTimestamp() });
  return { unlinked: true };
});
