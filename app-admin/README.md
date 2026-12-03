# app-admin

Painel web para o CRUD do catálogo de exercícios (coleção `exercises` do Cloud Firestore).
React + TypeScript + Vite + React-Bootstrap, com acesso direto ao Firestore pelo Firebase SDK
(sem backend e, por enquanto, sem autenticação).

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

### Security Rules (importante)

**Situação atual (temporária, para testes):** o projeto real usa
`../exercise-catalog-importer/firestore.open-for-testing.rules` — `exercises`, `bodyParts`,
`equipment` e `muscles` com leitura e escrita públicas. Qualquer pessoa com a configuração Web pode
alterar ou apagar esses dados.

```bash
cd ../exercise-catalog-importer
# publicar as regras abertas (testes)
npx firebase-tools deploy --only firestore:rules --config firebase.open-for-testing.json --project treino-academia-cb5f9
# voltar às regras seguras (leitura autenticada, sem escrita) quando houver autenticação
npx firebase-tools deploy --only firestore:rules --project treino-academia-cb5f9
```

### Índices

O filtro por músculo combinado com a ordenação por nome exige índices compostos, definidos em
`../exercise-catalog-importer/firestore.indexes.json`:

```bash
cd ../exercise-catalog-importer
npx firebase-tools deploy --only firestore:indexes --project treino-academia-cb5f9
```

## Execução local com o Firestore Emulator

O `firebase.json` desta pasta inicia o emulador com regras abertas (`firestore.emulator.rules`),
válidas **somente no emulador**.

```bash
# 1. Emulador (deixe rodando)
npx firebase-tools emulators:start --only firestore --project demo-exercise-catalog

# 2. Dados: importa os exercícios e catálogos no emulador (Git Bash, outro terminal)
cd ../exercise-catalog-importer
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_PROJECT_ID=demo-exercise-catalog \
GOOGLE_APPLICATION_CREDENTIALS= EXERCISES_SOURCE_DIR=../setup/data/exercises/pt-BR \
  scripts/import-exercises.sh FULL --firebase.project-id=demo-exercise-catalog
```

`.env` para o emulador:

```env
VITE_FIREBASE_API_KEY=demo
VITE_FIREBASE_PROJECT_ID=demo-exercise-catalog
VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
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
  config/firebase.ts           inicialização do Firebase (env + emulador opcional)
  models/exercise.ts           interfaces
  services/exerciseService.ts  listagem paginada, contagem, criar, editar, excluir
  services/catalogService.ts   coleções muscles, bodyParts, equipment
  utils/                       validação e rótulos
  components/                  tabela, formulário, modais, campos de lista
  pages/ExercisesPage.tsx      página de gerenciamento
```
