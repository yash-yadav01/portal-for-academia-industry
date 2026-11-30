import {
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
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
  const msg = String(error.message || '').toLowerCase();

  switch (code) {
    case 'auth/google-account-exists':
      return error.message || 'This email is linked to Google Sign-In and has no password set. Click "Continue with Google Workspace" above to sign in.';
    case 'auth/email-already-in-use':
      return 'This email address is already registered. Please sign in instead—or use "Continue with Google Workspace" if you previously signed in with Google.';
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return 'Please enter a valid email address and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your institution administrator or support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please verify your credentials, use "Forgot password?" to reset it, or click "Continue with Google Workspace" if this email uses Google Sign-In.';
    case 'auth/expired-action-code':
      return 'This password reset link has expired. Please request a new password reset link.';
    case 'auth/invalid-action-code':
      return 'This password reset link is invalid or has already been used. Please request a new password reset link.';
    case 'auth/user-token-expired':
      return 'Your authentication session has expired. Please sign in again.';
    case 'auth/unauthorized-domain': {
      const activeProjectId = app?.options?.projectId;
      const originHost = typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : 'this domain';
      return activeProjectId
        ? `Domain "${originHost}" is not authorized for OAuth sign-in on Firebase project "${activeProjectId}". Add "${originHost}" under Firebase Console → Authentication → Settings → Authorized domains.`
        : `Domain "${originHost}" is not authorized for Firebase OAuth sign-in. Add it under Authentication → Settings → Authorized domains.`;
    }
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return 'This app domain is not yet allowlisted in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase Authentication. Please check your internet connection and try again.';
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
    case 'auth/profile-fetch-failed':
    case 'unavailable':
    case 'deadline-exceeded':
      return error.message || 'Credentials were accepted, but the account database could not be reached. Please check your internet connection and try again.';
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
      if (msg.includes('client is offline') || msg.includes('network')) {
        return 'Unable to reach Firebase services right now. Please check your connection and try again.';
      }
      if (error.message && error.message.includes('Missing or insufficient permissions')) {
        return 'Unauthorized role access: Permission denied by database security rules.';
      }
      return error.message || 'Authentication failed. Please try again.';
  }
}

function assertFirebaseAuthReady() {
  if (!isFirebaseConfigured || !auth) {
    const isLocalHost =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1'].includes(window.location?.hostname || '');
    const err = new Error(
      isLocalHost
        ? 'Firebase Authentication is not configured. Add your VITE_FIREBASE_* credentials to .env to enable real user registration and login.'
        : 'Firebase Authentication is not configured for this deployed site. Add your VITE_FIREBASE_* variables in your hosting provider (e.g., Vercel → Project Settings → Environment Variables) and trigger a fresh Redeploy.'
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
 * Sends a Firebase password reset email for an existing account.
 * Passes the app's /reset-password continue URL when available and falls back to
 * Firebase's default handler if the current origin is not allowlisted as a continue URI.
 */
export async function resetPasswordWithEmail(email) {
  assertFirebaseAuthReady();
  const normalizedEmail = normalizeEmail(email);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalizedEmail || !emailRegex.test(normalizedEmail)) {
    const err = new Error('Please enter a valid registered email address.');
    err.code = 'auth/invalid-email';
    throw err;
  }

  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  if (origin && /^https?:\/\//i.test(origin)) {
    const actionCodeSettings = {
      url: `${origin}/reset-password`,
      handleCodeInApp: true,
    };
    try {
      await sendPasswordResetEmail(auth, normalizedEmail, actionCodeSettings);
      return { email: normalizedEmail, usedCustomContinueUrl: true };
    } catch (error) {
      if (
        error?.code === 'auth/unauthorized-continue-uri' ||
        error?.code === 'auth/invalid-continue-uri'
      ) {
        await sendPasswordResetEmail(auth, normalizedEmail);
        return { email: normalizedEmail, usedCustomContinueUrl: false };
      }
      throw error;
    }
  }

  await sendPasswordResetEmail(auth, normalizedEmail);
  return { email: normalizedEmail, usedCustomContinueUrl: false };
}

/**
 * Verifies a Firebase password reset action code (oobCode) and returns the account email.
 */
export async function verifyPasswordResetToken(oobCode) {
  assertFirebaseAuthReady();
  const cleanCode = String(oobCode || '').trim();
  if (!cleanCode) {
    const err = new Error('Missing password reset token.');
    err.code = 'auth/invalid-action-code';
    throw err;
  }
  const email = await verifyPasswordResetCode(auth, cleanCode);
  return normalizeEmail(email);
}

/**
 * Completes password reset with a verified oobCode and new password.
 * Firebase Auth hashes and updates the password and invalidates the token.
 */
export async function confirmPasswordResetWithCode(oobCode, newPassword) {
  assertFirebaseAuthReady();
  const cleanCode = String(oobCode || '').trim();
  if (!cleanCode) {
    const err = new Error('Missing password reset token.');
    err.code = 'auth/invalid-action-code';
    throw err;
  }
  if (!newPassword || newPassword.length < 6) {
    const err = new Error('Password is too weak. Please use at least 6 characters.');
    err.code = 'auth/weak-password';
    throw err;
  }
  await confirmPasswordReset(auth, cleanCode, newPassword);
  return true;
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
