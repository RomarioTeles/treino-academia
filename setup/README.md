# Importação e tradução dos exercícios (ExerciseDB V1)

Scripts Node.js (ES Modules, sem dependências externas) para:

1. Baixar todos os exercícios de `https://oss.exercisedb.dev/api/v1/exercises`.
2. Gerar uma base traduzida para pt-BR com valores categóricos normalizados para enums Java.
3. Revisar a qualidade da base pt-BR (nomes, instruções e consistência das classificações).

Requisito: Node.js 18+ (usa `fetch` nativo). Testado com Node 20.19.

## Como executar

```powershell
cd setup
npm run download         # ou: node scripts/download-exercises.js
npm run translate        # ou: node scripts/translate-exercises.js
npm run review           # revisão de qualidade (backup automático antes de gravar)
npm run review:preview   # mesma análise, sem alterar arquivos
```

**Importante:** `translate` regera os arquivos `pt-BR/` a partir do cache, sem a revisão.
Depois de qualquer tradução, rode `npm run review` de novo. A revisão é determinística,
então reaplica exatamente as mesmas correções.

Opções do script de tradução:

| Opção | Descrição |
|---|---|
| `--provider=mymemory` | Padrão. API pública gratuita do MyMemory. |
| `--provider=libretranslate` | Instância LibreTranslate própria (ex.: Docker local). |
| `--provider=none` | Não chama nenhum serviço; usa só o dicionário de categorias e o cache já existente. |
| `--scope=all\|names\|instructions` | O que enviar ao provedor (padrão `all`). O restante só é lido do cache. |
| `--concurrency=N` | Requisições simultâneas ao provedor (padrão 3, máximo 8). |
| `--limit=N` | Considera só os N primeiros textos únicos da fila nesta execução (útil para testes). Todos os exercícios continuam sendo gerados. |

Variáveis de ambiente opcionais:

| Variável | Uso |
|---|---|
| `TRANSLATION_PROVIDER` | Provedor padrão quando `--provider` não é informado. |
| `MYMEMORY_EMAIL` | E-mail enviado ao MyMemory (parâmetro `de`), o que aumenta a cota diária gratuita. |
| `LIBRETRANSLATE_URL` | URL da instância. Padrão `http://localhost:5000`. |
| `LIBRETRANSLATE_API_KEY` | Chave, se a instância exigir. |
| `LIBRETRANSLATE_TARGET` | Idioma de destino. Padrão `pt-BR` (`pt` é português de Portugal). |

### Fluxo recomendado

O MyMemory traduz melhor os nomes de exercícios, mas tem cota diária. O LibreTranslate local
não tem cota e traduz bem as instruções depois do pré-processamento de termos de academia
(`scripts/lib/providers/mt-terms.js`), mas erra muito em nomes. Por isso:

```powershell
# 1. LibreTranslate local com o modelo pt-BR (a primeira execução baixa imagem e modelos)
docker run -d --name academia-libretranslate -p 5000:5000 `
  -v academia-lt-models:/home/libretranslate/.local `
  libretranslate/libretranslate --load-only en,pt,pb

# 2. Instruções pelo LibreTranslate
node scripts/translate-exercises.js --provider=libretranslate --scope=instructions --concurrency=4

# 3. Nomes pelo MyMemory (repita em outro dia se a cota acabar)
node scripts/translate-exercises.js --provider=mymemory --scope=names

# Parar o container quando terminar
docker stop academia-libretranslate
```

Cada execução regera todos os arquivos `pt-BR/` a partir do cache. A ordem dos passos não importa.

Se você mudar as regras de `mt-terms.js`, apague do cache as entradas com `"provider": "libretranslate"`
para que sejam traduzidas de novo.

## Estrutura gerada

```text
data/
  .cache/translations.json        # cache de traduções (texto original -> tradução)
  exercises/
    original/<exerciseId>.json    # resposta original da API, sem alterações
    pt-BR/<exerciseId>.json       # estrutura traduzida e normalizada
    reports/
      download-report.json
      translation-report.json
      translation-run.log         # log da última execução da tradução
scripts/
  download-exercises.js
  translate-exercises.js
  review-exercises.js
  lib/
    exercisedb-client.js          # paginação por cursor + retry/backoff
    http.js                       # fetch com timeout rígido
    fs-utils.js                   # leitura e escrita atômica de JSON
    glossary.js                   # dicionários de categorias e correções de termos
    normalize.js                  # normalizeEnumValue(value)
    text-translator.js            # tradução de texto livre com cache
    transform.js                  # original -> pt-BR + coleta de categorias
    paths.js
    review/                       # revisão de qualidade (overrides, regras, nomes, consistência)
    providers/                    # integrações de tradução (desacopladas)
      mt-terms.js                 # pré/pós-processamento de termos para o LibreTranslate
```

