/**
 * Deterministic Rubric Skill Assessment Engine (SIH26044)
 * Evaluates technical, soft skills, aptitude, and industry-benchmarked competencies,
 * calculates per-skill proficiency tiers, identifies gaps, and prepares Skill Inventory updates.
 */

export const ASSESSMENT_CATEGORIES = [
  'All',
  'Technical',
  'Soft Skills',
  'Aptitude',
  'Industry Benchmark',
];

export const ASSESSMENT_CATALOG = [
  {
    id: 'assess_fullstack_web',
    title: 'Full-Stack Web Engineering Rubric',
    category: 'Technical',
    targetRole: 'Full-Stack Web Developer',
    durationMinutes: 12,
    description:
      'Evaluates modern React state architecture, JavaScript async execution, Node.js API design, and relational SQL modeling.',
    mappedSkills: ['React', 'JavaScript', 'Node.js', 'REST APIs', 'SQL'],
    questions: [
      {
        id: 'fs_1',
        skill: 'React',
        prompt:
          'In React, when an effect subscribes to an auth or WebSocket listener and also triggers an asynchronous validation before updating state, what prevents stale state updates?',
        options: [
          { label: 'Returning a cleanup function and guarding async callbacks with a ref or cancellation flag', points: 4 },
          { label: 'Calling forceUpdate inside render after every state read', points: 1 },
          { label: 'Mutating props directly before calling setState', points: 0 },
          { label: 'Using window.location.reload() on every state transition', points: 0 },
        ],
      },
      {
        id: 'fs_2',
        skill: 'JavaScript',
        prompt:
          'You need to fetch a user profile, opportunities, and applications concurrently while failing fast if any critical request rejects. Which pattern is optimal?',
        options: [
          { label: 'Promise.all([fetchA(), fetchB(), fetchC()]) inside try/catch', points: 4 },
          { label: 'Sequential await calls one by one when requests are independent', points: 2 },
          { label: 'Nested setTimeout callbacks without error handling', points: 0 },
          { label: 'Using synchronous XMLHttpRequest on the main thread', points: 0 },
        ],
      },
      {
        id: 'fs_3',
        skill: 'Node.js',
        prompt:
          'What happens in Node.js if an Express async route handler throws an error without a try/catch or async error wrapper in Express 4?',
        options: [
          { label: 'The promise rejection goes unhandled and the request may hang until timeout', points: 4 },
          { label: 'Express automatically rolls back the database transaction', points: 1 },
          { label: 'Node converts the rejection into a 204 response automatically', points: 0 },
          { label: 'The client receives a valid JSON error payload automatically', points: 0 },
        ],
      },
      {
        id: 'fs_4',
        skill: 'REST APIs',
        prompt:
          'Which HTTP status code and design pattern best represents creating an idempotent application record when a duplicate submission is blocked?',
        options: [
          { label: '201 Created on first creation and 409 Conflict (or deterministic key check) on duplicate', points: 4 },
          { label: '200 OK with empty string for both errors and success', points: 1 },
          { label: '500 Internal Server Error for client validation failures', points: 0 },
          { label: 'Using GET requests with credentials in query parameters to create records', points: 0 },
        ],
      },
      {
        id: 'fs_5',
        skill: 'SQL',
        prompt:
          'To compute each student’s application count including students with zero applications, which SQL join is required?',
        options: [
          { label: 'LEFT JOIN applications ON students.id = applications.student_id GROUP BY students.id', points: 4 },
          { label: 'INNER JOIN applications without GROUP BY', points: 0 },
          { label: 'CROSS JOIN students and applications', points: 0 },
          { label: 'RIGHT JOIN using WHERE applications.id IS NOT NULL', points: 1 },
        ],
      },
      {
        id: 'fs_6',
        skill: 'React',
        prompt:
          'How do you rate your hands-on implementation experience building multi-route React forms with validation, modals, and API state?',
        options: [
          { label: 'Built and deployed multiple production/capstone SPAs end-to-end', points: 4 },
          { label: 'Built guided CRUD features and stateful components independently', points: 3 },
          { label: 'Modified basic starter templates with guidance', points: 2 },
          { label: 'Only read introductory syntax so far', points: 1 },
        ],
      },
    ],
  },
  {
    id: 'assess_python_ml',
    title: 'Python, Data Science & ML Readiness',
    category: 'Technical',
    targetRole: 'Data Scientist / ML Engineer',
    durationMinutes: 12,
    description:
      'Assesses Python data structures, feature preprocessing, model evaluation metrics, overfitting prevention, and analytical SQL.',
    mappedSkills: ['Python', 'Machine Learning', 'Data Analysis', 'SQL'],
    questions: [
      {
        id: 'ml_1',
        skill: 'Machine Learning',
        prompt:
          'When evaluating an imbalanced binary classification model (e.g., 2% positive class), why is accuracy alone misleading?',
        options: [
          { label: 'A trivial majority-class predictor gets 98% accuracy; Precision, Recall, F1, and PR-AUC are needed', points: 4 },
          { label: 'Accuracy cannot be computed for binary classifiers', points: 0 },
          { label: 'Higher accuracy always guarantees zero overfitting on unseen data', points: 0 },
          { label: 'Recall equals accuracy whenever classes are imbalanced', points: 1 },
        ],
      },
      {
        id: 'ml_2',
        skill: 'Machine Learning',
        prompt:
          'Why must feature scaling (e.g., StandardScaler) be fit ONLY on the training split and then applied to validation/test splits?',
        options: [
          { label: 'Fitting on the full dataset leaks test distribution statistics into training (data leakage)', points: 4 },
          { label: 'Test datasets cannot accept floating point transformations', points: 0 },
          { label: 'It doubles the number of samples in the training set', points: 0 },
          { label: 'Only tree-based models require preventing leakage', points: 1 },
        ],
      },
      {
        id: 'ml_3',
        skill: 'Python',
        prompt:
          'Which Python structure provides O(1) average-time membership lookup when deduplicating normalized skill tokens across 50,000 records?',
        options: [
          { label: 'A Python set (hash table)', points: 4 },
          { label: 'Nested list scans using "in" inside a loop', points: 1 },
          { label: 'Repeated string concatenation with +=', points: 0 },
          { label: 'Sorting a tuple on every insertion', points: 0 },
        ],
      },
      {
        id: 'ml_4',
        skill: 'Data Analysis',
        prompt:
          'Before training a regression model on student stipend data containing extreme outliers, which exploratory metric is most robust to outliers?',
        options: [
          { label: 'Median and Interquartile Range (IQR)', points: 4 },
          { label: 'Arithmetic mean and range', points: 1 },
          { label: 'Maximum value minus minimum value', points: 0 },
          { label: 'Sum of raw residuals without normalization', points: 0 },
        ],
      },
      {
        id: 'ml_5',
        skill: 'SQL',
        prompt:
          'Which SQL clause filters aggregated cohort rows (e.g., branches with average CGPA >= 8.0) after grouping?',
        options: [
          { label: 'HAVING', points: 4 },
          { label: 'WHERE before SELECT', points: 1 },
          { label: 'ORDER BY', points: 0 },
          { label: 'DISTINCT', points: 0 },
        ],
      },
      {
        id: 'ml_6',
        skill: 'Python',
        prompt:
          'What is your practical experience with pandas, NumPy, and scikit-learn pipelines?',
        options: [
          { label: 'Built end-to-end preprocessing, cross-validation, and evaluation pipelines', points: 4 },
          { label: 'Completed data cleaning and standard ML models on real datasets', points: 3 },
          { label: 'Practiced basic Jupyter notebooks with guided examples', points: 2 },
          { label: 'No hands-on ML library experience yet', points: 1 },
        ],
      },
    ],
  },
  {
    id: 'assess_cloud_devops',
    title: 'Cloud, Containers & DevOps Foundations',
    category: 'Technical',
    targetRole: 'Cloud / DevOps Associate',
    durationMinutes: 10,
    description:
      'Tests containerization best practices, Kubernetes orchestration fundamentals, Git branching hygiene, and cloud IAM security.',
    mappedSkills: ['Cloud Computing (AWS/GCP)', 'Docker', 'Kubernetes', 'Git & GitHub'],
    questions: [
      {
        id: 'cd_1',
        skill: 'Docker',
        prompt:
          'Why are multi-stage Dockerfiles recommended for production Node.js or React builds?',
        options: [
          { label: 'They discard build-time dependencies/compilers, producing smaller and more secure runtime images', points: 4 },
          { label: 'They bypass Dockerfile caching completely on every build', points: 0 },
          { label: 'They allow containers to share the host root password automatically', points: 0 },
          { label: 'They disable port binding in production', points: 0 },
        ],
      },
      {
        id: 'cd_2',
        skill: 'Kubernetes',
        prompt:
          'In Kubernetes, which resource ensures a stable virtual IP and DNS name across ephemeral Pod restarts?',
        options: [
          { label: 'Service', points: 4 },
          { label: 'ConfigMap', points: 1 },
          { label: 'Container image tag', points: 0 },
          { label: 'Dockerfile EXPOSE directive alone', points: 0 },
        ],
      },
      {
        id: 'cd_3',
        skill: 'Cloud Computing (AWS/GCP)',
        prompt:
          'Which security principle should govern IAM service accounts used by deployed microservices?',
        options: [
          { label: 'Least privilege: grant only the exact permissions and resource scopes required', points: 4 },
          { label: 'Grant project Owner/Administrator access to simplify debugging', points: 0 },
          { label: 'Commit JSON service keys to GitHub for CI access', points: 0 },
          { label: 'Share one root credential across all environments', points: 0 },
        ],
      },
      {
        id: 'cd_4',
        skill: 'Git & GitHub',
        prompt:
          'After accidentally committing a local `.env` file to a feature branch before opening a PR, what must you do?',
        options: [
          { label: 'Remove it from tracking/history, add `.env` to `.gitignore`, and rotate any exposed secrets immediately', points: 4 },
          { label: 'Leave it in history and just add a comment in the PR', points: 0 },
          { label: 'Delete the file locally without pushing', points: 0 },
          { label: 'Rename `.env` to `.env.txt` and commit again', points: 0 },
        ],
      },
      {
        id: 'cd_5',
        skill: 'Docker',
        prompt:
          'How comfortable are you writing Dockerfiles, Compose setups, or CI workflows?',
        options: [
          { label: 'Containerized multi-service apps and automated CI/CD checks', points: 4 },
          { label: 'Built and run single-container services locally', points: 3 },
          { label: 'Used pre-built containers following docs', points: 2 },
          { label: 'New to containers and CI/CD', points: 1 },
        ],
      },
    ],
  },
  {
    id: 'assess_soft_skills',
    title: 'Soft Skills & Workplace Collaboration',
    category: 'Soft Skills',
    targetRole: 'All Industry Roles',
    durationMinutes: 8,
    description:
      'Evaluates structured stakeholder communication, conflict resolution, engineering ownership, and mentor feedback responsiveness.',
    mappedSkills: ['Communication', 'Team Collaboration', 'Problem Solving', 'Agile & Ownership'],
    questions: [
      {
        id: 'ss_1',
        skill: 'Communication',
        prompt:
          'Halfway through a 2-week internship sprint, you discover an API integration blocker that will delay your deliverable by 2 days. What is the best action?',
        options: [
          { label: 'Flag the blocker immediately with root cause, options tested, and revised ETA to your mentor', points: 4 },
          { label: 'Wait until the final demo day hoping to solve it silently', points: 0 },
          { label: 'Blame the upstream team in group chat without context', points: 0 },
          { label: 'Skip the feature without informing anyone', points: 0 },
        ],
      },
      {
        id: 'ss_2',
        skill: 'Team Collaboration',
        prompt:
          'During a code review, a senior engineer requests major refactoring on a PR you worked hard on. How should you respond?',
        options: [
          { label: 'Ask clarifying questions on maintainability trade-offs and iterate constructively on the feedback', points: 4 },
          { label: 'Merge the PR anyway to save time', points: 0 },
          { label: 'Take it personally and refuse to modify the code', points: 0 },
          { label: 'Close the PR and abandon the task', points: 0 },
        ],
      },
      {
        id: 'ss_3',
        skill: 'Problem Solving',
        prompt:
          'A production bug occurs only for certain users and cannot be reproduced on the first try. What is your systematic debugging approach?',
        options: [
          { label: 'Collect failing inputs/logs, isolate environment differences, write a minimal reproduction test, then patch', points: 4 },
          { label: 'Restart the server repeatedly until the ticket closes', points: 0 },
          { label: 'Disable validation checks globally', points: 0 },
          { label: 'Guess random changes directly in production', points: 0 },
        ],
      },
      {
        id: 'ss_4',
        skill: 'Agile & Ownership',
        prompt:
          'When joining an existing codebase with partial documentation, how do you ramp up effectively?',
        options: [
          { label: 'Trace entry points and core data flows, run tests locally, and document clarifications for future teammates', points: 4 },
          { label: 'Demand a complete rewrite before reading any file', points: 0 },
          { label: 'Wait passively for someone to dictate every line of code', points: 1 },
          { label: 'Ignore existing conventions and duplicate modules', points: 0 },
        ],
      },
      {
        id: 'ss_5',
        skill: 'Communication',
        prompt:
          'How experienced are you presenting technical architecture or project demos to faculty/industry reviewers?',
        options: [
          { label: 'Led technical demos, structured docs, and Q&A with mentors or hackathon juries', points: 4 },
          { label: 'Presented academic team projects and status updates regularly', points: 3 },
          { label: 'Presented occasionally with prepared slides', points: 2 },
          { label: 'Still building confidence in technical presentations', points: 1 },
        ],
      },
    ],
  },
  {
    id: 'assess_aptitude_core',
    title: 'Analytical Aptitude & Algorithmic Thinking',
    category: 'Aptitude',
    targetRole: 'Campus Placement Core',
    durationMinutes: 10,
    description:
      'Measures algorithmic complexity reasoning, quantitative ratios, and logical problem decomposition required in industry screening rounds.',
    mappedSkills: ['Algorithmic Thinking', 'Quantitative Aptitude', 'Logical Reasoning'],
    questions: [
      {
        id: 'ap_1',
        skill: 'Algorithmic Thinking',
        prompt:
          'What is the worst-case time complexity of binary search on a sorted array of N elements?',
        options: [
          { label: 'O(log N)', points: 4 },
          { label: 'O(N)', points: 1 },
          { label: 'O(N log N)', points: 0 },
          { label: 'O(1)', points: 0 },
        ],
      },
      {
        id: 'ap_2',
        skill: 'Algorithmic Thinking',
        prompt:
          'To find if any two numbers in an unsorted array of size N sum to a target K in O(N) average time, which approach works?',
        options: [
          { label: 'Single pass storing visited values in a hash set and checking (K - num)', points: 4 },
          { label: 'Nested loops comparing every pair (O(N²))', points: 1 },
          { label: 'Sorting in O(N²) bubble sort first', points: 0 },
          { label: 'Checking only adjacent elements', points: 0 },
        ],
      },
      {
        id: 'ap_3',
        skill: 'Quantitative Aptitude',
        prompt:
          'A cohort has 120 students. 75% qualify for technical interviews, and 40% of qualified students receive offers. How many students receive offers?',
        options: [
          { label: '36 students', points: 4 },
          { label: '48 students', points: 1 },
          { label: '30 students', points: 0 },
          { label: '45 students', points: 0 },
        ],
      },
      {
        id: 'ap_4',
        skill: 'Quantitative Aptitude',
        prompt:
          'If a microservice cuts API latency from 250 ms down to 150 ms, what is the percentage reduction in latency?',
        options: [
          { label: '40%', points: 4 },
          { label: '60%', points: 1 },
          { label: '66.7%', points: 0 },
          { label: '25%', points: 0 },
        ],
      },
      {
        id: 'ap_5',
        skill: 'Logical Reasoning',
        prompt:
          'All shortlisted candidates passed Skill Assessment A. Every candidate who passed Skill Assessment A has a verified portfolio. Priya is shortlisted. What MUST be true?',
        options: [
          { label: 'Priya has a verified portfolio', points: 4 },
          { label: 'All students with verified portfolios are shortlisted', points: 0 },
          { label: 'Priya is the highest scorer in the cohort', points: 0 },
          { label: 'No non-shortlisted student passed Skill Assessment A', points: 1 },
        ],
      },
      {
        id: 'ap_6',
        skill: 'Logical Reasoning',
        prompt:
          'A recruiter filters candidates requiring (React AND SQL) OR (Python AND Machine Learning). Who passes?',
        options: [
          { label: 'A student with Python and Machine Learning, even without React', points: 4 },
          { label: 'A student with React and Python only', points: 0 },
          { label: 'A student with SQL and Machine Learning only', points: 0 },
          { label: 'Only students with all four skills', points: 1 },
        ],
      },
    ],
  },
  {
    id: 'assess_industry_frontend',
    title: 'Industry Benchmark: Frontend & UI Engineering',
    category: 'Industry Benchmark',
    targetRole: 'Frontend Engineer',
    industryPartner: 'NexGen Cloud Solutions',
    durationMinutes: 10,
    description:
      'Industry-defined rubric benchmark covering TypeScript safety, accessibility, dual-theme CSS tokens, and React performance.',
    mappedSkills: ['React', 'TypeScript', 'UI/UX Design', 'JavaScript'],
    questions: [
      {
        id: 'fe_1',
        skill: 'TypeScript',
        prompt:
          'Why is strict union typing (e.g., `"applied" | "shortlisted" | "selected"`) preferred over plain `string` for workflow statuses?',
        options: [
          { label: 'It catches invalid status typos at compile time and enables exhaustive switch checks', points: 4 },
          { label: 'It compresses JavaScript bundle size by 90%', points: 0 },
          { label: 'It automatically encrypts API payloads', points: 0 },
          { label: 'It disables runtime validation', points: 0 },
        ],
      },
      {
        id: 'fe_2',
        skill: 'UI/UX Design',
        prompt:
          'In a dual-theme (dark & light) web dashboard, why should text colors use semantic CSS tokens like `var(--text-main)` rather than `#ffffff`?',
        options: [
          { label: 'Hardcoded `#ffffff` becomes unreadable on light surfaces, breaking WCAG contrast', points: 4 },
          { label: 'CSS custom properties execute faster on the GPU than hex colors', points: 0 },
          { label: 'Browsers reject hex colors inside React inline styles', points: 0 },
          { label: 'It prevents React Router from navigating', points: 0 },
        ],
      },
      {
        id: 'fe_3',
        skill: 'UI/UX Design',
        prompt:
          'Which practice improves form accessibility and prevents invalid XSS URLs in user profiles?',
        options: [
          { label: 'Explicit `<label>` associations, `role="alert"` errors, and validating URLs to permit only `http:` / `https:`', points: 4 },
          { label: 'Using `window.alert()` for validation errors', points: 0 },
          { label: 'Rendering unvalidated `javascript:` URLs inside `<a href>`', points: 0 },
          { label: 'Hiding error states so forms always look clean', points: 0 },
        ],
      },
      {
        id: 'fe_4',
        skill: 'React',
        prompt:
          'Why should list items in React use stable unique IDs (like `opp.id`) instead of array indices as `key`?',
        options: [
          { label: 'Array indices cause state/DOM mismatch when items are filtered, sorted, or deleted', points: 4 },
          { label: 'React throws a syntax error if key is an integer', points: 0 },
          { label: 'Keys are sent automatically to Firestore as document IDs', points: 0 },
          { label: 'Array indices prevent CSS styles from applying', points: 0 },
        ],
      },
      {
        id: 'fe_5',
        skill: 'JavaScript',
        prompt:
          'What does `Array.prototype.sort((a, b) => b.score - a.score)` mutate if called directly on React state `items` without copying?',
        options: [
          { label: 'It mutates `items` in place; clone first (`[...items].sort(...)`) to preserve immutability', points: 4 },
          { label: 'Nothing, `sort()` always returns a brand new array without mutating', points: 0 },
          { label: 'It deletes elements with score 0', points: 0 },
          { label: 'It converts numbers to strings before subtracting', points: 0 },
        ],
      },
    ],
  },
];

