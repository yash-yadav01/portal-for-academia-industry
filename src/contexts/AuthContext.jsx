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
  updateAcademicianProfile,
  getInstitutionalRecordByEmail,
} from '../services/firestoreService';
import { ROLES, ROLE_LABELS, normalizeRole } from '../constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
  const [roleNotice, setRoleNotice] = useState('');
  const [authError, setAuthError] = useState('');
  const authActionInProgressRef = useRef(false);

  const clearRoleNotice = () => setRoleNotice('');
  const clearAuthError = () => setAuthError('');

  // Sync profile & role whenever authenticated Firebase user changes
  const syncUserProfile = async (rawUser, { force = false, throwOnInvalidRole = false } = {}) => {
    if (!force && authActionInProgressRef.current) {
      return null;
    }

    if (!rawUser) {
      setCurrentUser(null);
      setUserRole(null);
      setNeedsRoleSelection(false);
      setRoleNotice('');
      setLoading(false);
      return null;
    }

    try {
      const profile = await getUserProfile(rawUser.uid);
      const canonicalRole = normalizeRole(profile?.role ?? profile?.rawRole);

      if (profile && canonicalRole) {
        const mergedUser = { ...rawUser, ...profile, role: canonicalRole };
        setCurrentUser(mergedUser);
        setUserRole(canonicalRole);
        setNeedsRoleSelection(false);
        setAuthError('');
        return mergedUser;
      }

      if (profile && profile.rawRole && !canonicalRole) {
        await logOutUser();
        setCurrentUser(null);
        setUserRole(null);
        setNeedsRoleSelection(false);
        setRoleNotice('');
        const invalidRoleMessage =
          'Unauthorized role access: This account has an unrecognized role and cannot sign in.';
        setAuthError(invalidRoleMessage);
        if (throwOnInvalidRole) {
          const roleErr = new Error(invalidRoleMessage);
          roleErr.code = 'auth/unauthorized-role';
          throw roleErr;
        }
        return null;
      }

      setCurrentUser(rawUser);
      setUserRole(null);
      setNeedsRoleSelection(true);
      return { ...rawUser, role: null };
    } catch (error) {
      if (error?.code === 'auth/unauthorized-role') {
        throw error;
      }
      const msg = String(error?.message || '').toLowerCase();
      if (error?.code === 'unavailable' || msg.includes('offline')) {
        console.warn('[AuthContext] Firestore temporarily offline during profile sync:', error?.message);
        setAuthError(
          'Unable to reach Firestore right now. Please verify your internet connection and refresh the page.'
        );
      } else {
        console.error('[AuthContext] Error syncing profile:', error);
      }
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
    setAuthError('');
    setRoleNotice('');
    authActionInProgressRef.current = true;
    try {
      const firebaseUser = await signInWithGoogle();
      const normalized = {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || 'Authenticated User',
        email: normalizeEmail(firebaseUser.email || ''),
        photoURL: firebaseUser.photoURL || '',
      };
      const synced = await syncUserProfile(normalized, {
        force: true,
        throwOnInvalidRole: true,
      });
      return synced || normalized;
    } finally {
      authActionInProgressRef.current = false;
    }
  };

  // Real Email & Password Login — authenticates credentials and routes to trusted normalized role
  const loginWithEmail = async ({ email, password, expectedRole }) => {
    setAuthError('');
    setRoleNotice('');
    authActionInProgressRef.current = true;
    try {
      const user = await loginWithEmailPassword({ email, password });

      let profile;
      try {
        profile = await getUserProfile(user.uid);
      } catch (profileErr) {
        await logOutUser();
        setCurrentUser(null);
        setUserRole(null);
        setNeedsRoleSelection(false);
        if (profileErr?.code === 'permission-denied') {
          throw profileErr;
        }
        const dbErr = new Error(
          'Your credentials were verified, but your account profile could not be loaded from Firestore. Please check your connection and try again.'
        );
        dbErr.code = 'auth/profile-fetch-failed';
        throw dbErr;
      }

      if (!profile || (!profile.role && !profile.rawRole)) {
        setCurrentUser(user);
        setUserRole(null);
        setNeedsRoleSelection(true);
        return { user, role: null, needsRoleSelection: true };
      }

      const trustedRole = normalizeRole(profile.role ?? profile.rawRole);
      if (!trustedRole) {
        await logOutUser();
        setCurrentUser(null);
        setUserRole(null);
        setNeedsRoleSelection(false);
        const invalidRoleErr = new Error(
          'Unauthorized role access: This account has an unrecognized role and cannot sign in.'
        );
        invalidRoleErr.code = 'auth/unauthorized-role';
        throw invalidRoleErr;
      }

      const normalizedExpected = normalizeRole(expectedRole);
      const redirectedFromRoleMismatch = Boolean(
        normalizedExpected && normalizedExpected !== trustedRole
      );

      const mergedUser = { ...user, ...profile, role: trustedRole };
      setCurrentUser(mergedUser);
      setUserRole(trustedRole);
      setNeedsRoleSelection(false);

      if (redirectedFromRoleMismatch) {
        setRoleNotice(
          `Signed in with your registered ${ROLE_LABELS[trustedRole] || trustedRole} account and redirected to your workspace.`
        );
      }

      return {
        user: mergedUser,
        role: trustedRole,
        needsRoleSelection: false,
        redirectedFromRoleMismatch,
      };
    } finally {
      authActionInProgressRef.current = false;
    }
  };

  // Real Email & Password Registration for Student, Academician, Recruiter, and authorized Institute Admin
  const registerWithEmail = async ({ role, formData }) => {
    const requestedRole = normalizeRole(role);
    if (![ROLES.STUDENT, ROLES.ACADEMICIAN, ROLES.RECRUITER, ROLES.INSTITUTION_ADMIN].includes(requestedRole)) {
      throw new Error('Invalid role selected for registration.');
    }

    setAuthError('');
    setRoleNotice('');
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
      if (requestedRole === ROLES.INSTITUTION_ADMIN) {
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
        role: requestedRole,
        createdAt: new Date().toISOString(),
        ...(requestedRole === ROLES.INSTITUTION_ADMIN && formData.authorizationCode?.trim()
          ? { adminAuthCode: formData.authorizationCode.trim() }
          : {}),
      };

      await createUserProfile(profileData);

      // Create role-specific Firestore document
      if (requestedRole === ROLES.STUDENT) {
        const matchedRoster = await getInstitutionalRecordByEmail(normalizedEmail).catch(() => null);
        await updateStudentProfile(normalizedUser.uid, {
          uid: normalizedUser.uid,
          name: formData.name.trim(),
          email: normalizedEmail,
          collegeName: formData.collegeName.trim() || matchedRoster?.institutionName || '',
          university: (formData.university || '').trim(),
          degree: formData.degree || matchedRoster?.degree || 'B.Tech',
          branch: formData.branch || matchedRoster?.branch || 'Computer Science & Engineering',
          graduationYear: formData.graduationYear || matchedRoster?.graduationYear || '2026',
          ...(matchedRoster?.cgpa ? { cgpa: matchedRoster.cgpa } : {}),
          ...(matchedRoster?.rollNumber ? { rollNumber: matchedRoster.rollNumber } : {}),
          ...(matchedRoster ? { verifiedAcademicRecord: true } : {}),
          location: (formData.location || '').trim(),
          skills: [],
          resumeURL: '',
          about: '',
        });
      } else if (requestedRole === ROLES.ACADEMICIAN) {
        const researchList = String(formData.researchAreas || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        await updateAcademicianProfile(normalizedUser.uid, {
          uid: normalizedUser.uid,
          name: formData.name.trim(),
          email: normalizedEmail,
          institutionName: (formData.institutionName || '').trim(),
          department: formData.department || 'Computer Science & Engineering',
          designation: formData.designation || 'Assistant Professor',
          experienceYears: Number(formData.experienceYears || 0) || 0,
          expertiseSkills: [],
          researchAreas: researchList,
          bio: '',
        });
      } else if (requestedRole === ROLES.RECRUITER) {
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
      } else if (requestedRole === ROLES.INSTITUTION_ADMIN) {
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
      setUserRole(requestedRole);
      setNeedsRoleSelection(false);
      return { user: mergedUser, role: requestedRole };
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
    }
  };

  // Assign Role to First-Time Google User (with Institute Admin authorization check)
  const assignRole = async (role, extraData = {}) => {
    if (!currentUser) return;
    const requestedRole = normalizeRole(role);
    if (![ROLES.STUDENT, ROLES.ACADEMICIAN, ROLES.RECRUITER, ROLES.INSTITUTION_ADMIN].includes(requestedRole)) {
      throw new Error('Invalid role selected.');
    }

    setAuthError('');
    try {
      const existingProfile = await getUserProfile(currentUser.uid);
      if (existingProfile && (existingProfile.role || existingProfile.rawRole)) {
        const err = new Error('Account role is already assigned and cannot be modified.');
        err.code = 'auth/unauthorized-role';
        throw err;
      }

      if (requestedRole === ROLES.INSTITUTION_ADMIN) {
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
        role: requestedRole,
        createdAt: new Date().toISOString(),
        ...(requestedRole === ROLES.INSTITUTION_ADMIN && extraData.authorizationCode?.trim()
          ? { adminAuthCode: extraData.authorizationCode.trim() }
          : {}),
      };

      await createUserProfile(profileData);

      if (requestedRole === ROLES.STUDENT) {
        const matchedRoster = await getInstitutionalRecordByEmail(profileData.email).catch(() => null);
        await updateStudentProfile(currentUser.uid, {
          uid: currentUser.uid,
          name: profileData.name,
          email: profileData.email,
          collegeName: (extraData.collegeName || matchedRoster?.institutionName || '').trim(),
          university: (extraData.university || '').trim(),
          degree: extraData.degree || matchedRoster?.degree || 'B.Tech',
          branch: extraData.branch || matchedRoster?.branch || 'Computer Science & Engineering',
          graduationYear: extraData.graduationYear || matchedRoster?.graduationYear || '2026',
          ...(matchedRoster?.cgpa ? { cgpa: matchedRoster.cgpa } : {}),
          ...(matchedRoster?.rollNumber ? { rollNumber: matchedRoster.rollNumber } : {}),
          ...(matchedRoster ? { verifiedAcademicRecord: true } : {}),
          location: (extraData.location || '').trim(),
          skills: [],
          resumeURL: '',
          about: '',
        });
      } else if (requestedRole === ROLES.ACADEMICIAN) {
        await updateAcademicianProfile(currentUser.uid, {
          uid: currentUser.uid,
          name: profileData.name,
          email: profileData.email,
          institutionName: (extraData.institutionName || '').trim(),
          department: extraData.department || 'Computer Science & Engineering',
          designation: extraData.designation || 'Assistant Professor',
          experienceYears: 0,
          expertiseSkills: [],
          researchAreas: [],
          bio: '',
        });
      } else if (requestedRole === ROLES.RECRUITER) {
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
      } else if (requestedRole === ROLES.INSTITUTION_ADMIN) {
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
      setUserRole(requestedRole);
      setNeedsRoleSelection(false);
    } catch (error) {
      console.error('[AuthContext] Failed to assign role:', error);
      throw error;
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
      setRoleNotice('');
      setAuthError('');
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async (email) => {
    return await resetPasswordWithEmail(email);
  };

  const value = {
    currentUser,
    userRole,
    loading,
    needsRoleSelection,
    roleNotice,
    authError,
    clearRoleNotice,
    clearAuthError,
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