## API de origem: comportamento verificado

- Paginação **por cursor**: parâmetro `after=<cursor>`, com o cursor vindo de `meta.nextCursor`.
  Os parâmetros `page`, `offset`, `skip` e `cursor` são ignorados pela API.
- `limit` máximo efetivo: **25** por requisição. Valores maiores são reduzidos para 25.
- Resposta: `{ success, meta: { total, hasNextPage, hasPreviousPage, nextCursor, previousCursor }, data }`.
- Campos de cada exercício: `exerciseId`, `name`, `gifUrl`, `bodyParts[]`, `equipments[]`,
  `targetMuscles[]`, `secondaryMuscles[]`, `instructions[]` (com prefixo `Step:N`).
  Não há campo de descrição, então a base pt-BR **não** tem `description`.
- Total informado: 1500 exercícios.
- Há limite de requisições (HTTP 429 com `Retry-After`). O cliente aguarda o tempo indicado e tenta novamente.

O download segue até `hasNextPage = false`. Ele não para em um número fixo de exercícios.

## Download

- Grava cada exercício em `original/<exerciseId>.json` com escrita atômica (arquivo temporário seguido de rename).
- Idempotente: arquivos existentes e válidos são mantidos ("já existentes"). Arquivos corrompidos são regravados.
- Ignora IDs duplicados dentro da mesma execução.
- Sai com código 1 se houver falhas ou se a paginação for interrompida.

## Tradução e transformação

- **Categorias** (músculos, partes do corpo, equipamentos): usam somente o dicionário em `lib/glossary.js`,
  nunca a tradução automática. Um valor ausente do dicionário vai para `untranslatedTexts` no relatório.
  O identificador provisório dele é gerado a partir do valor em inglês.
- **Textos livres** (nome e instruções): passam pelo provedor configurado. Depois recebem pós-processamento:
  termos de academia (halter, barra, polia, máquina Smith) e caixa natural.
  O prefixo `Step:N` é removido, porque a ordem do array já indica o passo.
- Textos sem tradução ficam no original em inglês. Nesses casos o exercício recebe `translations.translated = false`
  e a lista `translations.pending` indica os campos.
- O cache (`data/.cache/translations.json`) evita retraduzir. Se a cota acabar, rode o script de novo
  depois: ele continua de onde parou.
- Os arquivos de `original/` são somente lidos.

### `normalizeEnumValue(value)`

Fica em `scripts/lib/normalize.js`. A função converte para maiúsculas, remove acentos, troca espaços e hífens por `_`,
remove caracteres especiais e elimina `_` duplicados ou nas pontas.
Exemplo: `"Deltoide anterior"` vira `"DELTOIDE_ANTERIOR"`.

Ela é aplicada apenas a `muscles.primary`, `muscles.secondary`, `bodyParts` e `equipment`.

### Exemplo de saída

```json
{
  "id": "EIeI8Vf",
  "name": "Supino reto com barra",
  "originalName": "barbell bench press",
  "gifUrl": "https://static.exercisedb.dev/media/EIeI8Vf.gif",
  "muscles": { "primary": ["PEITORAL"], "secondary": ["TRICEPS", "DELTOIDE"] },
  "bodyParts": ["PEITO"],
  "equipment": ["BARRA"],
  "instructions": ["..."],
  "translations": { "language": "pt-BR", "translated": true, "pending": [] }
}
```

## Relatórios

- `download-report.json`: data, total informado pela API, encontrados, baixados, já existentes, falhas e IDs com falha.
- `translation-report.json`: data, processados, traduzidos, pendentes, textos não traduzidos (`untranslatedTexts`),
  textos para revisão (`textsForReview`, com palavras em inglês remanescentes), valores categóricos distintos
  (`categoryValues`, com original, tradução, ID e ocorrências), colisões de normalização e inconsistências.
  `categoryValues.musclesCombined` junta músculos primários e secundários para gerar um único enum `Musculo`.
