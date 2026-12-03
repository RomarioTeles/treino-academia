# Design — Importador do catálogo de exercícios (Firestore)

> Fonte de contexto do projeto. Mantenha sincronizado com o código: qualquer decisão alterada
> durante o desenvolvimento deve ser registrada aqui (seção "Decisões") antes ou junto da mudança.

## 1. Visão geral

Aplicação de linha de comando (sem servidor web) em `exercise-catalog-importer/`.
Um único Job Spring Batch lê os JSONs traduzidos, valida, calcula o hash de conteúdo e
grava no Cloud Firestore em lotes, gerando um relatório JSON por execução.

```text
JSONs pt-BR (fonte de verdade)          Cloud Firestore
          │                                  ▲
          ▼                                  │ WriteBatch (1 commit por chunk)
ExerciseItemReader → ExerciseItemProcessor → ExerciseItemWriter
 (1 arquivo/vez)      (validação + hash)      (planejamento FULL/INCREMENTAL)
          │                  │                     │
          └──────── ImportStatistics ──────────────┘
                           │
                  ImportJobListener → relatório JSON + código de saída
```

Aplicativos Personal/Aluno → Firebase SDK → `exercises/{id}` (somente leitura, protegido por
`firestore.rules`). O importador usa o Admin SDK (ignora as regras) com uma Service Account de
permissões mínimas.

## 2. Tecnologias e versões (verificadas no Maven Central em 2026-12)

| Componente | Versão | Observação |
|---|---|---|
| Java | 21 | `maven.compiler.release=21` |
| Spring Boot | 4.2.0 | `spring-boot-starter-parent` |
| Spring Batch | 6.1.0 | gerenciado pelo Boot; `spring-boot-starter-batch` (sem JDBC) |
| Spring Framework | 7.1.0 | gerenciado pelo Boot |
| Firebase Admin SDK | 9.12.0 | `com.google.firebase:firebase-admin` |
| Google Cloud libraries-bom | 26.93.0 | mesmo BOM usado pelo Firebase Admin 9.12.0 |
| Jackson | 3.1.x (`tools.jackson`) | gerenciado pelo Boot 4 |
| Testes | JUnit Jupiter, AssertJ, Mockito | via `spring-boot-starter-test` |

### Compatibilidade identificada

- **Spring Batch 6 sem banco:** o Boot 4 separou `spring-boot-starter-batch`, que usa um
  `ResourcelessJobRepository` em memória, de `spring-boot-starter-batch-jdbc`. Como o catálogo não
  usa banco, adotamos o primeiro. Consequência: os metadados de execução não persistem entre
  execuções, e o `executionId` é único apenas dentro da JVM. O nome do arquivo de relatório inclui
  data e hora para garantir unicidade.
- **Pacotes do Batch 6:** as classes de item ficam em `org.springframework.batch.infrastructure.item`,
  `Job` em `org.springframework.batch.core.job`, `Step` em `...core.step` e listeners em
  `...core.listener`. O chunk do modelo novo é configurado com `StepBuilder#chunk(int)`.
- **gRPC e protobuf:** o Boot 4.2 gerencia gRPC 1.84.1 e protobuf 4.36.2. Para que as bibliotecas
  Google usem as versões testadas pelo Firebase, importamos `libraries-bom:26.93.0` no
  `dependencyManagement` do projeto, que tem precedência sobre o BOM herdado do parent.
- **Jackson 2 e 3:** o Boot 4 usa Jackson 3 (`tools.jackson`). As bibliotecas Google usam Gson e
  Jackson 2 internamente. Os dois convivem porque têm pacotes diferentes. O código do importador usa
  apenas Jackson 3.
- **Limite de lote do Firestore:** a tabela atual de limites lista 10 MiB por requisição e 1 MiB por
  documento; o antigo limite fixo de 500 escritas por commit não aparece mais. Adotamos teto
  conservador de **500 documentos por chunk** (1 escrita por documento) e padrão 100 (~200 KB por
  commit com o catálogo atual).

## 3. Componentes

Pacote base: `br.com.academia.exercisecatalog` (pendência P3).

