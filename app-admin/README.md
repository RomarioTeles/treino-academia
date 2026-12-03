# app-admin

Painel web para o CRUD do catálogo de exercícios (`exercises`) e dos catálogos auxiliares
(`muscles`, `bodyParts`, `equipment`) no Cloud Firestore. React + TypeScript + Vite +
React-Bootstrap, com acesso direto ao Firestore pelo Firebase SDK (sem backend) e login por e-mail e
senha (Firebase Authentication), restrito a administradores.

## Pré-requisitos

- Node.js 20.19+ (o Firebase SDK 13 recomenda Node 24; o aviso `EBADENGINE` no `npm install` não
  afeta o app, que roda no navegador).

## Instalação

```bash
npm install
```

## Configuração do `.env`

```bash
cp .env.example .env
```

Preencha com os dados do app Web do Firebase: Console → Configurações do projeto → Seus apps →
app Web (crie um se não existir) → `firebaseConfig`.

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=treino-academia-cb5f9.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=treino-academia-cb5f9
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Esses valores identificam o projeto e não são segredos; quem protege os dados são as Security Rules.
O `.env` não é versionado.

## Autenticação e administradores

Só entra no painel quem tem login no Firebase Authentication **e** um documento `admins/{uid}`
no Firestore. Estar logado não basta: com login por e-mail e senha, qualquer pessoa pode criar uma
conta pela API do Firebase, por isso as Security Rules liberam escrita apenas para administradores.

Configuração no console do Firebase (uma vez):

1. **Authentication → Começar → Método de login → E-mail/senha → Ativar** (não é preciso ativar
   "Link do e-mail").
2. **Authentication → Configurações → Ações do usuário:** desmarque **"Ativar criação (inscrição)"**,
   para que ninguém crie contas pelo app (as contas passam a ser criadas só pelo console).
3. **Authentication → Usuários → Adicionar usuário:** e-mail e senha do administrador. Copie o
   **UID do usuário**.
4. **Firestore Database → Iniciar coleção** `admins` → **ID do documento = UID** copiado → campo
   `email` (texto) com o e-mail. Para revogar, exclua o documento.

Se a conta não for administradora, o painel mostra "Acesso não autorizado" com o UID, para facilitar
o passo 4. "Esqueci a senha" envia o e-mail de redefinição do Firebase.

### Security Rules

Definidas em `../exercise-catalog-importer/firestore.rules`:

| Coleção | Leitura | Escrita |
|---|---|---|
| `exercises`, `muscles`, `bodyParts`, `equipment` | usuário autenticado | administrador |
| `users` | administrador (o personal lê o próprio documento) | administrador (o personal altera só o próprio `name`) |
| `personal_students` | administrador | administrador |
| `admins/{uid}` | o próprio usuário | ninguém (só pelo console) |

```bash
cd ../exercise-catalog-importer
npx firebase-tools deploy --only firestore:rules --project treino-academia-cb5f9
```

### Índices

O filtro por músculo combinado com a ordenação por nome exige índices compostos, definidos em
`../exercise-catalog-importer/firestore.indexes.json`:

```bash
cd ../exercise-catalog-importer
npx firebase-tools deploy --only firestore:indexes --project treino-academia-cb5f9
```

## Execução local com o Firebase Emulator

Os emuladores usam as mesmas regras de produção (`firebase.json` do importador).

```bash
# 1. Emuladores Firestore + Auth (deixe rodando)
cd ../exercise-catalog-importer
npx firebase-tools emulators:start --only firestore,auth --project demo-exercise-catalog

# 2. Dados: importa exercícios e catálogos (Git Bash, outro terminal, mesma pasta)
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_PROJECT_ID=demo-exercise-catalog \
GOOGLE_APPLICATION_CREDENTIALS= EXERCISES_SOURCE_DIR=../setup/data/exercises/pt-BR \
  scripts/import-exercises.sh FULL --firebase.project-id=demo-exercise-catalog

# 3. Administrador de teste: cria a conta no Auth Emulator e o documento admins/{uid}
UID=$(curl -s -X POST 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo' \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@teste.com","password":"senha123","returnSecureToken":true}' \
  | sed -n 's/.*"localId": *"\([^"]*\)".*/\1/p')
curl -s -X PATCH -H 'Authorization: Bearer owner' -H 'Content-Type: application/json' \
  "http://127.0.0.1:8080/v1/projects/demo-exercise-catalog/databases/(default)/documents/admins/$UID" \
  -d '{"fields":{"email":{"stringValue":"admin@teste.com"}}}'
```

`.env` para o emulador (login: `admin@teste.com` / `senha123`):

```env
VITE_FIREBASE_API_KEY=demo
VITE_FIREBASE_PROJECT_ID=demo-exercise-catalog
VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
VITE_AUTH_EMULATOR_HOST=127.0.0.1:9099
```

```bash
# 3. Painel
npm run dev        # http://localhost:5173
```

Os dados do emulador somem ao encerrá-lo (para mantê-los, use
`--import=.emulator-data --export-on-exit`).

## Build de produção

```bash
npm run build      # gera dist/
npm run preview    # serve dist/ localmente
```

## Funcionamento

- **Listagem:** 20 por página, ordenada por nome (clique no cabeçalho "Nome" para inverter), com
  cursores do Firestore (`startAfter`) — o catálogo não é carregado inteiro.
- **Pesquisa:** pelo **início** do nome (o Firestore não tem busca "contém"); diferencia acentos.
- **Filtro:** músculo principal (`muscles.primary`).
- **Músculos, partes do corpo e equipamentos:** escolhidos nas coleções `muscles`, `bodyParts` e
  `equipment`; o valor gravado é o ID (ex.: `GLUTEOS`), exibido com o nome legível.
- **Cadastro:** impede ID duplicado (transação) e grava `active: true`.
- **Edição:** o ID é imutável; os campos não editados pelo formulário (`active`, `_metadata`,
  `translations.reviewed` etc.) são preservados.
- **Músculos, Partes do corpo, Equipamentos (menu superior):** CRUD das coleções `muscles`,
  `bodyParts` e `equipment` (`{ id, name, active }`). O ID é gerado a partir do nome no padrão
  `MAIÚSCULAS_COM_UNDERSCORE` e não pode ser alterado depois. Um item usado por algum exercício não
  pode ser excluído: desative-o (deixa de ser oferecido no formulário de exercícios, mas continua
  exibido onde já está em uso).
- **Importador:** uma importação **FULL** regrava os documentos a partir dos JSONs e desfaz as
  edições feitas aqui; a **INCREMENTAL** mantém as edições (o hash de origem não muda). Um exercício
  excluído aqui é recriado pela próxima importação se o JSON ainda existir.

## Estrutura

```
src/
  App.tsx                      controle de acesso (login → admin → painel) e menu
  config/firebase.ts           inicialização do Firebase (Firestore + Auth, emuladores opcionais)
  models/exercise.ts           interfaces
  services/authService.ts      login, logout, redefinição de senha, verificação de admin
  services/exerciseService.ts  listagem paginada, contagem, criar, editar, excluir
  services/catalogService.ts   coleções muscles, bodyParts, equipment
  utils/                       validação e rótulos
  components/                  tabela, formulários, modais, campos de lista
  pages/                       login, exercícios, catálogos
```
