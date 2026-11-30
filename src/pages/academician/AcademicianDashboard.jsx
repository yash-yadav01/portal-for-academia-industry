import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAcademicianProfile,
  getIndustryPrograms,
  getFacultyApplicationsByAcademician,
  getCollaborations,
} from '../../services/firestoreService';
import { FACULTY_APPLICATION_STATUS_LABELS } from '../../constants';
import {
  BookOpen,
  ShieldCheck,
  Clock,
  Award,
  ArrowRight,
  Building2,
  Handshake,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AcademicianDashboard() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [applications, setApplications] = useState([]);
  const [collaborations, setCollaborations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!currentUser?.uid) return;
    setLoading(true);
    setError('');
    try {
      const [prof, progs, apps, collabs] = await Promise.all([
        getAcademicianProfile(currentUser.uid),
        getIndustryPrograms({ audience: 'academician' }),
        getFacultyApplicationsByAcademician(currentUser.uid),
        getCollaborations(),
      ]);
      setProfile(prof);
      setPrograms(progs || []);
      setApplications(apps || []);
      setCollaborations(
        (collabs || []).filter((c) => c.status === 'active' || c.status === 'scheduled')
      );
    } catch (err) {
      setError(err?.message || 'Unable to load academician workspace.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingSpinner text="Loading Faculty & Research Command Center..." />;
  }

  const verificationStatus = profile?.verificationStatus || 'pending';
  const completedCount = applications.filter((a) => a.status === 'completed').length;
  const activeCount = applications.filter((a) => ['applied', 'shortlisted', 'accepted'].includes(a.status)).length;
  const appliedIds = new Set(applications.map((a) => a.programId));
  const recommendedPrograms = programs
    .filter((p) => !appliedIds.has(p.id))
    .slice(0, 3);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--warning)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '6px' }}>
            Academician &amp; Faculty Portal
          </div>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '6px', color: 'var(--text-main)' }}>
            Welcome, {profile?.name || currentUser?.name || 'Faculty Member'}
          </h1>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span>{profile?.designation || 'Faculty Member'}</span>
            <span>·</span>
            <span>{profile?.department || 'Academic Department'}</span>
            <span>·</span>
            <span>{profile?.institutionName || 'Academic Institution'}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor:
                verificationStatus === 'verified'
                  ? 'var(--success-light)'
                  : verificationStatus === 'needs_review'
                    ? 'var(--danger-light)'
                    : 'rgba(245, 158, 11, 0.14)',
              color:
                verificationStatus === 'verified'
                  ? 'var(--success)'
                  : verificationStatus === 'needs_review'
                    ? 'var(--danger)'
                    : 'var(--warning)',
              border: '1px solid var(--border-color)',
            }}
          >
            {verificationStatus === 'verified' ? <CheckCircle2 size={15} /> : <Clock size={15} />}
            <span>
              {verificationStatus === 'verified'
                ? 'Institute Admin Verified'
                : verificationStatus === 'needs_review'
                  ? 'Profile Revision Requested'
                  : 'Pending Admin Verification'}
            </span>
          </div>

          <Link to="/academician/programs" className="btn btn-primary btn-sm">
            Explore Industry Tracks <ArrowRight size={15} />
          </Link>
        </div>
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

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px' }}>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
            <span>OPEN FACULTY TRACKS</span>
            <BookOpen size={17} style={{ color: 'var(--warning)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {programs.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            FDPs, residencies &amp; joint research
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
            <span>ACTIVE APPLICATIONS</span>
            <Clock size={17} style={{ color: 'var(--primary)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {activeCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            In review or active cohort
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
            <span>FDP CREDENTIALS EARNED</span>
            <Award size={17} style={{ color: 'var(--success)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {completedCount}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Verified in portal registry
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>
            <span>CAMPUS COLLABORATIONS</span>
            <Handshake size={17} style={{ color: 'var(--purple)' }} />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {collaborations.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Active MoUs &amp; workshops
          </div>
        </div>
      </div>

      {/* Main Two-Column Content */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: '20px' }}>
        {/* Open Industry Opportunities for Academicians */}
        <div className="card" style={{ padding: '22px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px' }}>
            <div>
              <h2 style={{ fontSize: '1.15rem', color: 'var(--text-main)', marginBottom: '2px' }}>
                Recommended Industry Opportunities
              </h2>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Faculty internships, AICTE-aligned FDPs &amp; sponsored research
              </div>
            </div>
            <Link to="/academician/programs" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
              View all →
            </Link>
          </div>

          {recommendedPrograms.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              You have explored all active faculty tracks. Check back for new industry calls or review your submitted applications.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', divideY: '1px solid var(--border-color)' }}>
              {recommendedPrograms.map((prog, index) => (
                <div
                  key={prog.id}
                  style={{
                    padding: '14px 0',
                    borderTop: index > 0 ? '1px solid var(--border-color)' : 'none',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: 'var(--warning)', fontWeight: 600, marginBottom: '4px' }}>
                    {prog.category} · {prog.companyName}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-main)', marginBottom: '4px' }}>
                    {prog.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {prog.duration} · {prog.mode} · {prog.seats || 20} seats
                  </div>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '0 0 10px' }}>
                    {prog.description}
                  </p>
                  <Link to="/academician/programs" className="btn btn-secondary btn-sm">
                    Inspect &amp; Apply
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Faculty Applications & Campus Collaborations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: 0 }}>
                Recent Faculty Applications
              </h2>
              <Link to="/academician/applications" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
                Manage →
              </Link>
            </div>

            {applications.length === 0 ? (
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', padding: '12px 0' }}>
                No faculty applications submitted yet. Browse open FDPs, residencies, and research grants to get started.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {applications.slice(0, 4).map((app, index) => (
                  <div
                    key={app.id}
                    style={{
                      paddingTop: index > 0 ? '12px' : 0,
                      borderTop: index > 0 ? '1px solid var(--border-color)' : 'none',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                        {app.programTitle}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {app.companyName} · {FACULTY_APPLICATION_STATUS_LABELS[app.status] || app.status}
                      </div>
                    </div>
                    {app.certificateId && (
                      <Link
                        to={`/verify?id=${encodeURIComponent(app.certificateId)}`}
                        className="btn btn-secondary btn-sm"
                        style={{ flexShrink: 0 }}
                      >
                        <ShieldCheck size={14} /> Verify ID
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <Building2 size={18} style={{ color: 'var(--success)' }} />
              <h2 style={{ fontSize: '1.1rem', color: 'var(--text-main)', margin: 0 }}>
                Active Institutional MoUs &amp; Interventions
              </h2>
            </div>

            {collaborations.length === 0 ? (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No active institutional MoUs scheduled right now.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {collaborations.slice(0, 3).map((collab, idx) => (
                  <div
                    key={collab.id}
                    style={{
                      paddingTop: idx > 0 ? '10px' : 0,
                      borderTop: idx > 0 ? '1px solid var(--border-color)' : 'none',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-main)' }}>
                      {collab.title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {collab.type} · {collab.partnerName || 'Industry Partner'}
                      {collab.scheduledDate ? ` · ${collab.scheduledDate}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
