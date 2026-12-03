# exercise-catalog-importer

Ferramenta **administrativa** (linha de comando) que importa e sincroniza o catálogo de exercícios a
partir dos JSONs traduzidos (`exercises/pt-BR/*.json`) para a coleção `exercises` do
**Google Cloud Firestore**, usando Java 21, Spring Boot 4.2 e Spring Batch 6.

- **Não há API REST.** Os aplicativos Personal e Aluno leem o Firestore diretamente pelo Firebase SDK.
- Os **JSONs são a fonte de verdade**; o Firestore é o destino de publicação.
- A importação é **idempotente**: executar de novo com os mesmos arquivos produz o mesmo estado final.
- Nenhum documento é excluído automaticamente.

Especificação completa (requisitos, design, decisões e tarefas): `../.kiro/specs/exercise-catalog-importer/`.

---

## 1. Pré-requisitos

| Ferramenta | Versão | Uso |
|---|---|---|
| Java (JDK) | 21+ | build e execução |
| Maven | 3.9+ | build e testes |
| Node.js / npx | 18+ | Firebase CLI (`npx firebase-tools`) para o emulador e para publicar as regras |
| Google Cloud CLI (`gcloud`) | opcional | Service Account, IAM e Application Default Credentials |

Build:

```bash
mvn package            # gera target/exercise-catalog-importer.jar e roda os testes unitários
```

> Se o seu `~/.m2/settings.xml` tiver um *mirror* inacessível na rede atual, use um settings
> alternativo apenas para o build: `mvn -s caminho/settings-central.xml package`.

## 2. Criar o projeto Firebase

1. Acesse <https://console.firebase.google.com> → **Adicionar projeto** (ou use um projeto Google Cloud existente).
2. Anote o **Project ID** (ex.: `academia-prod`). Ele será o valor de `FIREBASE_PROJECT_ID`.
3. Ative o **Firebase Authentication** com os provedores que os aplicativos usarão (as regras exigem
   usuário autenticado para ler o catálogo).

## 3. Habilitar o Cloud Firestore

1. Console Firebase → **Firestore Database** → **Criar banco de dados**.
2. Escolha o modo **Produção** (as regras deste projeto serão publicadas em seguida) e a região.

## 4. Criar a Service Account do importador (permissões mínimas)

O Admin SDK **ignora as Security Rules**; quem limita o importador é o IAM. Use uma Service Account
dedicada com um **papel personalizado** contendo apenas o necessário:

| Permissão | Para quê |
|---|---|
| `datastore.entities.get` | ler o estado atual em lote (`getAll` / `batchGet`) |
| `datastore.entities.create` | criar documentos (`set` em `WriteBatch`) |
| `datastore.entities.update` | substituir documentos existentes (`set` em `WriteBatch`) |

Sem `datastore.entities.delete`: exclusões ficam impossíveis também por IAM.

```bash
PROJECT_ID=seu-project-id

gcloud iam roles create exerciseCatalogImporter --project="$PROJECT_ID" \
  --title="Exercise catalog importer" \
  --description="Leitura e gravação de documentos do catálogo, sem exclusão" \
  --permissions=datastore.entities.get,datastore.entities.create,datastore.entities.update

gcloud iam service-accounts create exercise-catalog-importer --project="$PROJECT_ID" \
  --display-name="Exercise catalog importer"

gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:exercise-catalog-importer@${PROJECT_ID}.iam.gserviceaccount.com" \
  --role="projects/${PROJECT_ID}/roles/exerciseCatalogImporter"
```

Alternativa mais ampla (não recomendada): papel predefinido `roles/datastore.user`.
**Não** use as contas `firebase-adminsdk` com papel de Editor/Owner.

## 5. Configurar as credenciais

**Nunca** coloque a chave dentro do repositório (o `.gitignore` bloqueia padrões comuns de credenciais).

Opção A — arquivo de chave (máquina administrativa):

```bash
gcloud iam service-accounts keys create ~/.secrets/exercise-catalog-importer.json \
  --iam-account="exercise-catalog-importer@${PROJECT_ID}.iam.gserviceaccount.com"
chmod 600 ~/.secrets/exercise-catalog-importer.json
export GOOGLE_APPLICATION_CREDENTIALS=~/.secrets/exercise-catalog-importer.json
```

Opção B — **Application Default Credentials** (sem arquivo de chave):

- localmente, com personificação da Service Account:
  `gcloud auth application-default login --impersonate-service-account=exercise-catalog-importer@${PROJECT_ID}.iam.gserviceaccount.com`
- no Google Cloud (Cloud Run Jobs, GCE, GKE): associe a Service Account ao recurso; as credenciais
  vêm do metadata server e `GOOGLE_APPLICATION_CREDENTIALS` fica vazio.