| Pacote | Classe | Responsabilidade |
|---|---|---|
| raiz | `ExerciseCatalogImporterApplication` | `main`. Encerra a JVM com `SpringApplication.exit`, propagando o código de saída. |
| `config` | `ImportProperties` | `app.exercise-import.*` (record validado no construtor). |
| `config` | `FirebaseProperties` | `firebase.project-id`, `firebase.credentials-path`. |
| `config` | `FirebaseConfig` | Cria `FirebaseApp` e `Firestore` sob demanda (`@Lazy`). Escolhe as credenciais: arquivo, emulador ou ADC. Fecha os recursos no shutdown. |
| `config` | `JsonConfig` | `JsonMapper`s do Jackson 3: leitura, hash canônico e relatório. |
| `domain` | `Exercise`, `Muscles` | Modelo tipado (records) para validação. |
| `domain` | `ExerciseSource` | Item lido: nome do arquivo, mapa bruto, `Exercise` e erro de leitura. |
| `domain` | `ExerciseDocument` | Item processado: id, arquivo, dados do documento e `contentHash`. |
| `domain` | `ExerciseValidator` | Regras do Requisito 2. Retorna a lista de violações. |
| `domain` | `ContentHasher` | SHA-256 do JSON canônico (chaves ordenadas, sem `_metadata`). |
| `domain` | `ImportMode` | `FULL`, `INCREMENTAL`. |
| `batch` | `ExerciseImportJobConfig` | Define o Job `exerciseImportJob` e o Step `exerciseImportStep` (chunk). |
| `batch` | `ExerciseItemReader` | `ItemStreamReader`: lista os caminhos `*.json` em ordem e lê um arquivo por `read()`. |
| `batch` | `ExerciseItemProcessor` | Valida e monta o `ExerciseDocument`. Item inválido → registra falha e retorna `null` (filtrado). |
| `batch` | `ExerciseItemWriter` | Busca o estado atual, planeja as gravações e grava. Em caso de falha, registra e não interrompe o Job. |
| `batch` | `ImportJobListener` | Inicializa as estatísticas, grava o relatório (inclusive se o Job falhar) e define o status de saída. |
| `batch` | `ImportExitCodeGenerator` | Código de saída: 0, 1 (Job falhou) ou 2 (falhas de itens). |
| `sync` | `SyncPlanner` | Função pura: (modo, documentos, estado remoto) → criar, atualizar ou sem alteração. |
| `sync` | `ExerciseCatalogStore` | Porta de persistência: `findStates(ids)` e `saveAll(docs)`. |
| `infrastructure.firestore` | `FirestoreExerciseRepository` | Implementa a porta com `getAll` e `WriteBatch`, com novas tentativas e espera crescente. |
| `report` | `ImportStatistics` | Contadores e erros da execução corrente. |
| `report` | `ImportReport`, `ImportError` | Formato do relatório. |
| `report` | `ImportReportWriter` | Grava o relatório em `report-directory`. |

Não existem controllers nem dependência web: a aplicação roda com
`spring.main.web-application-type=none`.

## 4. Modelo de dados

### Documento `exercises/{id}`

O documento é o **mapa JSON do arquivo de origem, sem alterações**, mais:

- `active: true`, somente se o arquivo não tiver `active` (Requisito 3.3);
- `_metadata: { contentHash: "<sha-256 hex>" }`, campo administrativo único.

Não há timestamps nem outros campos. Assim, executar de novo produz exatamente o mesmo documento
(idempotência), e o documento fica simples para os aplicativos.

```json
{
  "id": "0br45wL",
  "name": "...",
  "originalName": "...",
  "gifUrl": "https://static.exercisedb.dev/media/0br45wL.gif",
  "muscles": { "primary": ["GLUTEOS"], "secondary": ["QUADRICEPS"] },
  "bodyParts": ["COXAS"],
  "equipment": ["PESO_CORPORAL"],
  "instructions": ["..."],
  "translations": { "language": "pt-BR", "translated": true, "pending": [], "reviewed": true, "reviewVersion": 1, "needsManualReview": false },
  "active": true,
  "_metadata": { "contentHash": "9f2c..." }
}
```

Os campos extras de `translations` (`reviewed`, `reviewVersion`, `needsManualReview`), gerados pela
revisão de qualidade, são preservados por fazerem parte do JSON de origem.

### Hash de conteúdo

`SHA-256(JSON canônico do documento sem _metadata)`. O JSON canônico tem as chaves de objetos
ordenadas, a ordem das listas preservada (é semântica) e codificação UTF-8. O resultado é gravado
em hexadecimal minúsculo.

