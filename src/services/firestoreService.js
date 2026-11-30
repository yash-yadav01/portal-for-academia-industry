import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  addDoc,
  deleteDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase';
import {
  normalizeRole,
  INTERNSHIP_LOG_STATUS,
  COLLABORATION_TYPE_LIST,
  COLLABORATION_STATUSES,
  NOTIFICATION_TYPES,
  APPLICATION_STATUS_LABELS,
  ROLES,
} from '../constants';
import { isValidSafeUrl, sanitizeSafeUrl, sanitizeSafeMediaUrl } from '../utils/urlValidation';
import { evaluateOpportunityEligibility } from '../utils/skillMatching';
import {
  MOCK_STUDENTS,
  MOCK_RECRUITERS,
  MOCK_INSTITUTIONS,
  MOCK_OPPORTUNITIES,
  MOCK_APPLICATIONS,
  MOCK_INTERNSHIP_LOGS,
  MOCK_SAVED,
  MOCK_COLLABORATIONS,
  MOCK_NOTIFICATIONS,
} from './mockData';

// Local store keys for non-auth development fallback when Firebase is not configured
const LS_KEYS = {
  STUDENTS: 'sih_store_students',
  RECRUITERS: 'sih_store_recruiters',
  INSTITUTIONS: 'sih_store_institutions',
  OPPORTUNITIES: 'sih_store_opportunities',
  APPLICATIONS: 'sih_store_applications',
  INTERNSHIP_LOGS: 'sih_store_internship_logs',
  SAVED: 'sih_store_saved',
  ASSESSMENT_ATTEMPTS: 'sih_store_assessment_attempts',
  PORTFOLIO_DOCS: 'sih_store_portfolio_docs',
  LEARNING_ENROLLMENTS: 'sih_store_learning_enrollments',
  COLLABORATIONS: 'sih_store_collaborations',
  NOTIFICATIONS: 'sih_store_notifications',
  READ_SYNTHETIC_NOTIFS: 'sih_store_read_synth_notifs',
};

function getLocalStore(key, initial) {
  const data = localStorage.getItem(key);
  if (!data) {
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(data);
  } catch (e) {
    return initial;
  }
}

function setLocalStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// -------------------------------------------------------------
// USER & ROLE SERVICES
// -------------------------------------------------------------

export async function getUserProfile(uid) {
  if (!isFirebaseConfigured || !db || !uid) {
    return null;
  }
  const userRef = doc(db, 'users', uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (err?.code === 'unavailable' || msg.includes('offline')) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      snap = await getDoc(userRef);
    } else {
      throw err;
    }
  }
  if (!snap.exists()) return null;
  const data = snap.data();
  const normalizedRole = normalizeRole(data?.role);
  return {
    ...data,
    rawRole: data?.role ?? null,
    role: normalizedRole,
  };
}

export async function createUserProfile(user) {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firestore is not configured. Unable to create user profile.');
  }

  const payload = {
    ...user,
    createdAt: user.createdAt || new Date().toISOString(),
  };

  await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
  return payload;
}

/**
 * Verifies whether an email (and optional authorizationCode) is pre-authorized
 * in the Firestore `authorizedAdmins` collection to register as an Institute Admin.
 */
export async function verifyInstitutionAdminAuthorization(email, authorizationCode = '') {
  if (!isFirebaseConfigured || !db) {
    const err = new Error('Firestore is not configured. Cannot verify Institute Admin authorization.');
    err.code = 'auth/firebase-not-configured';
    throw err;
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    const err = new Error('Official institutional email is required.');
    err.code = 'auth/invalid-email';
    throw err;
  }

  // Ensure Firestore receives the newly authenticated user's ID token (with email claim)
  if (auth?.currentUser && typeof auth.currentUser.getIdToken === 'function') {
    try {
      await auth.currentUser.getIdToken();
    } catch (_) {}
  }

  if (
    auth?.currentUser?.email?.toLowerCase() === 'yashy8276@gmail.com' &&
    auth?.currentUser?.emailVerified === true &&
    normalizedEmail === 'yashy8276@gmail.com'
  ) {
    return { active: true, bootstrapped: true };
  }

  const adminRef = doc(db, 'authorizedAdmins', normalizedEmail);
  let snap;
  try {
    snap = await getDoc(adminRef);
  } catch (e) {
    const code = e?.code || '';
    const msg = e?.message || '';
    if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
      const err = new Error(
        `Firestore Security Rules blocked reading authorizedAdmins/${normalizedEmail} (permission-denied). Publish the project's firestore.rules in Firebase Console → Firestore Database → Rules, and ensure document authorizedAdmins/${normalizedEmail} has active: true.`
      );
      err.code = 'auth/admin-rules-denied';
      throw err;
    }
    if (code === 'unavailable' || msg.toLowerCase().includes('offline')) {
      const err = new Error(
        'Unable to reach Firestore to verify Institute Admin authorization. Check your connection and try again.'
      );
      err.code = 'auth/admin-verification-unavailable';
      throw err;
    }
    const err = new Error(
      `Unable to verify authorizedAdmins/${normalizedEmail} (${code || 'firestore-error'}). Ensure firestore.rules is published and the allowlist document exists.`
    );
    err.code = 'auth/unauthorized-admin';
    throw err;
  }

  if (!snap.exists() || snap.data()?.active !== true) {
    const err = new Error(
      `Unauthorized role access: "${normalizedEmail}" is not authorized for Institute Admin access. Add Firestore document authorizedAdmins/${normalizedEmail} with boolean field active: true.`
    );
    err.code = 'auth/unauthorized-admin';
    throw err;
  }

  const adminRecord = snap.data();
  if (
    adminRecord.authorizationCode &&
    String(adminRecord.authorizationCode).trim() !== '' &&
    String(adminRecord.authorizationCode).trim() !== (authorizationCode || '').trim()
  ) {
    const err = new Error('Invalid Institution Authorization Code.');
    err.code = 'auth/invalid-admin-code';
    throw err;
  }

  return adminRecord;
}

// -------------------------------------------------------------
// STUDENT PROFILE & SKILLS SERVICES
// -------------------------------------------------------------

export async function getStudentProfile(uid) {
  const defaultProfile = {
    uid,
    collegeName: '',
    university: '',
    degree: 'B.Tech',
    branch: 'Computer Science & Engineering',
    graduationYear: '2026',
    activeBacklogs: 0,
    location: '',
    skills: [],
    resumeURL: '',
    about: '',
  };

  if (isFirebaseConfigured && db && uid) {
    try {
      const snap = await getDoc(doc(db, 'students', uid));
      if (snap.exists()) return snap.data();
      return defaultProfile;
    } catch (e) {
      console.warn('[Firestore] getStudentProfile error:', e);
      const cached = getLocalStore(LS_KEYS.STUDENTS, []).find(s => s.uid === uid);
      return cached ? { ...defaultProfile, ...cached, _permissionLimited: true } : { ...defaultProfile, _permissionLimited: true };
    }
  }
  const students = getLocalStore(LS_KEYS.STUDENTS, MOCK_STUDENTS);
  return students.find(s => s.uid === uid) || {
    ...defaultProfile,
    branch: '',
  };
}

function assertStudentOwnership(studentId) {
  if (!studentId) {
    const err = new Error('Student authentication is required.');
    err.code = 'permission-denied';
    throw err;
  }
  if (isFirebaseConfigured) {
    if (!auth?.currentUser || auth.currentUser.uid !== studentId) {
      const err = new Error('Unauthorized: You can only modify your own student portfolio records.');
      err.code = 'permission-denied';
      throw err;
    }
  }
}

function sanitizeMediaUrl(rawUrl, isLocalFallback = false) {
  return sanitizeSafeMediaUrl(rawUrl, isLocalFallback);
}

