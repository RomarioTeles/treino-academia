/** Documento de `users` do aluno logado (criado pelo personal; `uid` é preenchido ao aceitar o convite). */
export interface StudentProfile {
  /** ID do documento em `users`. */
  id: string;
  uid: string;
  name: string;
  email: string;
  active: boolean;
  roles: string[];
}

export type InviteStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'CANCELED' | 'INVALID';

export interface InviteCheck {
  status: InviteStatus;
  /** E-mail do convite; presente somente quando `status` é PENDING. */
  email?: string;
}