## 5. Fluxo de importação

1. `ImportJobListener.beforeJob`: zera `ImportStatistics` e registra o modo e o horário de início.
2. `ExerciseItemReader.open`: valida a pasta, lista os caminhos `*.json` (ordenados) e conta os
   arquivos ignorados. Só os caminhos ficam em memória.
3. `read()`: lê um arquivo, desserializa para o mapa bruto (preservação) e para `Exercise` (tipado).
   Se houver erro de sintaxe ou de tipo, `ExerciseSource.parseError` é preenchido.
4. `ExerciseItemProcessor`: erro de leitura ou violações do `ExerciseValidator` → `ImportStatistics`
   registra a falha (etapa `VALIDATION`) e retorna `null`. Caso contrário, monta os dados (com
   `active`), calcula o hash e verifica o tamanho (< 1 MiB).
5. `ExerciseItemWriter` (por chunk de até `chunk-size`):
   1. `store.findStates(ids)`, uma leitura `getAll` por chunk, com novas tentativas;
   2. `SyncPlanner.plan(mode, docs, states)`;
   3. `store.saveAll(paraGravar)`, um `WriteBatch` com novas tentativas;
   4. registra `created`, `updated` e `unchanged`. Se as tentativas se esgotarem, registra os itens do
      lote como falha (etapa `PERSISTENCE`) e segue para o próximo chunk.
6. `ImportJobListener.afterJob`: monta o `ImportReport`, grava o arquivo e, se houver falhas, define
   `ExitStatus` como `COMPLETED_WITH_FAILURES`.
7. `main` → `SpringApplication.exit` → `ImportExitCodeGenerator`.

### Regras do `SyncPlanner`

| Estado remoto | FULL | INCREMENTAL |
|---|---|---|
| inexistente | gravar → `created` | gravar → `created` |
| existe, hash diferente ou ausente | gravar → `updated` | gravar → `updated` |
| existe, mesmo hash | **gravar** → `unchanged` | não gravar → `unchanged` |

`set()` sem merge substitui o documento inteiro. Com isso, campos adicionados manualmente no
console são removidos no próximo FULL ou na próxima atualização, e o JSON continua sendo a fonte
de verdade. Documentos sem arquivo correspondente nunca são lidos nem alterados.

## 6. Configuração

| Propriedade | Variável/argumento | Padrão |
|---|---|---|
| `spring.batch.job.enabled` | `--spring.batch.job.enabled=true` | `false` |
| `firebase.project-id` | `FIREBASE_PROJECT_ID` | vazio (obrigatório; usa o da credencial se houver) |
| `firebase.credentials-path` | `GOOGLE_APPLICATION_CREDENTIALS` | vazio → ADC |
| `app.exercise-import.source-directory` | `--app.exercise-import.source-directory` | `./data/exercises/pt-BR` |
| `app.exercise-import.report-directory` | idem | `./data/exercises/reports/firestore-import` |
| `app.exercise-import.collection` | idem | `exercises` |
| `app.exercise-import.chunk-size` | idem | `100` (1–500) |
| `app.exercise-import.mode` | idem | `FULL` |
| `app.exercise-import.max-retries` | idem | `3` (0–10; tentativas extras) |
| `app.exercise-import.retry-backoff` | idem | `500ms` (espera dobrada a cada tentativa) |
| `FIRESTORE_EMULATOR_HOST` | variável de ambiente | ausente → Firestore real |

Códigos de saída: `0` sucesso sem falhas, `2` concluído com falhas de itens, `1` falha do Job
(pasta inexistente, credenciais, configuração inválida).

## 7. Segurança

- **Clientes (aplicativos):** `firestore.rules` permite `read` com `request.auth != null` e nega
  `write`. Os aplicativos usam o Firebase SDK com Firebase Auth e nunca recebem credenciais
  administrativas.
- **Usuários (`users`):** administradores leem e escrevem; o personal lê o próprio documento
  (`uid == request.auth.uid`) e atualiza só `name`/`updatedAt`. As Cloud Functions do `app-personal`
  ficam em `exercise-catalog-importer/functions/` e usam o Admin SDK (detalhes em
  `../app-personal-auth/design.md`).
