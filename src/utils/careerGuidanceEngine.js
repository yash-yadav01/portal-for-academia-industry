import { normalizeSkill, getSkillName } from './skillMatching';

export const LEARNING_CATEGORIES = ['All', 'Training Course', 'Certification', 'Workshop'];

const TIER_RANK = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

export const LEARNING_PROGRAMS_CATALOG = [
  {
    id: 'prog_react_ts_fullstack',
    title: 'Modern React, TypeScript & Component Architecture',
    provider: 'Meta / Coursera Industry Track',
    category: 'Training Course',
    duration: '6 Weeks · 24 hrs',
    level: 'Intermediate',
    format: 'Self-Paced Labs',
    skillsCovered: ['React', 'TypeScript', 'JavaScript', 'REST APIs'],
    targetRoles: ['Full-Stack Web Engineer', 'Frontend Engineer'],
    summary: 'Build production single-page applications with typed state management, custom hooks, and API integration.',
    milestones: ['TypeScript Foundations', 'Hooks & Routing Architecture', 'API Consumption & Error States', 'Capstone UI Audit'],
    externalUrl: 'https://react.dev/learn',
    certificateIncluded: true,
  },
  {
    id: 'prog_node_express_apis',
    title: 'Scalable Backend Engineering with Node.js & PostgreSQL',
    provider: 'NPTEL + Industry Partner Lab',
    category: 'Training Course',
    duration: '8 Weeks · 32 hrs',
    level: 'Intermediate',
    format: 'Cohort & Guided Labs',
    skillsCovered: ['Node.js', 'Express.js', 'PostgreSQL', 'SQL', 'REST APIs'],
    targetRoles: ['Full-Stack Web Engineer', 'Backend & Distributed Systems Engineer'],
    summary: 'Design authenticated REST APIs, relational schemas, query optimization, and fault-tolerant service handlers.',
    milestones: ['Express Routing & Middleware', 'SQL Schema & Indexing', 'JWT Auth & Input Validation', 'Service Deployment'],
    externalUrl: 'https://nodejs.org/en/learn',
    certificateIncluded: true,
  },
  {
    id: 'prog_aws_cloud_practitioner',
    title: 'AWS Cloud Solutions & Architecture Certification Prep',
    provider: 'AWS Educate / Cloud Academy',
    category: 'Certification',
    duration: '5 Weeks · 20 hrs',
    level: 'Intermediate',
    format: 'Exam Prep + Sandbox',
    skillsCovered: ['Cloud Computing (AWS/GCP)', 'DevOps', 'Cybersecurity'],
    targetRoles: ['Cloud & DevOps Engineer', 'Backend & Distributed Systems Engineer'],
    summary: 'Master IAM least-privilege policies, VPC networking, serverless compute, S3 storage, and cloud cost governance.',
    milestones: ['IAM & Core Compute', 'Networking & Storage', 'Monitoring & Security Posture', 'Practice Exam Benchmark'],
    externalUrl: 'https://aws.amazon.com/training/',
    certificateIncluded: true,
  },
  {
    id: 'prog_docker_k8s_devops',
    title: 'Containers, Docker & Kubernetes Operations Bootcamp',
    provider: 'CNCF / Linux Foundation',
    category: 'Certification',
    duration: '6 Weeks · 28 hrs',
    level: 'Intermediate',
    format: 'Hands-on Cluster Labs',
    skillsCovered: ['Docker', 'Kubernetes', 'DevOps', 'Cloud Computing (AWS/GCP)'],
    targetRoles: ['Cloud & DevOps Engineer', 'Full-Stack Web Engineer'],
    summary: 'Containerize microservices with multi-stage Dockerfiles and orchestrate zero-downtime rollouts on Kubernetes.',
    milestones: ['Docker Multi-Stage Builds', 'Pods, Services & ConfigMaps', 'CI/CD Pipeline Automation', 'Cluster Observability'],
    externalUrl: 'https://kubernetes.io/docs/tutorials/',
    certificateIncluded: true,
  },
  {
    id: 'prog_python_data_ml',
    title: 'Applied Python for Data Analysis & Machine Learning',
    provider: 'NPTEL / IIT Madras Outreach',
    category: 'Training Course',
    duration: '8 Weeks · 36 hrs',
    level: 'Intermediate',
    format: 'Self-Paced + Notebooks',
    skillsCovered: ['Python', 'Data Analysis', 'Machine Learning', 'SQL'],
    targetRoles: ['Applied AI & Data Scientist'],
    summary: 'Clean real datasets, engineer predictive features, validate supervised models, and communicate metrics rigorously.',
    milestones: ['Exploratory Data Analysis', 'Feature Engineering & Pipelines', 'Model Evaluation & Tuning', 'End-to-End ML Case Study'],
    externalUrl: 'https://scikit-learn.org/stable/user_guide.html',
    certificateIncluded: true,
  },
  {
    id: 'prog_deep_learning_ai',
    title: 'Neural Networks, Deep Learning & Applied GenAI Systems',
    provider: 'DeepLearning.AI Industry Series',
    category: 'Certification',
    duration: '6 Weeks · 30 hrs',
    level: 'Advanced',
    format: 'Project Specialization',
    skillsCovered: ['Deep Learning', 'Machine Learning', 'Python'],
    targetRoles: ['Applied AI & Data Scientist'],
    summary: 'Train neural architectures, evaluate transformer embeddings, and deploy production inference workflows.',
    milestones: ['Backprop & Regularization', 'CNNs & Sequence Models', 'Transfer Learning & Evaluation', 'Model Serving Lab'],
    externalUrl: 'https://pytorch.org/tutorials/',
    certificateIncluded: true,
  },
  {
    id: 'prog_figma_uiux_sprint',
    title: 'Product UI/UX Systems & Accessible Prototyping Workshop',
    provider: 'Figma Design Systems Guild',
    category: 'Workshop',
    duration: '3 Weeks · 14 hrs',
    level: 'Beginner',
    format: 'Live Critique + Studio',
    skillsCovered: ['UI/UX Design', 'Figma', 'React'],
    targetRoles: ['Product UI/UX & Frontend Engineer'],
    summary: 'Translate user journeys into token-driven design systems, WCAG-compliant interfaces, and developer handoff specs.',
    milestones: ['Wireframing & User Flows', 'Design Tokens & Auto-Layout', 'WCAG Accessibility Audit', 'Interactive Prototype Handoff'],
    externalUrl: 'https://help.figma.com/hc/en-us',
    certificateIncluded: true,
  },
  {
    id: 'prog_java_spring_microservices',
    title: 'Enterprise Java, Spring Boot & Microservices Engineering',
    provider: 'Oracle / Spring Industry Track',
    category: 'Training Course',
    duration: '7 Weeks · 30 hrs',
    level: 'Intermediate',
    format: 'Code-Along Modules',
    skillsCovered: ['Java', 'Spring Boot', 'SQL', 'REST APIs', 'Docker'],
    targetRoles: ['Backend & Distributed Systems Engineer'],
    summary: 'Build modular Spring Boot services with JPA persistence, schema migrations, integration tests, and container packaging.',
    milestones: ['Spring IoC & Web MVC', 'JPA & Transaction Boundaries', 'API Security & Testing', 'Containerized Deployment'],
    externalUrl: 'https://spring.io/guides',
    certificateIncluded: true,
  },
  {
    id: 'prog_git_cicd_workshop',
    title: 'Git Workflows, Code Review & CI/CD Automation Workshop',
    provider: 'GitHub Campus & Industry Mentors',
    category: 'Workshop',
    duration: '2 Weeks · 10 hrs',
    level: 'Beginner',
    format: 'Interactive Sprint',
    skillsCovered: ['Git & GitHub', 'DevOps'],
    targetRoles: ['Full-Stack Web Engineer', 'Cloud & DevOps Engineer', 'Backend & Distributed Systems Engineer'],
    summary: 'Eliminate merge conflicts, structure atomic pull requests, and automate build/test checks with GitHub Actions.',
    milestones: ['Branching & Rebasing', 'Pull Request Hygiene', 'Automated Lint & Test Actions', 'Release Tagging'],
    externalUrl: 'https://docs.github.com/en/get-started',
    certificateIncluded: true,
  },
  {
    id: 'prog_cybersecurity_appsec',
    title: 'Application Security, OWASP Top 10 & Secure Cloud Workshop',
    provider: 'CISCO / OWASP Academia Chapter',
    category: 'Workshop',
    duration: '4 Weeks · 16 hrs',
    level: 'Intermediate',
    format: 'Capture-the-Flag Labs',
    skillsCovered: ['Cybersecurity', 'Cloud Computing (AWS/GCP)', 'REST APIs'],
    targetRoles: ['Cloud & DevOps Engineer', 'Backend & Distributed Systems Engineer'],
    summary: 'Identify and remediate injection, broken access control, CSRF, and misconfigured cloud storage permissions.',
    milestones: ['Auth & Session Hardening', 'Injection & XSS Prevention', 'RBAC & Rules Auditing', 'Threat Modeling Brief'],
    externalUrl: 'https://owasp.org/www-project-top-ten/',
    certificateIncluded: true,
  },
  {
    id: 'prog_sql_analytics_cert',
    title: 'SQL Mastery, Query Tuning & BI Analytics Certification',
    provider: 'Google / Kaggle Data Track',
    category: 'Certification',
    duration: '4 Weeks · 18 hrs',
    level: 'Beginner',
    format: 'Interactive SQL Challenges',
    skillsCovered: ['SQL', 'PostgreSQL', 'Data Analysis'],
    targetRoles: ['Applied AI & Data Scientist', 'Full-Stack Web Engineer', 'Backend & Distributed Systems Engineer'],
    summary: 'Write analytical window functions, optimize multi-table joins, and structure clean reporting datasets.',
    milestones: ['Joins & Aggregations', 'Window Functions & CTEs', 'Execution Plans & Indexes', 'Cohort Analytics Project'],
    externalUrl: 'https://www.postgresql.org/docs/current/tutorial.html',
    certificateIncluded: true,
  },
  {
    id: 'prog_mongodb_flutter_mobile',
    title: 'Cross-Platform Apps with Flutter & MongoDB Cloud',
    provider: 'Google Developer / MongoDB University',
    category: 'Training Course',
    duration: '6 Weeks · 24 hrs',
    level: 'Intermediate',
    format: 'Guided Project Labs',
    skillsCovered: ['Flutter', 'MongoDB', 'REST APIs'],
    targetRoles: ['Product UI/UX & Frontend Engineer', 'Full-Stack Web Engineer'],
    summary: 'Ship responsive mobile interfaces backed by document data models, offline caching, and real-time sync.',
    milestones: ['Flutter Widget Architecture', 'Document Modeling in MongoDB', 'State & Offline Sync', 'Release Build'],
    externalUrl: 'https://docs.flutter.dev/',
    certificateIncluded: true,
  },
  {
    id: 'prog_dsa_cpp_interview',
    title: 'Algorithms, C++ Data Structures & Placement Interview Prep',
    provider: 'SIH Industry Placement Consortium',
    category: 'Workshop',
    duration: '5 Weeks · 22 hrs',
    level: 'Intermediate',
    format: 'Problem-Solving Sprints',
    skillsCovered: ['C++', 'JavaScript', 'Python'],
    targetRoles: ['Full-Stack Web Engineer', 'Backend & Distributed Systems Engineer', 'Applied AI & Data Scientist'],
    summary: 'Strengthen asymptotic analysis, trees, graphs, and dynamic programming for technical screening rounds.',
    milestones: ['Arrays, Hashing & Two Pointers', 'Trees & Graph Traversals', 'Dynamic Programming Patterns', 'Mock Technical Walkthrough'],
    externalUrl: 'https://en.cppreference.com/w/',
    certificateIncluded: true,
  },
];