const TIER_RANK = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

export function scoreToSkillLevel(percentage) {
  if (percentage >= 75) return 'Advanced';
  if (percentage >= 50) return 'Intermediate';
  return 'Beginner';
}

export function getReadinessTier(percentage) {
  if (percentage >= 80) return 'Industry Ready';
  if (percentage >= 60) return 'Job-Track Proficient';
  return 'Foundational';
}

/**
 * Deterministically evaluates an assessment attempt from selected option indices.
 * @param {Object} assessment
 * @param {Object<string, number>} responses - Map of questionId -> selected option index
 */
export function evaluateAssessmentAttempt(assessment, responses = {}) {
  if (!assessment || !Array.isArray(assessment.questions) || assessment.questions.length === 0) {
    throw new Error('Invalid assessment payload.');
  }

  let earnedPoints = 0;
  let maxPoints = 0;
  const skillBuckets = new Map();

  for (const q of assessment.questions) {
    const qMax = Math.max(...q.options.map((o) => o.points));
    maxPoints += qMax;

    const selectedIdx = responses[q.id];
    const selectedOption =
      selectedIdx !== undefined && selectedIdx !== null ? q.options[selectedIdx] : null;
    const pts = selectedOption ? selectedOption.points : 0;
    earnedPoints += pts;

    if (!skillBuckets.has(q.skill)) {
      skillBuckets.set(q.skill, { skill: q.skill, earned: 0, max: 0 });
    }
    const bucket = skillBuckets.get(q.skill);
    bucket.earned += pts;
    bucket.max += qMax;
  }

  const score = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 0;
  const perSkillBreakdown = Array.from(skillBuckets.values()).map((b) => {
    const percentage = b.max > 0 ? Math.round((b.earned / b.max) * 100) : 0;
    const status = percentage >= 75 ? 'strength' : percentage >= 50 ? 'developing' : 'gap';
    return {
      skill: b.skill,
      earned: b.earned,
      max: b.max,
      percentage,
      status,
      recommendedLevel: scoreToSkillLevel(percentage),
    };
  });

  const strengths = perSkillBreakdown.filter((s) => s.status === 'strength').map((s) => s.skill);
  const gaps = perSkillBreakdown.filter((s) => s.status === 'gap').map((s) => s.skill);
  const developing = perSkillBreakdown.filter((s) => s.status === 'developing').map((s) => s.skill);

  const assessedAt = new Date().toISOString();
  const generatedSkills = perSkillBreakdown
    .filter((s) => s.percentage >= 50)
    .map((s) => ({
      name: s.skill,
      level: s.recommendedLevel,
      verifiedByAssessment: true,
      lastScore: s.percentage,
      assessedAt,
    }));

  return {
    assessmentId: assessment.id,
    assessmentTitle: assessment.title,
    category: assessment.category,
    targetRole: assessment.targetRole,
    earnedPoints,
    maxPoints,
    score,
    readinessTier: getReadinessTier(score),
    perSkillBreakdown,
    strengths,
    developing,
    gaps,
    generatedSkills,
    completedAt: assessedAt,
  };
}

/**
 * Merges assessment-verified skill tiers into the student's existing Skill Inventory,
 * upgrading lower tiers while never downgrading an already-higher tier.
 */
export function mergeAssessedSkillsIntoInventory(existingSkills = [], generatedSkills = []) {
  const byName = new Map();

  for (const item of existingSkills || []) {
    const name = typeof item === 'string' ? item.trim() : (item?.name || '').trim();
    if (!name) continue;
    const level = typeof item === 'object' && item?.level ? item.level : 'Intermediate';
    byName.set(name.toLowerCase(), {
      ...(typeof item === 'object' ? item : {}),
      name,
      level,
    });
  }

  for (const gen of generatedSkills || []) {
    const key = gen.name.trim().toLowerCase();
    const prev = byName.get(key);
    if (!prev) {
      byName.set(key, { ...gen });
    } else {
      const prevRank = TIER_RANK[prev.level] || 1;
      const newRank = TIER_RANK[gen.level] || 1;
      byName.set(key, {
        ...prev,
        level: newRank >= prevRank ? gen.level : prev.level,
        verifiedByAssessment: true,
        lastScore: gen.lastScore,
        assessedAt: gen.assessedAt,
      });
    }
  }

  return Array.from(byName.values());
}
