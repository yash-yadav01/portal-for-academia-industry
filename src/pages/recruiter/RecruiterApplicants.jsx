import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getOpportunities,
  getRecruiterApplications,
  getAllStudents,
  getRecruiterInternshipLogs,
  updateApplicationStatus,
  reviewInternshipLog,
  completeInternshipApplication,
} from '../../services/firestoreService';
import { INTERNSHIP_LOG_STATUS, INTERNSHIP_LOG_STATUS_LABELS } from '../../constants';
import { calculateSkillMatch } from '../../utils/skillMatching';
import { sanitizeSafeUrl } from '../../utils/urlValidation';
import CandidateCard from '../../components/CandidateCard';
import Modal from '../../components/Modal';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import {
  Users,
  Sparkles,
  AlertCircle,
  ClipboardCheck,
  CheckCircle2,
  ExternalLink,
  Award,
  Clock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

export default function RecruiterApplicants() {
  const { currentUser } = useAuth();
  const location = useLocation();

  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [students, setStudents] = useState([]);
  const [internshipLogs, setInternshipLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filters
  const [selectedOppId, setSelectedOppId] = useState('all');
  const [viewMode, setViewMode] = useState('applicants'); // 'applicants' | 'talent_pool' | 'lifecycle'
  const [minMatch, setMinMatch] = useState(0);

  // Mentor review draft inputs keyed by logId
  const [reviewDrafts, setReviewDrafts] = useState({});
  const [reviewingLogId, setReviewingLogId] = useState(null);

  // Completion sign-off modal state
  const [completionTarget, setCompletionTarget] = useState(null);
  const [completionForm, setCompletionForm] = useState({
    finalGrade: 'Exceeds Expectations',
    totalHours: '0',
    mentorRemarks: '',
  });
  const [completingApp, setCompletingApp] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const [opps, apps, allStudents, logs] = await Promise.all([
          getOpportunities({ recruiterId: currentUser.uid }),
          getRecruiterApplications(currentUser.uid),
          getAllStudents(),
          getRecruiterInternshipLogs(currentUser.uid),
        ]);
        setOpportunities(opps || []);
        setApplications(apps || []);
        setStudents(allStudents || []);
        setInternshipLogs(logs || []);

        const params = new URLSearchParams(location.search);
        const queryOppId = params.get('opportunityId');
        const queryView = params.get('view');
        if (queryView && ['applicants', 'talent_pool', 'lifecycle'].includes(queryView)) {
          setViewMode(queryView);
        }
        if (queryOppId) {
          setSelectedOppId(queryOppId);
        } else if (queryView === 'lifecycle') {
          setSelectedOppId('all');
        } else if (opps?.length > 0) {
          setSelectedOppId(opps[0].id);
        }
      } catch (err) {
        console.error(err);
        setError('Could not load applicant data. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser, location.search]);

  const handleStatusChange = async (appId, newStatus) => {
    setError('');
    setNotice('');
    try {
      const updated = await updateApplicationStatus(appId, newStatus);
      if (updated) {
        setApplications(prev => prev.map(a => a.id === appId ? { ...a, status: newStatus } : a));
      }
    } catch (err) {
      console.error('Error updating status:', err);
      setError(err?.message || 'Failed to update applicant status. Please try again.');
    }
  };

  const getDraftForLog = (log) => {
    return reviewDrafts[log.id] || {
      mentorFeedback: log.mentorFeedback || '',
      mentorRating: log.mentorRating ? String(log.mentorRating) : '5',
    };
  };

  const updateDraftForLog = (logId, patch) => {
    setReviewDrafts(prev => {
      const existing = prev[logId] || {};
      return {
        ...prev,
        [logId]: { ...existing, ...patch },
      };
    });
  };

  const handleReviewLog = async (log, status) => {
    if (!currentUser) return;
    const draft = getDraftForLog(log);
    setError('');
    setNotice('');
    setReviewingLogId(log.id);
    try {
      const updated = await reviewInternshipLog(log.id, currentUser.uid, {
        status,
        mentorFeedback: draft.mentorFeedback,
        mentorRating: draft.mentorRating ? Number(draft.mentorRating) : null,
        reviewedByName: currentUser.name || '',
      });
      setInternshipLogs(prev => prev.map(l => l.id === log.id ? { ...l, ...updated } : l));
      setNotice(`Milestone "${log.milestoneTitle}" marked as ${INTERNSHIP_LOG_STATUS_LABELS[status] || status}.`);
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      console.error('Error reviewing log:', err);
      setError(err?.message || 'Failed to save milestone review.');
    } finally {
      setReviewingLogId(null);
    }
  };

  const openCompletionModal = (app, totalHours) => {
    setError('');
    setCompletionForm({
      finalGrade: 'Exceeds Expectations',
      totalHours: String(totalHours || 0),
      mentorRemarks: '',
    });
    setCompletionTarget(app);
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    if (!completionTarget || !currentUser) return;
    setError('');
    setNotice('');
    setCompletingApp(true);
    try {
      const updated = await completeInternshipApplication(completionTarget.id, currentUser.uid, {
        finalGrade: completionForm.finalGrade,
        totalHours: Number(completionForm.totalHours || 0),
        mentorRemarks: completionForm.mentorRemarks,
        completedByName: currentUser.name || '',
      });
      setApplications(prev => prev.map(a => a.id === completionTarget.id ? { ...a, ...updated } : a));
      setCompletionTarget(null);
      setNotice(`Verified completion certificate issued (${updated.completionRecord?.certificateId}).`);
      setTimeout(() => setNotice(''), 4500);
    } catch (err) {
      console.error('Error completing engagement:', err);
      setError(err?.message || 'Failed to issue completion sign-off.');
    } finally {
      setCompletingApp(false);
    }
  };

  if (loading) return <LoadingSpinner text="Analyzing candidate skill matches..." />;

  const activeOpp = opportunities.find(o => o.id === selectedOppId) || opportunities[0] || null;
  const studentMap = new Map(students.map(s => [s.uid, s]));
  const oppMap = new Map(opportunities.map(o => [o.id, o]));
  const selectedApplications = applications.filter(a => a.status === 'selected');

  // If in 'applicants' view: list candidates who applied to the selected opportunity
  let displayedCandidates = [];

  if (viewMode === 'applicants') {
    const relevantApps = selectedOppId === 'all'
      ? applications
      : applications.filter(a => a.opportunityId === selectedOppId);

    displayedCandidates = relevantApps.map(app => {
      const student = studentMap.get(app.studentId) || { uid: app.studentId, name: 'Student' };
      const opp = opportunities.find(o => o.id === app.opportunityId) || activeOpp;
      const matchResult = opp
        ? calculateSkillMatch(student.skills || [], opp.requiredSkills, opp.preferredSkills, {
            studentProfile: student,
            opportunity: opp,
          })
        : null;

      return {
        student,
        application: app,
        matchResult,
      };
    });
  } else if (viewMode === 'talent_pool') {
    if (activeOpp) {
      displayedCandidates = students.map(student => {
        const matchResult = calculateSkillMatch(
          student.skills || [],
          activeOpp.requiredSkills,
          activeOpp.preferredSkills,
          {
            studentProfile: student,
            opportunity: activeOpp,
          }
        );
        const existingApp = applications.find(a => a.studentId === student.uid && a.opportunityId === activeOpp.id);
        return {
          student,
          application: existingApp || null,
          matchResult,
        };
      });
    }
  }

  displayedCandidates = displayedCandidates
    .filter(item => {
      if (!item.matchResult) return true;
      return item.matchResult.matchPercentage >= minMatch;
    })
    .sort((a, b) => (b.matchResult?.matchPercentage || 0) - (a.matchResult?.matchPercentage || 0));

  const lifecycleApps = selectedOppId === 'all'
    ? selectedApplications
    : selectedApplications.filter(a => a.opportunityId === selectedOppId);

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users style={{ color: 'var(--purple)' }} /> Candidate Discovery & Engagement Lifecycle
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Review matched applicants, mentor active interns/apprentices through milestone logs, and issue verified completion records.
        </p>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {notice && (
        <div role="status" style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={18} /> {notice}
        </div>
      )}

      {/* Control Toolbar */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', flex: 1 }}>
            {/* View Mode Toggle */}
            <div style={{ display: 'inline-flex', flexWrap: 'wrap', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--border-radius)', padding: '2px', border: '1px solid var(--border-color)', gap: '4px' }}>
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'applicants' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ border: 'none' }}
                onClick={() => setViewMode('applicants')}
              >
                Direct Applicants ({applications.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'talent_pool' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ border: 'none' }}
                onClick={() => setViewMode('talent_pool')}
              >
                <Sparkles size={13} /> Discover Talent Pool ({students.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'lifecycle' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ border: 'none' }}
                onClick={() => setViewMode('lifecycle')}
              >
                <ClipboardCheck size={13} /> Active Engagements ({selectedApplications.length})
              </button>
            </div>

            {/* Opportunity Selector */}
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: 'min(100%, 220px)', maxWidth: '100%' }}
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
            >
              {(viewMode === 'applicants' || viewMode === 'lifecycle') && (
                <option value="all">All Opportunities</option>
              )}
              {opportunities.map(opp => (
                <option key={opp.id} value={opp.id}>
                  {opp.title} ({opp.type})
                </option>
              ))}
            </select>

            {viewMode !== 'lifecycle' && (
              <select
                className="form-select"
                style={{ width: 'auto', minWidth: 'min(100%, 150px)', maxWidth: '100%' }}
                value={minMatch}
                onChange={(e) => setMinMatch(Number(e.target.value))}
              >
                <option value="0">All Match Scores</option>
                <option value="50">50%+ Compatibility</option>
                <option value="70">70%+ High Fit</option>
                <option value="85">85%+ Optimal Match</option>
              </select>
            )}
          </div>

          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
            {viewMode === 'lifecycle' ? (
              <>Active Selected: <strong>{lifecycleApps.length}</strong></>
            ) : (
              <>Showing <strong>{displayedCandidates.length}</strong> candidates</>
            )}
          </div>
        </div>
      </div>

      {viewMode === 'lifecycle' ? (
        lifecycleApps.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No active selected engagements"
            description="When you select and hire candidates for an internship, apprenticeship, live project, or role, their weekly milestone logs and completion reviews will appear here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {lifecycleApps.map(app => {
              const student = studentMap.get(app.studentId) || { uid: app.studentId, name: 'Selected Candidate' };
              const opp = oppMap.get(app.opportunityId) || {};
              const appLogs = internshipLogs.filter(
                l => l.applicationId === app.id || (l.opportunityId === app.opportunityId && l.studentId === app.studentId)
              );
              const totalHours = appLogs.reduce((sum, l) => sum + Number(l.hoursLogged || 0), 0);
              const approvedCount = appLogs.filter(l => l.status === INTERNSHIP_LOG_STATUS.APPROVED).length;
              const completion = app.completionRecord?.status === 'completed' ? app.completionRecord : null;

              return (
                <div key={app.id} className="card" style={{ padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--purple)', backgroundColor: 'var(--purple-light)', padding: '2px 8px', borderRadius: '4px' }}>
                          {opp.type || 'Engagement'}
                        </span>
                        {completion ? (
                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--success)', backgroundColor: 'var(--success-light)', padding: '2px 8px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Award size={12} /> Completed • {completion.certificateId}
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '2px 8px', borderRadius: '4px' }}>
                            Active Engagement
                          </span>
                        )}
                      </div>
                      <h3 style={{ fontSize: '1.15rem' }}>{student.name || 'Candidate'} — {opp.title || 'Role'}</h3>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {student.branch || 'Engineering'} ({student.graduationYear || '2025'}) · {appLogs.length} milestone(s) · {approvedCount} approved · {totalHours} total hrs
                      </p>
                    </div>

                    {completion ? (
                      <Link
                        to={`/verify?id=${encodeURIComponent(completion.certificateId)}`}
                        className="btn btn-secondary btn-sm"
                      >
                        <ShieldCheck size={14} /> Verify Credential
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openCompletionModal(app, totalHours)}
                      >
                        <Award size={14} /> Issue Completion Sign-Off
                      </button>
                    )}
                  </div>

                  {completion && (
                    <div style={{ padding: '12px 14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--success-light)', border: '1px solid var(--success-glow)', marginBottom: '14px', fontSize: '0.84rem' }}>
                      <strong style={{ color: 'var(--success)' }}>Verified Completion ({completion.finalGrade})</strong> — {completion.mentorRemarks} ({completion.totalHours} verified hrs)
                    </div>
                  )}

                  {appLogs.length === 0 ? (
                    <div style={{ padding: '12px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                      Candidate has not submitted weekly progress logs yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {appLogs.map(log => {
                        const draft = getDraftForLog(log);
                        const safeLink = sanitizeSafeUrl(log.deliverableUrl);
                        const isBusy = reviewingLogId === log.id;
                        return (
                          <div key={log.id} style={{ padding: '14px', borderRadius: 'var(--border-radius)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                              <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)' }}>
                                Week {log.weekNumber}: {log.milestoneTitle}
                              </strong>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
                                <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Clock size={12} /> {log.hoursLogged || 0} hrs
                                </span>
                                <span style={{
                                  fontWeight: 700,
                                  color: log.status === INTERNSHIP_LOG_STATUS.APPROVED ? 'var(--success)' : log.status === INTERNSHIP_LOG_STATUS.REVISION_REQUESTED ? 'var(--warning)' : 'var(--primary)',
                                }}>
                                  {INTERNSHIP_LOG_STATUS_LABELS[log.status] || log.status}
                                </span>
                              </div>
                            </div>

                            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '8px' }}>
                              {log.summary}
                            </p>

                            {safeLink && (
                              <div style={{ marginBottom: '10px' }}>
                                <a href={safeLink} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <ExternalLink size={13} /> Inspect Deliverable
                                </a>
                              </div>
                            )}

                            {/* Mentor Review Controls */}
                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                              <input
                                type="text"
                                className="form-input"
                                style={{ flex: 2, minWidth: '200px', fontSize: '0.82rem' }}
                                placeholder="Write mentor feedback or revision notes..."
                                value={draft.mentorFeedback}
                                onChange={(e) => updateDraftForLog(log.id, { mentorFeedback: e.target.value })}
                              />
                              <select
                                className="form-select"
                                aria-label="Mentor rating"
                                style={{ width: 'auto', minWidth: '110px', fontSize: '0.82rem' }}
                                value={draft.mentorRating}
                                onChange={(e) => updateDraftForLog(log.id, { mentorRating: e.target.value })}
                              >
                                <option value="5">5 / 5 Stars</option>
                                <option value="4">4 / 5 Stars</option>
                                <option value="3">3 / 5 Stars</option>
                                <option value="2">2 / 5 Stars</option>
                                <option value="1">1 / 5 Stars</option>
                              </select>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleReviewLog(log, INTERNSHIP_LOG_STATUS.APPROVED)}
                              >
                                <CheckCircle2 size={14} /> {isBusy ? 'Saving...' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleReviewLog(log, INTERNSHIP_LOG_STATUS.REVISION_REQUESTED)}
                              >
                                <RotateCcw size={14} /> Request Revision
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : displayedCandidates.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No candidates found"
          description={
            viewMode === 'applicants'
              ? 'No applications submitted for this role yet. Try switching to "Discover Talent Pool" to find qualified students proactively!'
              : 'No students match the minimum compatibility threshold for this vacancy.'
          }
        />
      ) : (
        <div className="grid-2">
          {displayedCandidates.map(({ student, application, matchResult }) => (
            <CandidateCard
              key={`${student.uid}_${application?.id || 'pool'}`}
              student={student}
              application={application}
              matchResult={matchResult}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}

      {/* Completion Sign-off Modal */}
      {completionTarget && (
        <Modal
          isOpen={Boolean(completionTarget)}
          onClose={() => !completingApp && setCompletionTarget(null)}
          title="Issue Verified Completion Record"
          maxWidth="520px"
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCompletionTarget(null)}
                disabled={completingApp}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="completion-signoff-form"
                className="btn btn-primary"
                disabled={completingApp}
              >
                {completingApp ? 'Issuing Record...' : 'Confirm & Issue Certificate'}
              </button>
            </>
          }
        >
          <form id="completion-signoff-form" onSubmit={handleCompleteSubmit}>
            <div className="form-group">
              <label className="form-label">Final Performance Evaluation</label>
              <select
                className="form-select"
                value={completionForm.finalGrade}
                onChange={(e) => setCompletionForm(prev => ({ ...prev, finalGrade: e.target.value }))}
              >
                <option value="Outstanding">Outstanding</option>
                <option value="Exceeds Expectations">Exceeds Expectations</option>
                <option value="Meets Expectations">Meets Expectations</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Total Verified Hours</label>
              <input
                type="number"
                min="0"
                className="form-input"
                value={completionForm.totalHours}
                onChange={(e) => setCompletionForm(prev => ({ ...prev, totalHours: e.target.value }))}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Final Mentor Remarks *</label>
              <textarea
                rows={4}
                className="form-textarea"
                placeholder="Summarize project deliverables, technical growth, and overall completion sign-off..."
                value={completionForm.mentorRemarks}
                onChange={(e) => setCompletionForm(prev => ({ ...prev, mentorRemarks: e.target.value }))}
                required
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

