import {
  signInWithPopup,
  signInAnonymously,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from './firebase';
import { MOCK_USERS } from './mockData';

const LOCAL_STORAGE_USER_KEY = 'sih_portal_user';

/**
 * Signs in with Google using Firebase Authentication popup
 */
export async function signInWithGoogle() {
  if (!isFirebaseConfigured || !auth) {
    console.warn('[Auth] Firebase not configured. Falling back to autonomous demo student login.');
    return signInAsGuestPersona('student');
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('[Auth] Error during Google Sign-in:', error);
    throw error;
  }
}

/**
 * Signs in anonymously via Firebase Auth (Guest Mode)
 */
export async function signInGuestAnonymously(role = 'student') {
  if (isFirebaseConfigured && auth) {
    try {
      const result = await signInAnonymously(auth);
      const guestUser = {
        uid: result.user.uid,
        name: `Guest (${role})`,
        email: `guest_${result.user.uid.slice(0, 5)}@portal.guest`,
        photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop',
        role,
        isGuest: true,
      };
      localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(guestUser));
      return guestUser;
    } catch (error) {
      console.warn('[Auth] Anonymous Firebase sign-in failed, using mock guest:', error);
      return signInAsGuestPersona(role);
    }
  } else {
    return signInAsGuestPersona(role);
  }
}

/**
 * Fast autonomous persona switcher for hackathons, testing & evaluations
 * @param {'student' | 'recruiter' | 'institution_admin'} role
 */
export async function signInAsGuestPersona(role = 'student') {
  const persona = MOCK_USERS.find(u => u.role === role) || MOCK_USERS[0];
  const user = {
    ...persona,
    isGuest: true,
  };
  localStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(user));
  return user;
}

/**
 * Signs out current user
 */
export async function logOutUser() {
  if (isFirebaseConfigured && auth) {
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      console.error('[Auth] Signout error:', e);
    }
  }
  localStorage.removeItem(LOCAL_STORAGE_USER_KEY);
}

/**
 * Subscribes to auth state changes
 */
export function subscribeToAuthChanges(callback) {
  // Check if we have a persisted mock/guest user in localStorage
  const localSaved = localStorage.getItem(LOCAL_STORAGE_USER_KEY);
  if (localSaved) {
    try {
      const parsed = JSON.parse(localSaved);
      callback(parsed);
    } catch (e) {
      callback(null);
    }
  }

  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        // If not a guest persona override
        const local = localStorage.getItem(LOCAL_STORAGE_USER_KEY);
        if (local) {
          try {
            const parsed = JSON.parse(local);
            callback(parsed);
            return;
          } catch (e) {}
        }
        callback({
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || 'Authenticated User',
          email: firebaseUser.email,
          photoURL: firebaseUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop',
          role: null, // Will be resolved from firestoreService
        });
      } else if (!localSaved) {
        callback(null);
      }
    });
  } else if (!localSaved) {
    callback(null);
  }

  return () => {};
}
