import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  signInWithGoogle,
  registerWithEmailPassword,
  loginWithEmailPassword,
  resetPasswordWithEmail,
  rollbackFailedRegistration,
  logOutUser,
  subscribeToAuthChanges,
  normalizeEmail,
} from '../services/firebaseAuth';
import {
  getUserProfile,
  createUserProfile,
  verifyInstitutionAdminAuthorization,
  updateStudentProfile,
  updateRecruiterProfile,
  updateInstitutionProfile,
} from '../services/firestoreService';
import { ROLES } from '../constants';

const AuthContext = createContext(null);

const ROLE_LABELS = {
  [ROLES.STUDENT]: 'Student',
  [ROLES.RECRUITER]: 'Recruiter / Industry',
  [ROLES.INSTITUTION_ADMIN]: 'Institute Admin',
};

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
  const authActionInProgressRef = useRef(false);

  // Sync profile & role whenever authenticated Firebase user changes
  const syncUserProfile = async (rawUser, { force = false } = {}) => {
    if (!force && authActionInProgressRef.current) {
      return null;
    }

    if (!rawUser) {
      setCurrentUser(null);
      setUserRole(null);
      setNeedsRoleSelection(false);
      setLoading(false);
      return null;
    }

    try {
      const profile = await getUserProfile(rawUser.uid);
      if (profile && profile.role) {
        const mergedUser = { ...rawUser, ...profile };
        setCurrentUser(mergedUser);
        setUserRole(profile.role);
        setNeedsRoleSelection(false);
        return mergedUser;
      } else {
        setCurrentUser(rawUser);
        setUserRole(null);
        setNeedsRoleSelection(true);
        return { ...rawUser, role: null };
      }
    } catch (error) {
      console.error('[AuthContext] Error syncing profile:', error);
      setCurrentUser(rawUser);
      setUserRole(null);
      setNeedsRoleSelection(false);
      return rawUser;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((user) => {
      syncUserProfile(user);
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Google Login (existing OAuth popup preserved)
  const loginWithGoogle = async () => {
    setLoading(true);
    authActionInProgressRef.current = true;
    try {
      const firebaseUser = await signInWithGoogle();
      const normalized = {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || 'Authenticated User',
        email: normalizeEmail(firebaseUser.email || ''),
        photoURL: firebaseUser.photoURL || '',
      };
      const synced = await syncUserProfile(normalized, { force: true });
      return synced || normalized;
    } catch (error) {
      setLoading(false);
      throw error;
    } finally {
      authActionInProgressRef.current = false;
    }
  };

  // Real Email & Password Login
  const loginWithEmail = async ({ email, password, expectedRole }) => {
    setLoading(true);
    authActionInProgressRef.current = true;
    try {
      const user = await loginWithEmailPassword({ email, password });
      const profile = await getUserProfile(user.uid);

      if (!profile || !profile.role) {
        setCurrentUser(user);
        setUserRole(null);
        setNeedsRoleSelection(true);
        return { user, role: null, needsRoleSelection: true };
      }

      if (expectedRole && profile.role !== expectedRole) {
        await logOutUser();
        setCurrentUser(null);
        setUserRole(null);
        setNeedsRoleSelection(false);
        const mismatchErr = new Error(
          `Unauthorized role access: This account is registered as "${ROLE_LABELS[profile.role] || profile.role}". Please select the ${ROLE_LABELS[profile.role] || profile.role} role to sign in.`
        );
        mismatchErr.code = 'auth/role-mismatch';
        throw mismatchErr;
      }

      const mergedUser = { ...user, ...profile };
      setCurrentUser(mergedUser);
      setUserRole(profile.role);
      setNeedsRoleSelection(false);
      return { user: mergedUser, role: profile.role, needsRoleSelection: false };
    } finally {
      authActionInProgressRef.current = false;
      setLoading(false);
    }
  };

  // Real Email & Password Registration for Student, Recruiter, and authorized Institute Admin
  const registerWithEmail = async ({ role, formData }) => {
    if (![ROLES.STUDENT, ROLES.RECRUITER, ROLES.INSTITUTION_ADMIN].includes(role)) {
      throw new Error('Invalid role selected for registration.');
    }

    setLoading(true);
    authActionInProgressRef.current = true;
    let createdFirebaseUser = null;

    try {
      const { firebaseUser, normalizedUser } = await registerWithEmailPassword({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });
      createdFirebaseUser = firebaseUser;

      // Institute Admin requires authorized pre-approved email (and optional code)
      if (role === ROLES.INSTITUTION_ADMIN) {
        await verifyInstitutionAdminAuthorization(
          formData.email,
          formData.authorizationCode || ''
        );
      }

      const normalizedEmail = normalizeEmail(formData.email);
      const profileData = {
        uid: normalizedUser.uid,
        name: formData.name.trim(),
        email: normalizedEmail,
        photoURL: normalizedUser.photoURL || '',
        role,
        createdAt: new Date().toISOString(),
        ...(role === ROLES.INSTITUTION_ADMIN && formData.authorizationCode?.trim()
          ? { adminAuthCode: formData.authorizationCode.trim() }
          : {}),
      };

      await createUserProfile(profileData);

      // Create role-specific Firestore document
      if (role === ROLES.STUDENT) {
        await updateStudentProfile(normalizedUser.uid, {
          uid: normalizedUser.uid,
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          collegeName: formData.collegeName.trim(),
          university: (formData.university || '').trim(),
          degree: formData.degree || 'B.Tech',
          branch: formData.branch || 'Computer Science & Engineering',
          graduationYear: formData.graduationYear || '2026',
          location: (formData.location || '').trim(),
          skills: [],
          resumeURL: '',
          about: '',
        });
      } else if (role === ROLES.RECRUITER) {
        await updateRecruiterProfile(normalizedUser.uid, {
          uid: normalizedUser.uid,
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          companyName: formData.companyName.trim(),
          industry: (formData.industry || 'Software / IT').trim(),
          location: (formData.location || '').trim(),
          website: (formData.website || '').trim(),
          description: (formData.description || '').trim(),
          logoURL: '',
        });
      } else if (role === ROLES.INSTITUTION_ADMIN) {
        await updateInstitutionProfile(normalizedUser.uid, {
          uid: normalizedUser.uid,
          adminName: formData.name.trim(),
          officialEmail: formData.email.trim().toLowerCase(),
          institutionName: formData.institutionName.trim(),
          university: (formData.university || '').trim(),
          institutionCode: (formData.institutionCode || '').trim(),
          location: (formData.location || '').trim(),
          website: (formData.website || '').trim(),
          verified: true,
        });
      }

      const mergedUser = { ...normalizedUser, ...profileData };
      setCurrentUser(mergedUser);
      setUserRole(role);
      setNeedsRoleSelection(false);
      return { user: mergedUser, role };
    } catch (error) {
      if (createdFirebaseUser) {
        await rollbackFailedRegistration(createdFirebaseUser);
      }
      setCurrentUser(null);
      setUserRole(null);
      setNeedsRoleSelection(false);
      throw error;
    } finally {
      authActionInProgressRef.current = false;
      setLoading(false);
    }
  };

  // Assign Role to First-Time Google User (with Institute Admin authorization check)
  const assignRole = async (role, extraData = {}) => {
    if (!currentUser) return;
    setLoading(true);
    try {
      if (role === ROLES.INSTITUTION_ADMIN) {
        await verifyInstitutionAdminAuthorization(
          currentUser.email,
          extraData.authorizationCode || ''
        );
      }

      const profileData = {
        uid: currentUser.uid,
        name: currentUser.name || currentUser.displayName || 'Authenticated User',
        email: (currentUser.email || '').toLowerCase(),
        photoURL: currentUser.photoURL || '',
        role,
        createdAt: new Date().toISOString(),
        ...(role === ROLES.INSTITUTION_ADMIN && extraData.authorizationCode?.trim()
          ? { adminAuthCode: extraData.authorizationCode.trim() }
          : {}),
      };

      await createUserProfile(profileData);

      if (role === ROLES.STUDENT) {
        await updateStudentProfile(currentUser.uid, {
          uid: currentUser.uid,
          name: profileData.name,
          email: profileData.email,
          collegeName: (extraData.collegeName || '').trim(),
          university: (extraData.university || '').trim(),
          degree: extraData.degree || 'B.Tech',
          branch: extraData.branch || 'Computer Science & Engineering',
          graduationYear: extraData.graduationYear || '2026',
          location: (extraData.location || '').trim(),
          skills: [],
          resumeURL: '',
          about: '',
        });
      } else if (role === ROLES.RECRUITER) {
        await updateRecruiterProfile(currentUser.uid, {
          uid: currentUser.uid,
          name: profileData.name,
          email: profileData.email,
          companyName: (extraData.companyName || '').trim(),
          industry: (extraData.industry || 'Software / IT').trim(),
          location: (extraData.location || '').trim(),
          website: (extraData.website || '').trim(),
          description: '',
          logoURL: '',
        });
      } else if (role === ROLES.INSTITUTION_ADMIN) {
        await updateInstitutionProfile(currentUser.uid, {
          uid: currentUser.uid,
          adminName: profileData.name,
          officialEmail: profileData.email,
          institutionName: (extraData.institutionName || '').trim(),
          university: (extraData.university || '').trim(),
          institutionCode: (extraData.institutionCode || '').trim(),
          location: (extraData.location || '').trim(),
          website: (extraData.website || '').trim(),
          verified: true,
        });
      }

      setCurrentUser({ ...currentUser, ...profileData });
      setUserRole(role);
      setNeedsRoleSelection(false);
    } catch (error) {
      console.error('[AuthContext] Failed to assign role:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const logout = async () => {
    setLoading(true);
    try {
      await logOutUser();
      setCurrentUser(null);
      setUserRole(null);
      setNeedsRoleSelection(false);
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async (email) => {
    await resetPasswordWithEmail(email);
  };

  const value = {
    currentUser,
    userRole,
    loading,
    needsRoleSelection,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
    assignRole,
    logout,
    isAuthenticated: Boolean(currentUser),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