function normalizeProjectRecord(project = {}) {
  const isLocal = Boolean(project.isLocalFallback || String(project.imageStoragePath || '').startsWith('local/'));
  return {
    id: project.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: String(project.title || '').trim(),
    category: String(project.category || 'Web Development').trim(),
    techStack: String(project.techStack || '').trim(),
    description: String(project.description || '').trim(),
    startDate: String(project.startDate || '').trim(),
    completionDate: project.isOngoing ? '' : String(project.completionDate || '').trim(),
    isOngoing: Boolean(project.isOngoing),
    projectUrl: sanitizeSafeUrl(project.projectUrl || project.repoUrl || ''),
    repoUrl: sanitizeSafeUrl(project.repoUrl || project.projectUrl || ''),
    liveUrl: sanitizeSafeUrl(project.liveUrl || ''),
    imageUrl: sanitizeMediaUrl(project.imageUrl || '', isLocal),
    imageStoragePath: String(project.imageStoragePath || '').trim(),
    imageFileName: String(project.imageFileName || '').trim(),
    isLocalFallback: isLocal,
    createdAt: project.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function normalizeAchievementRecord(achievement = {}) {
  const isLocal = Boolean(achievement.isLocalFallback || String(achievement.attachmentStoragePath || '').startsWith('local/'));
  const dateStr = String(achievement.achievementDate || '').trim();
  const derivedYear = dateStr ? dateStr.slice(0, 4) : String(achievement.year || '').trim();
  return {
    id: achievement.id || `ach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: String(achievement.title || '').trim(),
    category: String(achievement.category || 'Hackathon / Competition').trim(),
    description: String(achievement.description || '').trim(),
    issuer: String(achievement.issuer || '').trim(),
    achievementDate: dateStr,
    year: derivedYear,
    credentialId: String(achievement.credentialId || '').trim(),
    credentialUrl: sanitizeSafeUrl(achievement.credentialUrl || ''),
    attachmentUrl: sanitizeMediaUrl(achievement.attachmentUrl || '', isLocal),
    attachmentStoragePath: String(achievement.attachmentStoragePath || '').trim(),
    attachmentFileName: String(achievement.attachmentFileName || '').trim(),
    attachmentMimeType: String(achievement.attachmentMimeType || '').trim(),
    isLocalFallback: isLocal,
    createdAt: achievement.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function updateStudentProfile(uid, data) {
  assertStudentOwnership(uid);

  const sanitizedProjects = Array.isArray(data.projects)
    ? data.projects.map((p) => normalizeProjectRecord(p))
    : undefined;

  const sanitizedAchievements = Array.isArray(data.achievements)
    ? data.achievements.map((a) => normalizeAchievementRecord(a))
    : undefined;

  const sanitized = {
    ...data,
    ...(data.resumeURL !== undefined ? { resumeURL: sanitizeSafeUrl(data.resumeURL) } : {}),
    ...(data.photoURL !== undefined ? { photoURL: sanitizeSafeUrl(data.photoURL) } : {}),
    ...(sanitizedProjects !== undefined ? { projects: sanitizedProjects } : {}),
    ...(sanitizedAchievements !== undefined ? { achievements: sanitizedAchievements } : {}),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'students', uid), { uid, ...sanitized }, { merge: true });
    return { uid, ...sanitized };
  }
  const students = getLocalStore(LS_KEYS.STUDENTS, MOCK_STUDENTS);
  const idx = students.findIndex(s => s.uid === uid);
  if (idx >= 0) {
    students[idx] = { ...students[idx], ...sanitized };
  } else {
    students.push({ uid, ...sanitized });
  }
  setLocalStore(LS_KEYS.STUDENTS, students);
  return { uid, ...sanitized };
}

export async function getAllStudents() {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'students'));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('[Firestore] getAllStudents error:', e);
      return [];
    }
  }
  return getLocalStore(LS_KEYS.STUDENTS, MOCK_STUDENTS);
}

// -------------------------------------------------------------
// RECRUITER & COMPANY PROFILE SERVICES
// -------------------------------------------------------------

export async function getRecruiterProfile(uid) {
  const defaultProfile = {
    uid,
    companyName: '',
    industry: 'Software / IT',
    description: '',
    website: '',
    location: '',
    logoURL: '',
  };

  if (isFirebaseConfigured && db && uid) {
    try {
      const snap = await getDoc(doc(db, 'recruiters', uid));
      if (snap.exists()) return snap.data();
      return defaultProfile;
    } catch (e) {
      console.warn('[Firestore] getRecruiterProfile error:', e);
      const cached = getLocalStore(LS_KEYS.RECRUITERS, []).find(r => r.uid === uid);
      return cached ? { ...defaultProfile, ...cached, _permissionLimited: true } : { ...defaultProfile, _permissionLimited: true };
    }
  }
  const recruiters = getLocalStore(LS_KEYS.RECRUITERS, MOCK_RECRUITERS);
  return recruiters.find(r => r.uid === uid) || {
    ...defaultProfile,
    companyName: 'My Company',
  };
}

export async function updateRecruiterProfile(uid, data) {
  const sanitized = {
    ...data,
    ...(data.website !== undefined ? { website: sanitizeSafeUrl(data.website) } : {}),
    ...(data.logoURL !== undefined ? { logoURL: sanitizeSafeUrl(data.logoURL) } : {}),
  };
  delete sanitized._permissionLimited;

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'recruiters', uid), { uid, ...sanitized }, { merge: true });
      return { uid, ...sanitized };
    } catch (e) {
      const code = e?.code || '';
      if (code === 'permission-denied' || (e?.message || '').includes('Missing or insufficient permissions')) {
        const err = new Error(
          `Firestore Security Rules blocked saving recruiters/${uid}. Publish firestore.rules in Firebase Console and verify your users/${uid} role is set to "recruiter".`
        );
        err.code = 'permission-denied';
        throw err;
      }
      throw e;
    }
  }
  const recruiters = getLocalStore(LS_KEYS.RECRUITERS, MOCK_RECRUITERS);
  const idx = recruiters.findIndex(r => r.uid === uid);
  if (idx >= 0) {
    recruiters[idx] = { ...recruiters[idx], ...sanitized };
  } else {
    recruiters.push({ uid, ...sanitized });
  }
  setLocalStore(LS_KEYS.RECRUITERS, recruiters);
  return { uid, ...sanitized };
}

// -------------------------------------------------------------
// INSTITUTION PROFILE SERVICES
// -------------------------------------------------------------

export async function getInstitutionProfile(uid) {
  const defaultProfile = {
    uid,
    institutionName: '',
    university: '',
    location: '',
    website: '',
  };

  if (isFirebaseConfigured && db && uid) {
    try {
      const snap = await getDoc(doc(db, 'institutions', uid));
      if (snap.exists()) return snap.data();
      return defaultProfile;
    } catch (e) {
      console.warn('[Firestore] getInstitutionProfile error:', e);
      const cached = getLocalStore(LS_KEYS.INSTITUTIONS, []).find(i => i.uid === uid);
      return cached ? { ...defaultProfile, ...cached, _permissionLimited: true } : { ...defaultProfile, _permissionLimited: true };
    }
  }
  const institutions = getLocalStore(LS_KEYS.INSTITUTIONS, MOCK_INSTITUTIONS);
  return institutions.find(i => i.uid === uid) || {
    uid,
    institutionName: 'National Institute of Technology',
    university: 'Institute of National Importance',
    location: 'Delhi',
    website: 'https://example.ac.in',
  };
}

export async function updateInstitutionProfile(uid, data) {
  const cleanData = {
    ...data,
    ...(data.website !== undefined ? { website: sanitizeSafeUrl(data.website) } : {}),
  };
  delete cleanData._permissionLimited;

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'institutions', uid), { uid, ...cleanData }, { merge: true });
      return { uid, ...cleanData };
    } catch (e) {
      const code = e?.code || '';
      if (code === 'permission-denied' || (e?.message || '').includes('Missing or insufficient permissions')) {
        const err = new Error(
          `Firestore Security Rules blocked saving institutions/${uid}. Publish firestore.rules in Firebase Console and verify your users/${uid} role is set to "institution_admin".`
        );
        err.code = 'permission-denied';
        throw err;
      }
      throw e;
    }
  }
  const institutions = getLocalStore(LS_KEYS.INSTITUTIONS, MOCK_INSTITUTIONS);
  const idx = institutions.findIndex(i => i.uid === uid);
  if (idx >= 0) {
    institutions[idx] = { ...institutions[idx], ...cleanData };
  } else {
    institutions.push({ uid, ...cleanData });
  }
  setLocalStore(LS_KEYS.INSTITUTIONS, institutions);
  return cleanData;
}

// -------------------------------------------------------------
// OPPORTUNITIES (JOBS & INTERNSHIPS) SERVICES
// -------------------------------------------------------------

export async function getOpportunities(filters = {}) {
  if (isFirebaseConfigured && db) {
    try {
      let q = collection(db, 'opportunities');
      if (filters.recruiterId) {
        q = query(q, where('recruiterId', '==', filters.recruiterId));
      }
      const snap = await getDocs(q);
      let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (filters.type && filters.type !== 'all') {
        list = list.filter(o => o.type?.toLowerCase() === filters.type.toLowerCase());
      }
      return list;
    } catch (e) {
      console.warn('[Firestore] getOpportunities error:', e);
      return [];
    }
  }
  let opportunities = getLocalStore(LS_KEYS.OPPORTUNITIES, MOCK_OPPORTUNITIES);
  if (filters.recruiterId) {
    opportunities = opportunities.filter(o => o.recruiterId === filters.recruiterId);
  }
  if (filters.type && filters.type !== 'all') {
    opportunities = opportunities.filter(o => o.type.toLowerCase() === filters.type.toLowerCase());
  }
  return opportunities;
}

export async function getOpportunityById(id) {
  if (isFirebaseConfigured && db && id) {
    try {
      const snap = await getDoc(doc(db, 'opportunities', id));
      if (snap.exists()) return { id: snap.id, ...snap.data() };
      return null;
    } catch (e) {
      console.warn('[Firestore] getOpportunityById error:', e);
      return null;
    }
  }
  const list = getLocalStore(LS_KEYS.OPPORTUNITIES, MOCK_OPPORTUNITIES);
  return list.find(o => o.id === id) || null;
}

export async function createOpportunity(data) {
  const payload = {
    ...data,
    status: data.status || 'active',
    createdAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    const docRef = await addDoc(collection(db, 'opportunities'), payload);
    return { id: docRef.id, ...payload };
  }

  const list = getLocalStore(LS_KEYS.OPPORTUNITIES, MOCK_OPPORTUNITIES);
  const newOpp = { id: `opp_${Date.now()}`, ...payload };
  list.unshift(newOpp);
  setLocalStore(LS_KEYS.OPPORTUNITIES, list);
  return newOpp;
}

export async function updateOpportunity(id, data) {
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'opportunities', id), data);
    return { id, ...data };
  }
  const list = getLocalStore(LS_KEYS.OPPORTUNITIES, MOCK_OPPORTUNITIES);
  const idx = list.findIndex(o => o.id === id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...data };
    setLocalStore(LS_KEYS.OPPORTUNITIES, list);
  }
  return { id, ...data };
}

export async function deleteOpportunity(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'opportunities', id));
    return true;
  }
  let list = getLocalStore(LS_KEYS.OPPORTUNITIES, MOCK_OPPORTUNITIES);
  list = list.filter(o => o.id !== id);
  setLocalStore(LS_KEYS.OPPORTUNITIES, list);
  return true;
}

// -------------------------------------------------------------
// APPLICATIONS SERVICES
// -------------------------------------------------------------

export async function applyToOpportunity({ studentId, opportunityId, recruiterId, studentProfile = null, opportunity = null }) {
  if (studentProfile && opportunity) {
    const eligibility = evaluateOpportunityEligibility(studentProfile, opportunity);
    if (!eligibility.isEligible) {
      const err = new Error(
        `Eligibility requirement not met: ${eligibility.reasons.join('; ') || 'Academic criteria not satisfied.'}`
      );
      err.code = 'eligibility-failed';
      throw err;
    }
  }

  const now = new Date().toISOString();
  const payload = {
    studentId,
    opportunityId,
    recruiterId,
    status: 'applied',
    appliedAt: now,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    const appId = `${studentId}_${opportunityId}`;
    const appRef = doc(db, 'applications', appId);
    const existingSnap = await getDoc(appRef);
    if (existingSnap.exists()) {
      return { id: existingSnap.id, ...existingSnap.data(), alreadyApplied: true };
    }
    await setDoc(appRef, payload);
    await tryNotifyUser({
      recipientId: recruiterId,
      senderId: studentId,
      type: NOTIFICATION_TYPES.APPLICATION,
      title: 'New Candidate Application',
      message: `${studentProfile?.name || 'A student'} applied for ${opportunity?.title || 'your opportunity'}.`,
      actionPath: '/recruiter/applicants',
    });
    return { id: appId, ...payload };
  }

  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  const existing = list.find(a => a.studentId === studentId && a.opportunityId === opportunityId);
  if (existing) return { ...existing, alreadyApplied: true };

  const newApp = { id: `app_${Date.now()}`, ...payload };
  list.unshift(newApp);
  setLocalStore(LS_KEYS.APPLICATIONS, list);
  await tryNotifyUser({
    recipientId: recruiterId,
    senderId: studentId,
    type: NOTIFICATION_TYPES.APPLICATION,
    title: 'New Candidate Application',
    message: `${studentProfile?.name || 'A student'} applied for ${opportunity?.title || 'your opportunity'}.`,
    actionPath: '/recruiter/applicants',
  });
  return newApp;
}

export async function getStudentApplications(studentId) {
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'applications'), where('studentId', '==', studentId));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('[Firestore] getStudentApplications error:', e);
      return [];
    }
  }
  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  return list.filter(a => a.studentId === studentId);
}

export async function getRecruiterApplications(recruiterId) {
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'applications'), where('recruiterId', '==', recruiterId));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('[Firestore] getRecruiterApplications error:', e);
      return [];
    }
  }
  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  return list.filter(a => a.recruiterId === recruiterId);
}

export async function getAllApplications() {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'applications'));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('[Firestore] getAllApplications error:', e);
      return [];
    }
  }
  return getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
}

export async function updateApplicationStatus(applicationId, newStatus) {
  const updateData = {
    status: newStatus,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    const appRef = doc(db, 'applications', applicationId);
    const snap = await getDoc(appRef);
    const existingData = snap.exists() ? snap.data() : null;
    await updateDoc(appRef, updateData);
    if (existingData?.studentId && existingData?.recruiterId) {
      await tryNotifyUser({
        recipientId: existingData.studentId,
        senderId: existingData.recruiterId,
        type: NOTIFICATION_TYPES.APPLICATION,
        title: `Application Status: ${APPLICATION_STATUS_LABELS[newStatus] || newStatus}`,
        message: `Your application status has been updated to ${APPLICATION_STATUS_LABELS[newStatus] || newStatus}.`,
        actionPath: '/student/applications',
      });
    }
    return { id: applicationId, ...updateData };
  }

  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  const idx = list.findIndex(a => a.id === applicationId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updateData };
    setLocalStore(LS_KEYS.APPLICATIONS, list);
    await tryNotifyUser({
      recipientId: list[idx].studentId,
      senderId: list[idx].recruiterId || 'recruiter_1',
      type: NOTIFICATION_TYPES.APPLICATION,
      title: `Application Status: ${APPLICATION_STATUS_LABELS[newStatus] || newStatus}`,
      message: `Your application status has been updated to ${APPLICATION_STATUS_LABELS[newStatus] || newStatus}.`,
      actionPath: '/student/applications',
    });
    return list[idx];
  }
  return null;
}

// -------------------------------------------------------------
// SAVED / BOOKMARKED OPPORTUNITIES
// -------------------------------------------------------------

export async function getSavedOpportunities(studentId) {
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'savedOpportunities'), where('studentId', '==', studentId));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('[Firestore] getSavedOpportunities error:', e);
      return [];
    }
  }
  const list = getLocalStore(LS_KEYS.SAVED, MOCK_SAVED);
  return list.filter(s => s.studentId === studentId);
}

export async function toggleSaveOpportunity(studentId, opportunityId) {
  if (isFirebaseConfigured && db) {
    const saveId = `${studentId}_${opportunityId}`;
    const saveRef = doc(db, 'savedOpportunities', saveId);
    const snap = await getDoc(saveRef);
    if (snap.exists()) {
      await deleteDoc(saveRef);
      return false;
    } else {
      await setDoc(saveRef, {
        studentId,
        opportunityId,
        savedAt: new Date().toISOString(),
      });
      return true;
    }
  }

  let list = getLocalStore(LS_KEYS.SAVED, MOCK_SAVED);
  const exists = list.some(s => s.studentId === studentId && s.opportunityId === opportunityId);
  if (exists) {
    list = list.filter(s => !(s.studentId === studentId && s.opportunityId === opportunityId));
  } else {
    list.push({ studentId, opportunityId, savedAt: new Date().toISOString() });
  }
  setLocalStore(LS_KEYS.SAVED, list);
  return !exists;
}

// -------------------------------------------------------------
// PHASE 2: SKILL ASSESSMENT ATTEMPTS
// -------------------------------------------------------------

export async function saveAssessmentAttempt(attemptData) {
  const payload = {
    ...attemptData,
    completedAt: attemptData.completedAt || new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    const docRef = await addDoc(collection(db, 'assessmentAttempts'), payload);
    return { id: docRef.id, ...payload };
  }

  const list = getLocalStore(LS_KEYS.ASSESSMENT_ATTEMPTS, []);
  const saved = { id: `attempt_${Date.now()}`, ...payload };
  list.unshift(saved);
  setLocalStore(LS_KEYS.ASSESSMENT_ATTEMPTS, list);
  return saved;
}

export async function getStudentAssessmentAttempts(studentId) {
  if (!studentId) return [];
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'assessmentAttempts'), where('studentId', '==', studentId));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0));
    } catch (e) {
      console.warn('[Firestore] getStudentAssessmentAttempts error:', e);
      return [];
    }
  }
  const list = getLocalStore(LS_KEYS.ASSESSMENT_ATTEMPTS, []);
  return list
    .filter((a) => a.studentId === studentId)
    .sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0));
}

// -------------------------------------------------------------
// PHASE 2: STUDENT DIGITAL PORTFOLIO DOCUMENTS
// -------------------------------------------------------------

export async function getStudentPortfolioDocuments(studentId) {
  if (!studentId) return [];
  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'portfolioDocuments'), where('studentId', '==', studentId));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
    } catch (e) {
      console.warn('[Firestore] getStudentPortfolioDocuments error:', e);
      return [];
    }
  }
  const list = getLocalStore(LS_KEYS.PORTFOLIO_DOCS, []);
  return list
    .filter((d) => d.studentId === studentId)
    .sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
}

export async function createPortfolioDocument(docId, docData) {
  assertStudentOwnership(docData?.studentId);

  const safeDownloadUrl = sanitizeMediaUrl(docData.downloadURL, Boolean(docData.isLocalFallback));

  const payload = {
    ...docData,
    id: docId,
    downloadURL: safeDownloadUrl,
    verificationStatus: 'pending',
    verifiedBy: '',
    verifiedByName: '',
    remarks: '',
    uploadedAt: docData.uploadedAt || new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'portfolioDocuments', docId), payload);
    return payload;
  }

  const list = getLocalStore(LS_KEYS.PORTFOLIO_DOCS, []);
  list.unshift(payload);
  setLocalStore(LS_KEYS.PORTFOLIO_DOCS, list);
  return payload;
}

export async function deletePortfolioDocument(docId, studentId = null) {
  if (studentId) {
    assertStudentOwnership(studentId);
  }
  if (isFirebaseConfigured && db) {
    if (!auth?.currentUser) {
      const err = new Error('Student authentication is required.');
      err.code = 'permission-denied';
      throw err;
    }
    const refDoc = doc(db, 'portfolioDocuments', docId);
    const snap = await getDoc(refDoc);
    if (snap.exists() && snap.data()?.studentId && snap.data().studentId !== auth.currentUser.uid) {
      const err = new Error('Unauthorized: You cannot delete another student\'s portfolio document.');
      err.code = 'permission-denied';
      throw err;
    }
    await deleteDoc(refDoc);
    return true;
  }
  const list = getLocalStore(LS_KEYS.PORTFOLIO_DOCS, []);
  const target = list.find((d) => d.id === docId);
  if (target && studentId && target.studentId !== studentId) {
    const err = new Error('Unauthorized: You cannot delete another student\'s portfolio document.');
    err.code = 'permission-denied';
    throw err;
  }
  setLocalStore(
    LS_KEYS.PORTFOLIO_DOCS,
    list.filter((d) => d.id !== docId)
  );
  return true;
}

// -------------------------------------------------------------
// PHASE 2: STUDENT PROJECTS & ACHIEVEMENTS CRUD
// -------------------------------------------------------------

function validateProjectInput(projectInput) {
  if (!String(projectInput?.title || '').trim()) {
    throw new Error('Project title is required.');
  }
  if (!String(projectInput?.description || '').trim()) {
    throw new Error('Project description is required.');
  }
  if (!String(projectInput?.techStack || '').trim()) {
    throw new Error('Please specify the technologies/skills used.');
  }
  if (!String(projectInput?.category || '').trim()) {
    throw new Error('Please select a project category.');
  }
  if (!String(projectInput?.startDate || '').trim()) {
    throw new Error('Project start date is required.');
  }
  if (!projectInput?.isOngoing && projectInput?.completionDate && projectInput.completionDate < projectInput.startDate) {
    throw new Error('Completion date cannot be earlier than start date.');
  }
  if (!isValidSafeUrl(projectInput?.projectUrl) || !isValidSafeUrl(projectInput?.repoUrl) || !isValidSafeUrl(projectInput?.liveUrl)) {
    throw new Error('Project URLs must start with http:// or https://.');
  }
}

export async function addStudentProject(studentId, projectInput) {
  assertStudentOwnership(studentId);
  validateProjectInput(projectInput);

  const profile = await getStudentProfile(studentId);
  const existingProjects = Array.isArray(profile?.projects) ? profile.projects : [];
  const savedProject = normalizeProjectRecord({
    ...projectInput,
    id: projectInput.id || `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  });
  const nextProjects = [savedProject, ...existingProjects];

  await updateStudentProfile(studentId, { projects: nextProjects });
  return { project: savedProject, projects: nextProjects };
}

export async function updateStudentProject(studentId, projectId, projectInput) {
  assertStudentOwnership(studentId);
  validateProjectInput(projectInput);

  const profile = await getStudentProfile(studentId);
  const existingProjects = Array.isArray(profile?.projects) ? profile.projects : [];
  const target = existingProjects.find((p) => p.id === projectId);
  if (!target) {
    throw new Error('Project record not found.');
  }

  const updatedProject = normalizeProjectRecord({
    ...target,
    ...projectInput,
    id: projectId,
    createdAt: target.createdAt || new Date().toISOString(),
  });
  const nextProjects = existingProjects.map((p) => (p.id === projectId ? updatedProject : p));

  await updateStudentProfile(studentId, { projects: nextProjects });
  return { project: updatedProject, projects: nextProjects };
}

export async function deleteStudentProject(studentId, projectId) {
  assertStudentOwnership(studentId);

  const profile = await getStudentProfile(studentId);
  const existingProjects = Array.isArray(profile?.projects) ? profile.projects : [];
  const target = existingProjects.find((p) => p.id === projectId);
  if (!target) {
    throw new Error('Project record not found.');
  }

  const nextProjects = existingProjects.filter((p) => p.id !== projectId);
  await updateStudentProfile(studentId, { projects: nextProjects });
  return { deletedProject: target, projects: nextProjects };
}

function validateAchievementInput(achievementInput) {
  if (!String(achievementInput?.title || '').trim()) {
    throw new Error('Achievement title is required.');
  }
  if (!String(achievementInput?.category || '').trim()) {
    throw new Error('Achievement category is required.');
  }
  if (!String(achievementInput?.issuer || '').trim()) {
    throw new Error('Issuing organization is required.');
  }
  if (!String(achievementInput?.achievementDate || '').trim()) {
    throw new Error('Achievement date is required.');
  }
  if (!String(achievementInput?.description || '').trim()) {
    throw new Error('Achievement description is required.');
  }
  if (!isValidSafeUrl(achievementInput?.credentialUrl)) {
    throw new Error('Credential verification URL must start with http:// or https://.');
  }
}

export async function addStudentAchievement(studentId, achievementInput) {
  assertStudentOwnership(studentId);
  validateAchievementInput(achievementInput);

  const profile = await getStudentProfile(studentId);
  const existingAchievements = Array.isArray(profile?.achievements) ? profile.achievements : [];
  const savedAchievement = normalizeAchievementRecord({
    ...achievementInput,
    id: achievementInput.id || `ach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  });
  const nextAchievements = [savedAchievement, ...existingAchievements];

  await updateStudentProfile(studentId, { achievements: nextAchievements });
  return { achievement: savedAchievement, achievements: nextAchievements };
}

export async function updateStudentAchievement(studentId, achievementId, achievementInput) {
  assertStudentOwnership(studentId);
  validateAchievementInput(achievementInput);

  const profile = await getStudentProfile(studentId);
  const existingAchievements = Array.isArray(profile?.achievements) ? profile.achievements : [];
  const target = existingAchievements.find((a) => a.id === achievementId);
  if (!target) {
    throw new Error('Achievement record not found.');
  }

  const updatedAchievement = normalizeAchievementRecord({
    ...target,
    ...achievementInput,
    id: achievementId,
    createdAt: target.createdAt || new Date().toISOString(),
  });
  const nextAchievements = existingAchievements.map((a) => (a.id === achievementId ? updatedAchievement : a));

  await updateStudentProfile(studentId, { achievements: nextAchievements });
  return { achievement: updatedAchievement, achievements: nextAchievements };
}

export async function deleteStudentAchievement(studentId, achievementId) {
  assertStudentOwnership(studentId);

  const profile = await getStudentProfile(studentId);
  const existingAchievements = Array.isArray(profile?.achievements) ? profile.achievements : [];
  const target = existingAchievements.find((a) => a.id === achievementId);
  if (!target) {
    throw new Error('Achievement record not found.');
  }

  const nextAchievements = existingAchievements.filter((a) => a.id !== achievementId);
  await updateStudentProfile(studentId, { achievements: nextAchievements });
  return { deletedAchievement: target, achievements: nextAchievements };
}

export async function verifyPortfolioDocument(docId, { verificationStatus, verifiedBy, verifiedByName, remarks = '' }) {
  const updateData = {
    verificationStatus,
    verifiedBy: verifiedBy || '',
    verifiedByName: verifiedByName || '',
    remarks: remarks.trim(),
    verifiedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    const docRef = doc(db, 'portfolioDocuments', docId);
    const snap = await getDoc(docRef);
    const existingData = snap.exists() ? snap.data() : null;
    await updateDoc(docRef, updateData);
    if (existingData?.studentId && verifiedBy) {
      await tryNotifyUser({
        recipientId: existingData.studentId,
        senderId: verifiedBy,
        type: NOTIFICATION_TYPES.PORTFOLIO,
        title: `Portfolio Document ${verificationStatus === 'verified' ? 'Verified' : 'Reviewed'}`,
        message: `${verifiedByName || 'Institution Admin'} marked "${existingData.title || 'your document'}" as ${verificationStatus.replace('_', ' ')}.`,
        actionPath: '/student/portfolio',
      });
    }
    return { id: docId, ...updateData };
  }

  const list = getLocalStore(LS_KEYS.PORTFOLIO_DOCS, []);
  const idx = list.findIndex((d) => d.id === docId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updateData };
    setLocalStore(LS_KEYS.PORTFOLIO_DOCS, list);
    if (list[idx].studentId && verifiedBy) {
      await tryNotifyUser({
        recipientId: list[idx].studentId,
        senderId: verifiedBy,
        type: NOTIFICATION_TYPES.PORTFOLIO,
        title: `Portfolio Document ${verificationStatus === 'verified' ? 'Verified' : 'Reviewed'}`,
        message: `${verifiedByName || 'Institution Admin'} marked "${list[idx].title || 'your document'}" as ${verificationStatus.replace('_', ' ')}.`,
        actionPath: '/student/portfolio',
      });
    }
    return list[idx];
  }
  return null;
}

// -------------------------------------------------------------
// PHASE 3: INDUSTRY LEARNING PROGRAMS & ENROLLMENT TRACKING
// -------------------------------------------------------------

function isPermissionDeniedError(err) {
  const code = String(err?.code || '').toLowerCase();
  const message = String(err?.message || '').toLowerCase();
  return (
    code === 'permission-denied' ||
    code.endsWith('/permission-denied') ||
    message.includes('missing or insufficient permissions')
  );
}

function mergeEnrollmentLists(primary = [], secondary = []) {
  const byKey = new Map();
  [...secondary, ...primary].forEach((item) => {
    if (!item) return;
    const key = item.programId || item.id;
    if (!key) return;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, item);
    } else {
      const prevTime = new Date(prev.updatedAt || prev.enrolledAt || 0).getTime();
      const currTime = new Date(item.updatedAt || item.enrolledAt || 0).getTime();
      byKey.set(key, currTime >= prevTime ? item : prev);
    }
  });
  return Array.from(byKey.values()).sort(
    (a, b) => new Date(b.updatedAt || b.enrolledAt || 0) - new Date(a.updatedAt || a.enrolledAt || 0)
  );
}

export async function getStudentLearningEnrollments(studentId) {
  if (!studentId) return [];
  if (isFirebaseConfigured && db) {
    let collectionEnrollments = [];
    let profileEnrollments = [];

    try {
      const q = query(collection(db, 'learningEnrollments'), where('studentId', '==', studentId));
      const snap = await getDocs(q);
      collectionEnrollments = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getStudentLearningEnrollments error:', e);
      }
    }

    try {
      const profileSnap = await getDoc(doc(db, 'students', studentId));
      if (profileSnap.exists() && Array.isArray(profileSnap.data()?.learningEnrollments)) {
        profileEnrollments = profileSnap.data().learningEnrollments;
      }
    } catch (e) {
      console.warn('[Firestore] getStudentLearningEnrollments profile read error:', e);
    }

    return mergeEnrollmentLists(collectionEnrollments, profileEnrollments);
  }
  const list = getLocalStore(LS_KEYS.LEARNING_ENROLLMENTS, []);
  return list
    .filter((e) => e.studentId === studentId)
    .sort((a, b) => new Date(b.updatedAt || b.enrolledAt || 0) - new Date(a.updatedAt || a.enrolledAt || 0));
}

export async function enrollInLearningProgram(studentId, program) {
  assertStudentOwnership(studentId);
  if (!program?.id || !program?.title) {
    throw new Error('Valid learning program details are required.');
  }

  const now = new Date().toISOString();
  const enrollmentId = `${studentId}_${program.id}`;
  const payload = {
    id: enrollmentId,
    studentId,
    programId: program.id,
    programTitle: program.title,
    provider: program.provider || '',
    category: program.category || 'Training Course',
    duration: program.duration || '',
    skillsCovered: Array.isArray(program.skillsCovered) ? program.skillsCovered : [],
    status: 'enrolled',
    progressPercent: 0,
    enrolledAt: now,
    updatedAt: now,
    completedAt: '',
  };

  if (isFirebaseConfigured && db) {
    try {
      const refDoc = doc(db, 'learningEnrollments', enrollmentId);
      const existingSnap = await getDoc(refDoc);
      if (existingSnap.exists()) {
        return { id: existingSnap.id, ...existingSnap.data(), alreadyEnrolled: true };
      }
      await setDoc(refDoc, payload);
      return payload;
    } catch (err) {
      if (!isPermissionDeniedError(err)) {
        throw err;
      }
      // Fallback: persist enrollment on the student's own Firestore profile document
      // when dedicated learningEnrollments rules have not yet been deployed.
      try {
        const studentRef = doc(db, 'students', studentId);
        const studentSnap = await getDoc(studentRef);
        const existingList =
          studentSnap.exists() && Array.isArray(studentSnap.data()?.learningEnrollments)
            ? studentSnap.data().learningEnrollments
            : [];
        const duplicate = existingList.find(
          (e) => e.programId === program.id || e.id === enrollmentId
        );
        if (duplicate) {
          return { ...duplicate, alreadyEnrolled: true };
        }
        const fallbackRecord = { ...payload, storageScope: 'student_profile' };
        await setDoc(
          studentRef,
          { uid: studentId, learningEnrollments: [fallbackRecord, ...existingList] },
          { merge: true }
        );
        return fallbackRecord;
      } catch (fallbackErr) {
        if (isPermissionDeniedError(fallbackErr)) {
          const permErr = new Error(
            'Firestore permission denied: Deploy the latest firestore.rules in Firebase Console -> Firestore Database -> Rules, and verify you are signed in as a Student.'
          );
          permErr.code = 'permission-denied';
          throw permErr;
        }
        throw fallbackErr;
      }
    }
  }

  const list = getLocalStore(LS_KEYS.LEARNING_ENROLLMENTS, []);
  const existing = list.find((e) => e.studentId === studentId && e.programId === program.id);
  if (existing) {
    return { ...existing, alreadyEnrolled: true };
  }
  list.unshift(payload);
  setLocalStore(LS_KEYS.LEARNING_ENROLLMENTS, list);
  return payload;
}

export async function updateLearningEnrollmentProgress(enrollmentId, studentId, { progressPercent, status } = {}) {
  assertStudentOwnership(studentId);
  const clampedProgress = Math.max(0, Math.min(100, Number(progressPercent ?? 0)));
  const resolvedStatus =
    status === 'completed' || clampedProgress >= 100
      ? 'completed'
      : clampedProgress > 0 || status === 'in_progress'
        ? 'in_progress'
        : 'enrolled';

  const now = new Date().toISOString();
  const updateData = {
    progressPercent: resolvedStatus === 'completed' ? 100 : clampedProgress,
    status: resolvedStatus,
    updatedAt: now,
    ...(resolvedStatus === 'completed' ? { completedAt: now } : { completedAt: '' }),
  };

  if (isFirebaseConfigured && db) {
    let collectionAllowed = true;
    try {
      const refDoc = doc(db, 'learningEnrollments', enrollmentId);
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        if (snap.data()?.studentId !== studentId) {
          const err = new Error('Unauthorized: You can only update your own learning progress.');
          err.code = 'permission-denied';
          throw err;
        }
        await updateDoc(refDoc, updateData);
        return { id: enrollmentId, ...snap.data(), ...updateData };
      }
    } catch (err) {
      if (!isPermissionDeniedError(err)) {
        throw err;
      }
      collectionAllowed = false;
    }

    // Fallback or profile-scoped enrollment update
    const studentRef = doc(db, 'students', studentId);
    const studentSnap = await getDoc(studentRef);
    const existingList =
      studentSnap.exists() && Array.isArray(studentSnap.data()?.learningEnrollments)
        ? studentSnap.data().learningEnrollments
        : [];
    const idx = existingList.findIndex((e) => e.id === enrollmentId);
    if (idx >= 0) {
      if (existingList[idx].studentId && existingList[idx].studentId !== studentId) {
        const err = new Error('Unauthorized: You can only update your own learning progress.');
        err.code = 'permission-denied';
        throw err;
      }
      const nextRecord = { ...existingList[idx], ...updateData };
      const nextList = existingList.map((e, i) => (i === idx ? nextRecord : e));
      await setDoc(studentRef, { uid: studentId, learningEnrollments: nextList }, { merge: true });
      return nextRecord;
    }

    if (!collectionAllowed) {
      const permErr = new Error(
        'Firestore permission denied: Deploy the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
      );
      permErr.code = 'permission-denied';
      throw permErr;
    }
    throw new Error('Learning enrollment record not found.');
  }

  const list = getLocalStore(LS_KEYS.LEARNING_ENROLLMENTS, []);
  const idx = list.findIndex((e) => e.id === enrollmentId);
  if (idx < 0) {
    throw new Error('Learning enrollment record not found.');
  }
  if (list[idx].studentId !== studentId) {
    const err = new Error('Unauthorized: You can only update your own learning progress.');
    err.code = 'permission-denied';
    throw err;
  }
  list[idx] = { ...list[idx], ...updateData };
  setLocalStore(LS_KEYS.LEARNING_ENROLLMENTS, list);
  return list[idx];
}

export async function unenrollLearningProgram(enrollmentId, studentId) {
  assertStudentOwnership(studentId);

  if (isFirebaseConfigured && db) {
    let removedFromCollection = false;
    let collectionDenied = false;

    try {
      const refDoc = doc(db, 'learningEnrollments', enrollmentId);
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        if (snap.data()?.studentId !== studentId) {
          const err = new Error('Unauthorized: You cannot remove another student\'s learning enrollment.');
          err.code = 'permission-denied';
          throw err;
        }
        await deleteDoc(refDoc);
        removedFromCollection = true;
      }
    } catch (err) {
      if (!isPermissionDeniedError(err)) {
        throw err;
      }
      collectionDenied = true;
    }

    const studentRef = doc(db, 'students', studentId);
    const studentSnap = await getDoc(studentRef);
    const existingList =
      studentSnap.exists() && Array.isArray(studentSnap.data()?.learningEnrollments)
        ? studentSnap.data().learningEnrollments
        : [];
    const hadInProfile = existingList.some((e) => e.id === enrollmentId);
    if (hadInProfile) {
      const nextList = existingList.filter((e) => e.id !== enrollmentId);
      await setDoc(studentRef, { uid: studentId, learningEnrollments: nextList }, { merge: true });
    }

    if (collectionDenied && !hadInProfile && !removedFromCollection) {
      const permErr = new Error(
        'Firestore permission denied: Deploy the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
      );
      permErr.code = 'permission-denied';
      throw permErr;
    }
    return true;
  }

  const list = getLocalStore(LS_KEYS.LEARNING_ENROLLMENTS, []);
  const target = list.find((e) => e.id === enrollmentId);
  if (target && target.studentId !== studentId) {
    const err = new Error('Unauthorized: You cannot remove another student\'s learning enrollment.');
    err.code = 'permission-denied';
    throw err;
  }
  setLocalStore(
    LS_KEYS.LEARNING_ENROLLMENTS,
    list.filter((e) => e.id !== enrollmentId)
  );
  return true;
}

// -------------------------------------------------------------
// PHASE 4: INTERNSHIP / APPRENTICESHIP / LIVE PROJECT LIFECYCLE
// -------------------------------------------------------------

function assertRecruiterOwnership(recruiterId) {
  if (!recruiterId) {
    const err = new Error('Recruiter authentication is required.');
    err.code = 'permission-denied';
    throw err;
  }
  if (isFirebaseConfigured) {
    if (!auth?.currentUser || auth.currentUser.uid !== recruiterId) {
      const err = new Error('Unauthorized: You can only manage your own company engagements.');
      err.code = 'permission-denied';
      throw err;
    }
  }
}

function mergeInternshipLogs(primary = [], secondary = []) {
  const byId = new Map();
  [...secondary, ...primary].forEach((item) => {
    if (!item || !item.id) return;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
    } else {
      const prevTime = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
      const currTime = new Date(item.updatedAt || item.createdAt || 0).getTime();
      byId.set(item.id, currTime >= prevTime ? item : prev);
    }
  });
  return Array.from(byId.values()).sort(
    (a, b) => Number(b.weekNumber || 0) - Number(a.weekNumber || 0) ||
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
}

export async function getStudentInternshipLogs(studentId) {
  if (!studentId) return [];
  if (isFirebaseConfigured && db) {
    let collectionLogs = [];
    let profileLogs = [];
    try {
      const q = query(collection(db, 'internshipLogs'), where('studentId', '==', studentId));
      const snap = await getDocs(q);
      collectionLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getStudentInternshipLogs error:', e);
      }
    }
    try {
      const studentSnap = await getDoc(doc(db, 'students', studentId));
      if (studentSnap.exists() && Array.isArray(studentSnap.data()?.internshipLogs)) {
        profileLogs = studentSnap.data().internshipLogs;
      }
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getStudentInternshipLogs profile error:', e);
      }
    }
    return mergeInternshipLogs(collectionLogs, profileLogs);
  }
  const list = getLocalStore(LS_KEYS.INTERNSHIP_LOGS, MOCK_INTERNSHIP_LOGS);
  return list
    .filter((l) => l.studentId === studentId)
    .sort((a, b) => Number(b.weekNumber || 0) - Number(a.weekNumber || 0));
}

export async function getRecruiterInternshipLogs(recruiterId) {
  if (!recruiterId) return [];
  if (isFirebaseConfigured && db) {
    let collectionLogs = [];
    try {
      const q = query(collection(db, 'internshipLogs'), where('recruiterId', '==', recruiterId));
      const snap = await getDocs(q);
      collectionLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getRecruiterInternshipLogs error:', e);
      }
    }
    let profileFallbackLogs = [];
    try {
      const stuSnap = await getDocs(collection(db, 'students'));
      stuSnap.docs.forEach((d) => {
        const logs = d.data()?.internshipLogs;
        if (Array.isArray(logs)) {
          profileFallbackLogs.push(...logs.filter((l) => l.recruiterId === recruiterId));
        }
      });
    } catch (_) {}
    return mergeInternshipLogs(collectionLogs, profileFallbackLogs);
  }
  const list = getLocalStore(LS_KEYS.INTERNSHIP_LOGS, MOCK_INTERNSHIP_LOGS);
  return list
    .filter((l) => l.recruiterId === recruiterId)
    .sort((a, b) => Number(b.weekNumber || 0) - Number(a.weekNumber || 0));
}

export async function getAllInternshipLogs() {
  if (isFirebaseConfigured && db) {
    let collectionLogs = [];
    try {
      const snap = await getDocs(collection(db, 'internshipLogs'));
      collectionLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getAllInternshipLogs error:', e);
      }
    }
    let profileFallbackLogs = [];
    try {
      const stuSnap = await getDocs(collection(db, 'students'));
      stuSnap.docs.forEach((d) => {
        const logs = d.data()?.internshipLogs;
        if (Array.isArray(logs)) {
          profileFallbackLogs.push(...logs);
        }
      });
    } catch (_) {}
    return mergeInternshipLogs(collectionLogs, profileFallbackLogs);
  }
  return getLocalStore(LS_KEYS.INTERNSHIP_LOGS, MOCK_INTERNSHIP_LOGS);
}

export async function createInternshipLog({
  applicationId,
  studentId,
  recruiterId,
  opportunityId,
  weekNumber,
  milestoneTitle,
  summary,
  hoursLogged = 0,
  deliverableUrl = '',
}) {
  assertStudentOwnership(studentId);

  const cleanTitle = String(milestoneTitle || '').trim();
  const cleanSummary = String(summary || '').trim();
  const parsedWeek = Number(weekNumber);
  const parsedHours = Number(hoursLogged || 0);

  if (!applicationId || !opportunityId) {
    throw new Error('Valid application and opportunity references are required.');
  }
  if (!cleanTitle) {
    throw new Error('Milestone title is required.');
  }
  if (!cleanSummary) {
    throw new Error('Weekly progress summary is required.');
  }
  if (!Number.isFinite(parsedWeek) || parsedWeek < 1 || parsedWeek > 104) {
    throw new Error('Week / sprint number must be between 1 and 104.');
  }
  if (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 168) {
    throw new Error('Hours logged must be between 0 and 168.');
  }
  if (!isValidSafeUrl(deliverableUrl)) {
    throw new Error('Deliverable URL must start with http:// or https://.');
  }

  const now = new Date().toISOString();
  const payload = {
    applicationId,
    studentId,
    recruiterId: recruiterId || '',
    opportunityId,
    weekNumber: parsedWeek,
    milestoneTitle: cleanTitle,
    summary: cleanSummary,
    hoursLogged: parsedHours,
    deliverableUrl: sanitizeSafeUrl(deliverableUrl),
    status: INTERNSHIP_LOG_STATUS.SUBMITTED,
    mentorFeedback: '',
    mentorRating: null,
    reviewedBy: '',
    reviewedAt: '',
    createdAt: now,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const appSnap = await getDoc(doc(db, 'applications', applicationId));
      if (appSnap.exists() && appSnap.data()?.status !== 'selected') {
        throw new Error('Progress logs can only be submitted after selection.');
      }
      const docRef = await addDoc(collection(db, 'internshipLogs'), payload);
      if (payload.recruiterId) {
        await tryNotifyUser({
          recipientId: payload.recruiterId,
          senderId: studentId,
          type: NOTIFICATION_TYPES.LIFECYCLE,
          title: `Week ${parsedWeek} Progress Log Submitted`,
          message: `Milestone "${cleanTitle}" (${parsedHours} hrs) was submitted for mentor review.`,
          actionPath: '/recruiter/applicants',
        });
      }
      return { id: docRef.id, ...payload };
    } catch (err) {
      if (!isPermissionDeniedError(err)) {
        throw err;
      }
      // Fallback: persist on student's own Firestore profile if new rules haven't been published yet
      const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const fallbackRecord = { id: logId, ...payload, storageScope: 'student_profile' };
      try {
        const studentRef = doc(db, 'students', studentId);
        const studentSnap = await getDoc(studentRef);
        const existingLogs =
          studentSnap.exists() && Array.isArray(studentSnap.data()?.internshipLogs)
            ? studentSnap.data().internshipLogs
            : [];
        await setDoc(
          studentRef,
          { uid: studentId, internshipLogs: [fallbackRecord, ...existingLogs] },
          { merge: true }
        );
        return fallbackRecord;
      } catch (fallbackErr) {
        if (isPermissionDeniedError(fallbackErr)) {
          const permErr = new Error(
            'Firestore permission denied: Publish the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
          );
          permErr.code = 'permission-denied';
          throw permErr;
        }
        throw fallbackErr;
      }
    }
  }

  const list = getLocalStore(LS_KEYS.INTERNSHIP_LOGS, MOCK_INTERNSHIP_LOGS);
  const saved = { id: `log_${Date.now()}`, ...payload };
  list.unshift(saved);
  setLocalStore(LS_KEYS.INTERNSHIP_LOGS, list);
  if (payload.recruiterId) {
    await tryNotifyUser({
      recipientId: payload.recruiterId,
      senderId: studentId,
      type: NOTIFICATION_TYPES.LIFECYCLE,
      title: `Week ${parsedWeek} Progress Log Submitted`,
      message: `Milestone "${cleanTitle}" (${parsedHours} hrs) was submitted for mentor review.`,
      actionPath: '/recruiter/applicants',
    });
  }
  return saved;
}

export async function reviewInternshipLog(
  logId,
  recruiterId,
  { status, mentorFeedback = '', mentorRating = null, reviewedByName = '' }
) {
  assertRecruiterOwnership(recruiterId);

  const allowedStatuses = [
    INTERNSHIP_LOG_STATUS.APPROVED,
    INTERNSHIP_LOG_STATUS.REVISION_REQUESTED,
    INTERNSHIP_LOG_STATUS.SUBMITTED,
  ];
  if (!allowedStatuses.includes(status)) {
    throw new Error('Invalid milestone review status.');
  }

  let cleanRating = null;
  if (mentorRating !== null && mentorRating !== undefined && mentorRating !== '') {
    const num = Number(mentorRating);
    if (Number.isNaN(num) || num < 1 || num > 5) {
      throw new Error('Mentor rating must be between 1 and 5.');
    }
    cleanRating = num;
  }

  const now = new Date().toISOString();
  const updateData = {
    status,
    mentorFeedback: String(mentorFeedback || '').trim(),
    mentorRating: cleanRating,
    reviewedBy: recruiterId,
    reviewedByName: String(reviewedByName || '').trim(),
    reviewedAt: now,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const logRef = doc(db, 'internshipLogs', logId);
      const snap = await getDoc(logRef);
      if (!snap.exists()) {
        throw new Error('Progress log record not found in Firestore.');
      }
      if (snap.data()?.recruiterId !== recruiterId) {
        const err = new Error('Unauthorized: You can only review progress logs for your own postings.');
        err.code = 'permission-denied';
        throw err;
      }
      await updateDoc(logRef, updateData);
      await tryNotifyUser({
        recipientId: snap.data()?.studentId,
        senderId: recruiterId,
        type: NOTIFICATION_TYPES.LIFECYCLE,
        title: `Week ${snap.data()?.weekNumber || ''} Milestone ${status === INTERNSHIP_LOG_STATUS.APPROVED ? 'Approved' : 'Updated'}`,
        message: `${reviewedByName || 'Your industry mentor'} reviewed "${snap.data()?.milestoneTitle || 'your milestone'}" (${status.replace('_', ' ')}).`,
        actionPath: '/student/applications',
      });
      return { id: logId, ...snap.data(), ...updateData };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        const permErr = new Error(
          'Firestore permission denied: Publish the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
        );
        permErr.code = 'permission-denied';
        throw permErr;
      }
      throw err;
    }
  }

  const list = getLocalStore(LS_KEYS.INTERNSHIP_LOGS, MOCK_INTERNSHIP_LOGS);
  const idx = list.findIndex((l) => l.id === logId);
  if (idx < 0) {
    throw new Error('Progress log record not found.');
  }
  if (list[idx].recruiterId !== recruiterId) {
    const err = new Error('Unauthorized: You can only review progress logs for your own postings.');
    err.code = 'permission-denied';
    throw err;
  }
  list[idx] = { ...list[idx], ...updateData };
  setLocalStore(LS_KEYS.INTERNSHIP_LOGS, list);
  await tryNotifyUser({
    recipientId: list[idx].studentId,
    senderId: recruiterId,
    type: NOTIFICATION_TYPES.LIFECYCLE,
    title: `Week ${list[idx].weekNumber || ''} Milestone ${status === INTERNSHIP_LOG_STATUS.APPROVED ? 'Approved' : 'Updated'}`,
    message: `${reviewedByName || 'Your industry mentor'} reviewed "${list[idx].milestoneTitle || 'your milestone'}" (${status.replace('_', ' ')}).`,
    actionPath: '/student/applications',
  });
  return list[idx];
}

export async function completeInternshipApplication(
  applicationId,
  recruiterId,
  { finalGrade = 'Meets Expectations', mentorRemarks = '', totalHours = 0, completedByName = '' }
) {
  assertRecruiterOwnership(recruiterId);

  const cleanRemarks = String(mentorRemarks || '').trim();
  const parsedHours = Number(totalHours || 0);
  if (!cleanRemarks) {
    throw new Error('Completion remarks / performance summary is required.');
  }
  if (Number.isNaN(parsedHours) || parsedHours < 0) {
    throw new Error('Total verified hours must be a non-negative number.');
  }

  const now = new Date().toISOString();
  const suffix = String(applicationId || 'APP').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  const completionRecord = {
    status: 'completed',
    certificateId: `CERT-SIH-${new Date().getFullYear()}-${suffix}`,
    finalGrade: String(finalGrade || 'Meets Expectations').trim(),
    mentorRemarks: cleanRemarks,
    totalHours: parsedHours,
    completedBy: recruiterId,
    completedByName: String(completedByName || '').trim(),
    completedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const appRef = doc(db, 'applications', applicationId);
      const snap = await getDoc(appRef);
      if (!snap.exists()) {
        throw new Error('Application record not found.');
      }
      const data = snap.data();
      if (data.recruiterId !== recruiterId) {
        const err = new Error('Unauthorized: You can only complete your own company engagements.');
        err.code = 'permission-denied';
        throw err;
      }
      if (data.status !== 'selected') {
        throw new Error('Only selected candidates can receive verified completion sign-off.');
      }
      await updateDoc(appRef, {
        status: 'selected',
        completionRecord,
        updatedAt: now,
      });
      await tryNotifyUser({
        recipientId: data.studentId,
        senderId: recruiterId,
        type: NOTIFICATION_TYPES.LIFECYCLE,
        title: 'Completion Certificate Issued',
        message: `${completedByName || 'Your host organization'} issued verified credential ${completionRecord.certificateId} (${parsedHours} hrs).`,
        actionPath: `/verify?id=${encodeURIComponent(completionRecord.certificateId)}`,
      });
      return { id: applicationId, ...data, completionRecord, updatedAt: now };
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        const permErr = new Error(
          'Firestore permission denied: Publish the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
        );
        permErr.code = 'permission-denied';
        throw permErr;
      }
      throw err;
    }
  }

  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  const idx = list.findIndex((a) => a.id === applicationId);
  if (idx < 0) {
    throw new Error('Application record not found.');
  }
  if (list[idx].recruiterId !== recruiterId) {
    const err = new Error('Unauthorized: You can only complete your own company engagements.');
    err.code = 'permission-denied';
    throw err;
  }
  if (list[idx].status !== 'selected') {
    throw new Error('Only selected candidates can receive verified completion sign-off.');
  }
  list[idx] = { ...list[idx], completionRecord, updatedAt: now };
  setLocalStore(LS_KEYS.APPLICATIONS, list);
  await tryNotifyUser({
    recipientId: list[idx].studentId,
    senderId: recruiterId,
    type: NOTIFICATION_TYPES.LIFECYCLE,
    title: 'Completion Certificate Issued',
    message: `${completedByName || 'Your host organization'} issued verified credential ${completionRecord.certificateId} (${parsedHours} hrs).`,
    actionPath: `/verify?id=${encodeURIComponent(completionRecord.certificateId)}`,
  });
  return list[idx];
}

// -------------------------------------------------------------
// PHASE 5: ACADEMIA–INDUSTRY COLLABORATIONS & PARTNERSHIPS
// -------------------------------------------------------------

export async function getAllRecruiters() {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'recruiters'));
      return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getAllRecruiters error:', e);
      }
      return [];
    }
  }
  return getLocalStore(LS_KEYS.RECRUITERS, MOCK_RECRUITERS);
}

function mergeCollaborationLists(primary = [], secondary = []) {
  const byId = new Map();
  [...secondary, ...primary].forEach((item) => {
    if (!item || !item.id) return;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
    } else {
      const prevTime = new Date(prev.updatedAt || prev.createdAt || 0).getTime();
      const currTime = new Date(item.updatedAt || item.createdAt || 0).getTime();
      byId.set(item.id, currTime >= prevTime ? item : prev);
    }
  });
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );
}

export async function getCollaborations({ recruiterId = '' } = {}) {
  if (isFirebaseConfigured && db) {
    let collectionItems = [];
    try {
      const q = recruiterId
        ? query(collection(db, 'collaborations'), where('recruiterId', '==', recruiterId))
        : collection(db, 'collaborations');
      const snap = await getDocs(q);
      collectionItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getCollaborations error:', e);
      }
    }

    let profileFallbackItems = [];
    try {
      const instSnap = await getDocs(collection(db, 'institutions'));
      instSnap.docs.forEach((d) => {
        const list = d.data()?.collaborations;
        if (Array.isArray(list)) {
          profileFallbackItems.push(
            ...list.filter((item) => !recruiterId || item.recruiterId === recruiterId)
          );
        }
      });
    } catch (_) {}

    return mergeCollaborationLists(collectionItems, profileFallbackItems);
  }

  const list = getLocalStore(LS_KEYS.COLLABORATIONS, MOCK_COLLABORATIONS);
  const filtered = recruiterId ? list.filter((c) => c.recruiterId === recruiterId) : list;
  return [...filtered].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );
}

export async function createCollaboration({
  title,
  type,
  description,
  partnerName = '',
  recruiterId = '',
  institutionId = '',
  institutionName = '',
  targetBranches = [],
  targetSkills = [],
  scheduledDate = '',
  seatsOrTarget = 0,
  eventUrl = '',
  reviewNotes = '',
  status = '',
  createdBy,
  createdByRole,
}) {
  if (!createdBy) {
    const err = new Error('Authentication is required to submit a collaboration.');
    err.code = 'permission-denied';
    throw err;
  }
  const canonicalRole = normalizeRole(createdByRole);
  if (canonicalRole !== ROLES.INSTITUTION_ADMIN && canonicalRole !== ROLES.RECRUITER) {
    const err = new Error('Only Institution Admins or Recruiters can create collaborations.');
    err.code = 'permission-denied';
    throw err;
  }
  if (isFirebaseConfigured && (!auth?.currentUser || auth.currentUser.uid !== createdBy)) {
    const err = new Error('Unauthorized: Authenticated user mismatch.');
    err.code = 'permission-denied';
    throw err;
  }

  const cleanTitle = String(title || '').trim();
  const cleanDescription = String(description || '').trim();
  if (!cleanTitle) {
    throw new Error('Collaboration / initiative title is required.');
  }
  if (!COLLABORATION_TYPE_LIST.includes(type)) {
    throw new Error('Please choose a valid collaboration category.');
  }
  if (!cleanDescription) {
    throw new Error('Initiative summary / objectives are required.');
  }
  if (!isValidSafeUrl(eventUrl)) {
    throw new Error('Reference / event URL must start with http:// or https://.');
  }

  const parsedSeats = Math.max(0, Number(seatsOrTarget || 0) || 0);
  const allowedStatuses = Object.values(COLLABORATION_STATUSES);
  const resolvedStatus =
    canonicalRole === ROLES.RECRUITER
      ? COLLABORATION_STATUSES.PROPOSED
      : allowedStatuses.includes(status)
        ? status
        : COLLABORATION_STATUSES.ACTIVE;

  const now = new Date().toISOString();
  const payload = {
    title: cleanTitle,
    type,
    status: resolvedStatus,
    recruiterId: canonicalRole === ROLES.RECRUITER ? createdBy : String(recruiterId || '').trim(),
    partnerName: String(partnerName || '').trim(),
    institutionId: canonicalRole === ROLES.INSTITUTION_ADMIN ? createdBy : String(institutionId || '').trim(),
    institutionName: String(institutionName || '').trim(),
    targetBranches: Array.isArray(targetBranches) ? targetBranches.filter(Boolean) : [],
    targetSkills: Array.isArray(targetSkills) ? targetSkills.filter(Boolean) : [],
    scheduledDate: String(scheduledDate || '').trim(),
    seatsOrTarget: parsedSeats,
    description: cleanDescription,
    eventUrl: sanitizeSafeUrl(eventUrl),
    reviewNotes: String(reviewNotes || '').trim(),
    createdBy,
    createdByRole: canonicalRole,
    createdAt: now,
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const docRef = await addDoc(collection(db, 'collaborations'), payload);
      return { id: docRef.id, ...payload };
    } catch (err) {
      if (!isPermissionDeniedError(err)) {
        throw err;
      }
      if (canonicalRole === ROLES.INSTITUTION_ADMIN) {
        try {
          const instRef = doc(db, 'institutions', createdBy);
          const instSnap = await getDoc(instRef);
          const existing =
            instSnap.exists() && Array.isArray(instSnap.data()?.collaborations)
              ? instSnap.data().collaborations
              : [];
          const fallbackRecord = {
            id: `collab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            ...payload,
            storageScope: 'institution_profile',
          };
          await setDoc(
            instRef,
            { uid: createdBy, collaborations: [fallbackRecord, ...existing] },
            { merge: true }
          );
          return fallbackRecord;
        } catch (fallbackErr) {
          if (!isPermissionDeniedError(fallbackErr)) throw fallbackErr;
        }
      }
      const permErr = new Error(
        'Firestore permission denied: Publish the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
      );
      permErr.code = 'permission-denied';
      throw permErr;
    }
  }

  const list = getLocalStore(LS_KEYS.COLLABORATIONS, MOCK_COLLABORATIONS);
  const saved = { id: `collab_${Date.now()}`, ...payload };
  list.unshift(saved);
  setLocalStore(LS_KEYS.COLLABORATIONS, list);
  return saved;
}

