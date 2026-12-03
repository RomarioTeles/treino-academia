/** Aluno vinculado ao personal (montado pela Cloud Function a partir de `users` e `personal_students`). */
export interface Student {
  /** ID do documento em `users`. */
  id: string;
  name: string;
  email: string;
  /** Situação administrativa do usuário. */
  active: boolean;
  /** Situação do vínculo com o personal. */
  linkActive: boolean;
  /** O aluno já tem conta própria no app. */
  hasAccount: boolean;
  /** O personal pode alterar o nome (sem conta própria e sem papel de personal). */
  editable: boolean;
}

export type InviteStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'CANCELED';

/** Convite (sem token nem hash; as datas vêm em milissegundos). */
export interface StudentInvite {
  id: string;
  studentId: string;
  status: InviteStatus;
  createdAt: number | null;
  expiresAt: number | null;
  usedAt: number | null;
}

export interface InviteResult {
  invite: StudentInvite;
  /** Link com o token original (nunca armazenado). */
  link: string;
  /** `true` se um convite pendente existente foi reaproveitado. */
  reused: boolean;
}

export interface PreRegisterResult {
  studentId: string;
  /** `true` se um novo usuário foi criado; `false` se um usuário existente foi reaproveitado. */
  created: boolean;
  /** `true` se um vínculo inativo foi reativado. */
  reactivated: boolean;
}