- **Importador:** Service Account dedicada com **papel personalizado** contendo apenas
  `datastore.entities.get` (para `batchGet`), `datastore.entities.create` e
  `datastore.entities.update` (para `commit` de `set` sem precondição). Sem
  `datastore.entities.delete`, a exclusão fica impossível também por IAM. Alternativa mais ampla:
  `roles/datastore.user`.
- **Credenciais:** fora do repositório, informadas por `GOOGLE_APPLICATION_CREDENTIALS` ou ADC
  (`gcloud auth application-default login`, metadata server no Google Cloud). O `.gitignore` bloqueia
  arquivos de credencial. As mensagens de erro nunca imprimem o conteúdo da credencial.

## 8. Tratamento de erros

| Situação | Comportamento |
|---|---|
| Pasta de origem inexistente | `ItemStreamException` → Job `FAILED` → relatório gravado, saída 1 |
| JSON inválido ou tipo errado | Falha `VALIDATION` no relatório; Job continua |
| Violação de validação | Falha `VALIDATION` com todos os motivos; Job continua |
| Falha transitória do Firestore | Nova tentativa com espera crescente (`max-retries`) |
| Falha persistente de leitura ou gravação | Itens do chunk → falha `PERSISTENCE`; Job continua; saída 2 |
| Credencial ou Project ID inválidos | `FirebaseInitializationException` → Job `FAILED`, saída 1 |
| Configuração inválida | Falha na inicialização do contexto, saída 1 |

## 9. Estratégia de testes

| Nível | Escopo | Infraestrutura |
|---|---|---|
| Unitário | `ExerciseValidator`, `ContentHasher`, `SyncPlanner`, leitura e desserialização, processor, writer (store mockado), repositório com `Firestore` mockado (novas tentativas e falha de commit), `ImportProperties` | JUnit 5, Mockito, `@TempDir` |
| Job (sem Firestore) | Job completo com store em memória: chunks, filtragem de inválidos, idempotência FULL/INCREMENTAL, relatório | `@SpringBootTest` + `JobOperator` |
| Integração | Importação real no emulador: criação com IDs originais, estrutura preservada, reexecução sem duplicar, INCREMENTAL sem gravações (`updateTime` inalterado), atualização de alterado, preservação de documento removido localmente | Firebase Emulator Suite (`FIRESTORE_EMULATOR_HOST`) |
| Regras | Leitura sem auth → negada; com auth → permitida; escrita com auth → negada | REST do emulador com token de teste não assinado |

Os testes de integração (`*IT`) rodam no `maven-failsafe` e só são habilitados quando
`FIRESTORE_EMULATOR_HOST` está definido. Projeto do emulador: `demo-exercise-catalog` (o prefixo
`demo-` impede acesso a recursos reais).

## 10. Decisões arquiteturais

| # | Decisão | Motivo |
|---|---|---|
| D1 | Sem API REST, controllers ou dependência web | Requisito 11; os aplicativos leem o Firestore diretamente |
| D2 | Sem banco relacional; Batch com `ResourcelessJobRepository` | O catálogo vive no Firestore; metadados de execução são dispensáveis (1 Job por JVM) |
| D3 | JSONs são a fonte de verdade; documento = JSON + `active` + `_metadata` | Preservação da estrutura e idempotência |
| D4 | Validação usa o objeto tipado; gravação usa o mapa bruto | Validação forte sem perder campos não modelados |
| D5 | Item inválido é filtrado (`null`) e registrado, sem skip policy | Simples, explícito e compatível com o novo modelo de chunk do Batch 6 |
| D6 | Novas tentativas implementadas no repositório, não na política do Step | Controle fino de espera e de registro; isola o Firestore |
| D7 | Falha de persistência não interrompe o Job; código de saída 2 | Requisito 3.8; os demais chunks continuam publicados |
| D8 | FULL regrava todos; "unchanged" no FULL = hash igual (ainda assim regravado) | Reconstrução completa com contagem informativa |
| D9 | Firebase inicializado sob demanda (`@Lazy`) | Requisito 7.7; o contexto sobe sem credenciais quando o Job está desabilitado |
| D10 | `libraries-bom` importado no projeto | Evita conflito de gRPC e protobuf com o BOM do Boot |
| D11 | Chunk limitado a 500 | Teto conservador; o limite documentado atual é 10 MiB por requisição |
| D12 | Papel IAM personalizado sem `delete` | Menor privilégio; reforça o Requisito 11.5 |
| D13 | Emulador via `npx firebase-tools` (sem dependência Java extra) | Evita Testcontainers ou outras dependências |
| D14 | Job **sem** `JobParametersIncrementer` | No Batch 6 o incrementer faz o framework ignorar parâmetros informados (`mode=INCREMENTAL` era descartado — detectado em teste). Com repositório em memória não há histórico entre JVMs |
| D15 | Modo efetivo = parâmetro de Job `mode` (opcional) ou `app.exercise-import.mode` | Permite alternar o modo por execução sem mudar propriedades (testes e linha de comando) |
| D16 | Catálogos auxiliares gerados no `setup` (`npm run taxonomy` → `data/exercises/taxonomy/*.json`) a partir dos valores usados nos exercícios + rótulos do glossário | O glossário e o `normalizeEnumValue` que geraram os IDs ficam no `setup`; o Java não duplica a tabela de rótulos |
| D17 | Importação dos catálogos em um segundo Step (`taxonomyImportStep`, Tasklet) que reutiliza `ExerciseDocument`, `SyncPlanner`, `ContentHasher` e `FirestoreExerciseRepository` (uma instância por coleção) | Mesmas garantias (hash, FULL/INCREMENTAL, retry, sem exclusão) sem código novo de persistência; 78 itens não justificam um Step chunk-oriented |
| D18 | `app.taxonomy-import.source-directory` opcional (ausente = Step ignorado); o script sempre a informa e exige a pasta | Mantém os testes e execuções existentes inalterados; no uso normal (script) os catálogos são obrigatórios |

