import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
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
