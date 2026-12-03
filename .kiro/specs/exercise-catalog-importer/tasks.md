# Tarefas — Importador do catálogo de exercícios

> Marque `[x]` somente após implementar **e validar** (teste ou execução). Consulte
> `requirements.md` e `design.md` antes de iniciar cada tarefa.

- [x] 1. Estrutura do projeto e dependências
  - Criar `exercise-catalog-importer/` com `pom.xml` (Boot 4.2.0, Batch, Firebase Admin 9.12.0,
    `libraries-bom` 26.93.0, Jackson 3, testes), `.gitignore` e pastas de dados/relatórios.
  - Validar a árvore de dependências (sem JDBC/web; gRPC/protobuf alinhados ao Google BOM).
  - _Requisitos: 11.1, 11.2, 11.6; Design §2, D2, D10_

- [x] 2. Configuração
  - [x] 2.1 `ImportProperties` e `FirebaseProperties` com validação (chunk 1–500, retries 0–10).
  - [x] 2.2 `application.yml` com Job desabilitado, sem web e com variáveis de ambiente.
  - [x] 2.3 `FirebaseConfig` (arquivo de credencial / emulador / ADC, Project ID, erros claros, `@Lazy`, shutdown).
  - _Requisitos: 6.1, 6.2, 6.6, 7.1–7.7_

- [x] 3. Domínio
  - [x] 3.1 `Exercise`, `Muscles`, `ExerciseSource`, `ExerciseDocument`, `ImportMode`.
  - [x] 3.2 `ExerciseValidator` (todas as regras do Requisito 2).
  - [x] 3.3 `ContentHasher` (JSON canônico + SHA-256, sem `_metadata`).
  - _Requisitos: 2.1–2.11, 5.4, 5.5_

- [x] 4. Sincronização e persistência
  - [x] 4.1 `SyncPlanner` (tabela FULL/INCREMENTAL).
  - [x] 4.2 `ExerciseCatalogStore` + `FirestoreExerciseRepository` (`getAll`, `WriteBatch`, retry/backoff).
  - _Requisitos: 3.1–3.9, 4.1–4.4, 5.1–5.3_

- [x] 5. Spring Batch
  - [x] 5.1 `ExerciseItemReader` (listagem lazy, ignora não-JSON, erro de parse como item).
  - [x] 5.2 `ExerciseItemProcessor` (validação, `active`, hash, limite 1 MiB).
  - [x] 5.3 `ExerciseItemWriter` (planejamento, gravação, falhas de persistência).
  - [x] 5.4 `ExerciseImportJobConfig`, `ImportJobListener`, `ImportExitCodeGenerator`, `main`.
  - _Requisitos: 1.1–1.6, 2.12, 3.5, 3.8, 6.3, 6.5_

- [x] 6. Relatórios
  - [x] 6.1 `ImportStatistics`, `ImportReport`, `ImportError`, `ImportReportWriter` (1 arquivo por execução, também em falha).
  - _Requisitos: 9.1–9.4_

- [x] 7. Segurança
  - [x] 7.1 `firestore.rules` e `firebase.json` (emulador).
  - [x] 7.2 Documentação de Service Account com papel personalizado mínimo.
  - _Requisitos: 8.1–8.5, 7.6_

- [x] 8. Script de execução
  - [x] 8.1 `scripts/import-exercises.sh` (Java, credenciais, pasta, execução, código de saída).
  - _Requisitos: 6.4, 6.5_

- [x] 9. Testes
  - [x] 9.1 Unitários: desserialização, validação, arquivos inválidos, hash, planner, writer (falhas), repositório (retry), propriedades.
  - [x] 9.2 Job com store em memória: chunks, idempotência, relatório, códigos de saída.
  - [x] 9.3 Integração no Firebase Emulator: FULL, reexecução, INCREMENTAL sem escrita, atualização, preservação.
  - [x] 9.4 Security Rules no emulador (leitura com/sem auth, escrita negada).
  - _Requisitos: 10.1–10.4_

- [x] 10. Validação ponta a ponta
  - [x] 10.1 Importar os 1.500 JSONs reais no emulador (FULL), depois INCREMENTAL sem gravações.
  - [x] 10.2 Executar o script `import-exercises.sh` (Git Bash) contra o emulador.
  - _Critérios de aceite 1–11_

- [x] 11. Documentação
  - [x] 11.1 README (pré-requisitos, Firebase, Service Account, credenciais, Project ID, regras, FULL/INCREMENTAL, relatórios, emulador).
  - [x] 11.2 Atualizar esta spec com decisões e resultados finais.
  - _Requisito: 14 (enunciado)_

- [x] 12. Catálogos auxiliares (bodyParts, equipment, muscles)
  - [x] 12.1 `setup/scripts/generate-taxonomy.js` (`npm run taxonomy`): valores usados nos exercícios + rótulos do glossário.
  - [x] 12.2 `TaxonomyProperties`, `TaxonomyImportTasklet`, `taxonomyImportStep`, seção `taxonomy` no relatório.
  - [x] 12.3 `firestore.rules` para as três coleções; script com `TAXONOMY_SOURCE_DIR`.
  - [x] 12.4 Validação no emulador (sem novos testes unitários, a pedido).
  - _Requisito: 12; Design §12, D16–D18_

## Resultados da validação (2026-12-02)

| Verificação | Resultado |
| --- | --- |
| `mvn verify` (surefire) | 91 testes, 0 falhas |
| `*IT` no Firebase Emulator (failsafe) | 7 testes, 0 falhas (`FirestoreImportIT` 4, `FirestoreSecurityRulesIT` 3) |
| Script, FULL com 1.500 JSONs reais | código 0; criados 1500, falhas 0 (~17 s) |
| Script, INCREMENTAL em seguida | código 0; sem alteração 1500, gravados 0 |
| Script, FULL novamente | código 0; sem alteração 1500, gravados 1500, nenhum duplicado |
| Script com 1 JSON inválido | código 2 (`COMPLETED_WITH_FAILURES`), 1 criado e 1 falha no relatório |
| Script sem pré-requisitos (modo, credencial, pasta, JSON) | código 3 em todos os casos |
| Árvore de dependências | sem web, driver JDBC, Hikari ou PostgreSQL; gRPC 1.83.0 / protobuf 4.33.6 do Google BOM |
| `npm run taxonomy` | bodyParts 10, equipment 30, muscles 38; nenhum valor sem rótulo |
| `mvn package` após os catálogos | 91 testes existentes, 0 falhas |
| Script FULL no emulador (com catálogos) | código 0; exercícios 1500 criados; catálogos 10/30/38 criados |
| Script INCREMENTAL no emulador | código 0; exercícios e catálogos 100% sem alteração, 0 gravações |
| Script com `TAXONOMY_SOURCE_DIR` inexistente | código 3 |
| Rules nas três coleções (emulador) | leitura sem auth 403, com auth 200, escrita com auth 403 |