export async function updateCollaborationStatus(
  collabId,
  { status, reviewNotes = '', actorUid, actorRole }
) {
  const canonicalRole = normalizeRole(actorRole);
  if (!actorUid || (canonicalRole !== ROLES.INSTITUTION_ADMIN && canonicalRole !== ROLES.RECRUITER)) {
    const err = new Error('Only Institution Admins or owning Recruiters can update collaborations.');
    err.code = 'permission-denied';
    throw err;
  }
  if (isFirebaseConfigured && (!auth?.currentUser || auth.currentUser.uid !== actorUid)) {
    const err = new Error('Unauthorized: Authenticated user mismatch.');
    err.code = 'permission-denied';
    throw err;
  }

  const allowedStatuses = Object.values(COLLABORATION_STATUSES);
  if (!allowedStatuses.includes(status)) {
    throw new Error('Invalid collaboration status.');
  }
  if (
    canonicalRole === ROLES.RECRUITER &&
    status !== COLLABORATION_STATUSES.PROPOSED &&
    status !== COLLABORATION_STATUSES.SCHEDULED
  ) {
    const err = new Error('Recruiters cannot self-approve partnerships; Institution Admin approval is required.');
    err.code = 'permission-denied';
    throw err;
  }

  const now = new Date().toISOString();
  const updateData = {
    status,
    ...(reviewNotes !== undefined ? { reviewNotes: String(reviewNotes || '').trim() } : {}),
    updatedAt: now,
  };

  if (isFirebaseConfigured && db) {
    try {
      const refDoc = doc(db, 'collaborations', collabId);
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        const data = snap.data();
        if (canonicalRole === ROLES.RECRUITER && data.recruiterId !== actorUid) {
          const err = new Error('Unauthorized: You can only update your own proposed collaborations.');
          err.code = 'permission-denied';
          throw err;
        }
        await updateDoc(refDoc, updateData);
        const notifyTarget = data.recruiterId || data.createdBy;
        if (notifyTarget && notifyTarget !== actorUid) {
          await tryNotifyUser({
            recipientId: notifyTarget,
            senderId: actorUid,
            type: NOTIFICATION_TYPES.COLLABORATION,
            title: `Collaboration Updated: ${data.title || 'Partnership'}`,
            message: `Initiative status changed to "${status}". ${reviewNotes ? `Notes: ${reviewNotes}` : ''}`.trim(),
            actionPath: canonicalRole === ROLES.INSTITUTION_ADMIN ? '/recruiter/collaborations' : '/institution/collaborations',
          });
        }
        return { id: collabId, ...data, ...updateData };
      }
    } catch (err) {
      if (!isPermissionDeniedError(err)) throw err;
    }

    if (canonicalRole === ROLES.INSTITUTION_ADMIN) {
      const instRef = doc(db, 'institutions', actorUid);
      const instSnap = await getDoc(instRef);
      const existing =
        instSnap.exists() && Array.isArray(instSnap.data()?.collaborations)
          ? instSnap.data().collaborations
          : [];
      const idx = existing.findIndex((c) => c.id === collabId);
      if (idx >= 0) {
        const nextItem = { ...existing[idx], ...updateData };
        const nextList = existing.map((c, i) => (i === idx ? nextItem : c));
        await setDoc(instRef, { uid: actorUid, collaborations: nextList }, { merge: true });
        return nextItem;
      }
    }

    const permErr = new Error(
      'Firestore permission denied: Publish the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
    );
    permErr.code = 'permission-denied';
    throw permErr;
  }

  const list = getLocalStore(LS_KEYS.COLLABORATIONS, MOCK_COLLABORATIONS);
  const idx = list.findIndex((c) => c.id === collabId);
  if (idx < 0) {
    throw new Error('Collaboration record not found.');
  }
  if (canonicalRole === ROLES.RECRUITER && list[idx].recruiterId !== actorUid) {
    const err = new Error('Unauthorized: You can only update your own proposed collaborations.');
    err.code = 'permission-denied';
    throw err;
  }
  list[idx] = { ...list[idx], ...updateData };
  setLocalStore(LS_KEYS.COLLABORATIONS, list);
  const notifyTarget = list[idx].recruiterId || list[idx].createdBy;
  if (notifyTarget && notifyTarget !== actorUid) {
    await tryNotifyUser({
      recipientId: notifyTarget,
      senderId: actorUid,
      type: NOTIFICATION_TYPES.COLLABORATION,
      title: `Collaboration Updated: ${list[idx].title || 'Partnership'}`,
      message: `Initiative status changed to "${status}". ${reviewNotes ? `Notes: ${reviewNotes}` : ''}`.trim(),
      actionPath: canonicalRole === ROLES.INSTITUTION_ADMIN ? '/recruiter/collaborations' : '/institution/collaborations',
    });
  }
  return list[idx];
}

