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
import { isValidSafeUrl, sanitizeSafeUrl } from '../utils/urlValidation';
import {
  MOCK_STUDENTS,
  MOCK_RECRUITERS,
  MOCK_INSTITUTIONS,
  MOCK_OPPORTUNITIES,
  MOCK_APPLICATIONS,
  MOCK_SAVED,
} from './mockData';

// Local store keys for non-auth development fallback when Firebase is not configured
const LS_KEYS = {
  STUDENTS: 'sih_store_students',
  RECRUITERS: 'sih_store_recruiters',
  INSTITUTIONS: 'sih_store_institutions',
  OPPORTUNITIES: 'sih_store_opportunities',
  APPLICATIONS: 'sih_store_applications',
  SAVED: 'sih_store_saved',
  ASSESSMENT_ATTEMPTS: 'sih_store_assessment_attempts',
  PORTFOLIO_DOCS: 'sih_store_portfolio_docs',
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
  const snap = await getDoc(userRef);
  return snap.exists() ? snap.data() : null;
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

  const adminRef = doc(db, 'authorizedAdmins', normalizedEmail);
  let snap;
  try {
    snap = await getDoc(adminRef);
  } catch (e) {
    const err = new Error(
      'Unauthorized role access: Your email is not on the authorized Institute Admin allowlist.'
    );
    err.code = 'auth/unauthorized-admin';
    throw err;
  }

  if (!snap.exists() || snap.data()?.active !== true) {
    const err = new Error(
      'Unauthorized role access: Your official email is not authorized for Institute Admin access. Contact your system administrator to authorize your email.'
    );
    err.code = 'auth/unauthorized-admin';
    throw err;
  }

  const adminRecord = snap.data();
  if (
    adminRecord.authorizationCode &&
    adminRecord.authorizationCode.trim() !== '' &&
    adminRecord.authorizationCode.trim() !== (authorizationCode || '').trim()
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
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'students', uid));
    if (snap.exists()) return snap.data();
    return {
      uid,
      collegeName: '',
      university: '',
      degree: 'B.Tech',
      branch: 'Computer Science & Engineering',
      graduationYear: '2026',
      location: '',
      skills: [],
      resumeURL: '',
      about: '',
    };
  }
  const students = getLocalStore(LS_KEYS.STUDENTS, MOCK_STUDENTS);
  return students.find(s => s.uid === uid) || {
    uid,
    collegeName: '',
    university: '',
    degree: 'B.Tech',
    branch: '',
    graduationYear: '2026',
    location: '',
    skills: [],
    resumeURL: '',
    about: '',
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
  const safeHttp = sanitizeSafeUrl(rawUrl);
  if (safeHttp) return safeHttp;
  if (
    isLocalFallback &&
    typeof rawUrl === 'string' &&
    (rawUrl.startsWith('data:image/') || rawUrl.startsWith('data:application/pdf'))
  ) {
    return rawUrl;
  }
  return '';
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
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'recruiters', uid));
    if (snap.exists()) return snap.data();
    return {
      uid,
      companyName: '',
      industry: 'Software / IT',
      description: '',
      website: '',
      location: '',
      logoURL: '',
    };
  }
  const recruiters = getLocalStore(LS_KEYS.RECRUITERS, MOCK_RECRUITERS);
  return recruiters.find(r => r.uid === uid) || {
    uid,
    companyName: 'My Company',
    industry: 'Software / IT',
    description: '',
    website: '',
    location: '',
    logoURL: '',
  };
}

export async function updateRecruiterProfile(uid, data) {
  const sanitized = {
    ...data,
    ...(data.website !== undefined ? { website: sanitizeSafeUrl(data.website) } : {}),
    ...(data.logoURL !== undefined ? { logoURL: sanitizeSafeUrl(data.logoURL) } : {}),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'recruiters', uid), { uid, ...sanitized }, { merge: true });
    return { uid, ...sanitized };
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
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'institutions', uid));
    if (snap.exists()) return snap.data();
    return {
      uid,
      institutionName: '',
      university: '',
      location: '',
      website: '',
    };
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
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'institutions', uid), { uid, ...data }, { merge: true });
    return { uid, ...data };
  }
  const institutions = getLocalStore(LS_KEYS.INSTITUTIONS, MOCK_INSTITUTIONS);
  const idx = institutions.findIndex(i => i.uid === uid);
  if (idx >= 0) {
    institutions[idx] = { ...institutions[idx], ...data };
  } else {
    institutions.push({ uid, ...data });
  }
  setLocalStore(LS_KEYS.INSTITUTIONS, institutions);
  return data;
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
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'opportunities', id));
    if (snap.exists()) return { id: snap.id, ...snap.data() };
    return null;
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

export async function applyToOpportunity({ studentId, opportunityId, recruiterId }) {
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
    return { id: appId, ...payload };
  }

  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  const existing = list.find(a => a.studentId === studentId && a.opportunityId === opportunityId);
  if (existing) return { ...existing, alreadyApplied: true };

  const newApp = { id: `app_${Date.now()}`, ...payload };
  list.unshift(newApp);
  setLocalStore(LS_KEYS.APPLICATIONS, list);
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
    await updateDoc(doc(db, 'applications', applicationId), updateData);
    return { id: applicationId, ...updateData };
  }

  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  const idx = list.findIndex(a => a.id === applicationId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updateData };
    setLocalStore(LS_KEYS.APPLICATIONS, list);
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
    await updateDoc(doc(db, 'portfolioDocuments', docId), updateData);
    return { id: docId, ...updateData };
  }

  const list = getLocalStore(LS_KEYS.PORTFOLIO_DOCS, []);
  const idx = list.findIndex((d) => d.id === docId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...updateData };
    setLocalStore(LS_KEYS.PORTFOLIO_DOCS, list);
    return list[idx];
  }
  return null;
}

