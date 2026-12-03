# Requisitos — Importador do catálogo de exercícios (Firestore)

## Introdução

O `exercise-catalog-importer` é uma **ferramenta administrativa** em Java/Spring Boot/Spring Batch.
Ela importa e sincroniza o catálogo de exercícios a partir dos arquivos JSON traduzidos
(`exercises/pt-BR/*.json`) para a coleção `exercises` do Google Cloud Firestore.

A ferramenta é independente dos aplicativos **Personal** e **Aluno**. Os aplicativos leem o catálogo
diretamente do Firestore com o Firebase SDK. Não existe API REST, controller ou endpoint.
Os arquivos JSON são a **fonte de verdade** do catálogo. O Firestore é o destino de publicação.

### Escopo

- Dentro do escopo: leitura e validação dos JSONs, gravação idempotente no Firestore (modos FULL e
  INCREMENTAL), relatórios por execução, Security Rules da coleção, script de execução,
  testes (unitários e com Firebase Emulator Suite) e documentação.
- Fora do escopo: API REST, armazenamento do catálogo em PostgreSQL, armazenamento de GIFs,
  tradução ou alteração dos JSONs, exclusão de documentos, aplicativos clientes.

### Glossário

- **Arquivo de origem**: arquivo `*.json` da pasta de origem (padrão `./data/exercises/pt-BR`).
- **Documento**: documento `exercises/{id}` no Firestore.
- **Conteúdo do exercício**: os dados do arquivo de origem mais o campo `active`.
- **Hash de conteúdo**: SHA-256 do conteúdo do exercício serializado de forma canônica.
- **Campo administrativo**: `_metadata`, de uso exclusivo do importador.

---

## Requisito 1 — Leitura dos arquivos de origem

**História:** como administrador, quero que o importador leia os JSONs da pasta configurada,
para publicar o catálogo sem preparo manual.

### Critérios de aceite

1. QUANDO o Job iniciar, o sistema DEVE localizar todos os arquivos com extensão `.json` (sem
   diferenciar maiúsculas) da pasta de origem configurada (`app.exercise-import.source-directory`,
   padrão `./data/exercises/pt-BR`).
2. O sistema DEVE ignorar arquivos que não tenham extensão `.json` e informar a quantidade ignorada
   no relatório.
3. O sistema DEVE ler e desserializar **um arquivo por vez**, sem carregar todos os exercícios na
   memória ao mesmo tempo.
4. QUANDO um arquivo não for um JSON válido ou não tiver a estrutura esperada, o sistema DEVE
   registrá-lo como falha (arquivo e motivo) e continuar com os demais.
5. SE a pasta de origem não existir ou não puder ser lida, ENTÃO o Job DEVE falhar com mensagem clara
   e código de saída diferente de zero.
6. O sistema NÃO DEVE modificar os arquivos de origem.

## Requisito 2 — Validação dos exercícios

**História:** como administrador, quero que exercícios inválidos sejam barrados antes da gravação,
para não publicar dados corrompidos aos aplicativos.

### Critérios de aceite

1. O sistema DEVE rejeitar o exercício quando `id` estiver ausente ou vazio, ou não for um ID de
   documento Firestore válido (sem `/`, diferente de `.` e `..`, não casar com `__.*__`, até
   1.500 bytes).
2. O sistema DEVE rejeitar o exercício quando `id` for diferente do nome do arquivo sem a extensão.
3. O sistema DEVE rejeitar o exercício quando `name` estiver ausente ou vazio.
4. O sistema DEVE rejeitar o exercício quando `gifUrl` estiver ausente ou não for uma URL absoluta
   `http`/`https` com host.
5. O sistema DEVE rejeitar o exercício quando `muscles` estiver ausente, quando `muscles.primary`
   estiver vazio ou quando `muscles.secondary` estiver ausente (lista vazia é permitida).
6. O sistema DEVE rejeitar o exercício quando `bodyParts`, `equipment` ou `instructions` estiverem
   ausentes ou vazios, ou quando houver instrução vazia.
