import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getStudentProfile,
  getOpportunities,
  getStudentApplications,
  getSavedOpportunities,
  toggleSaveOpportunity,
} from '../../services/firestoreService';
import { calculateSkillMatch } from '../../utils/skillMatching';
import OpportunityCard from '../../components/OpportunityCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import SkillConstellation from '../../components/SkillConstellation';
import TiltCard from '../../components/TiltCard';
import {
  Briefcase,
  Sparkles,
  FileCheck,
  Bookmark,
  TrendingUp,
  ArrowRight,
  Zap,
  Radio,
  AlertCircle,
  ClipboardCheck,
  FolderKanban,
  GraduationCap,
} from 'lucide-react';

export default function StudentDashboard() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const [profData, opps, apps, savedOpps] = await Promise.all([
          getStudentProfile(currentUser.uid),
          getOpportunities(),
          getStudentApplications(currentUser.uid),
          getSavedOpportunities(currentUser.uid),
        ]);
        setProfile(profData);
        setOpportunities(opps);
        setApplications(apps);
        setSaved(savedOpps);
      } catch (err) {
        console.error('Error loading student dashboard:', err);
        setError('Could not load dashboard data. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const handleToggleSave = async (oppId) => {
    if (!currentUser) return;
    try {
      const isSavedNow = await toggleSaveOpportunity(currentUser.uid, oppId);
      if (isSavedNow) {
        setSaved(prev => [...prev, { studentId: currentUser.uid, opportunityId: oppId }]);
      } else {
        setSaved(prev => prev.filter(s => s.opportunityId !== oppId));
      }
    } catch (err) {
      console.error('Error toggling bookmark:', err);
      setError('Failed to update saved opportunity bookmark.');
    }
  };

  if (loading) return <LoadingSpinner text="Connecting to personal career telemetry..." />;

  const studentSkills = profile?.skills || [];
  const oppMap = new Map(opportunities.map(o => [o.id, o]));

  // Match ranking algorithm
  const opportunitiesWithMatch = opportunities.map(opp => ({
    ...opp,
    match: calculateSkillMatch(studentSkills, opp.requiredSkills, opp.preferredSkills, {
      studentProfile: profile,
      opportunity: opp,
    }),
  })).sort((a, b) => b.match.matchPercentage - a.match.matchPercentage);

  const topMatches = opportunitiesWithMatch.slice(0, 4);
  const highMatchCount = opportunitiesWithMatch.filter(o => o.match.matchPercentage >= 70).length;

  // Compute average readiness score across postings
  const avgReadiness = opportunitiesWithMatch.length > 0
    ? Math.round(opportunitiesWithMatch.slice(0, 5).reduce((acc, curr) => acc + curr.match.matchPercentage, 0) / Math.min(5, opportunitiesWithMatch.length))
    : 0;

  return (
    <div style={{ position: 'relative' }}>
      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}
      {/* Career Cockpit Telemetry Welcome Banner */}
      <TiltCard maxTilt={4} scale={1.006} glare={true} style={{ marginBottom: '28px' }}>
        <div className="card" style={{
          padding: '28px',
          background: 'linear-gradient(135deg, var(--bg-glass-elevated) 0%, var(--bg-card) 100%)',
          border: '1px solid var(--border-glow)',
          boxShadow: 'var(--shadow-lg)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
            <div style={{ flex: '1', minWidth: '280px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                <Radio size={14} style={{ animation: 'beaconPulse 1.8s infinite' }} /> Career Cockpit Live
              </div>
              <h2 style={{ fontSize: '1.75rem', color: 'var(--text-main)', marginBottom: '6px', fontWeight: 800 }}>
                Welcome back, {currentUser?.name || 'Student'}! ⚡
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.5 }}>
                {profile?.collegeName ? `${profile.degree} in ${profile.branch} • ${profile.collegeName}` : 'Map your competencies to activate automated placement ranking.'}
              </p>
            </div>

            {/* Circular Readiness Gauge & Quick CTAs */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                backgroundColor: 'var(--bg-glass)',
                padding: '10px 18px',
                borderRadius: '16px',
                border: '1px solid var(--border-color)',
                boxShadow: 'var(--shadow-sm)'
              }}>
                {/* SVG Progress Dial */}
                <div style={{ position: 'relative', width: '56px', height: '56px' }}>
                  <svg width="56" height="56" viewBox="0 0 56 56">
                    <circle cx="28" cy="28" r="23" fill="none" stroke="var(--border-color)" strokeWidth="5" />
                    <circle
                      cx="28"
                      cy="28"
                      r="23"
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="5"
                      strokeDasharray={144.5}
                      strokeDashoffset={144.5 - (144.5 * avgReadiness) / 100}
                      strokeLinecap="round"
                      transform="rotate(-90 28 28)"
                      style={{ transition: 'stroke-dashoffset 1s ease' }}
                    />
                  </svg>
                  <div style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.85rem',
                    fontWeight: 800,
                    color: 'var(--text-main)'
                  }}>
                    {avgReadiness}%
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>Career Readiness</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Top 5 Role Compatibility</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <Link to="/student/assessments" className="btn btn-outline" style={{ borderRadius: '10px' }}>
                  <ClipboardCheck size={16} /> Skill Assessments
                </Link>
                <Link to="/student/learning" className="btn btn-secondary" style={{ borderRadius: '10px' }}>
                  <GraduationCap size={16} /> Learning & Career
                </Link>
                <Link to="/student/portfolio" className="btn btn-secondary" style={{ borderRadius: '10px' }}>
                  <FolderKanban size={16} /> Digital Portfolio
                </Link>
                <Link to="/student/opportunities" className="btn btn-primary" style={{ borderRadius: '10px' }}>
                  <Briefcase size={16} /> Explore Open Roles
                </Link>
              </div>
            </div>
          </div>
        </div>
      </TiltCard>

      {/* Metric Cards Grid with 3D Mouse Tilt */}
      <div className="grid-4" style={{ marginBottom: '32px' }}>
        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Skills Mapped</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', borderRadius: '10px' }}>
                <Sparkles size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'var(--font-heading)' }}>
              {studentSkills.length}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              {studentSkills.length === 0 ? 'No skills added yet' : 'Verified competencies'}
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--purple)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Applications</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--purple-light)', color: 'var(--purple)', borderRadius: '10px' }}>
                <FileCheck size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--purple)', fontFamily: 'var(--font-heading)' }}>
              {applications.length}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Live recruiter pipelines
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--success)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>High Alignment</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--success-light)', color: 'var(--success)', borderRadius: '10px' }}>
                <TrendingUp size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--success)', fontFamily: 'var(--font-heading)' }}>
              {highMatchCount}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Postings with 70%+ match
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--warning)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Saved Bookmarks</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--warning-light)', color: 'var(--warning)', borderRadius: '10px' }}>
                <Bookmark size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--warning)', fontFamily: 'var(--font-heading)' }}>
              {saved.length}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Target roles saved for later
            </div>
          </div>
        </TiltCard>
      </div>

      {/* Interactive Skill Constellation Section */}
      <div style={{ marginBottom: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Zap size={18} style={{ color: 'var(--primary)' }} /> Interactive Skill Constellation
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Neural representation of your technical competencies and interconnected proficiencies
            </p>
          </div>
          <Link to="/student/skills" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            Open Skill Profiler <ArrowRight size={14} />
          </Link>
        </div>

        <SkillConstellation skills={studentSkills} height={280} />
      </div>

      {/* Top Matched Opportunities with 3D Tilt Cards */}
      <div style={{ marginBottom: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)' }}>Top Matched Opportunities For You</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Ranked in real-time by algorithmic compatibility with your verified skills
            </p>
          </div>
          <Link to="/student/opportunities" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            View All Vacancies <ArrowRight size={14} />
          </Link>
        </div>

        {topMatches.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '36px' }}>
            <p style={{ color: 'var(--text-muted)' }}>No opportunities currently listed.</p>
          </div>
        ) : (
          <div className="grid-2">
            {topMatches.map(opp => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                studentSkills={studentSkills}
                studentProfile={profile}
                matchResult={opp.match}
                hasApplied={applications.some(a => a.opportunityId === opp.id)}
                isSaved={saved.some(s => s.opportunityId === opp.id)}
                onToggleSave={handleToggleSave}
                onViewDetails={(selected) => navigate(`/student/opportunities?highlight=${selected.id}`)}
                onApply={(selected) => navigate(`/student/opportunities?apply=${selected.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Recent Applications Section */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--text-main)' }}>Active Application Pipeline</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Status timeline of your submitted internship and placement applications
            </p>
          </div>
          <Link to="/student/applications" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            Full History <ArrowRight size={14} />
          </Link>
        </div>

        {applications.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)' }}>
            You have not applied to any opportunities yet. Explore vacancies above to start your journey!
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role & Company</th>
                  <th>Applied On</th>
                  <th>Skill Match</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {applications.slice(0, 4).map(app => {
                  const opp = oppMap.get(app.opportunityId);
                  const matchPct = opp
                    ? calculateSkillMatch(studentSkills, opp.requiredSkills, opp.preferredSkills, {
                        studentProfile: profile,
                        opportunity: opp,
                      }).matchPercentage
                    : null;

                  return (
                    <tr key={app.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                          {opp?.title || app.opportunityTitle || 'Opportunity'}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {opp?.companyName || app.companyName || 'Recruiting Partner'}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'Recent'}
                      </td>
                      <td>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          backgroundColor: 'var(--primary-light)',
                          color: 'var(--primary)',
                          border: '1px solid var(--border-color)'
                        }}>
                          {matchPct !== null ? `${matchPct}% Match` : '—'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge badge-${app.status?.toLowerCase().replace(' ', '_') || 'applied'}`}>
                          {app.status || 'Applied'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
