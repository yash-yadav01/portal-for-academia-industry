import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getStudentProfile,
  updateStudentProfile,
  getStudentAssessmentAttempts,
  getOpportunities,
  getStudentLearningEnrollments,
  enrollInLearningProgram,
  updateLearningEnrollmentProgress,
  unenrollLearningProgram,
  getCollaborations,
  getIndustryPrograms,
} from '../../services/firestoreService';
import {
  LEARNING_CATEGORIES,
  buildPersonalizedCareerGuidance,
  mergeCompletedProgramSkills,
} from '../../utils/careerGuidanceEngine';
import { normalizeSkill } from '../../utils/skillMatching';
import { sanitizeSafeUrl } from '../../utils/urlValidation';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import {
  GraduationCap,
  Compass,
  BookOpen,
  Award,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Target,
  ArrowRight,
  Clock,
  ExternalLink,
  Search,
  Trash2,
  TrendingUp,
  Layers,
  Handshake,
  Calendar,
} from 'lucide-react';

export default function StudentLearning() {
  const { currentUser } = useAuth();

  const [studentProfile, setStudentProfile] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [collaborations, setCollaborations] = useState([]);
  const [industryPrograms, setIndustryPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState('guidance'); // 'guidance' | 'catalog' | 'enrolled'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState('');

  // Action states
  const [enrollingId, setEnrollingId] = useState('');
  const [updatingEnrollmentId, setUpdatingEnrollmentId] = useState('');
  const [unenrollTarget, setUnenrollTarget] = useState(null);
  const [unenrolling, setUnenrolling] = useState(false);

  useEffect(() => {
    async function loadLearningData() {
      if (!currentUser) return;
      setError('');
      try {
        const [profileData, attemptList, oppList, enrollmentList, collabList, indProgramList] = await Promise.all([
          getStudentProfile(currentUser.uid),
          getStudentAssessmentAttempts(currentUser.uid),
          getOpportunities(),
          getStudentLearningEnrollments(currentUser.uid),
          getCollaborations(),
          getIndustryPrograms({ audience: 'student' }),
        ]);
        setStudentProfile(profileData || null);
        setAttempts(attemptList || []);
        setOpportunities(oppList || []);
        setEnrollments(enrollmentList || []);
        setCollaborations(
          (collabList || []).filter((c) => c.status === 'active' || c.status === 'scheduled')
        );
        setIndustryPrograms(indProgramList || []);
      } catch (err) {
        console.error('Error loading learning & career guidance:', err);
        setError('Unable to load career guidance and learning programs right now. Please refresh.');
      } finally {
        setLoading(false);
      }
    }
    loadLearningData();
  }, [currentUser]);

  const guidance = useMemo(() => {
    return buildPersonalizedCareerGuidance({
      studentProfile: studentProfile || {},
      assessmentAttempts: attempts,
      opportunities,
      enrollments,
      externalPrograms: industryPrograms,
    });
  }, [studentProfile, attempts, opportunities, enrollments, industryPrograms]);

  const availableCategories = useMemo(() => {
    const extra = guidance.recommendedPrograms.map((p) => p.category).filter(Boolean);
    return Array.from(new Set([...LEARNING_CATEGORIES, ...extra]));
  }, [guidance.recommendedPrograms]);

  const catalogSkills = useMemo(() => {
    const set = new Set();
    guidance.recommendedPrograms.forEach((p) => {
      (p.skillsCovered || []).forEach((s) => set.add(s));
    });
    return Array.from(set).sort();
  }, [guidance.recommendedPrograms]);

  const filteredCatalog = useMemo(() => {
    return guidance.recommendedPrograms.filter((prog) => {
      if (selectedCategory !== 'All' && prog.category !== selectedCategory) {
        return false;
      }
      if (selectedSkillFilter) {
        const targetNorm = normalizeSkill(selectedSkillFilter);
        const covers = (prog.skillsCovered || []).some((s) => normalizeSkill(s) === targetNorm);
        if (!covers) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hitTitle = prog.title.toLowerCase().includes(q);
        const hitProvider = prog.provider.toLowerCase().includes(q);
        const hitSummary = prog.summary.toLowerCase().includes(q);
        const hitSkills = (prog.skillsCovered || []).some((s) => s.toLowerCase().includes(q));
        return hitTitle || hitProvider || hitSummary || hitSkills;
      }
      return true;
    });
  }, [guidance.recommendedPrograms, selectedCategory, selectedSkillFilter, searchQuery]);

  const handleEnroll = async (program) => {
    if (!currentUser || enrollingId) return;
    setError('');
    setNotice('');
    setEnrollingId(program.id);
    try {
      const saved = await enrollInLearningProgram(currentUser.uid, program);
      if (saved.alreadyEnrolled) {
        setNotice(`You are already enrolled in "${program.title}".`);
      } else {
        setEnrollments((prev) => [saved, ...prev.filter((e) => e.id !== saved.id)]);
        setNotice(`Enrolled in "${program.title}". Track milestones anytime in My Enrolled Programs.`);
      }
    } catch (err) {
      console.error('Enroll error:', err);
      setError(err?.message || 'Failed to enroll in this learning program. Please try again.');
    } finally {
      setEnrollingId('');
    }
  };

  const handleProgressUpdate = async (enrollment, nextProgress, syncSkillsOnComplete = false) => {
    if (!currentUser || updatingEnrollmentId) return;
    setError('');
    setNotice('');
    setUpdatingEnrollmentId(enrollment.id);
    try {
      const targetStatus = nextProgress >= 100 ? 'completed' : nextProgress > 0 ? 'in_progress' : 'enrolled';
      const updated = await updateLearningEnrollmentProgress(enrollment.id, currentUser.uid, {
        progressPercent: nextProgress,
        status: targetStatus,
      });

      setEnrollments((prev) => prev.map((e) => (e.id === enrollment.id ? { ...e, ...updated } : e)));

      if (targetStatus === 'completed' && syncSkillsOnComplete) {
        const currentSkills = Array.isArray(studentProfile?.skills) ? studentProfile.skills : [];
        const mergedSkills = mergeCompletedProgramSkills(
          currentSkills,
          enrollment.skillsCovered || [],
          enrollment.programTitle
        );
        await updateStudentProfile(currentUser.uid, { skills: mergedSkills });
        setStudentProfile((prev) => ({ ...(prev || {}), skills: mergedSkills }));
        setNotice(
          `Completed "${enrollment.programTitle}" and synced ${
            (enrollment.skillsCovered || []).length
          } competencies to your Skill Profile!`
        );
      } else {
        setNotice(`Updated progress for "${enrollment.programTitle}" to ${updated.progressPercent}%.`);
      }
    } catch (err) {
      console.error('Progress update error:', err);
      setError(err?.message || 'Failed to update learning progress.');
    } finally {
      setUpdatingEnrollmentId('');
    }
  };

  const confirmUnenroll = async () => {
    if (!currentUser || !unenrollTarget || unenrolling) return;
    setUnenrolling(true);
    setError('');
    setNotice('');
    try {
      await unenrollLearningProgram(unenrollTarget.id, currentUser.uid);
      setEnrollments((prev) => prev.filter((e) => e.id !== unenrollTarget.id));
      setNotice(`Removed "${unenrollTarget.programTitle}" from your enrolled programs.`);
      setUnenrollTarget(null);
    } catch (err) {
      console.error('Unenroll error:', err);
      setError(err?.message || 'Failed to remove learning enrollment.');
    } finally {
      setUnenrolling(false);
    }
  };

  const jumpToCatalogForSkill = (skillName) => {
    setSelectedCategory('All');
    setSelectedSkillFilter(skillName);
    setSearchQuery('');
    setActiveTab('catalog');
  };

  if (loading) {
    return <LoadingSpinner text="Analyzing skill gaps, career tracks, and industry learning programs..." />;
  }

  const catalogMap = new Map(guidance.recommendedPrograms.map((p) => [p.id, p]));
  const { summary, prioritySkillGaps, careerTrackMatches, actionChecklist } = guidance;

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <GraduationCap style={{ color: 'var(--primary)' }} /> Personalized Learning & Career Guidance
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', maxWidth: '720px' }}>
            Data-driven skill-gap roadmap combining your rubric assessments, portfolio profile, and live industry requirements with curated courses, certifications, and workshops.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/student/assessments" className="btn btn-secondary btn-sm">
            Skill Assessments
          </Link>
          <Link to="/student/opportunities" className="btn btn-primary btn-sm">
            Browse Open Roles <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {notice && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
          <CheckCircle2 size={18} /> {notice}
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card" style={{ borderLeft: '3px solid var(--primary)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            Top Career Track
          </div>
          <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.3 }}>
            {summary.topTrackTitle}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--primary)', marginTop: '6px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {summary.overallReadiness}% core & growth readiness
          </div>
        </div>

        <div className="card" style={{ borderLeft: '3px solid var(--warning)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            Priority Skill Gaps
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--warning)', fontFamily: 'var(--font-heading)', fontVariantNumeric: 'tabular-nums' }}>
            {summary.priorityGapCount}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Ranked from quizzes & live roles
          </div>
        </div>

        <div className="card" style={{ borderLeft: '3px solid var(--purple)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            Active Enrollments
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--purple)', fontFamily: 'var(--font-heading)', fontVariantNumeric: 'tabular-nums' }}>
            {summary.activeEnrollmentsCount}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            In-progress learning tracks
          </div>
        </div>

        <div className="card" style={{ borderLeft: '3px solid var(--success)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            Completed Programs
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--success)', fontFamily: 'var(--font-heading)', fontVariantNumeric: 'tabular-nums' }}>
            {summary.completedProgramsCount}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Competencies synced to profile
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'guidance' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('guidance')}
        >
          <Compass size={15} /> Career Guidance & Skill Gaps
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'catalog' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('catalog')}
        >
          <BookOpen size={15} /> Industry Learning Programs ({guidance.recommendedPrograms.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'enrolled' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('enrolled')}
        >
          <Layers size={15} /> My Enrolled Programs ({enrollments.length})
        </button>
      </div>

      {/* TAB 1: CAREER GUIDANCE & SKILL GAPS */}
      {activeTab === 'guidance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {/* Action Checklist */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Target size={18} style={{ color: 'var(--primary)' }} /> Recommended Next Steps for Placement Readiness
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {studentProfile?.careerGoals
                    ? `Tailored to your career goal: "${studentProfile.careerGoals}"`
                    : 'Set your Target Career Track in Profile & Academics to sharpen track alignment.'}
                </p>
              </div>
              <Link to="/student/profile" className="btn btn-secondary btn-sm">
                Edit Career Goals
              </Link>
            </div>

            <div className="grid-2" style={{ gap: '14px' }}>
              {actionChecklist.map((step) => (
                <div
                  key={step.id}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--border-radius)',
                    border: step.done ? '1px solid var(--success-glow)' : '1px solid var(--border-color)',
                    backgroundColor: step.done ? 'var(--success-light)' : 'var(--bg-glass)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>{step.title}</strong>
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        backgroundColor: step.done ? 'var(--success)' : 'var(--bg-subtle)',
                        color: step.done ? '#fff' : 'var(--text-muted)',
                      }}>
                        {step.done ? 'Done' : 'Action'}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                      {step.description}
                    </p>
                  </div>

                  <div>
                    {step.route ? (
                      <Link to={step.route} className="btn btn-secondary btn-sm">
                        {step.ctaLabel} <ArrowRight size={14} />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          if (step.skillFilter) {
                            jumpToCatalogForSkill(step.skillFilter);
                          } else {
                            setActiveTab(step.tabTarget || 'catalog');
                          }
                        }}
                      >
                        {step.ctaLabel} <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Priority Skill Gaps */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <TrendingUp size={18} style={{ color: 'var(--warning)' }} /> Prioritized Skill Gap Engine
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Ranked by assessment deficits, live recruiter demand, and your top career track core requirements.
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveTab('catalog')}>
                View All Programs <ArrowRight size={14} />
              </button>
            </div>

            {prioritySkillGaps.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="No urgent skill gaps detected"
                description="Your current skill profile covers the required competencies of active listings. Explore certifications to differentiate further."
                actionText="Explore Learning Catalog"
                onAction={() => setActiveTab('catalog')}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {prioritySkillGaps.map((gap, index) => (
                  <div
                    key={gap.normalizedSkill}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--border-radius)',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-glass)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '240px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <span style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: 'var(--warning)',
                          backgroundColor: 'var(--warning-light)',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          fontVariantNumeric: 'tabular-nums',
                        }}>
                          Priority #{index + 1}
                        </span>
                        <strong style={{ fontSize: '0.96rem', color: 'var(--text-main)' }}>{gap.skill}</strong>
                        {gap.addressedByEnrollmentStatus && (
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '6px',
                            backgroundColor: gap.addressedByEnrollmentStatus === 'completed' ? 'var(--success-light)' : 'var(--primary-light)',
                            color: gap.addressedByEnrollmentStatus === 'completed' ? 'var(--success)' : 'var(--primary)',
                          }}>
                            {gap.addressedByEnrollmentStatus === 'completed' ? 'Covered by Completed Course' : 'Course In Progress'}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        <span>Signals: {gap.sources.join(' · ')}</span>
                        {gap.matchingOpportunitiesCount > 0 && (
                          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                            · Referenced in {gap.matchingOpportunitiesCount} open role{gap.matchingOpportunitiesCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => jumpToCatalogForSkill(gap.skill)}
                    >
                      Find Programs for {gap.skill} <ArrowRight size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Career Track Alignment */}
          <div>
            <div style={{ marginBottom: '14px' }}>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Compass size={18} style={{ color: 'var(--purple)' }} /> Career Track Alignment & Portfolio Milestones
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Compare your verified competency coverage across industry career pathways.
              </p>
            </div>

            <div className="grid-2" style={{ gap: '16px' }}>
              {careerTrackMatches.slice(0, 4).map((track) => (
                <div key={track.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h4 style={{ fontSize: '1.02rem', color: 'var(--text-main)', fontWeight: 700 }}>{track.title}</h4>
                        {track.goalAligned && (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                            Goal Match
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '4px', lineHeight: 1.45 }}>
                        {track.summary}
                      </p>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: track.readinessPercentage >= 70 ? 'var(--success)' : 'var(--primary)', fontVariantNumeric: 'tabular-nums' }}>
                        {track.readinessPercentage}%
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Readiness</div>
                    </div>
                  </div>

                  <div style={{ height: '7px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${track.readinessPercentage}%`,
                      backgroundColor: track.readinessPercentage >= 70 ? 'var(--success)' : 'var(--primary)',
                      borderRadius: '9999px',
                    }} />
                  </div>

                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--success)' }}>Matched Core:</strong>{' '}
                    {track.matchedCoreSkills.length > 0 ? track.matchedCoreSkills.join(', ') : 'None yet'}
                  </div>

                  {track.missingCoreSkills.length > 0 && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--warning)' }}>Missing Core:</strong> {track.missingCoreSkills.join(', ')}
                    </div>
                  )}

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)', paddingTop: '10px', marginTop: 'auto' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>Key Milestones:</div>
                    <ul style={{ margin: 0, paddingLeft: '16px', lineHeight: 1.5 }}>
                      {track.portfolioMilestones.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Institutional Workshops, Campus Drives & Industry Collaborations */}
          {collaborations.length > 0 && (
            <div style={{ marginTop: '28px' }}>
              <div style={{ marginBottom: '14px' }}>
                <h3 style={{ fontSize: '1.15rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Handshake size={18} style={{ color: 'var(--success)' }} /> Campus Workshops, Drives &amp; Industry Initiatives
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Joint academia–industry workshops, bootcamps, and curriculum programs hosted with recruiting partners.
                </p>
              </div>
              <div className="grid-2" style={{ gap: '16px' }}>
                {collaborations.map((collab) => {
                  const safeEventLink = sanitizeSafeUrl(collab.eventUrl);
                  return (
                    <div key={collab.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>
                            {collab.type} {collab.partnerName ? `· ${collab.partnerName}` : ''}
                          </div>
                          <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>{collab.title}</h4>
                        </div>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
                          {collab.status === 'scheduled' ? 'Scheduled' : 'Active'}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        {collab.description}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 'auto', paddingTop: '8px', borderTop: '1px solid var(--border-color)' }}>
                        {collab.scheduledDate && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                            <Calendar size={13} /> {collab.scheduledDate}
                          </span>
                        )}
                        {Array.isArray(collab.targetSkills) && collab.targetSkills.length > 0 && (
                          <span>Focus: {collab.targetSkills.join(', ')}</span>
                        )}
                        {safeEventLink && (
                          <a href={safeEventLink} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: 'auto' }}>
                            Details <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INDUSTRY LEARNING PROGRAMS CATALOG */}
      {activeTab === 'catalog' && (
        <div>
          {/* Filter Toolbar */}
          <div className="card" style={{ marginBottom: '20px', padding: '16px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1', minWidth: '220px' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '36px' }}
                  placeholder="Search courses, certifications, workshops, or skills..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-sm ${selectedCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <select
                className="form-select"
                style={{ width: 'auto', minWidth: '180px' }}
                value={selectedSkillFilter}
                onChange={(e) => setSelectedSkillFilter(e.target.value)}
              >
                <option value="">All Skills</option>
                {catalogSkills.map((sk) => (
                  <option key={sk} value={sk}>
                    {sk}
                  </option>
                ))}
              </select>

              {(selectedSkillFilter || selectedCategory !== 'All' || searchQuery) && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSelectedSkillFilter('');
                    setSearchQuery('');
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No matching learning programs"
              description="Try clearing your skill or category filters to browse all curated industry courses and certifications."
              actionText="Reset Filters"
              onAction={() => {
                setSelectedCategory('All');
                setSelectedSkillFilter('');
                setSearchQuery('');
              }}
            />
          ) : (
            <div className="grid-2" style={{ gap: '18px' }}>
              {filteredCatalog.map((program) => {
                const enrollment = enrollments.find((e) => e.programId === program.id);
                const safeExternalUrl = sanitizeSafeUrl(program.externalUrl);
                return (
                  <div
                    key={program.id}
                    className="card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      border: program.coveredGapsCount > 0 ? '1px solid var(--border-glow)' : '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        padding: '3px 9px',
                        borderRadius: '6px',
                        backgroundColor:
                          program.category === 'Certification'
                            ? 'var(--purple-light)'
                            : program.category === 'Workshop'
                              ? 'var(--warning-light)'
                              : 'var(--primary-light)',
                        color:
                          program.category === 'Certification'
                            ? 'var(--purple)'
                            : program.category === 'Workshop'
                              ? 'var(--warning)'
                              : 'var(--primary)',
                      }}>
                        {program.category}
                      </span>

                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={13} /> {program.duration} · {program.level}
                      </span>
                    </div>

                    <div>
                      <h3 style={{ fontSize: '1.08rem', color: 'var(--text-main)', fontWeight: 700, marginBottom: '4px' }}>
                        {program.title}
                      </h3>
                      <div style={{ fontSize: '0.82rem', color: 'var(--primary)', fontWeight: 600 }}>
                        {program.provider} · {program.format}
                        {program.isIndustryPublished ? ' · Industry Partner Track' : ''}
                      </div>
                    </div>

                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {program.summary}
                    </p>

                    {program.coveredGapsCount > 0 && (
                      <div style={{
                        padding: '8px 10px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--success-light)',
                        border: '1px solid var(--success-glow)',
                        fontSize: '0.78rem',
                        color: 'var(--success)',
                        fontWeight: 600,
                      }}>
                        <Sparkles size={13} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'text-bottom' }} />
                        {program.recommendationReason}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {(program.skillsCovered || []).map((sk) => {
                        const closesGap = program.gapSkillsMatched.includes(sk);
                        return (
                          <span
                            key={sk}
                            style={{
                              fontSize: '0.74rem',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              border: closesGap ? '1px solid var(--success-glow)' : '1px solid var(--border-color)',
                              backgroundColor: closesGap ? 'var(--success-light)' : 'var(--bg-subtle)',
                              color: closesGap ? 'var(--success)' : 'var(--text-main)',
                              fontWeight: closesGap ? 700 : 500,
                            }}
                          >
                            {sk}
                          </span>
                        );
                      })}
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      marginTop: 'auto',
                      paddingTop: '12px',
                      borderTop: '1px solid var(--border-color)',
                      flexWrap: 'wrap',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {program.certificateIncluded && (
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Award size={14} style={{ color: 'var(--warning)' }} /> Certificate Track
                          </span>
                        )}
                        {safeExternalUrl && (
                          <a
                            href={safeExternalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '0.78rem', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                          >
                            Syllabus <ExternalLink size={12} />
                          </a>
                        )}
                      </div>

                      {enrollment ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setActiveTab('enrolled')}
                        >
                          {enrollment.status === 'completed'
                            ? '✓ Completed (View)'
                            : `Enrolled · ${enrollment.progressPercent || 0}%`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleEnroll(program)}
                          disabled={enrollingId === program.id}
                        >
                          {enrollingId === program.id ? 'Enrolling...' : 'Enroll Now'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MY ENROLLED PROGRAMS */}
      {activeTab === 'enrolled' && (
        <div>
          {enrollments.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No learning programs enrolled yet"
              description="Enroll in curated industry training courses, certifications, or workshops to track progress and sync new competencies to your profile."
              actionText="Browse Learning Programs"
              onAction={() => setActiveTab('catalog')}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {enrollments.map((enrollment) => {
                const catalogProgram = catalogMap.get(enrollment.programId);
                const safeUrl = sanitizeSafeUrl(catalogProgram?.externalUrl || '');
                const isCompleted = enrollment.status === 'completed' || Number(enrollment.progressPercent) >= 100;
                const isUpdating = updatingEnrollmentId === enrollment.id;
                const milestones = catalogProgram?.milestones || ['Module 1', 'Module 2', 'Module 3', 'Final Assessment'];

                return (
                  <div
                    key={enrollment.id}
                    className="card"
                    style={{
                      borderLeft: isCompleted ? '4px solid var(--success)' : '4px solid var(--primary)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '14px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '6px',
                            backgroundColor: isCompleted ? 'var(--success-light)' : 'var(--primary-light)',
                            color: isCompleted ? 'var(--success)' : 'var(--primary)',
                            textTransform: 'uppercase',
                          }}>
                            {isCompleted ? 'Completed' : enrollment.status === 'in_progress' ? 'In Progress' : 'Enrolled'}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {enrollment.category} · {enrollment.provider}
                          </span>
                        </div>
                        <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)', fontWeight: 700 }}>
                          {enrollment.programTitle}
                        </h3>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{
                          fontSize: '1.5rem',
                          fontWeight: 800,
                          color: isCompleted ? 'var(--success)' : 'var(--primary)',
                          fontFamily: 'var(--font-heading)',
                          fontVariantNumeric: 'tabular-nums',
                        }}>
                          {enrollment.progressPercent || 0}%
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Completion</div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div style={{ height: '8px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden', marginBottom: '14px' }}>
                      <div style={{
                        height: '100%',
                        width: `${enrollment.progressPercent || 0}%`,
                        backgroundColor: isCompleted ? 'var(--success)' : 'var(--primary)',
                        transition: 'width 0.3s ease',
                      }} />
                    </div>

                    {/* Milestones */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
                      {milestones.map((m, idx) => {
                        const threshold = Math.round(((idx + 1) / milestones.length) * 100);
                        const reached = (enrollment.progressPercent || 0) >= threshold;
                        return (
                          <span
                            key={m}
                            style={{
                              fontSize: '0.76rem',
                              padding: '4px 10px',
                              borderRadius: '6px',
                              border: reached ? '1px solid var(--success-glow)' : '1px solid var(--border-color)',
                              backgroundColor: reached ? 'var(--success-light)' : 'var(--bg-subtle)',
                              color: reached ? 'var(--success)' : 'var(--text-muted)',
                              fontWeight: reached ? 600 : 400,
                            }}
                          >
                            {reached ? '✓ ' : ''}{m}
                          </span>
                        );
                      })}
                    </div>

                    {/* Controls */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginRight: '4px' }}>Set Progress:</span>
                        {[25, 50, 75].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            className={`btn btn-sm ${Number(enrollment.progressPercent) === pct ? 'btn-primary' : 'btn-secondary'}`}
                            disabled={isUpdating}
                            onClick={() => handleProgressUpdate(enrollment, pct, false)}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {pct}%
                          </button>
                        ))}
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isUpdating}
                          onClick={() => handleProgressUpdate(enrollment, 100, true)}
                        >
                          <CheckCircle2 size={14} /> {isCompleted ? 'Re-sync Skills (100%)' : 'Complete & Sync Skills'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                          >
                            Course Resource <ExternalLink size={13} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={isUpdating}
                          onClick={() => setUnenrollTarget(enrollment)}
                        >
                          <Trash2 size={14} /> Unenroll
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Unenroll Confirmation Modal */}
      {unenrollTarget && (
        <Modal
          isOpen={Boolean(unenrollTarget)}
          onClose={() => !unenrolling && setUnenrollTarget(null)}
          title="Remove Learning Enrollment"
          maxWidth="460px"
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setUnenrollTarget(null)}
                disabled={unenrolling}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmUnenroll}
                disabled={unenrolling}
              >
                {unenrolling ? 'Removing...' : 'Confirm Unenroll'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Remove <strong style={{ color: 'var(--text-main)' }}>{unenrollTarget.programTitle}</strong> from your enrolled learning programs? Skills already synced to your Skill Profile will remain intact.
          </p>
        </Modal>
      )}
    </div>
  );
}