## 11. Pendências

Ver a tabela "Pendências" em `requirements.md` (P1–P6).

## 12. Catálogos auxiliares (Requisito 12)

```
setup:    pt-BR/*.json ──(valores usados)──┐
          glossary.js ──(rótulos)──────────┴─> npm run taxonomy ─> data/exercises/taxonomy/
                                                                    bodyParts.json, equipment.json, muscles.json
importer: exerciseImportStep ─> taxonomyImportStep ─> coleções bodyParts / equipment / muscles
```

- Documento: `{ id: "DELTOIDE", name: "Deltoide", active: true, _metadata: { contentHash } }`.
- Validação de cada item: `id` no formato de enum, `name` não vazio, `active` booleano se presente,
  sem `_metadata`, sem IDs duplicados. Arquivo ausente/inválido = falha da coleção (código 2).
- Pasta configurada mas inexistente = falha do Job (código 1); o script verifica antes (código 3).
- Relatório: campo `taxonomy` com `sourceDirectory`, resumo por coleção
  (`total`, `created`, `updated`, `unchanged`, `failed`, `written`) e `errors` próprios. Os contadores
  de topo continuam se referindo apenas aos exercícios.

## 13. Limitações conhecidas

- Os catálogos auxiliares não são conferidos contra os exercícios no Java: a cobertura é garantida
  na geração (`npm run taxonomy` usa os valores dos exercícios). Regere após mudar os exercícios.
- Valores que deixarem de ser usados nos exercícios continuam nas coleções (não há exclusão) e
  deixam de constar nos arquivos gerados; a remoção, se desejada, é manual no console.
- O gerador sempre grava `active: true`; desativar um item exige editar o arquivo gerado (e a edição
  é perdida na próxima geração).

- `executionId` vem do `ResourcelessJobRepository`: é único só dentro da JVM (sempre `1` em
  execuções isoladas). O nome do arquivo de relatório inclui timestamp para não sobrescrever.
- O modo INCREMENTAL compara o hash do JSON com `_metadata.contentHash`. Uma edição manual no
  console que não altere esse campo não é detectada; use FULL para restaurar o catálogo.
- `spring-jdbc` entra como dependência transitiva obrigatória de `spring-batch-core` 6.1.0. Não há
  driver, `DataSource` nem banco: o repositório de Job é em memória.
- Exclusões nunca são propagadas: um JSON removido da pasta continua no Firestore (por requisito).
- Se o `~/.m2/settings.xml` da máquina apontar para um mirror inacessível, use um settings vazio
  (`mvn -s <arquivo-vazio> ...`) para baixar do Maven Central. Não é um problema do projeto.
- O Mockito exibe aviso de self-attach do agente no JDK 21 (apenas aviso, sem efeito nos testes).
