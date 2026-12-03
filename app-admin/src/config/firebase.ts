import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

if (!firebaseConfig.projectId) {
  throw new Error('VITE_FIREBASE_PROJECT_ID não configurado. Copie .env.example para .env e preencha os valores.');
}

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

/** Opcional: usa o Firestore Emulator (ex.: 127.0.0.1:8080) em vez do projeto real. */
const emulatorHost: string | undefined = env.VITE_FIRESTORE_EMULATOR_HOST;
if (emulatorHost) {
  const [host, port] = emulatorHost.split(':');
  connectFirestoreEmulator(db, host, Number(port));
}

export const usingEmulator = Boolean(emulatorHost);