7. O sistema DEVE rejeitar o exercício quando algum valor categórico (`muscles.primary`,
   `muscles.secondary`, `bodyParts`, `equipment`) não seguir o formato de enum
   `^[A-Z][A-Z0-9_]*$`.
8. O sistema DEVE rejeitar o exercício quando `translations` estiver ausente, quando
   `translations.language` estiver vazio, quando `translations.translated` não for booleano ou quando
   `translations.pending` não for uma lista de textos.
9. O sistema DEVE rejeitar o exercício quando `active` existir e não for booleano.
10. O sistema DEVE rejeitar o exercício cujo documento resultante ultrapasse o limite de tamanho de
    documento do Firestore (1 MiB).
11. O sistema NÃO DEVE traduzir, normalizar ou alterar nenhum valor, inclusive os categóricos.
12. Cada rejeição DEVE ser registrada no relatório com arquivo, identificador (quando houver) e
    motivo, sem interromper a importação dos demais arquivos.

## Requisito 3 — Gravação no Firestore

**História:** como administrador, quero que cada exercício vire um documento com o mesmo ID do
JSON, para que os aplicativos encontrem o catálogo de forma previsível.

### Critérios de aceite

1. O sistema DEVE gravar na coleção configurada (padrão `exercises`), usando o `id` do exercício
   como ID do documento.
2. O documento DEVE conter os mesmos campos e a mesma estrutura do arquivo de origem, inclusive
   campos não previstos explicitamente (ex.: `translations.reviewed`).
3. QUANDO o arquivo de origem não tiver o campo `active`, o sistema DEVE gravar `active: true`.
   QUANDO o arquivo tiver `active`, o valor do arquivo DEVE ser preservado.
4. O sistema DEVE gravar o campo administrativo `_metadata.contentHash` e nenhum outro campo
   adicional.
5. O sistema DEVE usar `WriteBatch` do Firestore, com um commit por chunk.
6. O tamanho do chunk DEVE ser configurável (padrão 100) e limitado a 500 por lote.
7. O sistema NÃO DEVE criar documentos duplicados nem excluir documentos.
8. QUANDO um commit falhar, o sistema DEVE tentar novamente até `max-retries` vezes, com espera
   crescente entre as tentativas. SE todas falharem, ENTÃO os exercícios do lote DEVEM ser
   registrados como falha de persistência, e o Job DEVE continuar com os próximos chunks.
9. O sistema NÃO DEVE armazenar GIFs; apenas a URL (`gifUrl`).

## Requisito 4 — Modo FULL

**História:** como administrador, quero reconstruir o catálogo inteiro a partir dos JSONs.

### Critérios de aceite

1. QUANDO o modo for `FULL`, o sistema DEVE gravar todos os exercícios válidos: criar os
   inexistentes e substituir integralmente o conteúdo dos existentes.
2. O sistema DEVE preservar documentos que não existam mais na origem.
3. Executar `FULL` duas vezes com os mesmos arquivos DEVE produzir o mesmo estado final no Firestore.
4. O relatório DEVE classificar cada exercício como `created` (documento não existia), `updated`
   (existia com hash diferente ou sem hash) ou `unchanged` (existia com o mesmo hash). No FULL, os
   `unchanged` também são regravados.

## Requisito 5 — Modo INCREMENTAL

**História:** como administrador, quero publicar só o que mudou, para economizar gravações e cota.

### Critérios de aceite

1. QUANDO o modo for `INCREMENTAL`, o sistema DEVE calcular o hash de conteúdo de cada exercício e
   compará-lo com `_metadata.contentHash` do documento existente.
2. O sistema DEVE criar documentos inexistentes e atualizar documentos com hash diferente ou ausente.
3. O sistema NÃO DEVE gravar documentos cujo hash seja igual ao local.
4. O hash DEVE ser independente da ordem das chaves no JSON e DEVE mudar quando qualquer valor mudar.
5. O campo `_metadata` NÃO DEVE entrar no cálculo do hash.

## Requisito 6 — Configuração e execução

**História:** como administrador, quero configurar e disparar a importação sem alterar código.

### Critérios de aceite

1. O sistema DEVE permitir configurar externamente: pasta de origem, pasta de relatórios, Project ID,
   caminho das credenciais, tamanho do chunk, modo, número de tentativas e habilitação do Job.