export const CAREER_TRACKS = [
  {
    id: 'track_fullstack',
    title: 'Full-Stack Web Engineer',
    summary: 'End-to-end product delivery across modern React frontends, Node/Python APIs, and relational databases.',
    coreSkills: ['JavaScript', 'React', 'Python', 'SQL', 'Git & GitHub'],
    growthSkills: ['TypeScript', 'Node.js', 'Docker', 'REST APIs'],
    targetOpportunityKeywords: ['full stack', 'web', 'frontend', 'react', 'software'],
    portfolioMilestones: [
      'Ship at least 2 full-stack projects with live demo & source links',
      'Pass the Full-Stack Web Engineering Skill Assessment (>= 75%)',
      'Upload a tailored 1-page engineering resume for PDF preview',
    ],
  },
  {
    id: 'track_ai_data',
    title: 'Applied AI & Data Scientist',
    summary: 'Data pipelines, statistical evaluation, predictive modeling, and applied neural network deployment.',
    coreSkills: ['Python', 'Machine Learning', 'Data Analysis', 'SQL'],
    growthSkills: ['Deep Learning', 'Docker', 'Cloud Computing (AWS/GCP)'],
    targetOpportunityKeywords: ['machine learning', 'ai', 'data', 'analytics'],
    portfolioMilestones: [
      'Document ML experiment metrics & dataset methodology in Portfolio Projects',
      'Complete the Data Science & Applied AI Skill Assessment',
      'Attach verifiable Kaggle / certification credentials in Achievements',
    ],
  },
  {
    id: 'track_cloud_devops',
    title: 'Cloud & DevOps Engineer',
    summary: 'Reliable infrastructure-as-code, containerized workloads, CI/CD automation, and cloud security.',
    coreSkills: ['Cloud Computing (AWS/GCP)', 'Docker', 'Kubernetes', 'DevOps'],
    growthSkills: ['Python', 'Git & GitHub', 'Cybersecurity'],
    targetOpportunityKeywords: ['devops', 'cloud', 'infrastructure', 'sre', 'kubernetes'],
    portfolioMilestones: [
      'Publish a containerized microservice project with CI/CD workflow',
      'Complete Cloud & DevOps Foundation Assessment',
      'Earn AWS/CNCF certification prep milestone',
    ],
  },
  {
    id: 'track_uiux_frontend',
    title: 'Product UI/UX & Frontend Engineer',
    summary: 'Design systems, human-centered interaction design, accessibility, and responsive frontend engineering.',
    coreSkills: ['UI/UX Design', 'Figma', 'React', 'JavaScript'],
    growthSkills: ['TypeScript', 'Git & GitHub'],
    targetOpportunityKeywords: ['ui/ux', 'design', 'frontend', 'product'],
    portfolioMilestones: [
      'Showcase before/after product case studies with interactive links',
      'Pass Product UI/UX & Design Systems Assessment',
      'Highlight Figma prototype & accessible UI components',
    ],
  },
  {
    id: 'track_backend_systems',
    title: 'Backend & Distributed Systems Engineer',
    summary: 'High-throughput APIs, database modeling, concurrency, and enterprise Java / Node / Python microservices.',
    coreSkills: ['Java', 'Spring Boot', 'SQL', 'REST APIs'],
    growthSkills: ['Docker', 'PostgreSQL', 'Node.js', 'Cybersecurity'],
    targetOpportunityKeywords: ['backend', 'java', 'microservices', 'distributed', 'api'],
    portfolioMilestones: [
      'Publish an API architecture project with schema docs & automated tests',
      'Score >= 75% on Backend & Cloud Assessment',
      'Add verified internship report or systems hackathon credential',
    ],
  },
];

