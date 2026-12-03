/** Documento de `users` do personal logado (criado pelo administrador; `uid` é preenchido na associação). */
export interface PersonalProfile {
  /** ID do documento em `users`. */
  id: string;
  uid: string;
  name: string;
  email: string;
  /** Código público `PER-XXXXXX`, somente leitura. */
  personalCode: string;
  active: boolean;
  roles: string[];
}