Ordem usada pelo importador: emulador (`FIRESTORE_EMULATOR_HOST`) → arquivo
(`firebase.credentials-path` / `GOOGLE_APPLICATION_CREDENTIALS`) → ADC. Falhas geram mensagem
clara, sem exibir o conteúdo da credencial. O Firebase só é inicializado quando a importação roda.

## 6. Configurar o Project ID

```bash
export FIREBASE_PROJECT_ID=seu-project-id
```

Se vazio, é usado o `project_id` da Service Account (quando houver).

## 7. Security Rules

Arquivo `firestore.rules`:

```javascript
// exercises, muscles, bodyParts, equipment
allow read: if signedIn();   // usuários autenticados no Firebase Auth
allow write: if isAdmin();   // só administradores do painel app-admin (documento admins/{uid})

match /admins/{uid} {        // cada usuário lê o próprio documento; escrita só pelo console
  allow read: if signedIn() && request.auth.uid == uid;
  allow write: if false;
}
```

Coleção `users` (usada por `app-admin` e `app-personal`):

```javascript
allow read: if isAdmin() || (signedIn() && resource.data.uid == request.auth.uid);
allow create, delete: if isAdmin();
allow update: if isAdmin() || isOwnNameUpdate(); // dono: só `name` e `updatedAt`, e-mail verificado
```

Publicar:

```bash
npx firebase-tools deploy --only firestore:rules --project "$FIREBASE_PROJECT_ID"
```

Não substitua por regras permissivas. Os aplicativos usam apenas o Firebase SDK com usuário
autenticado e **nunca** recebem credenciais administrativas. As regras são verificadas
automaticamente no emulador (`FirestoreSecurityRulesIT`).

## 8. Importação FULL

Grava todos os exercícios válidos: cria os inexistentes e substitui o conteúdo dos existentes
(restaurando também documentos editados manualmente). Documentos sem JSON correspondente são preservados.

```bash
java -jar target/exercise-catalog-importer.jar \
  --spring.batch.job.enabled=true \
  --app.exercise-import.mode=FULL \
  --app.exercise-import.source-directory=../setup/data/exercises/pt-BR

# ou pelo script (verifica Java, credenciais e pasta, e propaga o código de saída):
EXERCISES_SOURCE_DIR=../setup/data/exercises/pt-BR scripts/import-exercises.sh FULL
```

## 9. Importação INCREMENTAL

Calcula o SHA-256 do conteúdo de cada exercício e compara com `_metadata.contentHash` do documento.
Só grava exercícios novos ou alterados.

```bash
java -jar target/exercise-catalog-importer.jar \
  --spring.batch.job.enabled=true \
  --app.exercise-import.mode=INCREMENTAL \
  --app.exercise-import.source-directory=../setup/data/exercises/pt-BR

EXERCISES_SOURCE_DIR=../setup/data/exercises/pt-BR scripts/import-exercises.sh INCREMENTAL
```

> O modo também pode ser passado como parâmetro de Job (sem `--`): `java -jar ... mode=INCREMENTAL`.
> O INCREMENTAL não detecta edições feitas direto no console (o hash armazenado não muda); para
> restaurar o catálogo, use FULL.

### Configurações

| Propriedade | Variável / argumento | Padrão |
|---|---|---|
| `spring.batch.job.enabled` | `--spring.batch.job.enabled=true` | `false` (não importa ao subir) |
| `firebase.project-id` | `FIREBASE_PROJECT_ID` | — |
| `firebase.credentials-path` | `GOOGLE_APPLICATION_CREDENTIALS` | vazio → ADC |
| `app.exercise-import.source-directory` | `--app.exercise-import.source-directory=` | `./data/exercises/pt-BR` |
| `app.exercise-import.report-directory` | idem | `./data/exercises/reports/firestore-import` |
| `app.exercise-import.collection` | idem | `exercises` |
| `app.exercise-import.chunk-size` | idem | `100` (1 a 500; 1 `WriteBatch` por chunk) |
| `app.exercise-import.mode` | idem | `FULL` |
| `app.exercise-import.max-retries` | idem | `3` (novas tentativas, espera dobrando) |
| `app.exercise-import.retry-backoff` | idem | `500ms` |

### Códigos de saída

| Código | Significado |
|---|---|
| `0` | concluído sem falhas |
| `2` | concluído, mas há exercícios com falha (ver relatório) |
| `1` | o Job falhou (pasta inexistente, credenciais, erro inesperado) |
| `3` | (somente o script) pré-requisito ausente |

## 10. Relatórios

Um arquivo por execução em `data/exercises/reports/firestore-import/`
(`firestore-import-<data-hora>-exec<id>-<modo>.json`), gravado também quando o Job falha.