export async function deleteCollaboration(collabId, { actorUid, actorRole }) {
  const canonicalRole = normalizeRole(actorRole);
  if (!actorUid || (canonicalRole !== ROLES.INSTITUTION_ADMIN && canonicalRole !== ROLES.RECRUITER)) {
    const err = new Error('Unauthorized to delete collaboration.');
    err.code = 'permission-denied';
    throw err;
  }
  if (isFirebaseConfigured && (!auth?.currentUser || auth.currentUser.uid !== actorUid)) {
    const err = new Error('Unauthorized: Authenticated user mismatch.');
    err.code = 'permission-denied';
    throw err;
  }

  if (isFirebaseConfigured && db) {
    try {
      const refDoc = doc(db, 'collaborations', collabId);
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        const data = snap.data();
        if (
          canonicalRole === ROLES.RECRUITER &&
          (data.createdBy !== actorUid || data.status !== COLLABORATION_STATUSES.PROPOSED)
        ) {
          const err = new Error('Recruiters can only withdraw their own pending proposals.');
          err.code = 'permission-denied';
          throw err;
        }
        await deleteDoc(refDoc);
        return true;
      }
    } catch (err) {
      if (!isPermissionDeniedError(err)) throw err;
    }

    if (canonicalRole === ROLES.INSTITUTION_ADMIN) {
      const instRef = doc(db, 'institutions', actorUid);
      const instSnap = await getDoc(instRef);
      const existing =
        instSnap.exists() && Array.isArray(instSnap.data()?.collaborations)
          ? instSnap.data().collaborations
          : [];
      if (existing.some((c) => c.id === collabId)) {
        await setDoc(
          instRef,
          { uid: actorUid, collaborations: existing.filter((c) => c.id !== collabId) },
          { merge: true }
        );
        return true;
      }
    }

    const permErr = new Error(
      'Firestore permission denied: Publish the latest firestore.rules in Firebase Console -> Firestore Database -> Rules.'
    );
    permErr.code = 'permission-denied';
    throw permErr;
  }

  const list = getLocalStore(LS_KEYS.COLLABORATIONS, MOCK_COLLABORATIONS);
  const target = list.find((c) => c.id === collabId);
  if (
    target &&
    canonicalRole === ROLES.RECRUITER &&
    (target.createdBy !== actorUid || target.status !== COLLABORATION_STATUSES.PROPOSED)
  ) {
    const err = new Error('Recruiters can only withdraw their own pending proposals.');
    err.code = 'permission-denied';
    throw err;
  }
  setLocalStore(
    LS_KEYS.COLLABORATIONS,
    list.filter((c) => c.id !== collabId)
  );
  return true;
}