2. O Job NÃO DEVE iniciar automaticamente, a menos que `spring.batch.job.enabled=true`.
3. O Job DEVE poder ser executado por linha de comando (`java -jar ... --spring.batch.job.enabled=true`).
4. O script `scripts/import-exercises.sh` DEVE verificar Java, credenciais e pasta de origem,
   executar o Job e propagar o código de saída. A lógica de importação NÃO DEVE ficar no script.
5. O código de saída DEVE ser `0` quando não houver falhas, `2` quando o Job concluir com falhas de
   itens e outro valor diferente de zero quando o Job falhar.
6. Configurações inválidas (ex.: chunk fora de 1–500) DEVEM impedir a execução com mensagem clara.

## Requisito 7 — Credenciais e inicialização do Firebase

**História:** como administrador, quero usar credenciais externas e seguras.

### Critérios de aceite

1. O sistema DEVE inicializar o Firebase Admin SDK e disponibilizar uma instância de `Firestore`.
2. QUANDO `firebase.credentials-path` estiver preenchido, o sistema DEVE usar esse arquivo de Service
   Account. QUANDO estiver vazio, DEVE usar Application Default Credentials.
3. O Project ID DEVE ser configurável por `FIREBASE_PROJECT_ID`.
4. QUANDO `FIRESTORE_EMULATOR_HOST` estiver definido, o sistema DEVE se conectar ao emulador sem
   exigir credenciais reais.
5. SE a inicialização falhar (arquivo inexistente, credencial inválida, Project ID ausente), ENTÃO o
   sistema DEVE encerrar com mensagem clara, sem expor o conteúdo da credencial.
6. Nenhum arquivo de credencial DEVE ficar no repositório; o `.gitignore` DEVE impedir o versionamento.
7. O Firebase só DEVE ser inicializado quando a importação for executada.

## Requisito 8 — Segurança de acesso dos aplicativos

**História:** como responsável pela plataforma, quero que só usuários autenticados leiam o
catálogo e que ninguém além do importador o altere.

### Critérios de aceite

1. O arquivo `firestore.rules` DEVE permitir leitura de `exercises/{id}` apenas quando
   `request.auth != null`.
2. As regras DEVEM negar escrita em `exercises/{id}` por clientes, exceto administradores do painel
   `app-admin` (usuário autenticado com documento `admins/{uid}`; a coleção `admins` não aceita
   escrita de clientes). *Revisado com a autenticação do painel admin; antes: nenhuma escrita.*
3. As regras NÃO DEVEM ser substituídas por regras permissivas.
4. A gravação administrativa DEVE ser controlada por IAM da Service Account (o Admin SDK ignora as
   Security Rules), com permissões mínimas documentadas.
5. Nenhuma credencial administrativa DEVE ser distribuída aos aplicativos.
6. A coleção `users` DEVE ser lida e escrita por administradores. O personal autenticado (e-mail
   verificado, `uid` associado) DEVE ler apenas o próprio documento e alterar somente `name` e
   `updatedAt`; a associação do `uid` é feita pela Cloud Function `linkPersonalAccount` (ver
   `../app-personal-auth/`). *Acrescentado com o `app-personal`.*

## Requisito 9 — Relatórios

**História:** como administrador, quero um relatório por execução, para auditar o resultado.

### Critérios de aceite

1. Ao final de cada execução, o sistema DEVE gravar um relatório JSON em
   `data/exercises/reports/firestore-import/` (configurável), um arquivo por execução.
2. O relatório DEVE conter: `executionId`, `startedAt`, `finishedAt`, `mode`, `totalFiles`,
   `processed`, `created`, `updated`, `unchanged`, `failed` e `errors` (arquivo e motivo).
3. O relatório DEVE ser gravado também quando o Job falhar.
4. Os totais DEVEM fechar: `created + updated + unchanged + failed = processed`.

## Requisito 10 — Testes

**História:** como mantenedor, quero testes automatizados que não dependam do projeto de produção.

### Critérios de aceite