```json
{
  "executionId": 1,
  "startedAt": "2026-12-02T10:00:00.123-03:00",
  "finishedAt": "2026-12-02T10:00:41.456-03:00",
  "mode": "INCREMENTAL",
  "status": "COMPLETED",
  "sourceDirectory": "/.../pt-BR",
  "collection": "exercises",
  "totalFiles": 1500,
  "ignoredFiles": 0,
  "processed": 1500,
  "created": 0,
  "updated": 3,
  "unchanged": 1497,
  "failed": 0,
  "written": 3,
  "errors": []
}
```

| Campo | Significado |
|---|---|
| `totalFiles` / `ignoredFiles` | arquivos `.json` encontrados / outros arquivos ignorados |
| `processed` | exercícios lidos |
| `created` / `updated` / `unchanged` | documento não existia / existia com outro hash / mesmo hash |
| `written` | documentos efetivamente gravados (no INCREMENTAL, os `unchanged` não são gravados) |
| `failed` | exercícios com falha; `created + updated + unchanged + failed = processed` |
| `errors[]` | `file`, `exerciseId`, `stage` (`VALIDATION`, `PERSISTENCE` ou `JOB`) e `reason` |
| `status` | `COMPLETED`, `COMPLETED_WITH_FAILURES` ou `FAILED` |

O `executionId` vem do repositório de Jobs em memória (não persiste entre execuções); a data e hora
no nome do arquivo garantem um arquivo por execução.

### Estrutura do documento no Firestore

`exercises/{id}` = conteúdo do JSON, sem alterações, mais `active: true` (somente se o JSON não tiver
`active`) e o campo administrativo `_metadata.contentHash`, que os aplicativos podem ignorar.

### Catálogos auxiliares: `bodyParts`, `equipment`, `muscles`

Cada valor categórico usado nos exercícios vira um documento com o próprio valor como ID:

```json
// muscles/DELTOIDE
{ "id": "DELTOIDE", "name": "Deltoide", "active": true, "_metadata": { "contentHash": "..." } }
```

Os arquivos de origem são gerados no projeto `setup` a partir dos exercícios pt-BR e dos rótulos de
`scripts/lib/glossary.js` (um valor sem rótulo interrompe a geração):

```bash
cd ../setup && npm run taxonomy   # -> data/exercises/taxonomy/{bodyParts,equipment,muscles}.json
```

O script importa os catálogos logo após os exercícios, com o mesmo modo (FULL/INCREMENTAL). A pasta
vem de `TAXONOMY_SOURCE_DIR` (padrão: `<EXERCISES_SOURCE_DIR>/../taxonomy`) e é obrigatória no
script. Executando o JAR diretamente, informe `--app.taxonomy-import.source-directory=...`; sem ela a
etapa é ignorada. O relatório traz o resumo por coleção no campo `taxonomy`. Depois de mudar as
regras, publique-as: `firebase deploy --only firestore:rules --project <PROJECT_ID>`.

## 11. Testes e Firebase Emulator

```bash
mvn test        # unitários + Job completo com catálogo em memória (sem Firebase)

# integração real (Admin SDK, WriteBatch, Security Rules) no Firestore Emulator:
npx firebase-tools emulators:exec --only firestore --project demo-exercise-catalog "mvn verify"
```

- Os testes `*IT` só rodam quando `FIRESTORE_EMULATOR_HOST` está definido (o `emulators:exec` define).
- O projeto `demo-exercise-catalog` é exclusivo do emulador: nenhum teste acessa o Firebase real.
- O emulador carrega o `firestore.rules` pelo `firebase.json`.

Importar o catálogo real no emulador (validação manual):

```bash
mvn package -DskipTests
npx firebase-tools emulators:exec --only firestore --project demo-exercise-catalog \
  "java -jar target/exercise-catalog-importer.jar --spring.batch.job.enabled=true \
     --firebase.project-id=demo-exercise-catalog \
     --app.exercise-import.source-directory=../setup/data/exercises/pt-BR"
```

## Estrutura

```text
exercise-catalog-importer/
├── data/exercises/{pt-BR,reports/firestore-import}/
├── scripts/import-exercises.sh
├── src/main/java/br/com/academia/exercisecatalog/
│   ├── config/           ImportProperties, FirebaseProperties, FirebaseConfig, FirebaseInitializer, JsonMappers
│   ├── batch/            ExerciseImportJobConfig, ExerciseItemReader/Processor/Writer, ImportJobListener, ImportExitCodeGenerator
│   ├── domain/           Exercise, ExerciseSource, ExerciseDocument, ExerciseValidator, ContentHasher, ImportMode
│   ├── sync/             SyncPlanner, ExerciseCatalogStore, RemoteState, SyncOutcome
│   ├── infrastructure/firestore/  FirestoreExerciseRepository
│   └── report/           ImportStatistics, ImportReport, ImportError, ImportReportWriter
├── src/test/java/...     unitários, Job com store em memória, *IT no emulador
├── functions/            Cloud Functions do app-personal (TypeScript, Node 24)
├── firestore.rules
├── firebase.json
└── pom.xml
```