// -------------------------------------------------------------
// PHASE 6: CROSS-ROLE NOTIFICATIONS & CERTIFICATE VERIFICATION
// -------------------------------------------------------------

export function sanitizeInternalActionPath(actionPath) {
  if (typeof actionPath !== 'string') return '';
  const trimmed = actionPath.trim();
  if (!trimmed) return '';
  // Allow only strict single-leading-slash relative paths (block //evil.com or external URLs)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || /^\/[\\]/.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export async function createNotification({
  recipientId,
  senderId,
  type = NOTIFICATION_TYPES.SYSTEM,
  title,
  message,
  actionPath = '',
}) {
  const cleanRecipient = String(recipientId || '').trim();
  const cleanSender = String(senderId || '').trim();
  const cleanTitle = String(title || '').trim();
  const cleanMessage = String(message || '').trim();
  if (!cleanRecipient || !cleanSender || !cleanTitle || !cleanMessage) {
    throw new Error('Notification requires recipientId, senderId, title, and message.');
  }
  const allowedTypes = Object.values(NOTIFICATION_TYPES);
  const resolvedType = allowedTypes.includes(type) ? type : NOTIFICATION_TYPES.SYSTEM;
  const now = new Date().toISOString();
  const payload = {
    recipientId: cleanRecipient,
    senderId: cleanSender,
    type: resolvedType,
    title: cleanTitle,
    message: cleanMessage,
    actionPath: sanitizeInternalActionPath(actionPath),
    read: false,
    createdAt: now,
  };

  if (isFirebaseConfigured && db) {
    if (!auth?.currentUser || auth.currentUser.uid !== cleanSender) {
      const err = new Error('Unauthorized notification sender mismatch.');
      err.code = 'permission-denied';
      throw err;
    }
    const docRef = await addDoc(collection(db, 'notifications'), payload);
    return { id: docRef.id, ...payload };
  }

  const list = getLocalStore(LS_KEYS.NOTIFICATIONS, MOCK_NOTIFICATIONS);
  const saved = { id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...payload };
  list.unshift(saved);
  setLocalStore(LS_KEYS.NOTIFICATIONS, list);
  return saved;
}

