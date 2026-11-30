export const ROLES = {
  STUDENT: 'student',
  ACADEMICIAN: 'academician',
  RECRUITER: 'recruiter',
  INSTITUTION_ADMIN: 'institution_admin',
};

export const ROLE_LABELS = {
  [ROLES.STUDENT]: 'Student',
  [ROLES.ACADEMICIAN]: 'Academician / Faculty',
  [ROLES.RECRUITER]: 'Recruiter / Industry',
  [ROLES.INSTITUTION_ADMIN]: 'Institute Admin',
};

const ROLE_ALIASES = {
  [ROLES.STUDENT]: ROLES.STUDENT,
  [ROLES.ACADEMICIAN]: ROLES.ACADEMICIAN,
  faculty: ROLES.ACADEMICIAN,
  'faculty member': ROLES.ACADEMICIAN,
  professor: ROLES.ACADEMICIAN,
  'academician / faculty': ROLES.ACADEMICIAN,
  [ROLES.RECRUITER]: ROLES.RECRUITER,
  'recruiter / industry': ROLES.RECRUITER,
  [ROLES.INSTITUTION_ADMIN]: ROLES.INSTITUTION_ADMIN,
  institute_admin: ROLES.INSTITUTION_ADMIN,
  'institute admin': ROLES.INSTITUTION_ADMIN,
  'institution admin': ROLES.INSTITUTION_ADMIN,
  'institute-admin': ROLES.INSTITUTION_ADMIN,
  'institution-admin': ROLES.INSTITUTION_ADMIN,
};

/**
 * Safely normalizes a role string to its canonical ROLES value.
 * Trims whitespace, collapses repeated internal spaces, and lowercases.
 * Returns null for unknown/unsupported roles (never defaults to admin).
 */
export function normalizeRole(role) {
  if (typeof role !== 'string') return null;
  const cleaned = role.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned) return null;
  return ROLE_ALIASES[cleaned] || null;
}

/**
 * Returns the dashboard route for a canonical or supported-alias role.
 */
export function getDashboardPath(role) {
  const normalized = normalizeRole(role);
  if (normalized === ROLES.STUDENT) return '/student/dashboard';
  if (normalized === ROLES.ACADEMICIAN) return '/academician/dashboard';
  if (normalized === ROLES.RECRUITER) return '/recruiter/dashboard';
  if (normalized === ROLES.INSTITUTION_ADMIN) return '/institution/dashboard';
  return '/';
}

export const ACADEMICIAN_DESIGNATIONS = [
  'Assistant Professor',
  'Associate Professor',
  'Professor',
  'Head of Department',
  'Research Scholar',
  'Dean / Academic Lead',
];

export const INDUSTRY_PROGRAM_AUDIENCES = {
  STUDENT: 'student',
  ACADEMICIAN: 'academician',
};

export const STUDENT_PROGRAM_CATEGORIES = [
  'Training Course',
  'Certification Program',
  'Workshop',
  'Mentorship Initiative',
  'Guest Lecture',
  'Innovation Challenge',
];

export const ACADEMICIAN_PROGRAM_CATEGORIES = [
  'Faculty Internship',
  'Industrial Training',
  'Faculty Development Program (FDP)',
  'Consultancy Opportunity',
  'Collaborative Research Project',
];

export const EXTERNAL_CERT_PROVIDERS = [
  'NPTEL',
  'Coursera',
  'edX',
  'AWS Training & Certification',
  'Google Cloud Skills Boost',
  'Microsoft Learn',
  'Credly',
  'Oracle University',
  'Other External Provider',
];

export const APPLICATION_STATUS = {
  APPLIED: 'applied',
  UNDER_REVIEW: 'under_review',
  SHORTLISTED: 'shortlisted',
  INTERVIEW: 'interview',
  SELECTED: 'selected',
  REJECTED: 'rejected',
};

export const APPLICATION_STATUS_LABELS = {
  applied: 'Applied',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  interview: 'Interview Scheduled',
  selected: 'Selected / Hired',
  rejected: 'Rejected',
};

export const FACULTY_APPLICATION_STATUS_LABELS = {
  applied: 'Applied',
  submitted: 'Submitted',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  accepted: 'Accepted / Active',
  active: 'Active Engagement',
  completed: 'Completed & Certified',
  declined: 'Declined',
};

export const SKILL_LEVELS = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};

export const OPPORTUNITY_TYPES = {
  INTERNSHIP: 'Internship',
  JOB: 'Job',
  APPRENTICESHIP: 'Apprenticeship',
  LIVE_PROJECT: 'Live Project',
};

export const OPPORTUNITY_TYPE_LIST = [
  OPPORTUNITY_TYPES.INTERNSHIP,
  OPPORTUNITY_TYPES.APPRENTICESHIP,
  OPPORTUNITY_TYPES.LIVE_PROJECT,
  OPPORTUNITY_TYPES.JOB,
];

export const INTERNSHIP_LOG_STATUS = {
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  REVISION_REQUESTED: 'revision_requested',
};

export const INTERNSHIP_LOG_STATUS_LABELS = {
  submitted: 'Pending Mentor Review',
  approved: 'Approved',
  revision_requested: 'Revision Requested',
};

export const COLLABORATION_TYPES = {
  MOU: 'MoU & Partnership',
  CAMPUS_DRIVE: 'Campus Placement Drive',
  WORKSHOP: 'Joint Workshop / FDP',
  GUEST_LECTURE: 'Guest Lecture / Mentorship',
  HACKATHON: 'Industry Hackathon',
  RESEARCH: 'Collaborative Research Project',
  CURRICULUM: 'Curriculum Intervention',
};

export const COLLABORATION_TYPE_LIST = [
  COLLABORATION_TYPES.MOU,
  COLLABORATION_TYPES.CAMPUS_DRIVE,
  COLLABORATION_TYPES.WORKSHOP,
  COLLABORATION_TYPES.GUEST_LECTURE,
  COLLABORATION_TYPES.HACKATHON,
  COLLABORATION_TYPES.RESEARCH,
  COLLABORATION_TYPES.CURRICULUM,
];

export const COLLABORATION_STATUSES = {
  PROPOSED: 'proposed',
  ACTIVE: 'active',
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed',
};

export const COLLABORATION_STATUS_LABELS = {
  proposed: 'Proposed / Pending Review',
  active: 'Active Partnership',
  scheduled: 'Scheduled Event',
  completed: 'Completed',
};

export const NOTIFICATION_TYPES = {
  APPLICATION: 'application',
  LIFECYCLE: 'lifecycle',
  PORTFOLIO: 'portfolio',
  COLLABORATION: 'collaboration',
  SYSTEM: 'system',
};

export const COMMON_SKILLS = [
  'Python',
  'Java',
  'C++',
  'JavaScript',
  'TypeScript',
  'React',
  'Node.js',
  'Express.js',
  'SQL',
  'PostgreSQL',
  'MongoDB',
  'Machine Learning',
  'Deep Learning',
  'Data Analysis',
  'Cloud Computing (AWS/GCP)',
  'Docker',
  'Kubernetes',
  'Cybersecurity',
  'UI/UX Design',
  'Figma',
  'Git & GitHub',
  'DevOps',
  'REST APIs',
  'Spring Boot',
  'Flutter',
];

export const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Data Science & AI',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
];
