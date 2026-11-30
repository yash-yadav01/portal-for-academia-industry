import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getFacultyApplicationsByAcademician } from '../../services/firestoreService';
import { FACULTY_APPLICATION_STATUS_LABELS } from '../../constants';
import { FileCheck, ShieldCheck, AlertCircle, BookOpen } from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AcademicianApplications() {
  const { currentUser } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!currentUser?.uid) return;
      setLoading(true);
      try {
        const list = await getFacultyApplicationsByAcademician(currentUser.uid);
        if (active) setApplications(list || []);
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load applications.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [currentUser?.uid]);

  if (loading) {
    return <LoadingSpinner text="Loading Faculty Applications & FDP Credentials..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div
        className="card"
        style={{
          padding: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <FileCheck size={20} style={{ color: 'var(--warning)' }} />
            <h1 style={{ fontSize: '1.55rem', margin: 0, color: 'var(--text-main)' }}>
              My Faculty Applications &amp; FDP Credentials
            </h1>
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Track host partner review progress, feedback, and verifiable FDP completion IDs.
          </div>
        </div>
        <Link to="/academician/programs" className="btn btn-primary btn-sm">
          <BookOpen size={15} /> Browse More Programs
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.86rem',
          }}
        >
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {applications.length === 0 ? (
        <div className="card" style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          You have not applied to any Faculty Development Programs, residencies, or research calls yet.
        </div>
      ) : (
        <div className="card" style={{ padding: '0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 18px' }}>Program</th>
                <th style={{ padding: '14px 18px' }}>Host Partner</th>
                <th style={{ padding: '14px 18px' }}>Stage</th>
                <th style={{ padding: '14px 18px' }}>Host Remarks</th>
                <th style={{ padding: '14px 18px', textAlign: 'right' }}>Credential</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((app) => (
                <tr key={app.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '14px 18px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{app.programTitle}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{app.programCategory}</div>
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-secondary)' }}>{app.companyName}</td>
                  <td style={{ padding: '14px 18px', fontWeight: 600, color: app.status === 'completed' ? 'var(--success)' : app.status === 'declined' ? 'var(--danger)' : 'var(--warning)' }}>
                    {FACULTY_APPLICATION_STATUS_LABELS[app.status] || app.status}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-secondary)', maxWidth: '300px' }}>
                    {app.mentorFeedback || 'Awaiting host mentor remarks'}
                  </td>
                  <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                    {app.certificateId ? (
                      <Link
                        to={`/verify?id=${encodeURIComponent(app.certificateId)}`}
                        className="btn btn-secondary btn-sm"
                      >
                        <ShieldCheck size={14} /> {app.certificateId}
                      </Link>
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
