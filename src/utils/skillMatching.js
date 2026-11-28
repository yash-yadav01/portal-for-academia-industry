/**
 * Core Skill Matching Engine
 * Reusable utility for calculating skill overlap, gap identification,
 * and compatibility scores between Student Competencies and Industry Job/Internship Requirements.
 */

// Common alias normalization table
const SKILL_ALIASES = {
  'js': 'javascript',
  'ts': 'typescript',
  'react.js': 'react',
  'reactjs': 'react',
  'node': 'node.js',
  'nodejs': 'node.js',
  'express': 'express.js',
  'expressjs': 'express.js',
  'py': 'python',
  'golang': 'go',
  'postgres': 'postgresql',
  'mongo': 'mongodb',
  'aws': 'cloud computing (aws/gcp)',
  'gcp': 'cloud computing (aws/gcp)',
  'cloud computing': 'cloud computing (aws/gcp)',
  'ml': 'machine learning',
  'dl': 'deep learning',
  'ai': 'artificial intelligence',
  'ui/ux': 'ui/ux design',
  'ui/ux design': 'ui/ux design',
  'figma': 'figma',
  'k8s': 'kubernetes',
};

/**
 * Normalizes a skill string for accurate comparisons
 * @param {string} skill 
 * @returns {string} normalized string
 */
export function normalizeSkill(skill) {
  if (!skill) return '';
  const cleaned = String(skill).trim().toLowerCase().replace(/[-_.]+/g, ' ');
  return SKILL_ALIASES[cleaned] || cleaned;
}

/**
 * Extracts raw skill name whether input is string or object { name, level }
 * @param {string|object} item
 * @returns {string}
 */
export function getSkillName(item) {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item === 'object' && item.name) return item.name.trim();
  return String(item).trim();
}

/**
 * Evaluates student academic/cohort eligibility against optional opportunity constraints.
 * Supports minCGPA, branches, graduationYears, and maxBacklogs.
 */
