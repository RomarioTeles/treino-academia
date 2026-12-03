import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';
import type { InviteResult, PreRegisterResult, Student, StudentInvite } from '../models/student';

/**
 * Operações de alunos via Cloud Functions: envolvem documentos de outros usuários (busca por e-mail,
 * inclusão do papel STUDENT), que as Security Rules não liberam ao cliente. A autorização (personal
 * ativo e dono do vínculo) é feita no servidor.
 */
export async function listMyStudents(): Promise<Student[]> {
  const call = httpsCallable<void, { students: Student[] }>(functions, 'listMyStudents');
  const { students } = (await call()).data;
  return students.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function preRegisterStudent(name: string, email: string): Promise<PreRegisterResult> {
  const call = httpsCallable<{ name: string; email: string }, PreRegisterResult>(functions, 'preRegisterStudent');
  return (await call({ name: name.trim(), email: email.trim().toLowerCase() })).data;
}

export async function updateStudentName(studentId: string, name: string): Promise<void> {
  await httpsCallable(functions, 'updateStudentName')({ studentId, name: name.trim() });
}

export async function unlinkStudent(studentId: string): Promise<void> {
  await httpsCallable(functions, 'unlinkStudent')({ studentId });
}

/** Gera o convite (ou reaproveita o pendente e válido) e devolve o link. */
export async function createInvite(studentId: string): Promise<InviteResult> {
  const call = httpsCallable<{ studentId: string }, InviteResult>(functions, 'createStudentInvite');
  return (await call({ studentId })).data;
}

/** Convites do personal autenticado, do mais recente para o mais antigo. */
export async function listInvites(): Promise<StudentInvite[]> {
  const call = httpsCallable<void, { invites: StudentInvite[] }>(functions, 'listStudentInvites');
  return (await call()).data.invites;
}

export async function cancelInvite(inviteId: string): Promise<void> {
  await httpsCallable(functions, 'cancelStudentInvite')({ inviteId });
}

/** Mensagem da Cloud Function (já em português) ou texto genérico. */
export function functionErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code: string }).code) : '';
  if (code === 'functions/internal' || code === 'functions/unavailable') {
    return 'Serviço indisponível no momento. Tente novamente.';
  }
  return error instanceof Error ? error.message : String(error);
}
