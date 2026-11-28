import React from 'react';
import SkillTag from './SkillTag';
import { CheckCircle2, AlertTriangle, Sparkles, ShieldCheck, Info } from 'lucide-react';

export default function SkillMatchCard({ matchResult, compact = false }) {
  if (!matchResult) return null;

  const {
    matchPercentage = 0,
    matchedSkills = [],
    missingSkills = [],
    matchedPreferredSkills = [],
    missingPreferredSkills = [],
    hasWeightedPreferred = false,
    totalRequiredSkills = 0,
    matchedSkillCount = 0,
    totalPreferredSkills = 0,
    matchedPreferredCount = 0,
    eligibility = null,
  } = matchResult;

  const getProgressColor = () => {
    if (matchPercentage >= 75) return 'var(--success)';
    if (matchPercentage >= 50) return 'var(--primary)';
    if (matchPercentage >= 30) return 'var(--warning)';
    return 'var(--danger)';
  };

  const getProgressGlow = () => {
    if (matchPercentage >= 75) return 'var(--success-glow)';
    if (matchPercentage >= 50) return 'var(--primary-glow)';
    if (matchPercentage >= 30) return 'var(--warning-glow)';
    return 'var(--danger-glow)';
  };

  const eligibilityChecks = Array.isArray(eligibility?.checks) ? eligibility.checks : [];

  return (
    <div style={{
      border: '1px solid var(--border-color)',
      borderRadius: 'var(--border-radius)',
      padding: compact ? '12px 14px' : '18px',
      backgroundColor: 'var(--bg-card)',
      backdropFilter: 'blur(14px)',
      boxShadow: 'var(--shadow-sm)',
      position: 'relative',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={14} style={{ color: getProgressColor() }} />
          Weighted Skill Compatibility
        </span>
        <span style={{
          fontSize: compact ? '0.95rem' : '1.2rem',
          fontWeight: 800,
          color: getProgressColor(),
          fontFamily: 'var(--font-heading)',
          fontVariantNumeric: 'tabular-nums',
          textShadow: `0 0 12px ${getProgressGlow()}`
        }}>
          {matchPercentage}%
        </span>
      </div>

      {/* Progress Bar */}
      <div style={{
        height: '8px',
        backgroundColor: 'var(--bg-subtle)',
        borderRadius: '9999px',
        overflow: 'hidden',
        marginBottom: '10px',
        boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.3)'
      }}>
        <div style={{
          height: '100%',
          width: `${matchPercentage}%`,
          backgroundColor: getProgressColor(),
          boxShadow: `0 0 12px ${getProgressGlow()}`,
          borderRadius: '9999px',
          transition: 'width 0.6s cubic-bezier(0.2, 0.8, 0.2, 1)'
        }} />
      </div>

      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: compact ? 0 : '14px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
        <span>
          {hasWeightedPreferred
            ? `Required (75%): ${matchedSkillCount}/${totalRequiredSkills} · Preferred (25%): ${matchedPreferredCount}/${totalPreferredSkills}`
            : `Matches ${matchedSkillCount} of ${totalRequiredSkills} mandatory competencies`}
        </span>
        <span style={{ color: getProgressColor(), fontWeight: 600 }}>
          {matchPercentage >= 75 ? 'Ready to Interview' : matchPercentage >= 50 ? 'Promising Fit' : 'Upskilling Needed'}
        </span>
      </div>

      {!compact && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '6px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
          {/* Eligibility Checks */}
          {eligibilityChecks.length > 0 && (
            <div style={{
              padding: '10px 12px',
              borderRadius: 'var(--border-radius)',
              backgroundColor:
                eligibility.status === 'ineligible'
                  ? 'var(--danger-light)'
                  : eligibility.status === 'needs_profile'
                    ? 'var(--warning-light)'
                    : 'var(--success-light)',
              border: `1px solid ${
                eligibility.status === 'ineligible'
                  ? 'var(--danger-glow)'
                  : eligibility.status === 'needs_profile'
                    ? 'var(--warning-glow)'
                    : 'var(--success-glow)'
              }`,
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.76rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color:
                  eligibility.status === 'ineligible'
                    ? 'var(--danger)'
                    : eligibility.status === 'needs_profile'
                      ? 'var(--warning)'
                      : 'var(--success)',
                marginBottom: '6px',
              }}>
                {eligibility.status === 'ineligible' ? (
                  <AlertTriangle size={14} />
                ) : eligibility.status === 'needs_profile' ? (
                  <Info size={14} />
                ) : (
                  <ShieldCheck size={14} />
                )}
                <span>
                  {eligibility.status === 'ineligible'
                    ? 'Eligibility Criteria Not Met (-15% score adjustment)'
                    : eligibility.status === 'needs_profile'
                      ? 'Academic Eligibility Needs Profile Info'
                      : 'Academic Eligibility Verified'}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.78rem', color: 'var(--text-main)' }}>
                {eligibilityChecks.map((chk) => (
                  <span key={chk.key} style={{ padding: '2px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
                    <strong>{chk.label}:</strong> {chk.detail}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Matched Required Skills */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--success)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              <CheckCircle2 size={14} />
              <span>Matched Required Skills ({matchedSkills.length})</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {matchedSkills.length === 0 ? (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No direct overlap identified</span>
              ) : (
                matchedSkills.map(skill => (
                  <SkillTag
                    key={skill.name}
                    name={skill.name}
                    level={skill.studentProficiency}
                    isMatched={true}
                  />
                ))
              )}
            </div>
          </div>

          {/* Missing Required Skills */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--danger)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              <AlertTriangle size={14} />
              <span>Mandatory Skill Gaps ({missingSkills.length})</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {missingSkills.length === 0 ? (
                <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600 }}>✓ All mandatory skills satisfied!</span>
              ) : (
                missingSkills.map(skill => (
                  <SkillTag
                    key={skill}
                    name={skill}
                    isMissing={true}
                  />
                ))
              )}
            </div>
          </div>

          {/* Preferred / Bonus Skills Breakdown */}
          {hasWeightedPreferred && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--primary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <Sparkles size={13} />
                <span>Preferred Skills (25% Weight: {matchedPreferredCount}/{totalPreferredSkills})</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {matchedPreferredSkills.map(skill => (
                  <SkillTag
                    key={`pref_match_${skill.name}`}
                    name={skill.name}
                    level={skill.studentProficiency}
                    isMatched={true}
                  />
                ))}
                {missingPreferredSkills.map(skill => (
                  <SkillTag
                    key={`pref_miss_${skill}`}
                    name={skill}
                    showIcon={false}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
