import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

/**
 * Firebase Configuration loaded from Vite Environment variables.
 * Replace placeholders in .env with your actual Firebase project settings.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

// Check whether valid Firebase credentials have been supplied
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== 'your_api_key_here' &&
  firebaseConfig.projectId &&
  firebaseConfig.projectId !== 'your_project_id'
);

export const isStorageConfigured = Boolean(
  isFirebaseConfigured &&
  firebaseConfig.storageBucket &&
  !firebaseConfig.storageBucket.includes('your_')
);

let app = null;
let auth = null;
let db = null;
let storage = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
    auth = getAuth(app);
    if (typeof window !== 'undefined') {
      setPersistence(auth, browserLocalPersistence).catch((persistenceErr) => {
        console.warn('[Firebase] Unable to enforce local auth persistence:', persistenceErr);
      });
    }
    db = getFirestore(app);
    if (isStorageConfigured) {
      storage = getStorage(app);
      // Bound SDK retry loops so network/CORS/rules failures surface in ~15s instead of hanging 10 minutes at 0%
      storage.maxUploadRetryTime = 15000;
      storage.maxOperationRetryTime = 15000;
    }
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    console.info('[Firebase] Connected to Firebase Cloud Services.');
  } catch (error) {
    console.warn('[Firebase] Initialization error, activating local mock store fallback:', error);
  }
} else {
  console.info('[Firebase] No Firebase config detected in .env. Running in Autonomous / Mock Fallback Mode.');
}

export { app, auth, db, storage, googleProvider };