async function tryNotifyUser(payload) {
  try {
    if (!payload?.recipientId || !payload?.senderId || payload.recipientId === payload.senderId) {
      return null;
    }
    return await createNotification(payload);
  } catch (err) {
    // Non-blocking notification side-effect; never break core application/lifecycle mutations
    return null;
  }
}

function getSyntheticReadMap(uid) {
  const store = getLocalStore(LS_KEYS.READ_SYNTHETIC_NOTIFS, {});
  return Array.isArray(store?.[uid]) ? new Set(store[uid]) : new Set();
}

function markSyntheticReadLocal(uid, synthIds = []) {
  const store = getLocalStore(LS_KEYS.READ_SYNTHETIC_NOTIFS, {});
  const existing = Array.isArray(store?.[uid]) ? store[uid] : [];
  store[uid] = Array.from(new Set([...existing, ...synthIds]));
  setLocalStore(LS_KEYS.READ_SYNTHETIC_NOTIFS, store);
}

async function buildSyntheticNotifications(uid, role) {
  const canonicalRole = normalizeRole(role);
  const readSet = getSyntheticReadMap(uid);
  const synth = [];

  try {
    if (canonicalRole === ROLES.STUDENT) {
      const [apps, logs, collabs, opps] = await Promise.all([
        getStudentApplications(uid),
        getStudentInternshipLogs(uid),
        getCollaborations(),
        getOpportunities(),
      ]);
      const oppMap = new Map((opps || []).map((o) => [o.id, o]));

      (apps || []).forEach((app) => {
        const opp = oppMap.get(app.opportunityId);
        if (app.completionRecord?.certificateId) {
          const id = `synth_cert_${app.id}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: app.recruiterId || 'recruiter',
            type: NOTIFICATION_TYPES.LIFECYCLE,
            title: `Verified Certificate Ready: ${app.completionRecord.certificateId}`,
            message: `${opp?.companyName || 'Employer'} finalized completion sign-off for ${opp?.title || 'your engagement'}.`,
            actionPath: `/verify?id=${encodeURIComponent(app.completionRecord.certificateId)}`,
            read: readSet.has(id),
            synthetic: true,
            createdAt: app.completionRecord.completedAt || app.updatedAt || app.appliedAt,
          });
        } else if (['shortlisted', 'interview', 'selected'].includes(app.status)) {
          const id = `synth_app_${app.id}_${app.status}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: app.recruiterId || 'recruiter',
            type: NOTIFICATION_TYPES.APPLICATION,
            title: `${opp?.title || 'Application'}: ${APPLICATION_STATUS_LABELS[app.status] || app.status}`,
            message: `${opp?.companyName || 'Recruiter'} updated your application stage to ${APPLICATION_STATUS_LABELS[app.status] || app.status}.`,
            actionPath: '/student/applications',
            read: readSet.has(id),
            synthetic: true,
            createdAt: app.updatedAt || app.appliedAt,
          });
        }
      });

      (logs || [])
        .filter((l) => l.status === INTERNSHIP_LOG_STATUS.REVISION_REQUESTED)
        .forEach((l) => {
          const id = `synth_log_${l.id}_${l.status}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: l.recruiterId || 'recruiter',
            type: NOTIFICATION_TYPES.LIFECYCLE,
            title: `Mentor Requested Revision on Week ${l.weekNumber}`,
            message: l.mentorFeedback || `Review mentor remarks for "${l.milestoneTitle}".`,
            actionPath: '/student/applications',
            read: readSet.has(id),
            synthetic: true,
            createdAt: l.reviewedAt || l.updatedAt || l.createdAt,
          });
        });

      (collabs || [])
        .filter((c) => c.status === COLLABORATION_STATUSES.SCHEDULED)
        .slice(0, 3)
        .forEach((c) => {
          const id = `synth_collab_${c.id}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: c.institutionId || c.createdBy || 'institution',
            type: NOTIFICATION_TYPES.COLLABORATION,
            title: `Upcoming Campus Initiative: ${c.title}`,
            message: `${c.type}${c.scheduledDate ? ` scheduled for ${c.scheduledDate}` : ''}${c.partnerName ? ` with ${c.partnerName}` : ''}.`,
            actionPath: '/student/learning',
            read: readSet.has(id),
            synthetic: true,
            createdAt: c.updatedAt || c.createdAt,
          });
        });
    } else if (canonicalRole === ROLES.RECRUITER) {
      const [apps, logs, collabs] = await Promise.all([
        getRecruiterApplications(uid),
        getRecruiterInternshipLogs(uid),
        getCollaborations({ recruiterId: uid }),
      ]);

      (logs || [])
        .filter((l) => l.status === INTERNSHIP_LOG_STATUS.SUBMITTED)
        .forEach((l) => {
          const id = `synth_rec_log_${l.id}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: l.studentId,
            type: NOTIFICATION_TYPES.LIFECYCLE,
            title: `Pending Mentor Review: Week ${l.weekNumber} Log`,
            message: `Milestone "${l.milestoneTitle}" (${l.hoursLogged || 0} hrs) awaits your feedback and approval.`,
            actionPath: '/recruiter/applicants',
            read: readSet.has(id),
            synthetic: true,
            createdAt: l.createdAt,
          });
        });

      (apps || [])
        .filter((a) => a.status === 'applied')
        .forEach((a) => {
          const id = `synth_rec_app_${a.id}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: a.studentId,
            type: NOTIFICATION_TYPES.APPLICATION,
            title: 'New Application Awaiting Screening',
            message: 'A candidate application is currently in Applied state and ready for shortlist review.',
            actionPath: '/recruiter/applicants',
            read: readSet.has(id),
            synthetic: true,
            createdAt: a.appliedAt,
          });
        });

      (collabs || [])
        .filter((c) => c.status === COLLABORATION_STATUSES.ACTIVE || c.status === COLLABORATION_STATUSES.SCHEDULED)
        .slice(0, 3)
        .forEach((c) => {
          const id = `synth_rec_collab_${c.id}_${c.status}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: c.institutionId || 'institution',
            type: NOTIFICATION_TYPES.COLLABORATION,
            title: `Campus Collaboration ${c.status === 'active' ? 'Active' : 'Scheduled'}: ${c.title}`,
            message: `${c.institutionName || 'Partner Institution'} · ${c.type}`,
            actionPath: '/recruiter/collaborations',
            read: readSet.has(id),
            synthetic: true,
            createdAt: c.updatedAt || c.createdAt,
          });
        });
    } else if (canonicalRole === ROLES.INSTITUTION_ADMIN) {
      const [collabs, apps] = await Promise.all([
        getCollaborations(),
        getAllApplications(),
      ]);

      (collabs || [])
        .filter((c) => c.status === COLLABORATION_STATUSES.PROPOSED)
        .forEach((c) => {
          const id = `synth_inst_collab_${c.id}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: c.createdBy || 'recruiter',
            type: NOTIFICATION_TYPES.COLLABORATION,
            title: `Pending Partnership Proposal: ${c.title}`,
            message: `${c.partnerName || 'Industry Partner'} proposed a ${c.type} for T&P review.`,
            actionPath: '/institution/collaborations',
            read: readSet.has(id),
            synthetic: true,
            createdAt: c.createdAt,
          });
        });

      (apps || [])
        .filter((a) => a.completionRecord?.certificateId)
        .slice(0, 3)
        .forEach((a) => {
          const id = `synth_inst_cert_${a.id}`;
          synth.push({
            id,
            recipientId: uid,
            senderId: a.recruiterId || 'recruiter',
            type: NOTIFICATION_TYPES.LIFECYCLE,
            title: `Completion Record Logged: ${a.completionRecord.certificateId}`,
            message: `Verified ${a.completionRecord.totalHours || 0} hrs (${a.completionRecord.finalGrade || 'Completed'}). Click to inspect credential.`,
            actionPath: `/verify?id=${encodeURIComponent(a.completionRecord.certificateId)}`,
            read: readSet.has(id),
            synthetic: true,
            createdAt: a.completionRecord.completedAt || a.updatedAt,
          });
        });
    }
  } catch (err) {
    // Gracefully skip synthetic generation on transient read failure
  }

  return synth;
}

