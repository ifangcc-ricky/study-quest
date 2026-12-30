import { initializeApp, getApps, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfigA: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_A_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_A_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_A_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_A_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_A_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_A_APP_ID,
};

const firebaseConfigB: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_B_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_B_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_B_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_B_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_B_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_B_APP_ID,
};

function getOrInitializeApp(name: string, config: FirebaseOptions): FirebaseApp {
  const existing = getApps().find((app) => app.name === name);
  return existing ?? initializeApp(config, name);
}

// App A：單字 SRS 閃卡 (flashcards-0710)
export const appA: FirebaseApp = getOrInitializeApp('appA', firebaseConfigA);
export const authA: Auth = getAuth(appA);
export const dbA: Firestore = getFirestore(appA);

// App B：成語 SRS 閃卡 (idiom-srs)
export const appB: FirebaseApp = getOrInitializeApp('appB', firebaseConfigB);
export const authB: Auth = getAuth(appB);
export const dbB: Firestore = getFirestore(appB);