/**
 * Merges skills acquired by completing a learning program into the student's Skill Inventory
 * without downgrading any already-higher proficiency level.
 */
export function mergeCompletedProgramSkills(existingSkills = [], skillsCovered = [], programTitle = '') {
  const byNorm = new Map();

  for (const item of existingSkills || []) {
    const rawName = getSkillName(item);
    if (!rawName) continue;
    const norm = normalizeSkill(rawName);
    const level = (typeof item === 'object' && item?.level) ? item.level : 'Intermediate';
    byNorm.set(norm, {
      ...(typeof item === 'object' ? item : {}),
      name: rawName,
      level,
    });
  }

  const completedAt = new Date().toISOString();
  for (const rawCovered of skillsCovered || []) {
    const coveredName = getSkillName(rawCovered);
    if (!coveredName) continue;
    const norm = normalizeSkill(coveredName);
    const existing = byNorm.get(norm);
    if (!existing) {
      byNorm.set(norm, {
        name: coveredName,
        level: 'Intermediate',
        learnedViaProgram: programTitle || 'Industry Learning Program',
        completedAt,
      });
    } else {
      const prevRank = TIER_RANK[existing.level] || 1;
      const upgradedLevel = prevRank < TIER_RANK.Intermediate ? 'Intermediate' : existing.level;
      byNorm.set(norm, {
        ...existing,
        level: upgradedLevel,
        learnedViaProgram: programTitle || existing.learnedViaProgram,
        completedAt,
      });
    }
  }

  return Array.from(byNorm.values());
}

