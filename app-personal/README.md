# app-personal

App web do personal: cadastro (somente pré-cadastrados), login, verificação de e-mail, recuperação
de senha e perfil. React + TypeScript + Vite + React-Bootstrap, Firebase Auth, Firestore e Cloud
Functions. Especificação: `../.kiro/specs/app-personal-auth/`.

## Como o cadastro funciona
1. O administrador pré-cadastra o personal no `app-admin` (Usuários, papel `PERSONAL`, ativo).
2. O personal acessa `/cadastro` e informa nome, e-mail e senha. A function
   `checkPersonalPreRegistration` confirma o pré-cadastro; sem ele, a conta não é criada.
3. O personal confirma o e-mail pelo link recebido e clica em "Já confirmei".
4. A function `linkPersonalAccount` associa o UID ao documento de `users`, preservando nome e
   código público. Só então o app libera o acesso.

## Configuração no Firebase (uma vez)
- Authentication → Método de login → **E-mail/senha** ativado. A criação de contas (inscrição) deve
  continuar **ativada** neste projeto, porque o personal cria a própria conta.
- Functions e regras publicadas (ver `../README.md`, seção "Cloud Functions").

## Executar
```bash
npm install
cp .env.example .env     # preencha com o firebaseConfig do app Web (mesmos valores do app-admin)
npm run dev              # http://localhost:5173 (ou a próxima porta livre)
```
```bash
npm run build            # tsc + vite build
npm run lint
```

### Emuladores (opcional)
Preencha no `.env` (o projeto precisa ser o do emulador, ex.: `demo-exercise-catalog`):
```env
VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
VITE_AUTH_EMULATOR_HOST=127.0.0.1:9099
VITE_FUNCTIONS_EMULATOR_HOST=127.0.0.1:5001
```
```bash
cd ../exercise-catalog-importer/functions && npm install && npm run build && cd ..
npx firebase-tools emulators:start --only firestore,auth,functions --project demo-exercise-catalog
```
O e-mail de verificação não é enviado no emulador: o link aparece no log do Auth Emulator.

## Estrutura
Ver `../.kiro/specs/app-personal-auth/design.md`, seção 5.

## Assinatura (futuro)
`src/services/subscriptionService.ts` (`hasAppAccess`) é o ponto onde o acesso será condicionado à
assinatura mensal. Hoje sempre libera.
