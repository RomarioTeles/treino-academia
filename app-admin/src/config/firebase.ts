import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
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
export const auth = getAuth(app);

/** Opcional: usa os emuladores (ex.: Firestore 127.0.0.1:8080, Auth 127.0.0.1:9099) em vez do projeto real. */
const firestoreEmulator: string | undefined = env.VITE_FIRESTORE_EMULATOR_HOST;
if (firestoreEmulator) {
  const [host, port] = firestoreEmulator.split(':');
  connectFirestoreEmulator(db, host, Number(port));
  const authEmulator = env.VITE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
  connectAuthEmulator(auth, `http://${authEmulator}`, { disableWarnings: true });
}

export const usingEmulator = Boolean(firestoreEmulator);
