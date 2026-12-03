# treino-academia

Plataforma de treinos para academia, sobre um único projeto Firebase (`treino-academia-cb5f9`).

| Pasta | Conteúdo |
|---|---|
| `app-admin/` | Painel do administrador (catálogo de exercícios, usuários, vínculos). |
| `app-personal/` | App do personal (cadastro por pré-cadastro, login, perfil). |
| `app-aluno/` | Reservado para o app do aluno. |
| `exercise-catalog-importer/` | Importador do catálogo (Java/Spring Batch), `firestore.rules`, `firebase.json` e as Cloud Functions em `functions/`. |
| `setup/` | Dados de origem dos exercícios. |
| `.kiro/specs/` | Especificações (`exercise-catalog-importer`, `app-personal-auth`). |

## Cloud Functions (app-personal)
Duas functions v2 (Node 24, `us-central1`) em `exercise-catalog-importer/functions/`:
`checkPersonalPreRegistration` (pública) e `linkPersonalAccount` (autenticada).

### Pré-requisitos
- Node.js 20+ e acesso ao projeto no Firebase.
- Projeto no plano **Blaze** (Cloud Functions exige faturamento; o uso baixo costuma caber na cota
  gratuita).
- Authentication com **E-mail/senha** ativado.

### Publicar
O Firebase CLI é executado a partir de `exercise-catalog-importer/`, onde está o `firebase.json`
(a pasta `functions/` precisa ficar dentro dele).
```bash
cd exercise-catalog-importer/functions
npm install
npm run build
cd ..
npx firebase-tools login
npx firebase-tools deploy --only functions,firestore:rules --project treino-academia-cb5f9
```
Na primeira publicação o CLI ativa APIs (Cloud Build, Cloud Run, Artifact Registry, Eventarc).
Para publicar só uma function: `--only functions:linkPersonalAccount`.

Depois da primeira publicação, defina a política de limpeza de imagens (evita custo pequeno e
crescente de armazenamento):
```bash
npx firebase-tools functions:artifacts:setpolicy --project treino-academia-cb5f9
```

### Verificar
- Console: https://console.firebase.google.com/project/treino-academia-cb5f9/functions
- Logs: `npx firebase-tools functions:log --project treino-academia-cb5f9`
- Teste da function pública:
  ```bash
  curl -X POST https://us-central1-treino-academia-cb5f9.cloudfunctions.net/checkPersonalPreRegistration \
    -H "Content-Type: application/json" -d '{"data":{"email":"personal@exemplo.com"}}'
  # {"result":{"authorized":true}} ou {"result":{"authorized":false}}
  ```

### Problemas comuns
| Mensagem | Causa e solução |
|---|---|
| Erro de CORS no navegador, URL responde 404 | A function não foi publicada. Rode o deploy. |
| `../functions is outside of project directory` | `functions/` precisa estar dentro de `exercise-catalog-importer/` (já está). |
| `Runtime Node.js XX was decommissioned` | Atualize `engines.node` em `functions/package.json` para uma versão suportada. |
| Pedido de upgrade para Blaze | Ative o plano Blaze no console do Firebase. |
| `Functions successfully deployed but could not set up cleanup policy` | As functions foram publicadas. Rode `functions:artifacts:setpolicy` (acima). |

## Aplicativos
Cada app tem seu README: `app-admin/README.md`, `app-personal/README.md`. O importador está em
`exercise-catalog-importer/README.md`.
