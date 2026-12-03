import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'PERSONAL' | 'STUDENT';

export const USER_ROLES: UserRole[] = ['PERSONAL', 'STUDENT'];

export const ROLE_LABELS: Record<UserRole, string> = {
  PERSONAL: 'Personal',
  STUDENT: 'Aluno',
};

/**
 * Documento da coleção `users` (ID aleatório gerado pelo Firestore). `uid` recebe futuramente o UID
 * do Firebase Authentication; é nulo para usuários pré-cadastrados. O e-mail (normalizado) é único,
 * verificado pelo campo `email`.
 */
export interface AppUser {
  /** ID do documento. */
  id: string;
  uid: string | null;
  name: string;
  email: string;
  roles: UserRole[];
  /** Código público `PER-XXXXXX`; existe somente para quem tem o papel PERSONAL. */
  personalCode?: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

/** Dados editáveis no formulário. */
export interface UserInput {
  name: string;
  email: string;
  roles: UserRole[];
  active: boolean;
}

/**
 * Documento da coleção `personal_students`. ID determinístico `{personalId}_{studentId}`;
 * `personalId` e `studentId` são IDs de documentos de `users`. Nunca é excluído: usa `active`.
 */
export interface PersonalStudent {
  id: string;
  personalId: string;
  studentId: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