export async function getUserNotifications(uid, role) {
  if (!uid) return [];
  let stored = [];

  if (isFirebaseConfigured && db) {
    try {
      const q = query(collection(db, 'notifications'), where('recipientId', '==', uid));
      const snap = await getDocs(q);
      stored = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] getUserNotifications error:', e);
      }
    }
  } else {
    stored = getLocalStore(LS_KEYS.NOTIFICATIONS, MOCK_NOTIFICATIONS).filter(
      (n) => n.recipientId === uid
    );
  }

  const synthetic = await buildSyntheticNotifications(uid, role);
  const byId = new Map();
  [...synthetic, ...stored].forEach((item) => {
    if (!item || !item.id) return;
    byId.set(item.id, {
      ...item,
      actionPath: sanitizeInternalActionPath(item.actionPath),
    });
  });

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
}

export async function markNotificationRead(notifId, uid, isSynthetic = false) {
  if (!notifId || !uid) return false;
  if (isSynthetic || String(notifId).startsWith('synth_')) {
    markSyntheticReadLocal(uid, [notifId]);
    return true;
  }

  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'notifications', notifId), {
        read: true,
        readAt: new Date().toISOString(),
      });
      return true;
    } catch (e) {
      if (!isPermissionDeniedError(e)) {
        console.warn('[Firestore] markNotificationRead error:', e);
      }
      return false;
    }
  }

  const list = getLocalStore(LS_KEYS.NOTIFICATIONS, MOCK_NOTIFICATIONS);
  const idx = list.findIndex((n) => n.id === notifId && n.recipientId === uid);
  if (idx >= 0) {
    list[idx] = { ...list[idx], read: true, readAt: new Date().toISOString() };
    setLocalStore(LS_KEYS.NOTIFICATIONS, list);
  }
  return true;
}

