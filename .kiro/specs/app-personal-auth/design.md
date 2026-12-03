# Design — app-personal: autenticação e finalização do cadastro

## 1. Visão geral
```
app-personal (navegador) ── Firebase Auth ── conta e-mail/senha
        │                       │
        ├── callable checkPersonalPreRegistration (público, antes da conta)
        ├── callable linkPersonalAccount (autenticado, após verificar o e-mail)
        └── Firestore: lê/atualiza o próprio `users/{id}` (Security Rules)
```
- Cloud Functions (v2, Node 24, `us-central1`) em `exercise-catalog-importer/functions/` (o Firebase
  CLI exige que a pasta fique dentro do diretório do `firebase.json`).
- Regras em `exercise-catalog-importer/firestore.rules` (compartilhadas com o `app-admin`).

## 2. Fluxo
1. **Cadastro:** formulário → `checkPersonalPreRegistration({email})` → `{authorized}`.
   `false` → `/nao-autorizado`. `true` → `createUserWithEmailAndPassword`, `updateProfile`
   (displayName) e `sendEmailVerification`.
2. **Verificação:** a sessão nasce não verificada e o app mostra a tela de confirmação. "Já confirmei"
   recarrega o usuário, renova o token (`getIdToken(true)`) e reavalia o acesso.
3. **Associação:** com e-mail verificado, o app procura `users` com `uid == auth.uid`. Se não achar,
   chama `linkPersonalAccount`, que grava o `uid` no pré-cadastro. Depois lê o perfil.
4. **Acesso:** perfil ativo e com papel `PERSONAL` (e `hasAppAccess`) → área autenticada; caso
   contrário, tela de não autorizado.

## 3. Cloud Functions
| Função | Autenticação | Resultado |
|---|---|---|
| `checkPersonalPreRegistration` | não | `{authorized: boolean}` (e-mail com pré-cadastro ativo de personal e `uid` nulo) |
| `linkPersonalAccount` | sim | `{linked: true}` ou erro (`permission-denied`, `already-exists`, `failed-precondition`) |

`linkPersonalAccount` roda em transação, lê o e-mail em `getAuth().getUser(uid)` e exige
`emailVerified`. Recusa quando não há pré-cadastro de personal, quando está inativo, duplicado ou já
ligado a outro UID. Atualiza apenas `uid` e `updatedAt`.

## 4. Security Rules de `users`
- `read`: administrador, ou dono (`resource.data.uid == request.auth.uid`).
- `create`, `delete`: administrador.
- `update`: administrador, ou dono com e-mail verificado, conta ativa, `affectedKeys` contido em
  `['name','updatedAt']`, nome de 1 a 100 caracteres e `updatedAt == request.time`.

## 5. Estrutura do app
```
app-personal/src/
  config/firebase.ts            Auth (persistência local), Firestore, Functions, emuladores opcionais
  context/authContext.ts        tipos, contexto e `useAuth`
  context/AuthProvider.tsx      avalia sessão → verificação → associação → perfil
  services/authService.ts       cadastro, login, logout, reset, reenvio, mensagens de erro
  services/profileService.ts    perfil, callables, atualização do nome
  services/subscriptionService.ts  ponto de extensão da assinatura (`hasAppAccess`)
  components/                   AuthLayout, AppLayout, Guards (RequireAccess, PublicOnly)
  pages/                        login, cadastro, recuperação, não autorizado, verificação, início, perfil
```
Rotas: `/login`, `/cadastro`, `/recuperar-senha`, `/nao-autorizado` (públicas); `/`, `/perfil`
(autenticadas).

## 6. Decisões
- **D1 — Pré-checagem pública por Function:** o cliente não lê `users` sem login; a function devolve só
  um booleano. Custo: enumeração de e-mails pré-cadastrados (mitigação futura: App Check).
- **D2 — Associação no servidor:** o cliente não pode gravar `uid` (as regras não permitem), então
  ninguém assume o pré-cadastro de outro e-mail.
- **D3 — `react-router-dom`:** rotas e guardas declarativas, em vez de roteador próprio.
- **D4 — Nome do formulário:** vai para o `displayName` do Auth. O `name` em `users` continua o do
  administrador e só muda pela tela de perfil.
- **D5 — Functions dentro de `exercise-catalog-importer/`:** restrição do Firebase CLI.