export function evaluateOpportunityEligibility(studentProfile = null, opportunity = null) {
  const eligibility = opportunity?.eligibility;
  if (!eligibility || typeof eligibility !== 'object') {
    return {
      isEligible: true,
      status: 'eligible',
      checks: [],
      reasons: [],
    };
  }

  const checks = [];
  const reasons = [];
  let hasFailedCheck = false;
  let hasPendingProfileCheck = false;

  if (eligibility.minCGPA !== undefined && eligibility.minCGPA !== null && eligibility.minCGPA !== '') {
    const minCgpa = Number(eligibility.minCGPA);
    if (!Number.isNaN(minCgpa) && minCgpa > 0) {
      const studentCgpaRaw = studentProfile?.cgpa;
      if (studentCgpaRaw === undefined || studentCgpaRaw === null || studentCgpaRaw === '') {
        hasPendingProfileCheck = true;
        checks.push({
          key: 'cgpa',
          label: `Min CGPA ${minCgpa}`,
          passed: true,
          pending: true,
          detail: `Add your CGPA in Digital Portfolio (minimum ${minCgpa} required).`,
        });
      } else {
        const studentCgpa = Number(studentCgpaRaw);
        const passed = !Number.isNaN(studentCgpa) && studentCgpa >= minCgpa;
        if (!passed) {
          hasFailedCheck = true;
          reasons.push(`CGPA ${studentCgpa} is below the ${minCgpa} requirement`);
        }
        checks.push({
          key: 'cgpa',
          label: `Min CGPA ${minCgpa}`,
          passed,
          pending: false,
          detail: passed ? `CGPA ${studentCgpa} meets ${minCgpa}+` : `CGPA ${studentCgpa} < ${minCgpa}`,
        });
      }
    }
  }

  if (Array.isArray(eligibility.branches) && eligibility.branches.length > 0) {
    const studentBranch = String(studentProfile?.branch || '').trim();
    if (!studentBranch) {
      hasPendingProfileCheck = true;
      checks.push({
        key: 'branch',
        label: 'Eligible Branch',
        passed: true,
        pending: true,
        detail: `Eligible branches: ${eligibility.branches.join(', ')}`,
      });
    } else {
      const passed = eligibility.branches.some(
        (b) => String(b).trim().toLowerCase() === studentBranch.toLowerCase()
      );
      if (!passed) {
        hasFailedCheck = true;
        reasons.push(`Open to ${eligibility.branches.join(', ')}`);
      }
      checks.push({
        key: 'branch',
        label: 'Eligible Branch',
        passed,
        pending: false,
        detail: passed ? `${studentBranch} eligible` : `Requires ${eligibility.branches.join(', ')}`,
      });
    }
  }

  if (Array.isArray(eligibility.graduationYears) && eligibility.graduationYears.length > 0) {
    const studentYear = String(studentProfile?.graduationYear || '').trim();
    if (!studentYear) {
      hasPendingProfileCheck = true;
      checks.push({
        key: 'graduationYear',
        label: 'Graduation Cohort',
        passed: true,
        pending: true,
        detail: `Eligible cohorts: ${eligibility.graduationYears.join(', ')}`,
      });
    } else {
      const passed = eligibility.graduationYears.some(
        (y) => String(y).trim() === studentYear
      );
      if (!passed) {
        hasFailedCheck = true;
        reasons.push(`Open to Class of ${eligibility.graduationYears.join(' / ')}`);
      }
      checks.push({
        key: 'graduationYear',
        label: 'Graduation Cohort',
        passed,
        pending: false,
        detail: passed ? `Class of ${studentYear} eligible` : `Requires Class of ${eligibility.graduationYears.join(' / ')}`,
      });
    }
  }

  if (eligibility.maxBacklogs !== undefined && eligibility.maxBacklogs !== null && eligibility.maxBacklogs !== '') {
    const maxBacklogs = Number(eligibility.maxBacklogs);
    const activeBacklogs = Number(studentProfile?.activeBacklogs || 0);
    if (!Number.isNaN(maxBacklogs)) {
      const passed = activeBacklogs <= maxBacklogs;
      if (!passed) {
        hasFailedCheck = true;
        reasons.push(`Active backlogs (${activeBacklogs}) exceed limit (${maxBacklogs})`);
      }
      checks.push({
        key: 'backlogs',
        label: `Max Backlogs ${maxBacklogs}`,
        passed,
        pending: false,
        detail: passed ? `${activeBacklogs} active backlogs allowed` : `${activeBacklogs} > max ${maxBacklogs}`,
      });
    }
  }

  return {
    isEligible: !hasFailedCheck,
    status: hasFailedCheck ? 'ineligible' : hasPendingProfileCheck ? 'needs_profile' : 'eligible',
    checks,
    reasons,
  };
}

/**
 * Core Weighted Skill & Eligibility Match Calculator
 * Weights mandatory required skills (75%) and preferred/bonus skills (25%),
 * and evaluates optional academic eligibility constraints.
 *
 * @param {Array<string|object>} studentSkills
 * @param {Array<string>} requiredSkills
 * @param {Array<string>} [preferredSkills=[]]
 * @param {Object} [options={}] - Optional { studentProfile, opportunity }
 * @returns {Object} Matching calculation breakdown
 */
