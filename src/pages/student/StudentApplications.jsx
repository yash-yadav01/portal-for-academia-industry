import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getStudentApplications,
  getOpportunities,
  getStudentInternshipLogs,
  createInternshipLog,
} from '../../services/firestoreService';
import { INTERNSHIP_LOG_STATUS, INTERNSHIP_LOG_STATUS_LABELS } from '../../constants';
import { isValidSafeUrl, sanitizeSafeUrl } from '../../utils/urlValidation';
import ApplicationStatusBadge from '../../components/ApplicationStatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import {
  FileCheck,
  ArrowRight,
  Building,
  Calendar,
  AlertCircle,
  ClipboardList,
  Plus,
  ExternalLink,
  Award,
  CheckCircle2,
  Clock,
  Printer,
  Star,
  ShieldCheck,
} from 'lucide-react';

const STATUS_STEPS = ['applied', 'under_review', 'shortlisted', 'interview', 'selected'];

export default function StudentApplications() {
  const { currentUser } = useAuth();
  const [applications, setApplications] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [internshipLogs, setInternshipLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Active log composer state keyed by applicationId
  const [openComposerAppId, setOpenComposerAppId] = useState(null);
  const [logForm, setLogForm] = useState({
    weekNumber: '1',
    milestoneTitle: '',
    summary: '',
    hoursLogged: '20',
    deliverableUrl: '',
  });
  const [submittingLog, setSubmittingLog] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const [apps, opps, logs] = await Promise.all([
          getStudentApplications(currentUser.uid),
          getOpportunities(),
          getStudentInternshipLogs(currentUser.uid),
        ]);
        setApplications(apps || []);
        setOpportunities(opps || []);
        setInternshipLogs(logs || []);
      } catch (err) {
        console.error('Error loading applications:', err);
        setError('Could not load application history. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const openLogComposer = (app, existingLogs) => {
    const nextWeek = existingLogs.length > 0
      ? Math.max(...existingLogs.map(l => Number(l.weekNumber || 0))) + 1
      : 1;
    setError('');
    setNotice('');
    setLogForm({
      weekNumber: String(nextWeek),
      milestoneTitle: '',
      summary: '',
      hoursLogged: '20',
      deliverableUrl: '',
    });
    setOpenComposerAppId(app.id);
  };

  const handleCreateLog = async (e, app) => {
    e.preventDefault();
    if (!currentUser) return;
    setError('');
    setNotice('');

    if (!isValidSafeUrl(logForm.deliverableUrl)) {
      setError('Deliverable URL must start with http:// or https://.');
      return;
    }

    setSubmittingLog(true);
    try {
      const created = await createInternshipLog({
        applicationId: app.id,
        studentId: currentUser.uid,
        recruiterId: app.recruiterId,
        opportunityId: app.opportunityId,
        weekNumber: Number(logForm.weekNumber),
        milestoneTitle: logForm.milestoneTitle,
        summary: logForm.summary,
        hoursLogged: Number(logForm.hoursLogged || 0),
        deliverableUrl: logForm.deliverableUrl,
      });
      setInternshipLogs(prev => [created, ...prev]);
      setOpenComposerAppId(null);
      setNotice('Progress milestone submitted for mentor review.');
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      console.error('Error submitting progress log:', err);
      setError(err?.message || 'Failed to submit weekly progress log.');
    } finally {
      setSubmittingLog(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading tracked applications..." />;

  const getStepProgress = (status) => {
    if (status === 'rejected') return -1;
    const idx = STATUS_STEPS.indexOf(status);
    return idx >= 0 ? idx : 0;
  };

  const getLogStatusStyle = (status) => {
    if (status === INTERNSHIP_LOG_STATUS.APPROVED) {
      return { color: 'var(--success)', bg: 'var(--success-light)', border: 'var(--success-glow)' };
    }
    if (status === INTERNSHIP_LOG_STATUS.REVISION_REQUESTED) {
      return { color: 'var(--warning)', bg: 'var(--warning-light)', border: 'var(--warning-glow)' };
    }
    return { color: 'var(--primary)', bg: 'var(--primary-light)', border: 'var(--border-color)' };
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem' }}>Applications & Engagement Lifecycle</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Track recruiter review stages, log weekly internship or live project milestones, and access verified completion certificates.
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

      {applications.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title="No applications tracked"
          description="You haven't applied to any internships, apprenticeships, live projects, or placement postings yet."
          action={
            <Link to="/student/opportunities" className="btn btn-primary">
              Browse Open Opportunities <ArrowRight size={16} />
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {applications.map(app => {
            const opp = opportunities.find(o => o.id === app.opportunityId) || {};
            const stepIndex = getStepProgress(app.status);
            const appLogs = internshipLogs.filter(
              l => l.applicationId === app.id || (l.opportunityId === app.opportunityId && l.studentId === app.studentId)
            );
            const totalHours = appLogs.reduce((sum, l) => sum + Number(l.hoursLogged || 0), 0);
            const approvedLogs = appLogs.filter(l => l.status === INTERNSHIP_LOG_STATUS.APPROVED).length;
            const completion = app.completionRecord?.status === 'completed' ? app.completionRecord : null;

            return (
              <div key={app.id} className="card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '2px 8px', borderRadius: '4px' }}>
                      {opp.type || 'Opportunity'}
                    </span>
                    <h3 style={{ fontSize: '1.15rem', marginTop: '4px' }}>{opp.title || 'Position'}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.85rem', flexWrap: 'wrap' }}>
                      <Building size={14} />
                      <span>{opp.companyName || 'Company'}</span>
                      <span>•</span>
                      <span>{opp.location || 'Location'}</span>
                      {opp.mentorName && (
                        <>
                          <span>•</span>
                          <span>Mentor: {opp.mentorName}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ marginBottom: '6px', display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' }}>
                      <ApplicationStatusBadge status={app.status} />
                      {completion && (
                        <span style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: 'var(--success)',
                          backgroundColor: 'var(--success-light)',
                          border: '1px solid var(--success-glow)',
                          padding: '3px 9px',
                          borderRadius: '6px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}>
                          <Award size={13} /> Completed & Verified
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end' }}>
                      <Calendar size={12} /> Applied on {new Date(app.appliedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                {/* Progress Timeline */}
                {app.status === 'rejected' ? (
                  <div style={{ padding: '10px 14px', backgroundColor: 'var(--danger-light)', borderRadius: 'var(--border-radius)', color: 'var(--danger)', fontSize: '0.825rem' }}>
                    Application status updated: Not selected for this opening. Review skill recommendations on similar roles and try again.
                  </div>
                ) : (
                  <div style={{ marginTop: '12px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                    <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', minWidth: '360px', position: 'relative' }}>
                        {STATUS_STEPS.map((step, idx) => {
                          const isDone = idx <= stepIndex;
                          const isCurrent = idx === stepIndex;
                          return (
                            <div key={step} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, position: 'relative' }}>
                              <div style={{
                                width: '24px',
                                height: '24px',
                                borderRadius: '50%',
                                backgroundColor: isDone ? 'var(--primary)' : 'var(--bg-subtle)',
                                color: isDone ? 'var(--btn-primary-text)' : 'var(--text-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                marginBottom: '6px',
                                border: isCurrent ? '3px solid var(--border-glow)' : 'none',
                                zIndex: 2,
                              }}>
                                {isDone ? '✓' : idx + 1}
                              </div>
                              <span style={{
                                fontSize: '0.72rem',
                                fontWeight: isCurrent ? 700 : 500,
                                color: isCurrent ? 'var(--primary)' : isDone ? 'var(--text-main)' : 'var(--text-muted)',
                                textAlign: 'center',
                                textTransform: 'capitalize',
                                whiteSpace: 'nowrap'
                              }}>
                                {step.replace('_', ' ')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Phase 4: Active Engagement Lifecycle & Completion Record for Selected Students */}
                {app.status === 'selected' && (
                  <div style={{ marginTop: '18px', paddingTop: '18px', borderTop: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                      <div>
                        <h4 style={{ fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)' }}>
                          <ClipboardList size={16} style={{ color: 'var(--purple)' }} />
                          Engagement Progress Logs & Milestones
                        </h4>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                          {appLogs.length} milestone(s) submitted · {approvedLogs} mentor-approved · {totalHours} hrs logged
                        </p>
                      </div>

                      {!completion && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => openComposerAppId === app.id ? setOpenComposerAppId(null) : openLogComposer(app, appLogs)}
                        >
                          <Plus size={14} /> {openComposerAppId === app.id ? 'Close Form' : 'Log Weekly Progress'}
                        </button>
                      )}
                    </div>

                    {/* Verified Completion Record */}
                    {completion && (
                      <div style={{
                        padding: '16px',
                        borderRadius: 'var(--border-radius)',
                        backgroundColor: 'var(--success-light)',
                        border: '1px solid var(--success-glow)',
                        marginBottom: '16px',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                          <div>
                            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Award size={15} /> Verified Completion Record
                            </div>
                            <h4 style={{ fontSize: '1.05rem', color: 'var(--text-main)', marginTop: '4px' }}>
                              {opp.title || 'Engagement'} — {completion.finalGrade}
                            </h4>
                            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '6px', lineHeight: 1.5 }}>
                              {completion.mentorRemarks}
                            </p>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '8px', fontVariantNumeric: 'tabular-nums' }}>
                              Certificate ID: <strong>{completion.certificateId}</strong> · Verified Hours: <strong>{completion.totalHours} hrs</strong> · Completed {new Date(completion.completedAt).toLocaleDateString()}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <Link
                              to={`/verify?id=${encodeURIComponent(completion.certificateId)}`}
                              className="btn btn-primary btn-sm"
                            >
                              <ShieldCheck size={14} /> Verify Credential
                            </Link>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => typeof window !== 'undefined' && window.print && window.print()}
                            >
                              <Printer size={14} /> Print Record
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Progress Log Submission Form */}
                    {openComposerAppId === app.id && (
                      <form
                        onSubmit={(e) => handleCreateLog(e, app)}
                        style={{
                          padding: '16px',
                          borderRadius: 'var(--border-radius)',
                          backgroundColor: 'var(--bg-subtle)',
                          border: '1px solid var(--border-color)',
                          marginBottom: '16px',
                        }}
                      >
                        <div className="grid-2" style={{ marginBottom: '10px' }}>
                          <div className="form-group" style={{ marginBottom: '8px' }}>
                            <label className="form-label">Week / Sprint #</label>
                            <input
                              type="number"
                              min="1"
                              max="104"
                              className="form-input"
                              value={logForm.weekNumber}
                              onChange={(e) => setLogForm(prev => ({ ...prev, weekNumber: e.target.value }))}
                              required
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: '8px' }}>
                            <label className="form-label">Hours Logged</label>
                            <input
                              type="number"
                              min="0"
                              max="168"
                              className="form-input"
                              value={logForm.hoursLogged}
                              onChange={(e) => setLogForm(prev => ({ ...prev, hoursLogged: e.target.value }))}
                              required
                            />
                          </div>
                        </div>

                        <div className="form-group" style={{ marginBottom: '10px' }}>
                          <label className="form-label">Milestone Title *</label>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="e.g. Week 2: REST API Testing & Telemetry Dashboard"
                            value={logForm.milestoneTitle}
                            onChange={(e) => setLogForm(prev => ({ ...prev, milestoneTitle: e.target.value }))}
                            required
                          />
                        </div>

                        <div className="form-group" style={{ marginBottom: '10px' }}>
                          <label className="form-label">Work Summary & Outcomes *</label>
                          <textarea
                            rows={3}
                            className="form-textarea"
                            placeholder="Describe tasks completed, technical blockers resolved, and deliverables produced..."
                            value={logForm.summary}
                            onChange={(e) => setLogForm(prev => ({ ...prev, summary: e.target.value }))}
                            required
                          />
                        </div>

                        <div className="form-group" style={{ marginBottom: '12px' }}>
                          <label className="form-label">Deliverable / PR / Demo URL (Optional)</label>
                          <input
                            type="url"
                            className="form-input"
                            placeholder="https://github.com/..."
                            value={logForm.deliverableUrl}
                            onChange={(e) => setLogForm(prev => ({ ...prev, deliverableUrl: e.target.value }))}
                          />
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpenComposerAppId(null)}>
                            Cancel
                          </button>
                          <button type="submit" className="btn btn-primary btn-sm" disabled={submittingLog}>
                            {submittingLog ? 'Submitting...' : 'Submit Milestone Log'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Submitted Logs List */}
                    {appLogs.length === 0 ? (
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '12px', backgroundColor: 'var(--bg-subtle)', borderRadius: 'var(--border-radius)' }}>
                        No weekly progress logs submitted yet. Log your first sprint milestone to keep your industry mentor and placement cell updated.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {appLogs.map(log => {
                          const statusStyle = getLogStatusStyle(log.status);
                          const safeLink = sanitizeSafeUrl(log.deliverableUrl);
                          return (
                            <div
                              key={log.id}
                              style={{
                                padding: '12px 14px',
                                borderRadius: 'var(--border-radius)',
                                border: '1px solid var(--border-color)',
                                backgroundColor: 'var(--bg-subtle)',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                  Week {log.weekNumber}: {log.milestoneTitle}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                                    <Clock size={12} /> {log.hoursLogged || 0} hrs
                                  </span>
                                  <span style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: statusStyle.color,
                                    backgroundColor: statusStyle.bg,
                                    border: `1px solid ${statusStyle.border}`,
                                    padding: '2px 8px',
                                    borderRadius: '6px',
                                  }}>
                                    {INTERNSHIP_LOG_STATUS_LABELS[log.status] || log.status}
                                  </span>
                                </div>
                              </div>

                              <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: safeLink || log.mentorFeedback ? '8px' : 0 }}>
                                {log.summary}
                              </p>

                              {safeLink && (
                                <a
                                  href={safeLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: log.mentorFeedback ? '8px' : 0 }}
                                >
                                  <ExternalLink size={13} /> View Deliverable Link
                                </a>
                              )}

                              {log.mentorFeedback && (
                                <div style={{
                                  marginTop: '6px',
                                  padding: '8px 10px',
                                  borderRadius: '6px',
                                  backgroundColor: 'var(--bg-card)',
                                  border: '1px solid var(--border-color)',
                                  fontSize: '0.8rem',
                                  color: 'var(--text-main)',
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                                    <strong style={{ color: 'var(--purple)' }}>Mentor Review Feedback</strong>
                                    {log.mentorRating && (
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--warning)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                        <Star size={12} /> {log.mentorRating}/5
                                      </span>
                                    )}
                                  </div>
                                  <span style={{ color: 'var(--text-secondary)' }}>{log.mentorFeedback}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