/**
 * Generates deterministic, personalized career guidance combining:
 * - Student's current Skill Inventory & academic/career goal context
 * - Skill Assessment attempts (gaps & developing competencies)
 * - Live Industry Opportunities (required vs preferred demand)
 * - Current Learning Program enrollments
 */
export function buildPersonalizedCareerGuidance({
  studentProfile = {},
  assessmentAttempts = [],
  opportunities = [],
  enrollments = [],
  externalPrograms = [],
} = {}) {
  const studentSkills = Array.isArray(studentProfile?.skills) ? studentProfile.skills : [];
  const ownedSkillMap = new Map();
  studentSkills.forEach((item) => {
    const name = getSkillName(item);
    if (!name) return;
    ownedSkillMap.set(normalizeSkill(name), {
      name,
      level: (typeof item === 'object' && item?.level) ? item.level : 'Intermediate',
    });
  });

  // Index enrollments by programId and covered skills
  const enrollmentByProgramId = new Map();
  const enrollmentStatusBySkill = new Map();
  (enrollments || []).forEach((enr) => {
    if (!enr?.programId) return;
    enrollmentByProgramId.set(enr.programId, enr);
    (enr.skillsCovered || []).forEach((sk) => {
      const norm = normalizeSkill(getSkillName(sk));
      if (!norm) return;
      const prev = enrollmentStatusBySkill.get(norm);
      if (enr.status === 'completed' || !prev) {
        enrollmentStatusBySkill.set(norm, enr.status || 'enrolled');
      }
    });
  });

  // Latest attempt per assessment
  const latestAttempts = [];
  const seenAssessments = new Set();
  const sortedAttempts = [...(assessmentAttempts || [])].sort(
    (a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0)
  );
  for (const att of sortedAttempts) {
    if (!att?.assessmentId || seenAssessments.has(att.assessmentId)) continue;
    seenAssessments.add(att.assessmentId);
    latestAttempts.push(att);
  }

  // Aggregate skill gaps from Assessments + Market Demand
  const gapMap = new Map();
  const ensureGapEntry = (rawSkill) => {
    const clean = getSkillName(rawSkill);
    const norm = normalizeSkill(clean);
    if (!norm) return null;
    if (!gapMap.has(norm)) {
      gapMap.set(norm, {
        skill: clean,
        normalizedSkill: norm,
        priorityScore: 0,
        requiredDemandCount: 0,
        preferredDemandCount: 0,
        fromAssessmentGap: false,
        fromAssessmentDeveloping: false,
        sources: [],
      });
    }
    return gapMap.get(norm);
  };

  latestAttempts.forEach((att) => {
    (att.gaps || []).forEach((sk) => {
      const entry = ensureGapEntry(sk);
      if (!entry) return;
      entry.fromAssessmentGap = true;
      entry.priorityScore += 35;
      if (!entry.sources.includes('Assessment Gap')) {
        entry.sources.push('Assessment Gap');
      }
    });
    (att.developing || []).forEach((sk) => {
      const entry = ensureGapEntry(sk);
      if (!entry) return;
      entry.fromAssessmentDeveloping = true;
      entry.priorityScore += 18;
      if (!entry.sources.includes('Developing Skill')) {
        entry.sources.push('Developing Skill');
      }
    });
  });

  (opportunities || []).forEach((opp) => {
    (opp.requiredSkills || []).forEach((sk) => {
      const norm = normalizeSkill(getSkillName(sk));
      if (!norm || ownedSkillMap.has(norm)) return;
      const entry = ensureGapEntry(sk);
      if (!entry) return;
      entry.requiredDemandCount += 1;
      entry.priorityScore += 22;
      if (!entry.sources.includes('Required by Live Roles')) {
        entry.sources.push('Required by Live Roles');
      }
    });
    (opp.preferredSkills || []).forEach((sk) => {
      const norm = normalizeSkill(getSkillName(sk));
      if (!norm || ownedSkillMap.has(norm)) return;
      const entry = ensureGapEntry(sk);
      if (!entry) return;
      entry.preferredDemandCount += 1;
      entry.priorityScore += 10;
      if (!entry.sources.includes('Preferred Bonus Skill')) {
        entry.sources.push('Preferred Bonus Skill');
      }
    });
  });

  const goalText = `${studentProfile?.careerGoals || ''} ${studentProfile?.about || ''} ${studentProfile?.branch || ''}`.toLowerCase();

  // Career track evaluation
  const careerTrackMatches = CAREER_TRACKS.map((track) => {
    const matchedCoreSkills = [];
    const missingCoreSkills = [];
    track.coreSkills.forEach((sk) => {
      if (ownedSkillMap.has(normalizeSkill(sk))) {
        matchedCoreSkills.push(sk);
      } else {
        missingCoreSkills.push(sk);
      }
    });

    const matchedGrowthSkills = [];
    const missingGrowthSkills = [];
    track.growthSkills.forEach((sk) => {
      if (ownedSkillMap.has(normalizeSkill(sk))) {
        matchedGrowthSkills.push(sk);
      } else {
        missingGrowthSkills.push(sk);
      }
    });

    const coreRatio = track.coreSkills.length > 0 ? matchedCoreSkills.length / track.coreSkills.length : 1;
    const growthRatio = track.growthSkills.length > 0 ? matchedGrowthSkills.length / track.growthSkills.length : 1;
    const readinessPercentage = Math.round(coreRatio * 75 + growthRatio * 25);

    const goalAligned = track.targetOpportunityKeywords.some((kw) => goalText.includes(kw));

    const matchingRolesCount = (opportunities || []).filter((opp) => {
      const haystack = `${opp.title || ''} ${opp.description || ''} ${(opp.requiredSkills || []).join(' ')}`.toLowerCase();
      return track.targetOpportunityKeywords.some((kw) => haystack.includes(kw));
    }).length;

    return {
      ...track,
      readinessPercentage,
      matchedCoreSkills,
      missingCoreSkills,
      matchedGrowthSkills,
      missingGrowthSkills,
      goalAligned,
      matchingRolesCount,
      sortScore: readinessPercentage + (goalAligned ? 20 : 0) + matchingRolesCount * 4,
    };
  }).sort((a, b) => b.sortScore - a.sortScore);

  // Also include missing core skills from the student's #1 career track in gap map if missing
  const topTrack = careerTrackMatches[0];
  if (topTrack) {
    topTrack.missingCoreSkills.forEach((sk) => {
      const entry = ensureGapEntry(sk);
      if (!entry) return;
      entry.priorityScore += 14;
      if (!entry.sources.includes(`${topTrack.title} Core`)) {
        entry.sources.push(`${topTrack.title} Core`);
      }
    });
  }

  const prioritySkillGaps = Array.from(gapMap.values())
    .map((entry) => {
      const owned = ownedSkillMap.get(entry.normalizedSkill);
      const enrollmentStatus = enrollmentStatusBySkill.get(entry.normalizedSkill) || null;
      return {
        ...entry,
        currentLevel: owned?.level || null,
        matchingOpportunitiesCount: entry.requiredDemandCount + entry.preferredDemandCount,
        isRequiredByMarket: entry.requiredDemandCount > 0,
        addressedByEnrollmentStatus: enrollmentStatus,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore || b.requiredDemandCount - a.requiredDemandCount)
    .slice(0, 10);

  const priorityGapNormMap = new Map(prioritySkillGaps.map((g, idx) => [g.normalizedSkill, { ...g, rank: idx }]));

  const normalizedExternalPrograms = (externalPrograms || [])
    .filter((p) => p && p.id && p.title)
    .map((p) => ({
      id: p.id,
      title: p.title,
      provider: p.companyName || p.provider || 'Industry Partner',
      category: p.category || 'Training Course',
      duration: p.duration || '4 Weeks',
      level: p.level || 'Industry Track',
      format: p.mode || p.format || 'Remote Live',
      skillsCovered: Array.isArray(p.skillsCovered) ? p.skillsCovered : [],
      targetRoles: Array.isArray(p.targetRoles) ? p.targetRoles : [],
      summary: p.description || p.summary || '',
      milestones: Array.isArray(p.milestones) && p.milestones.length > 0
        ? p.milestones
        : ['Cohort Onboarding', 'Hands-On Industry Labs', 'Capstone Project', 'Partner Sign-Off'],
      externalUrl: p.externalUrl || '',
      certificateIncluded: Boolean(p.certificateIncluded ?? true),
      isIndustryPublished: true,
    }));

  const combinedById = new Map();
  [...normalizedExternalPrograms, ...LEARNING_PROGRAMS_CATALOG].forEach((prog) => {
    if (!prog?.id || combinedById.has(prog.id)) return;
    combinedById.set(prog.id, prog);
  });

  // Recommend Learning Programs
  const recommendedPrograms = Array.from(combinedById.values()).map((prog) => {
    const enrollment = enrollmentByProgramId.get(prog.id) || null;
    const gapSkillsMatched = [];
    let relevanceScore = prog.isIndustryPublished ? 6 : 0;

    (prog.skillsCovered || []).forEach((sk) => {
      const norm = normalizeSkill(sk);
      const gapMatch = priorityGapNormMap.get(norm);
      if (gapMatch) {
        gapSkillsMatched.push(sk);
        relevanceScore += Math.max(15, 45 - gapMatch.rank * 3);
      } else if (!ownedSkillMap.has(norm)) {
        relevanceScore += 8;
      }
    });

    if (topTrack && (prog.targetRoles || []).includes(topTrack.title)) {
      relevanceScore += 16;
    }
    if (enrollment?.status === 'completed') {
      relevanceScore -= 30;
    }

    let recommendationReason = prog.isIndustryPublished
      ? 'Live industry partner program aligned with active hiring skills.'
      : 'Strengthens industry-aligned technical breadth.';
    if (gapSkillsMatched.length > 0) {
      recommendationReason = `Directly closes ${gapSkillsMatched.length} priority skill gap${gapSkillsMatched.length > 1 ? 's' : ''}: ${gapSkillsMatched.join(', ')}.`;
    } else if (topTrack && (prog.targetRoles || []).includes(topTrack.title)) {
      recommendationReason = `Aligned with your top career track (${topTrack.title}).`;
    }

    return {
      ...prog,
      enrollment,
      gapSkillsMatched,
      coveredGapsCount: gapSkillsMatched.length,
      relevanceScore,
      recommendationReason,
    };
  }).sort((a, b) => b.relevanceScore - a.relevanceScore);

  // Actionable checklist
  const activeEnrollmentsCount = (enrollments || []).filter((e) => e.status !== 'completed').length;
  const completedProgramsCount = (enrollments || []).filter((e) => e.status === 'completed').length;
  const hasResume = Boolean(studentProfile?.resumeURL);
  const hasProjects = Array.isArray(studentProfile?.projects) && studentProfile.projects.length > 0;

  const actionChecklist = [
    {
      id: 'act_assessment',
      title: latestAttempts.length === 0 ? 'Take a Baseline Skill Assessment' : 'Re-verify Developing Skills with an Assessment',
      description: latestAttempts.length === 0
        ? 'Complete an interactive rubric quiz to benchmark strengths and pinpoint skill gaps.'
        : `You have completed ${latestAttempts.length} assessment${latestAttempts.length > 1 ? 's' : ''}. Keep scores >= 75% across target domains.`,
      done: latestAttempts.some((a) => Number(a.score) >= 75),
      ctaLabel: 'Open Assessments',
      route: '/student/assessments',
    },
    {
      id: 'act_program',
      title: prioritySkillGaps.length > 0
        ? `Upskill on ${prioritySkillGaps[0].skill}`
        : 'Complete an Industry Learning Program',
      description: recommendedPrograms[0]
        ? `Recommended: ${recommendedPrograms[0].title} (${recommendedPrograms[0].provider}).`
        : 'Enroll in a curated training course, certification, or workshop.',
      done: completedProgramsCount > 0 || activeEnrollmentsCount > 0,
      ctaLabel: activeEnrollmentsCount > 0 ? 'Continue Learning' : 'Browse Catalog',
      tabTarget: activeEnrollmentsCount > 0 ? 'enrolled' : 'catalog',
      skillFilter: prioritySkillGaps[0]?.skill || '',
    },
    {
      id: 'act_portfolio',
      title: 'Verify Digital Portfolio Artifacts',
      description: 'Upload your latest resume and showcase at least one technical project to boost recruiter trust.',
      done: hasResume && hasProjects,
      ctaLabel: 'Update Portfolio',
      route: '/student/portfolio',
    },
    {
      id: 'act_apply',
      title: 'Apply to High-Fit Roles',
      description: 'Use weighted skill & eligibility matching (75% Required / 25% Preferred) to target strong matches.',
      done: false,
      ctaLabel: 'Browse Opportunities',
      route: '/student/opportunities',
    },
  ];

  return {
    prioritySkillGaps,
    recommendedPrograms,
    careerTrackMatches,
    actionChecklist,
    summary: {
      overallReadiness: topTrack ? topTrack.readinessPercentage : 0,
      topTrackTitle: topTrack ? topTrack.title : 'General Software Engineering',
      priorityGapCount: prioritySkillGaps.length,
      activeEnrollmentsCount,
      completedProgramsCount,
      assessedDomainsCount: latestAttempts.length,
    },
  };
}