export function calculateSkillMatch(studentSkills = [], requiredSkills = [], preferredSkills = [], options = {}) {
  const cleanRequired = Array.from(
    new Set((requiredSkills || []).map(s => getSkillName(s)).filter(Boolean))
  );
  const reqNormSet = new Set(cleanRequired.map(s => normalizeSkill(s)));
  const cleanPreferred = Array.from(
    new Set((preferredSkills || []).map(s => getSkillName(s)).filter(Boolean))
  ).filter(s => !reqNormSet.has(normalizeSkill(s)));

  const studentSkillMap = new Map();
  (studentSkills || []).forEach(item => {
    const rawName = getSkillName(item);
    if (rawName) {
      const normalized = normalizeSkill(rawName);
      const level = (typeof item === 'object' && item.level) ? item.level : 'Intermediate';
      studentSkillMap.set(normalized, { original: rawName, level });
    }
  });

  const matchedSkills = [];
  const missingSkills = [];
  cleanRequired.forEach(req => {
    const normReq = normalizeSkill(req);
    if (studentSkillMap.has(normReq)) {
      matchedSkills.push({
        name: req,
        studentProficiency: studentSkillMap.get(normReq).level,
      });
    } else {
      missingSkills.push(req);
    }
  });

  const matchedPreferredSkills = [];
  const missingPreferredSkills = [];
  cleanPreferred.forEach(pref => {
    const normPref = normalizeSkill(pref);
    if (studentSkillMap.has(normPref)) {
      matchedPreferredSkills.push({
        name: pref,
        studentProficiency: studentSkillMap.get(normPref).level,
      });
    } else {
      missingPreferredSkills.push(pref);
    }
  });

  const totalRequiredSkills = cleanRequired.length;
  const matchedSkillCount = matchedSkills.length;
  const totalPreferredSkills = cleanPreferred.length;
  const matchedPreferredCount = matchedPreferredSkills.length;

  const requiredMatchPercentage = totalRequiredSkills > 0
    ? Math.round((matchedSkillCount / totalRequiredSkills) * 100)
    : 100;
  const preferredMatchPercentage = totalPreferredSkills > 0
    ? Math.round((matchedPreferredCount / totalPreferredSkills) * 100)
    : 100;

  let weightedSkillScore = 100;
  if (totalRequiredSkills > 0 && totalPreferredSkills > 0) {
    weightedSkillScore = Math.round(
      ((matchedSkillCount / totalRequiredSkills) * 75) +
      ((matchedPreferredCount / totalPreferredSkills) * 25)
    );
  } else if (totalRequiredSkills > 0) {
    weightedSkillScore = requiredMatchPercentage;
  } else if (totalPreferredSkills > 0) {
    weightedSkillScore = Math.round(75 + (matchedPreferredCount / totalPreferredSkills) * 25);
  }

  const eligibility = evaluateOpportunityEligibility(
    options?.studentProfile || null,
    options?.opportunity || null
  );

  const matchPercentage = eligibility.status === 'ineligible'
    ? Math.max(0, weightedSkillScore - 15)
    : weightedSkillScore;

  return {
    matchPercentage,
    skillScore: weightedSkillScore,
    requiredMatchPercentage,
    preferredMatchPercentage,
    hasWeightedPreferred: totalPreferredSkills > 0,
    matchedSkills,
    missingSkills,
    matchedPreferredSkills,
    missingPreferredSkills,
    totalRequiredSkills,
    matchedSkillCount,
    totalPreferredSkills,
    matchedPreferredCount,
    eligibility,
    isHighMatch: matchPercentage >= 70,
    isModerateMatch: matchPercentage >= 40 && matchPercentage < 70,
    isLowMatch: matchPercentage < 40,
  };
}

/**
 * Calculates global skill gap metrics comparing a pool of students against market demands
 * Useful for Institution Admin Analytics
 */
export function calculateCurriculumSkillGap(allStudents = [], allOpportunities = []) {
  const demandFrequency = {};
  const supplyFrequency = {};

  // Count demand from opportunities
  allOpportunities.forEach(opp => {
    (opp.requiredSkills || []).forEach(skill => {
      const norm = normalizeSkill(getSkillName(skill));
      if (norm) {
        demandFrequency[norm] = (demandFrequency[norm] || 0) + 1;
      }
    });
  });

  // Count supply from students
  allStudents.forEach(stu => {
    (stu.skills || []).forEach(skill => {
      const norm = normalizeSkill(getSkillName(skill));
      if (norm) {
        supplyFrequency[norm] = (supplyFrequency[norm] || 0) + 1;
      }
    });
  });

  const allSkills = Array.from(new Set([...Object.keys(demandFrequency), ...Object.keys(supplyFrequency)]));

  const gapAnalysis = allSkills.map(skillKey => {
    const demand = demandFrequency[skillKey] || 0;
    const supply = supplyFrequency[skillKey] || 0;
    const gap = Math.max(0, demand - supply);
    const readinessRatio = demand > 0 ? Math.min(100, Math.round((supply / demand) * 100)) : 100;

    return {
      skill: skillKey,
      displayName: skillKey.charAt(0).toUpperCase() + skillKey.slice(1),
      demandCount: demand,
      supplyCount: supply,
      gap,
      readinessRatio,
    };
  });

  // Sort by highest gap (most urgent industry demand missing from students)
  gapAnalysis.sort((a, b) => b.gap - a.gap || b.demandCount - a.demandCount);

  return gapAnalysis;
}
