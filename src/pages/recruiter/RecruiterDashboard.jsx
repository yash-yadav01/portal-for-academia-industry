import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getRecruiterProfile,
  getOpportunities,
  getRecruiterApplications,
  getAllStudents,
  updateApplicationStatus,
  deleteOpportunity,
} from '../../services/firestoreService';
import { calculateSkillMatch } from '../../utils/skillMatching';
import OpportunityCard from '../../components/OpportunityCard';
import CandidateCard from '../../components/CandidateCard';
import Modal from '../../components/Modal';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import TiltCard from '../../components/TiltCard';
import {
  Briefcase,
  Users,
  PlusCircle,
  UserCheck,
  ArrowRight,
  Radio,
  Cpu,
  AlertCircle,
  Handshake,
  BookOpen,
  BarChart3,
} from 'lucide-react';

export default function RecruiterDashboard() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const [profData, opps, apps, allStudents] = await Promise.all([
          getRecruiterProfile(currentUser.uid),
          getOpportunities({ recruiterId: currentUser.uid }),
          getRecruiterApplications(currentUser.uid),
          getAllStudents(),
        ]);
        setProfile(profData);
        setOpportunities(opps || []);
        setApplications(apps || []);
        setStudents(allStudents || []);
      } catch (err) {
        console.error('Error loading recruiter dashboard:', err);
        setError('Could not load recruiter dashboard data. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const handleStatusChange = async (appId, newStatus) => {
    setError('');
    try {
      const updated = await updateApplicationStatus(appId, newStatus);
      if (updated) {
        setApplications(prev => prev.map(a => a.id === appId ? { ...a, status: newStatus } : a));
      }
    } catch (err) {
      console.error('Error updating application status:', err);
      setError('Failed to update applicant status. Please try again.');
    }
  };

  const confirmDeleteOpportunity = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteOpportunity(deleteTarget.id);
      setOpportunities(prev => prev.filter(o => o.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      console.error('Error deleting opportunity:', err);
      setError('Failed to delete opportunity. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner text="Initializing AI talent command center..." />;

  const shortlistedCount = applications.filter(a =>
    ['shortlisted', 'interview', 'selected'].includes(a.status?.toLowerCase())
  ).length;

  const studentMap = new Map(students.map(s => [s.uid, s]));
  const oppMap = new Map(opportunities.map(o => [o.id, o]));

  return (
    <div style={{ position: 'relative' }}>
      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* HUD Welcome Banner */}
      <TiltCard maxTilt={4} scale={1.006} glare={true} style={{ marginBottom: '28px' }}>
        <div className="card" style={{
          padding: '28px',
          background: 'linear-gradient(135deg, var(--bg-glass-elevated) 0%, var(--bg-card) 100%)',
          border: '1px solid var(--border-glow)',
          boxShadow: 'var(--shadow-lg)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--purple)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                <Radio size={14} style={{ color: 'var(--purple)', animation: 'beaconPulse 1.8s infinite' }} /> Talent Command Center Live
              </div>
              <h2 style={{ fontSize: '1.75rem', color: 'var(--text-main)', marginBottom: '6px', fontWeight: 800 }}>
                Welcome, {profile?.companyName || 'Recruiter'}!
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {profile?.industry ? `${profile.industry} • ${profile.location || 'Pan-India'}` : 'Manage active talent pipelines and evaluate candidates with algorithmic skill matching.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <Link to="/recruiter/opportunities/create" className="btn btn-primary" style={{ background: 'var(--purple-gradient)', borderRadius: '10px' }}>
                <PlusCircle size={16} /> Post Opportunity
              </Link>
              <Link to="/recruiter/applicants" className="btn btn-secondary" style={{ borderRadius: '10px' }}>
                <Users size={16} /> Review Applicants
              </Link>
              <Link to="/recruiter/applicants?view=lifecycle" className="btn btn-outline" style={{ borderRadius: '10px' }}>
                <UserCheck size={16} /> Active Engagements ({applications.filter(a => a.status === 'selected').length})
              </Link>
              <Link to="/recruiter/programs" className="btn btn-secondary" style={{ borderRadius: '10px' }}>
                <BookOpen size={16} /> Programs &amp; Assessments
              </Link>
              <Link to="/recruiter/analytics" className="btn btn-secondary" style={{ borderRadius: '10px' }}>
                <BarChart3 size={16} /> Hiring Analytics
              </Link>
              <Link to="/recruiter/collaborations" className="btn btn-secondary" style={{ borderRadius: '10px' }}>
                <Handshake size={16} /> Campus Collaborations
              </Link>
            </div>
          </div>
        </div>
      </TiltCard>

      {/* Metrics Row */}
      <div className="grid-3" style={{ marginBottom: '32px' }}>
        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--primary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Active Vacancies</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', borderRadius: '10px' }}>
                <Briefcase size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--text-main)', fontFamily: 'var(--font-heading)' }}>
              {opportunities.length}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Internships & graduate roles
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--purple)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Candidate Submissions</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--purple-light)', color: 'var(--purple)', borderRadius: '10px' }}>
                <Users size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--purple)', fontFamily: 'var(--font-heading)' }}>
              {applications.length}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Across all published openings
            </div>
          </div>
        </TiltCard>

        <TiltCard maxTilt={8} scale={1.02} glare={true}>
          <div className="card" style={{ borderLeft: '3px solid var(--success)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Qualified Pipeline</span>
              <div style={{ padding: '8px', backgroundColor: 'var(--success-light)', color: 'var(--success)', borderRadius: '10px' }}>
                <UserCheck size={18} />
              </div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 800, color: 'var(--success)', fontFamily: 'var(--font-heading)' }}>
              {shortlistedCount}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Shortlisted / Interviewing / Hired
            </div>
          </div>
        </TiltCard>
      </div>

      {/* Recent Candidate Applications Section with hydrated CandidateCard */}
      <div style={{ marginBottom: '36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Cpu size={18} style={{ color: 'var(--purple)' }} /> Recent Candidate Submissions & Match Ratings
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Student competencies compared in real time against job posting requirements
            </p>
          </div>
          <Link to="/recruiter/applicants" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--purple)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            View Full Pipeline <ArrowRight size={14} />
          </Link>
        </div>

        {applications.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No applicants in pipeline yet"
            description="As students discover your opportunities on the portal, their submissions and match ratings will appear here."
          />
        ) : (
          <div className="grid-2">
            {applications.slice(0, 4).map(app => {
              const student = studentMap.get(app.studentId) || { uid: app.studentId, name: 'Candidate' };
              const opp = oppMap.get(app.opportunityId);
              const matchResult = opp
                ? calculateSkillMatch(student.skills || [], opp.requiredSkills, opp.preferredSkills, {
                    studentProfile: student,
                    opportunity: opp,
                  })
                : null;

              return (
                <CandidateCard
                  key={app.id}
                  student={student}
                  application={app}
                  matchResult={matchResult}
                  onStatusChange={handleStatusChange}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Published Opportunities */}
      <div>
        <div className="card-header" style={{ marginBottom: '18px' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', color: 'var(--text-main)' }}>Your Published Opportunities</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Manage open positions and view live candidate compatibility
            </p>
          </div>
          <Link to="/recruiter/opportunities" className="btn btn-secondary btn-sm" style={{ borderRadius: '8px' }}>
            Manage All Vacancies
          </Link>
        </div>

        {opportunities.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No opportunities published yet"
            description="Create your first job or internship posting to start receiving matched candidate profiles."
            actionText="Post New Opportunity"
            onAction={() => navigate('/recruiter/opportunities/create')}
          />
        ) : (
          <div className="grid-2">
            {opportunities.slice(0, 4).map(opp => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                showRecruiterControls={true}
                onEdit={(selected) => navigate(`/recruiter/opportunities?edit=${selected.id}`)}
                onDelete={() => setDeleteTarget(opp)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          isOpen={Boolean(deleteTarget)}
          onClose={() => !deleting && setDeleteTarget(null)}
          title="Delete Opportunity"
          maxWidth="460px"
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmDeleteOpportunity}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Posting'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Are you sure you want to permanently remove <strong style={{ color: 'var(--text-main)' }}>{deleteTarget.title}</strong>? Existing applications will no longer link to an active posting.
          </p>
        </Modal>
      )}
    </div>
  );
}