1. DEVE haver testes para: desserialização, validação, identificação de arquivos inválidos,
   processamento em chunks, geração de hash, idempotência e falhas de gravação.
2. Os testes de integração DEVEM usar o Firebase Emulator Suite. Nenhum teste DEVE acessar
   o projeto Firebase de produção.
3. Os testes de integração DEVEM ser ignorados (e não falhar) quando o emulador não estiver ativo.
4. As Security Rules DEVEM ser verificadas no emulador: leitura negada sem autenticação, permitida
   com autenticação, escrita negada por clientes.

## Requisito 11 — Restrições

1. NÃO criar API REST, controllers ou endpoints.
2. NÃO usar PostgreSQL (nem outro banco) para o catálogo.
3. NÃO modificar os JSONs de origem.
4. NÃO armazenar GIFs ou credenciais no repositório/Firestore.
5. NÃO excluir documentos automaticamente.
6. NÃO adicionar dependências desnecessárias.

## Requisito 12 — Catálogos auxiliares (bodyParts, equipment, muscles)

**História:** como desenvolvedor dos aplicativos, quero coleções com os valores categóricos e seus
nomes legíveis, para exibir "Deltoide" em vez de `DELTOIDE`.

### Critérios de aceite

1. O sistema DEVE manter as coleções `bodyParts`, `equipment` e `muscles` (esta reúne
   `muscles.primary` e `muscles.secondary`).
2. O ID de cada documento DEVE ser o valor exatamente como aparece nos exercícios (ex.: `DELTOIDE`).
3. Cada documento DEVE conter `id`, `name` (rótulo legível em pt-BR, com acentos) e `active`
   (`true` quando ausente), além de `_metadata.contentHash`.
4. Os itens DEVEM ser exatamente os valores usados nos exercícios pt-BR; o `name` DEVE vir do
   glossário da tradução (`setup/scripts/lib/glossary.js`). Um valor sem rótulo DEVE interromper a
   geração (nenhum nome inventado).
5. A gravação DEVE seguir as mesmas regras dos exercícios: FULL/INCREMENTAL por hash, `WriteBatch`,
   novas tentativas, nenhuma exclusão.
6. O relatório da execução DEVE trazer um resumo por coleção (`taxonomy`); falhas dos catálogos
   DEVEM resultar no código de saída 2.
7. As Security Rules DEVEM aplicar às três coleções a mesma política de `exercises`.

---

## Pendências (decisões a confirmar com o responsável)

| # | Pendência | Situação atual (provisória) |
|---|---|---|
| P1 | Os JSONs traduzidos estão em `setup/data/exercises/pt-BR`, fora do projeto do importador. Copiar os dados para dentro do importador ou apontar para a pasta existente? | Não copiar. O padrão continua `./data/exercises/pt-BR`, e a execução local aponta para `../setup/data/exercises/pt-BR` por configuração. |
| P2 | Se um documento for desativado manualmente no Firestore (`active: false`) e o JSON não tiver `active`, o importador deve reativá-lo? | O importador controla `active`: grava `true` quando o JSON não tem o campo. Para desativar de forma persistente, incluir `"active": false` no JSON. |
| P3 | `groupId` e pacote Java definitivos. | `br.com.academia` / `br.com.academia.exercisecatalog`. |
| P4 | Projetos Firebase por ambiente (dev/homologação/produção) e seus IDs. | Não definido; o Project ID vem de `FIREBASE_PROJECT_ID`. |
| P5 | Exercícios com `translations.translated: false` (nome ainda em inglês) e com `needsManualReview: true` devem ser publicados? | Publicados normalmente (estrutura válida). Os aplicativos podem filtrar pelos campos de `translations`. |
| P6 | Os aplicativos devem ocultar exercícios com `active: false`? A regra atual permite ler todos. | Não restringido nas regras; filtro a cargo dos aplicativos. |
| P7 | Grafia de `DELTOIDE`: o exemplo do pedido usa "Deltóide"; o glossário usa "Deltoide" (grafia do Acordo Ortográfico de 1990, sem acento). | Mantido "Deltoide" (glossário). Para mudar, alterar `glossary.js` e rodar `npm run taxonomy` + importação. |
