# Requisitos — app-personal: autenticação e finalização do cadastro (Marco 3.1)

## Introdução
Primeira versão do `app-personal` (React + TypeScript + Vite, React-Bootstrap, Firebase Auth,
Firestore e Cloud Functions). O cadastro de personais **não é público**: depende de um pré-cadastro
feito pelo administrador no `app-admin` (documento em `users` com papel `PERSONAL`).

### Fora de escopo
Pagamentos e assinaturas (apenas preparação da arquitetura), gestão de alunos, convites, treinos,
API REST/backend Spring e alterações no `app-admin`.

## Requisito 1 — Cadastro de personal
1. O formulário DEVE pedir nome, e-mail e senha.
2. ANTES de criar a conta, o sistema DEVE verificar se existe pré-cadastro ativo em `users` com o
   mesmo e-mail, papel `PERSONAL` e `uid` ainda nulo.
3. SE não houver, ENTÃO DEVE exibir a tela de e-mail não autorizado e NÃO DEVE criar a conta.
4. SE houver, ENTÃO DEVE criar a conta no Firebase Authentication (e-mail e senha) e enviar o e-mail
   de verificação.
5. O cadastro público NÃO DEVE criar documentos em `users`.

## Requisito 2 — Associação da conta ao pré-cadastro
1. Após a verificação do e-mail, o UID DEVE ser associado ao documento existente em `users`.
2. A associação DEVE ser feita no servidor (Cloud Function), usando o e-mail da conta do Firebase
   Auth, e não o e-mail informado no formulário.
3. DEVE exigir e-mail verificado, pré-cadastro ativo com papel `PERSONAL` e documento sem outro UID.
4. DEVE alterar somente `uid` e `updatedAt`, preservando nome, código público (`PER-XXXXXX`), papéis
   e situação definidos pelo administrador.
5. DEVE ser idempotente para o mesmo UID.

## Requisito 3 — Autenticação
1. Login com e-mail e senha, recuperação de senha, reenvio da verificação e logout.
2. A sessão DEVE persistir entre recarregamentos.
3. Rotas autenticadas DEVEM exigir sessão, e-mail verificado e conta associada a pré-cadastro ativo;
   rotas públicas DEVEM redirecionar quem já tem sessão.

## Requisito 4 — Perfil
1. DEVE exibir nome (editável), e-mail e código público (somente leitura).
2. A atualização do nome DEVE respeitar as Security Rules.

## Requisito 5 — Segurança
1. Usuários NÃO DEVEM alterar o próprio `uid`, papéis, código público, e-mail ou situação.
2. O personal DEVE ler apenas o próprio documento de `users` e alterar somente `name` (1 a 100
   caracteres) e `updatedAt`, com e-mail verificado e conta ativa.
3. Operações privilegiadas DEVEM ocorrer em Cloud Functions (Admin SDK).

## Requisito 6 — Interface
Telas de login, cadastro, recuperação de senha, e-mail não autorizado, verificação de e-mail,
layout autenticado com menu, página inicial e perfil. Textos em português.

## Requisito 7 — Preparação comercial
A assinatura mensal DEVE poder ser adicionada depois sem reestruturar o acesso: o ponto de decisão
fica em `hasAppAccess` (`subscriptionService.ts`), hoje sempre `true`.

## Requisito 8 — Restrições
Sem bibliotecas desnecessárias (a única adicionada é `react-router-dom`) e sem testes automatizados
neste marco.

## Pendências
- App Check na function pública `checkPersonalPreRegistration` (ela revela se um e-mail está
  pré-cadastrado; devolve só um booleano).
- Modelo e regras da assinatura (estado gravado apenas por Cloud Function/webhook).
