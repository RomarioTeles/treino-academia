import { collection, doc, getDocs, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { PersonalStudent, UserRole } from '../models/user';

const linksRef = collection(db, 'personal_students');
const usersRef = collection(db, 'users');

export function linkId(personalId: string, studentId: string): string {
  return `${personalId}_${studentId}`;
}

export async function listLinks(): Promise<PersonalStudent[]> {
  const snapshot = await getDocs(linksRef);
  return snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      personalId: data.personalId,
      studentId: data.studentId,
      active: data.active !== false,
      createdAt: data.createdAt ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  });
}

/**
 * Cria o vínculo (ID `{personalId}_{studentId}`), validando na mesma transação que os dois usuários
 * existem, estão ativos e têm os papéis corretos. Um vínculo inativo existente é reativado.
 *
 * @returns `true` se criado, `false` se um vínculo inativo foi reativado
 */
export async function createLink(personalId: string, studentId: string): Promise<boolean> {
  if (!personalId || !studentId) throw new Error('Selecione o personal e o aluno.');
  if (personalId === studentId) throw new Error('Uma pessoa não pode ser vinculada a ela mesma.');

  const ref = doc(linksRef, linkId(personalId, studentId));
  return runTransaction(db, async (transaction) => {
    const [personal, student, existing] = await Promise.all([
      transaction.get(doc(usersRef, personalId)),
      transaction.get(doc(usersRef, studentId)),
      transaction.get(ref),
    ]);
    const check = (snapshot: typeof personal, role: UserRole, label: string) => {
      if (!snapshot.exists()) throw new Error(`O ${label} selecionado não existe mais.`);
      const data = snapshot.data();
      if (!Array.isArray(data.roles) || !data.roles.includes(role)) {
        throw new Error(`"${data.name}" não tem o papel de ${label}.`);
      }
      if (data.active === false) throw new Error(`"${data.name}" está inativo.`);
    };
    check(personal, 'PERSONAL', 'personal');
    check(student, 'STUDENT', 'aluno');

    if (existing.exists()) {
      if (existing.data().active !== false) throw new Error('Este vínculo já existe.');
      transaction.update(ref, { active: true, updatedAt: serverTimestamp() });
      return false;
    }
    transaction.set(ref, {
      personalId,
      studentId,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  });
}

export async function setLinkActive(link: PersonalStudent, active: boolean): Promise<void> {
  await updateDoc(doc(linksRef, link.id), { active, updatedAt: serverTimestamp() });
}
