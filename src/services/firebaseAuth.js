import {
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  sendPasswordResetEmail,
  updateProfile,
  deleteUser,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { app, auth, googleProvider, isFirebaseConfigured } from './firebase';

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/**
 * Maps Firebase Auth & RBAC error codes to clear user-facing messages
 */
export function getReadableAuthError(error) {
  if (!error) return 'An unexpected authentication error occurred.';

  const code = error.code || '';
  switch (code) {
    case 'auth/google-account-exists':
      return error.message || 'This email is linked to Google Sign-In and has no password set. Click "Continue with Google Workspace" above to sign in.';
    case 'auth/email-already-in-use':
      return 'This email address is already registered. Please sign in instead—or use "Continue with Google Workspace" if you previously signed in with Google.';
    case 'auth/invalid-email':
      return 'Invalid email address format. Please check and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please verify your credentials, use "Forgot password?" to reset it, or click "Continue with Google Workspace" if this email uses Google Sign-In.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase. Please check your internet connection.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/operation-not-allowed': {
      const activeProjectId = app?.options?.projectId;
      return activeProjectId
        ? `Email/Password sign-in is disabled on Firebase project "${activeProjectId}". Open Firebase Console for project "${activeProjectId}" → Authentication → Sign-in method, enable Email/Password and click Save—or click "Continue with Google Workspace" above.`
        : 'Email/Password sign-in is not enabled in Firebase Console. Enable it under Authentication > Sign-in method, or use "Continue with Google Workspace" above.';
    }
    case 'auth/unauthorized-admin':
    case 'auth/admin-rules-denied':
    case 'auth/admin-verification-unavailable':
      return error.message || 'Unauthorized role access: Your email is not authorized for Institute Admin registration.';
    case 'auth/invalid-admin-code':
      return error.message || 'Invalid Institution Authorization Code.';
    case 'auth/role-mismatch':
    case 'auth/unauthorized-role':
      return error.message || 'Unauthorized role access for this account.';
    case 'permission-denied':
      return 'Unauthorized role access: Permission denied by database security rules.';
    default:
      if (error.message && error.message.includes('Missing or insufficient permissions')) {
        return 'Unauthorized role access: Permission denied by database security rules.';
      }
      return error.message || 'Authentication failed. Please try again.';
  }
}

function assertFirebaseAuthReady() {
  if (!isFirebaseConfigured || !auth) {
    const err = new Error(
      'Firebase Authentication is not configured. Add your VITE_FIREBASE_* credentials to .env to enable real user registration and login.'
    );
    err.code = 'auth/firebase-not-configured';
    throw err;
  }
}

function normalizeFirebaseUser(firebaseUser, fallbackName = '') {
  return {
    uid: firebaseUser.uid,
    name: firebaseUser.displayName || fallbackName || 'Authenticated User',
    email: normalizeEmail(firebaseUser.email || ''),
    photoURL: firebaseUser.photoURL || '',
  };
}

export async function getSignInMethodsForEmail(email) {
  if (!isFirebaseConfigured || !auth) return [];
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return [];
  try {
    return await fetchSignInMethodsForEmail(auth, normalizedEmail);
  } catch {
    return [];
  }
}

async function maybeThrowGoogleProviderHint(normalizedEmail, originalError) {
  const methods = await getSignInMethodsForEmail(normalizedEmail);
  if (methods.includes('google.com') && !methods.includes('password')) {
    const err = new Error(
      'This email is already linked to a Google Sign-In account and has no password set. Click "Continue with Google Workspace" above to sign in.'
    );
    err.code = 'auth/google-account-exists';
    throw err;
  }
  throw originalError;
}

/**
 * Signs in with Google using Firebase Authentication popup (existing Google OAuth preserved)
 */
export async function signInWithGoogle() {
  assertFirebaseAuthReady();
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('[Auth] Error during Google Sign-in:', error);
    throw error;
  }
}

/**
 * Registers a real user with Email & Password in Firebase Auth
 */
export async function registerWithEmailPassword({ name, email, password }) {
  assertFirebaseAuthReady();
  const trimmedName = (name || '').trim();
  const normalizedEmail = normalizeEmail(email);

  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
  } catch (error) {
    if (error?.code === 'auth/email-already-in-use') {
      await maybeThrowGoogleProviderHint(normalizedEmail, error);
    }
    throw error;
  }

  if (trimmedName) {
    await updateProfile(credential.user, { displayName: trimmedName });
  }

  return {
    firebaseUser: credential.user,
    normalizedUser: normalizeFirebaseUser(credential.user, trimmedName),
  };
}

/**
 * Signs in an existing user with Email & Password in Firebase Auth
 */
export async function loginWithEmailPassword({ email, password }) {
  assertFirebaseAuthReady();
  const normalizedEmail = normalizeEmail(email);
  try {
    const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
    return normalizeFirebaseUser(credential.user);
  } catch (error) {
    if (
      error?.code === 'auth/invalid-credential' ||
      error?.code === 'auth/wrong-password' ||
      error?.code === 'auth/user-not-found'
    ) {
      await maybeThrowGoogleProviderHint(normalizedEmail, error);
    }
    throw error;
  }
}

/**
 * Sends a Firebase password reset email for an existing account
 */
export async function resetPasswordWithEmail(email) {
  assertFirebaseAuthReady();
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    const err = new Error('Please enter your email address first.');
    err.code = 'auth/invalid-email';
    throw err;
  }
  await sendPasswordResetEmail(auth, normalizedEmail);
}

/**
 * Rolls back a newly created Firebase Auth user if role authorization or profile creation fails
 */
export async function rollbackFailedRegistration(firebaseUser) {
  if (!firebaseUser) return;
  try {
    await deleteUser(firebaseUser);
  } catch (deleteErr) {
    console.warn('[Auth] Could not delete incomplete registration user, signing out instead:', deleteErr);
    try {
      await firebaseSignOut(auth);
    } catch (_) {}
  }
}

/**
 * Signs out current user from Firebase Auth
 */
export async function logOutUser() {
  if (isFirebaseConfigured && auth) {
    try {
      await firebaseSignOut(auth);
    } catch (e) {
      console.error('[Auth] Signout error:', e);
    }
  }
}

/**
 * Subscribes to real Firebase Auth state changes (session persists across refresh)
 */
export function subscribeToAuthChanges(callback) {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        callback(normalizeFirebaseUser(firebaseUser));
      } else {
        callback(null);
      }
    });
  }

  callback(null);
  return () => {};
}
