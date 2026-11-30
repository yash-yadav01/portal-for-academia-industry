import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getStudentProfile,
  updateStudentProfile,
  saveAssessmentAttempt,
  getStudentAssessmentAttempts,
  getIndustryAssessments,
} from '../../services/firestoreService';
import {
  ASSESSMENT_CATALOG,
  ASSESSMENT_CATEGORIES,
  evaluateAssessmentAttempt,
  mergeAssessedSkillsIntoInventory,
} from '../../utils/assessmentEngine';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import SkillTag from '../../components/SkillTag';
import {
  ClipboardCheck,
  Clock,
  Award,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  RefreshCw,
  TrendingUp,
  Target,
  Building2,
} from 'lucide-react';

export default function StudentAssessments() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [industryAssessments, setIndustryAssessments] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncNotice, setSyncNotice] = useState('');

  // Active assessment runner state
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [responses, setResponses] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [latestEvaluation, setLatestEvaluation] = useState(null);
  const [syncingSkills, setSyncingSkills] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      setError('');
      try {
        const [studentData, attemptHistory, customAssessments] = await Promise.all([
          getStudentProfile(currentUser.uid),
          getStudentAssessmentAttempts(currentUser.uid),
          getIndustryAssessments(),
        ]);
        setProfile(studentData);
        setAttempts(attemptHistory || []);
        setIndustryAssessments(customAssessments || []);
      } catch (err) {
        console.error('Failed to load assessments:', err);
        setError('Unable to load skill assessments and history. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const startAssessment = (assessment) => {
    setError('');
    setSyncNotice('');
    setLatestEvaluation(null);
    setActiveAssessment(assessment);
    setCurrentQuestionIdx(0);
    setResponses({});
  };

  const exitRunner = () => {
    setActiveAssessment(null);
    setLatestEvaluation(null);
    setResponses({});
    setCurrentQuestionIdx(0);
    setError('');
  };

  const handleSelectOption = (questionId, optionIndex) => {
    setResponses((prev) => ({ ...prev, [questionId]: optionIndex }));
    if (error) setError('');
  };

  const handleSubmitAssessment = async () => {
    if (!activeAssessment || !currentUser) return;

    const unanswered = activeAssessment.questions.filter(
      (q) => responses[q.id] === undefined || responses[q.id] === null
    );
    if (unanswered.length > 0) {
      setError(`Please answer all questions before submitting (${unanswered.length} remaining).`);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const evaluation = evaluateAssessmentAttempt(activeAssessment, responses);
      const mergedSkills = mergeAssessedSkillsIntoInventory(
        profile?.skills || [],
        evaluation.generatedSkills
      );

      const savedAttempt = await saveAssessmentAttempt({
        studentId: currentUser.uid,
        ...evaluation,
        syncedToProfile: true,
      });

      await updateStudentProfile(currentUser.uid, { skills: mergedSkills });

      setProfile((prev) => ({ ...(prev || {}), skills: mergedSkills }));
      setAttempts((prev) => [savedAttempt, ...prev]);
      setLatestEvaluation(evaluation);
      setSyncNotice(
        evaluation.generatedSkills.length > 0
          ? `${evaluation.generatedSkills.length} verified skill(s) automatically synced to your Skill Inventory.`
          : 'Attempt recorded. Review identified skill gaps and retake once ready.'
      );
    } catch (err) {
      console.error('Failed to submit assessment:', err);
      setError(err?.message || 'Failed to save your assessment attempt. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSync = async () => {
    if (!latestEvaluation || !currentUser) return;
    setSyncingSkills(true);
    setError('');
    try {
      const mergedSkills = mergeAssessedSkillsIntoInventory(
        profile?.skills || [],
        latestEvaluation.generatedSkills
      );
      await updateStudentProfile(currentUser.uid, { skills: mergedSkills });
      setProfile((prev) => ({ ...(prev || {}), skills: mergedSkills }));
      setSyncNotice('Verified skill tiers synchronized with your Student Skill Profile.');
    } catch (err) {
      setError(err?.message || 'Failed to sync skills to profile.');
    } finally {
      setSyncingSkills(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading skill assessment rubrics..." />;

  // Compute summary stats
  const completedCount = attempts.length;
  const avgScore =
    completedCount > 0
      ? Math.round(attempts.reduce((sum, a) => sum + (Number(a.score) || 0), 0) / completedCount)
      : 0;
  const uniqueStrengths = Array.from(
    new Set(attempts.flatMap((a) => (Array.isArray(a.strengths) ? a.strengths : [])))
  );
  const verifiedSkillsCount = (profile?.skills || []).filter((s) => s?.verifiedByAssessment).length;

  // Latest attempt per assessment ID
  const latestByAssessment = new Map();
  for (const att of attempts) {
    if (!latestByAssessment.has(att.assessmentId)) {
      latestByAssessment.set(att.assessmentId, att);
    }
  }

  // EVALUATION RESULTS VIEW
  if (activeAssessment && latestEvaluation) {
    return (
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <button type="button" onClick={exitRunner} className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} /> Back to Assessment Catalog
          </button>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => startAssessment(activeAssessment)} className="btn btn-secondary btn-sm">
              <RefreshCw size={15} /> Retake Assessment
            </button>
            <Link to="/student/learning" className="btn btn-secondary btn-sm">
              Personalized Learning & Career Plan <ArrowRight size={15} />
            </Link>
            <Link to="/student/skills" className="btn btn-primary btn-sm">
              View Skill Profiler <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {syncNotice && (
          <div style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.88rem' }}>
            <CheckCircle2 size={18} />
            <span>{syncNotice}</span>
          </div>
        )}

        <div className="card" style={{ marginBottom: '24px', borderLeft: '4px solid var(--primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
                {latestEvaluation.category} Evaluation Complete
              </div>
              <h2 style={{ fontSize: '1.5rem', color: 'var(--text-main)', marginBottom: '6px' }}>
                {latestEvaluation.assessmentTitle}
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Target Benchmark: {latestEvaluation.targetRole} · Tier:{' '}
                <strong style={{ color: 'var(--text-main)' }}>{latestEvaluation.readinessTier}</strong>
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '2.4rem', fontWeight: 800, color: latestEvaluation.score >= 75 ? 'var(--success)' : latestEvaluation.score >= 50 ? 'var(--warning)' : 'var(--danger)', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
                {latestEvaluation.score}%
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
                {latestEvaluation.earnedPoints} / {latestEvaluation.maxPoints} rubric pts
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: '20px', gap: '16px' }}>
            <div style={{ padding: '14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--success-light)', border: '1px solid var(--success-glow)' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Verified Strengths ({latestEvaluation.strengths.length})
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                {latestEvaluation.strengths.length > 0
                  ? latestEvaluation.strengths.join(', ')
                  : 'Complete targeted practice to reach >= 75% mastery in these skills.'}
              </div>
            </div>

            <div style={{ padding: '14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--warning-light)', border: '1px solid var(--warning-glow)' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--warning)', textTransform: 'uppercase', marginBottom: '6px' }}>
                Identified Skill Gaps ({latestEvaluation.gaps.length})
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
                {latestEvaluation.gaps.length > 0
                  ? latestEvaluation.gaps.join(', ')
                  : 'No critical deficits detected in this rubric.'}
              </div>
            </div>
          </div>
        </div>

        {/* Per-Skill Breakdown */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Target size={18} style={{ color: 'var(--primary)' }} /> Competency Breakdown & Generated Skill Profile
            </h3>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncingSkills}
              className="btn btn-secondary btn-sm"
            >
              <Sparkles size={14} /> {syncingSkills ? 'Syncing...' : 'Re-sync Skill Profile'}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {latestEvaluation.perSkillBreakdown.map((item) => (
              <div key={item.skill} style={{ padding: '12px 14px', borderRadius: 'var(--border-radius)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-glass)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{item.skill}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Recommended Tier: <strong style={{ color: 'var(--text-main)' }}>{item.recommendedLevel}</strong>
                    </span>
                  </div>
                  <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: item.percentage >= 75 ? 'var(--success)' : item.percentage >= 50 ? 'var(--warning)' : 'var(--danger)' }}>
                    {item.percentage}% ({item.earned}/{item.max})
                  </span>
                </div>
                <div style={{ height: '7px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${item.percentage}%`,
                      backgroundColor: item.percentage >= 75 ? 'var(--success)' : item.percentage >= 50 ? 'var(--warning)' : 'var(--danger)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // INTERACTIVE ASSESSMENT RUNNER VIEW
  if (activeAssessment) {
    const questions = activeAssessment.questions;
    const question = questions[currentQuestionIdx];
    const answeredCount = questions.filter((q) => responses[q.id] !== undefined).length;
    const progressPct = Math.round((answeredCount / questions.length) * 100);

    return (
      <div style={{ maxWidth: '820px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
          <button type="button" onClick={exitRunner} className="btn btn-secondary btn-sm">
            <ArrowLeft size={15} /> Exit Assessment
          </button>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
            {answeredCount} of {questions.length} answered ({progressPct}%)
          </span>
        </div>

        {error && (
          <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={18} /> {error}
          </div>
        )}

        <div className="card">
          <div style={{ marginBottom: '18px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
              {activeAssessment.title} · Competency: {question.skill}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                Question {currentQuestionIdx + 1} of {questions.length}
              </span>
            </div>
            <div style={{ height: '6px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${((currentQuestionIdx + 1) / questions.length) * 100}%`, backgroundColor: 'var(--primary)', transition: 'width 0.2s ease' }} />
            </div>
          </div>

          <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', lineHeight: 1.45, marginBottom: '20px' }}>
            {question.prompt}
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px' }}>
            {question.options.map((opt, idx) => {
              const isSelected = responses[question.id] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectOption(question.id, idx)}
                  style={{
                    textAlign: 'left',
                    padding: '14px 16px',
                    borderRadius: 'var(--border-radius)',
                    border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                    backgroundColor: isSelected ? 'var(--primary-light)' : 'var(--bg-glass)',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    fontSize: '0.9rem',
                    lineHeight: 1.45,
                  }}
                >
                  <span style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    border: isSelected ? '2px solid var(--primary)' : '1.5px solid var(--text-muted)',
                    backgroundColor: isSelected ? 'var(--primary)' : 'transparent',
                    color: isSelected ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    flexShrink: 0,
                    marginTop: '1px',
                  }}>
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Question quick-jump pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '20px', paddingTop: '14px', borderTop: '1px solid var(--border-color)' }}>
            {questions.map((q, idx) => {
              const isAnswered = responses[q.id] !== undefined;
              const isCurrent = idx === currentQuestionIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentQuestionIdx(idx)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    border: isCurrent ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                    backgroundColor: isAnswered ? 'var(--primary-light)' : 'var(--bg-subtle)',
                    color: isCurrent || isAnswered ? 'var(--text-main)' : 'var(--text-muted)',
                    fontWeight: isCurrent ? 700 : 500,
                    fontSize: '0.8rem',
                    fontVariantNumeric: 'tabular-nums',
                    cursor: 'pointer',
                  }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => setCurrentQuestionIdx((i) => Math.max(0, i - 1))}
              disabled={currentQuestionIdx === 0}
              className="btn btn-secondary"
            >
              <ArrowLeft size={16} /> Previous
            </button>

            {currentQuestionIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentQuestionIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="btn btn-primary"
              >
                Next Question <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmitAssessment}
                disabled={submitting}
                className="btn btn-primary"
              >
                <ClipboardCheck size={16} /> {submitting ? 'Scoring & Syncing...' : 'Submit & Evaluate'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // CATALOG + HISTORY VIEW
  const normalizedCustom = (industryAssessments || [])
    .filter((a) => a?.id && Array.isArray(a.questions) && a.questions.length > 0)
    .map((a) => ({
      ...a,
      category: a.category || 'Industry Benchmark',
      industryPartner: a.companyName || a.industryPartner || 'Industry Partner',
      mappedSkills:
        Array.isArray(a.mappedSkills) && a.mappedSkills.length > 0
          ? a.mappedSkills
          : Array.from(new Set(a.questions.map((q) => q.skill).filter(Boolean))),
    }));
  const allAssessments = [...normalizedCustom, ...ASSESSMENT_CATALOG];
  const visibleAssessments =
    selectedCategory === 'All'
      ? allAssessments
      : allAssessments.filter((a) => a.category === selectedCategory);

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ClipboardCheck style={{ color: 'var(--primary)' }} /> Skill Assessment & Readiness Engine
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Complete technical, soft-skill, aptitude, and industry-benchmarked rubrics to identify gaps and verify skills on your profile.
          </p>
        </div>

        <Link to="/student/portfolio" className="btn btn-secondary">
          Open Digital Portfolio <ArrowRight size={15} />
        </Link>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card" style={{ borderLeft: '3px solid var(--primary)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Attempts Completed</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{completedCount}</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--success)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Average Score</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--success)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{avgScore}%</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--purple)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Verified Strengths</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--purple)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{uniqueStrengths.length}</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--warning)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Assessment-Synced Skills</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--warning)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{verifiedSkillsCount}</div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
        {ASSESSMENT_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Assessment Cards Grid */}
      <div className="grid-2" style={{ marginBottom: '32px' }}>
        {visibleAssessments.map((assess) => {
          const prior = latestByAssessment.get(assess.id);
          return (
            <div key={assess.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
                    {assess.category} · {assess.targetRole}
                  </div>
                  <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)' }}>{assess.title}</h3>
                </div>
                {prior && (
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: prior.score >= 75 ? 'var(--success)' : 'var(--warning)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    Last: {prior.score}%
                  </span>
                )}
              </div>

              {assess.industryPartner && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--purple)', fontWeight: 600 }}>
                  <Building2 size={14} /> Industry Benchmark by {assess.industryPartner}
                </div>
              )}

              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {assess.description}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {assess.mappedSkills.map((skill) => (
                  <SkillTag key={skill} name={skill} showIcon={false} />
                ))}
              </div>

              <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
                  <Clock size={14} /> {assess.questions.length} Questions · ~{assess.durationMinutes} min
                </span>
                <button type="button" onClick={() => startAssessment(assess)} className="btn btn-primary btn-sm">
                  {prior ? 'Retake Rubric' : 'Start Assessment'} <ArrowRight size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Assessment Attempt History */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={18} style={{ color: 'var(--success)' }} /> Assessment History & Gap Diagnostics
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Completed rubric evaluations synced to your competency inventory
            </p>
          </div>
        </div>

        {attempts.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No assessments completed yet"
            description="Start any technical, soft-skill, or aptitude rubric above to generate your verified skill profile."
          />
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Category</th>
                  <th>Score</th>
                  <th>Readiness Tier</th>
                  <th>Strengths</th>
                  <th>Gaps</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((att) => (
                  <tr key={att.id}>
                    <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>{att.assessmentTitle}</td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{att.category}</td>
                    <td style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: att.score >= 75 ? 'var(--success)' : att.score >= 50 ? 'var(--warning)' : 'var(--danger)' }}>
                      {att.score}%
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>{att.readinessTier}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--success)' }}>
                      {(att.strengths || []).length > 0 ? att.strengths.join(', ') : '—'}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--warning)' }}>
                      {(att.gaps || []).length > 0 ? att.gaps.join(', ') : 'None'}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {att.completedAt ? new Date(att.completedAt).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