export async function markAllNotificationsRead(uid, notifications = []) {
  if (!uid || !Array.isArray(notifications) || notifications.length === 0) return true;
  const synthIds = notifications
    .filter((n) => !n.read && (n.synthetic || String(n.id).startsWith('synth_')))
    .map((n) => n.id);
  if (synthIds.length > 0) {
    markSyntheticReadLocal(uid, synthIds);
  }

  const storedUnread = notifications.filter(
    (n) => !n.read && !n.synthetic && !String(n.id).startsWith('synth_')
  );

  if (isFirebaseConfigured && db) {
    await Promise.all(
      storedUnread.map((n) =>
        updateDoc(doc(db, 'notifications', n.id), {
          read: true,
          readAt: new Date().toISOString(),
        }).catch(() => null)
      )
    );
    return true;
  }

  const storedIds = new Set(storedUnread.map((n) => n.id));
  if (storedIds.size > 0) {
    const list = getLocalStore(LS_KEYS.NOTIFICATIONS, MOCK_NOTIFICATIONS);
    const now = new Date().toISOString();
    const updated = list.map((n) =>
      n.recipientId === uid && storedIds.has(n.id) ? { ...n, read: true, readAt: now } : n
    );
    setLocalStore(LS_KEYS.NOTIFICATIONS, updated);
  }
  return true;
}

export async function verifyCompletionCertificate(certificateId, { actorUid = '' } = {}) {
  const normalizedQuery = String(certificateId || '').trim().toUpperCase();
  if (!normalizedQuery) {
    throw new Error('Please enter a Certificate ID to verify (e.g. CERT-SIH-2026-000104).');
  }

  let applications = [];
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'applications'));
      applications = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      // Fall back to user-scoped queries if broad collection read is restricted by role rules
      if (actorUid) {
        const [asStudent, asRecruiter] = await Promise.all([
          getStudentApplications(actorUid).catch(() => []),
          getRecruiterApplications(actorUid).catch(() => []),
        ]);
        applications = [...asStudent, ...asRecruiter];
      }
    }
  } else {
    applications = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  }

  const match = applications.find(
    (app) =>
      app?.completionRecord?.status === 'completed' &&
      String(app.completionRecord.certificateId || '').trim().toUpperCase() === normalizedQuery
  );

  if (!match) {
    return {
      valid: false,
      certificateId: normalizedQuery,
    };
  }

  const [student, opportunity] = await Promise.all([
    getStudentProfile(match.studentId).catch(() => null),
    getOpportunityById(match.opportunityId).catch(() => null),
  ]);

  const record = match.completionRecord;
  return {
    valid: true,
    certificateId: record.certificateId,
    candidateName: student?.name || 'Verified Candidate',
    branch: student?.branch || 'Engineering Cohort',
    graduationYear: student?.graduationYear || '',
    collegeName: student?.collegeName || 'Partner Academic Institution',
    companyName: record.completedByName || opportunity?.companyName || 'Host Organization',
    opportunityTitle: opportunity?.title || 'Industry Engagement',
    opportunityType: opportunity?.type || 'Internship / Live Project',
    duration: opportunity?.duration || '',
    mentorName: opportunity?.mentorName || record.completedByName || '',
    finalGrade: record.finalGrade || 'Completed',
    totalHours: Number(record.totalHours || 0),
    mentorRemarks: record.mentorRemarks || '',
    completedAt: record.completedAt || match.updatedAt,
    verificationScope: 'SIH26044 Verified Completion Registry',
  };
}





