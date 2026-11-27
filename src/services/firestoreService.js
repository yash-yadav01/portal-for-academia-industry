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
import { db, isFirebaseConfigured } from './firebase';
import {
  MOCK_USERS,
  MOCK_STUDENTS,
  MOCK_RECRUITERS,
  MOCK_INSTITUTIONS,
  MOCK_OPPORTUNITIES,
  MOCK_APPLICATIONS,
  MOCK_SAVED,
} from './mockData';

// Local store keys for fallback persistence
const LS_KEYS = {
  USERS: 'sih_store_users',
  STUDENTS: 'sih_store_students',
  RECRUITERS: 'sih_store_recruiters',
  INSTITUTIONS: 'sih_store_institutions',
  OPPORTUNITIES: 'sih_store_opportunities',
  APPLICATIONS: 'sih_store_applications',
  SAVED: 'sih_store_saved',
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
  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef);
      return snap.exists() ? snap.data() : null;
    } catch (e) {
      console.warn('[Firestore] getUserProfile error:', e);
    }
  }
  const users = getLocalStore(LS_KEYS.USERS, MOCK_USERS);
  return users.find(u => u.uid === uid) || null;
}

export async function createUserProfile(user) {
  const payload = {
    ...user,
    createdAt: user.createdAt || new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'users', user.uid), payload, { merge: true });
    } catch (e) {
      console.warn('[Firestore] createUserProfile error:', e);
    }
  }

  // Update local fallback
  const users = getLocalStore(LS_KEYS.USERS, MOCK_USERS);
  const idx = users.findIndex(u => u.uid === user.uid);
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...payload };
  } else {
    users.push(payload);
  }
  setLocalStore(LS_KEYS.USERS, users);
  return payload;
}

// -------------------------------------------------------------
// STUDENT PROFILE & SKILLS SERVICES
// -------------------------------------------------------------

export async function getStudentProfile(uid) {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'students', uid));
      if (snap.exists()) return snap.data();
    } catch (e) {
      console.warn('[Firestore] getStudentProfile error:', e);
    }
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

export async function updateStudentProfile(uid, data) {
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'students', uid), data, { merge: true });
    } catch (e) {
      console.warn('[Firestore] updateStudentProfile error:', e);
    }
  }
  const students = getLocalStore(LS_KEYS.STUDENTS, MOCK_STUDENTS);
  const idx = students.findIndex(s => s.uid === uid);
  if (idx >= 0) {
    students[idx] = { ...students[idx], ...data };
  } else {
    students.push({ uid, ...data });
  }
  setLocalStore(LS_KEYS.STUDENTS, students);
  return data;
}

export async function getAllStudents() {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(collection(db, 'students'));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      console.warn('[Firestore] getAllStudents error:', e);
    }
  }
  return getLocalStore(LS_KEYS.STUDENTS, MOCK_STUDENTS);
}

// -------------------------------------------------------------
// RECRUITER & COMPANY PROFILE SERVICES
// -------------------------------------------------------------

export async function getRecruiterProfile(uid) {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'recruiters', uid));
      if (snap.exists()) return snap.data();
    } catch (e) {
      console.warn('[Firestore] getRecruiterProfile error:', e);
    }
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
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'recruiters', uid), data, { merge: true });
    } catch (e) {
      console.warn('[Firestore] updateRecruiterProfile error:', e);
    }
  }
  const recruiters = getLocalStore(LS_KEYS.RECRUITERS, MOCK_RECRUITERS);
  const idx = recruiters.findIndex(r => r.uid === uid);
  if (idx >= 0) {
    recruiters[idx] = { ...recruiters[idx], ...data };
  } else {
    recruiters.push({ uid, ...data });
  }
  setLocalStore(LS_KEYS.RECRUITERS, recruiters);
  return data;
}

// -------------------------------------------------------------
// INSTITUTION PROFILE SERVICES
// -------------------------------------------------------------

export async function getInstitutionProfile(uid) {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'institutions', uid));
      if (snap.exists()) return snap.data();
    } catch (e) {
      console.warn('[Firestore] getInstitutionProfile error:', e);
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
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'institutions', uid), data, { merge: true });
    } catch (e) {
      console.warn('[Firestore] updateInstitutionProfile error:', e);
    }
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
      return list;
    } catch (e) {
      console.warn('[Firestore] getOpportunities error:', e);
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
    try {
      const snap = await getDoc(doc(db, 'opportunities', id));
      if (snap.exists()) return { id: snap.id, ...snap.data() };
    } catch (e) {
      console.warn('[Firestore] getOpportunityById error:', e);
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
    try {
      const docRef = await addDoc(collection(db, 'opportunities'), payload);
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.warn('[Firestore] createOpportunity error:', e);
    }
  }

  const list = getLocalStore(LS_KEYS.OPPORTUNITIES, MOCK_OPPORTUNITIES);
  const newOpp = { id: `opp_${Date.now()}`, ...payload };
  list.unshift(newOpp);
  setLocalStore(LS_KEYS.OPPORTUNITIES, list);
  return newOpp;
}

export async function updateOpportunity(id, data) {
  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'opportunities', id), data);
    } catch (e) {
      console.warn('[Firestore] updateOpportunity error:', e);
    }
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
    try {
      await deleteDoc(doc(db, 'opportunities', id));
    } catch (e) {
      console.warn('[Firestore] deleteOpportunity error:', e);
    }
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
  const payload = {
    studentId,
    opportunityId,
    recruiterId,
    status: 'applied',
    appliedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    try {
      const docRef = await addDoc(collection(db, 'applications'), payload);
      return { id: docRef.id, ...payload };
    } catch (e) {
      console.warn('[Firestore] applyToOpportunity error:', e);
    }
  }

  const list = getLocalStore(LS_KEYS.APPLICATIONS, MOCK_APPLICATIONS);
  // Check if already applied
  const existing = list.find(a => a.studentId === studentId && a.opportunityId === opportunityId);
  if (existing) return existing;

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
    try {
      await updateDoc(doc(db, 'applications', applicationId), updateData);
    } catch (e) {
      console.warn('[Firestore] updateApplicationStatus error:', e);
    }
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
  const list = getLocalStore(LS_KEYS.SAVED, MOCK_SAVED);
  return list.filter(s => s.studentId === studentId);
}

export async function toggleSaveOpportunity(studentId, opportunityId) {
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