- `quality-report.json`: resultado da revisão de qualidade (ver abaixo).
- `quality-changes.json`: cada correção feita na última execução que alterou arquivos (campo, antes, depois e origem).

## Revisão de qualidade (`scripts/review-exercises.js`)

A rotina lê `original/` (somente leitura) e `pt-BR/`, corrige textos e grava de volta em `pt-BR/`.
Antes de gravar, copia todo o `pt-BR/` para `data/exercises/backups/pt-BR-<data>/`.

| Etapa | Como funciona |
|---|---|
| Instruções frequentes | ~200 frases revisadas manualmente (`lib/review/sentence-overrides.js`), indexadas pela frase **original em inglês**. Cobrem cerca de 70% das instruções. |
| Demais instruções | Regras de correção (`lib/review/text-rules.js`): imperativo no plural, possessivos ("seus pés"), "dobrar"→"flexionar", traduções literais conhecidas, terminologia (halter, punhos, tronco, lombar, bola suíça). As regras são aplicadas até o texto estabilizar. |
| Nomes | Montados a partir do `originalName` com vocabulário de academia brasileiro (`lib/review/name-builder.js`), só quando **todas** as palavras são reconhecidas. Nos demais casos, o nome traduzido recebe correções (caixa, termos, inclinado/declinado conforme o original). |
| Classificações | Só verificação (`lib/review/consistency.js`): músculo principal × movimento do nome, músculo × parte do corpo e equipamento citado no nome × lista de equipamentos. Nada é alterado. |

O que a revisão **não** altera: `id`, `originalName`, `gifUrl`, `muscles`, `bodyParts`, `equipment`
e a quantidade de instruções. Ela acrescenta em `translations` os campos `reviewed`, `reviewVersion`
e `needsManualReview`. Se um nome ganhar tradução pelo vocabulário, ele sai de `translations.pending`.

Reexecutar é seguro. A segunda execução não encontra nada a corrigir e não cria backup.
O relatório preserva os dados da última execução que corrigiu algo em `lastModifyingRun`.

Principais campos de `quality-report.json`:

| Campo | Conteúdo |
|---|---|
| `totalAnalyzed` / `totalReviewed` / `totalCorrections` | Analisados, alterados e correções nesta execução |
| `lastModifyingRun` | Totais e backup da última execução que alterou arquivos |
| `names`, `instructions` | Origem de cada texto (vocabulário, frases revisadas, regras, sem tradução) e termos de nome não reconhecidos |
| `biomechanicalInconsistencies` | Músculo principal incompatível com o movimento ou com a parte do corpo |
| `classificationInconsistencies` | Equipamento do nome ausente da lista, músculo duplicado, etc. |
| `manualReview` | Exercícios a revisar manualmente, com os motivos |
| `translationIssues` | Trechos suspeitos (literal, inglês, possível perda de conteúdo, infinitivo) |

Para ampliar a cobertura: acrescente frases em `sentence-overrides.js` (chave em inglês) ou termos em
`name-builder.js`. `names.topUnrecognizedTerms` mostra quais termos mais impedem a montagem de nomes.

## Decisões de vocabulário

| Original | pt-BR | Enum |
|---|---|---|
| waist | Abdômen | `ABDOMEN` |
| abdominals | Abdominais | `ABDOMINAIS` |
| deltoids | Deltoide | `DELTOIDE` |
| rear deltoids | Deltoide posterior | `DELTOIDE_POSTERIOR` |
| hamstrings | Posterior de coxa | `POSTERIOR_DE_COXA` |
| cable | Polia | `POLIA` |
| dumbbell | Halter | `HALTER` |
| barbell | Barra | `BARRA` |
| smith machine | Máquina Smith | `MAQUINA_SMITH` |
| upper legs / lower legs | Coxas / Parte inferior das pernas | `COXAS` / `PARTE_INFERIOR_DAS_PERNAS` |

A API não diferencia deltoide anterior de lateral (`deltoids`), então o termo genérico `DELTOIDE` foi mantido.
Para mudar um termo, edite `scripts/lib/glossary.js` e rode a tradução de novo. Os enums são regerados.
