import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getStudentApplications, getOpportunities } from '../../services/firestoreService';
import ApplicationStatusBadge from '../../components/ApplicationStatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import { FileCheck, ArrowRight, Building, Calendar, AlertCircle } from 'lucide-react';

const STATUS_STEPS = ['applied', 'under_review', 'shortlisted', 'interview', 'selected'];

export default function StudentApplications() {
  const { currentUser } = useAuth();
  const [applications, setApplications] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const [apps, opps] = await Promise.all([
          getStudentApplications(currentUser.uid),
          getOpportunities(),
        ]);
        setApplications(apps);
        setOpportunities(opps);
      } catch (err) {
        console.error('Error loading applications:', err);
        setError('Could not load application history. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  if (loading) return <LoadingSpinner text="Loading tracked applications..." />;

  const getStepProgress = (status) => {
    if (status === 'rejected') return -1;
    const idx = STATUS_STEPS.indexOf(status);
    return idx >= 0 ? idx : 0;
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem' }}>My Applications Tracking</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Monitor your application lifecycle across recruiter review, shortlisting, interviews, and final selection.
        </p>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {applications.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title="No applications tracked"
          description="You haven't applied to any internships or placement postings yet."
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

            return (
              <div key={app.id} className="card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)', backgroundColor: 'var(--primary-light)', padding: '2px 8px', borderRadius: '4px' }}>
                      {opp.type || 'Opportunity'}
                    </span>
                    <h3 style={{ fontSize: '1.15rem', marginTop: '4px' }}>{opp.title || 'Position'}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      <Building size={14} />
                      <span>{opp.companyName || 'Company'}</span>
                      <span>•</span>
                      <span>{opp.location || 'Location'}</span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ marginBottom: '6px' }}>
                      <ApplicationStatusBadge status={app.status} />
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={12} /> Applied on {new Date(app.appliedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                {/* Progress Timeline */}
                {app.status === 'rejected' ? (
                  <div style={{ padding: '10px 14px', backgroundColor: 'var(--danger-light)', borderRadius: 'var(--border-radius)', color: 'var(--danger)', fontSize: '0.825rem' }}>
                    Application status updated: Not selected for this opening. Don't worry—review the missing skill recommendations on similar roles and try again!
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
