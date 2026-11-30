import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Optional local config load so .env-only GitHub clones still build cleanly when firebase-applet-config.json is gitignored
const appletConfigModules = import.meta.glob('../../firebase-applet-config.json', { eager: true });
const rawAppletConfig = appletConfigModules['../../firebase-applet-config.json'];
const firebaseAppletConfig = rawAppletConfig?.default || rawAppletConfig || {};

/**
 * Firebase Configuration loaded from Vite Environment variables (`.env`)
 * with automatic fallback to local `firebase-applet-config.json` when present.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseAppletConfig?.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig?.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig?.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseAppletConfig?.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseAppletConfig?.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseAppletConfig?.appId || '',
};

const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || firebaseAppletConfig?.firestoreDatabaseId || '';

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

export async function testConnection(retryOnce = true) {
  if (!isFirebaseConfigured || !db) return { connected: false, reason: 'not-configured' };
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { connected: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isOffline =
      message.includes('the client is offline') ||
      error?.code === 'unavailable';
    if (isOffline) {
      if (retryOnce) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        return testConnection(false);
      }
      console.warn('[Firebase] Firestore connection check reported offline:', message);
      return { connected: false, reason: 'offline', error: message };
    }
    // Permission-denied / not-found confirms live server round-trip succeeded
    return { connected: true };
  }
}

if (isFirebaseConfigured) {
  try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
    auth = getAuth(app);
    if (typeof window !== 'undefined') {
      setPersistence(auth, browserLocalPersistence).catch((persistenceErr) => {
        console.warn('[Firebase] Unable to enforce local auth persistence:', persistenceErr);
      });
    }

    // Use long-polling + memory cache to prevent WebChannel/IndexedDB "client is offline" errors in embedded iframes
    try {
      db = initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          localCache: memoryLocalCache(),
        },
        firestoreDatabaseId || undefined
      );
    } catch {
      db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
    }

    if (isStorageConfigured) {
      storage = getStorage(app);
      // Bound SDK retry loops so network/CORS/rules failures surface in ~15s instead of hanging 10 minutes at 0%
      storage.maxUploadRetryTime = 15000;
      storage.maxOperationRetryTime = 15000;
    }
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    if (typeof window !== 'undefined') {
      testConnection();
    }
    console.info('[Firebase] Connected to Firebase Cloud Services.');
  } catch (error) {
    console.warn('[Firebase] Initialization error, activating local mock store fallback:', error);
  }
} else {
  console.info('[Firebase] No Firebase config detected. Running in Autonomous / Mock Fallback Mode.');
}

export { app, auth, db, storage, googleProvider };
