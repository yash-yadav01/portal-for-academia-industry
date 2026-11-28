import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getCollaborations,
  createCollaboration,
  deleteCollaboration,
  getRecruiterProfile,
} from '../../services/firestoreService';
import {
  COLLABORATION_TYPES,
  COLLABORATION_TYPE_LIST,
  COLLABORATION_STATUSES,
  COLLABORATION_STATUS_LABELS,
  COMMON_SKILLS,
  DEPARTMENTS,
  ROLES,
} from '../../constants';
import { sanitizeSafeUrl } from '../../utils/urlValidation';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import {
  Handshake,
  PlusCircle,
  Calendar,
  Users,
  Sparkles,
  ExternalLink,
  AlertCircle,
  Check,
  Trash2,
} from 'lucide-react';

export default function RecruiterCollaborations() {
  const { currentUser } = useAuth();
  const [collaborations, setCollaborations] = useState([]);
  const [recruiterProfile, setRecruiterProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    type: COLLABORATION_TYPES.CAMPUS_DRIVE,
    institutionName: 'Partner Campus Institutions',
    scheduledDate: '',
    seatsOrTarget: 50,
    eventUrl: '',
    description: '',
    targetBranches: ['Computer Science & Engineering', 'Information Technology'],
    targetSkills: ['React', 'Python'],
  });
  const [skillInput, setSkillInput] = useState('');

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      setError('');
      try {
        const [collabs, prof] = await Promise.all([
          getCollaborations({ recruiterId: currentUser.uid }),
          getRecruiterProfile(currentUser.uid),
        ]);
        setCollaborations(collabs || []);
        setRecruiterProfile(prof || null);
      } catch (err) {
        console.error('Error loading recruiter collaborations:', err);
        setError('Unable to load campus collaborations right now.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const toggleBranch = (dept) => {
    setFormData((prev) => ({
      ...prev,
      targetBranches: prev.targetBranches.includes(dept)
        ? prev.targetBranches.filter((b) => b !== dept)
        : [...prev.targetBranches, dept],
    }));
  };

  const addSkill = (skill) => {
    const clean = String(skill || '').trim();
    if (!clean) return;
    setFormData((prev) => ({
      ...prev,
      targetSkills: prev.targetSkills.some((s) => s.toLowerCase() === clean.toLowerCase())
        ? prev.targetSkills
        : [...prev.targetSkills, clean],
    }));
    setSkillInput('');
  };

  const handlePropose = async (e) => {
    e.preventDefault();
    if (!currentUser || submitting) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const created = await createCollaboration({
        ...formData,
        recruiterId: currentUser.uid,
        partnerName: recruiterProfile?.companyName || currentUser.name || 'Industry Partner',
        createdBy: currentUser.uid,
        createdByRole: ROLES.RECRUITER,
      });
      setCollaborations((prev) => [created, ...prev]);
      setShowForm(false);
      setFormData({
        title: '',
        type: COLLABORATION_TYPES.CAMPUS_DRIVE,
        institutionName: 'Partner Campus Institutions',
        scheduledDate: '',
        seatsOrTarget: 50,
        eventUrl: '',
        description: '',
        targetBranches: ['Computer Science & Engineering', 'Information Technology'],
        targetSkills: ['React', 'Python'],
      });
      setNotice(`Proposal "${created.title}" submitted for Institution Admin review.`);
    } catch (err) {
      setError(err?.message || 'Failed to submit collaboration proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (collabId) => {
    if (!currentUser || deletingId) return;
    setError('');
    setNotice('');
    setDeletingId(collabId);
    try {
      await deleteCollaboration(collabId, {
        actorUid: currentUser.uid,
        actorRole: ROLES.RECRUITER,
      });
      setCollaborations((prev) => prev.filter((c) => c.id !== collabId));
      setNotice('Pending proposal withdrawn.');
    } catch (err) {
      setError(err?.message || 'Could not withdraw proposal.');
    } finally {
      setDeletingId('');
    }
  };

  if (loading) return <LoadingSpinner text="Loading campus partnerships & events..." />;

  const recruiterTypes = COLLABORATION_TYPE_LIST.filter((t) => t !== COLLABORATION_TYPES.CURRICULUM);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Handshake style={{ color: 'var(--purple)' }} /> Campus Partnerships &amp; Industry Events
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Propose Campus Placement Drives, Joint Workshops / FDPs, Hackathons, and Apprenticeship MoUs with partner institutions.
          </p>
        </div>

        <button type="button" onClick={() => setShowForm((v) => !v)} className="btn btn-primary">
          <PlusCircle size={16} /> {showForm ? 'Close Form' : 'Propose Campus Collaboration'}
        </button>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {notice && (
        <div role="status" style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Check size={18} /> {notice}
        </div>
      )}

      {showForm && (
        <form onSubmit={handlePropose} className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>Propose Campus Drive, Workshop or MoU</h3>

          <div className="grid-2" style={{ marginBottom: '12px' }}>
            <div className="form-group">
              <label className="form-label">Collaboration Title *</label>
              <input
                type="text"
                className="form-input"
                value={formData.title}
                onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Cloud Reliability Campus Hiring & Workshop"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Collaboration Type *</label>
              <select
                className="form-select"
                value={formData.type}
                onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
              >
                {recruiterTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Target Institution / Campus</label>
              <input
                type="text"
                className="form-input"
                value={formData.institutionName}
                onChange={(e) => setFormData((p) => ({ ...p, institutionName: e.target.value }))}
                placeholder="e.g. National Institute of Technology, Delhi"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Proposed Date</label>
              <input
                type="date"
                className="form-input"
                value={formData.scheduledDate}
                onChange={(e) => setFormData((p) => ({ ...p, scheduledDate: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Expected Student Seats</label>
              <input
                type="number"
                min="0"
                className="form-input"
                value={formData.seatsOrTarget}
                onChange={(e) => setFormData((p) => ({ ...p, seatsOrTarget: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Registration / Microsite URL (Optional)</label>
              <input
                type="url"
                className="form-input"
                value={formData.eventUrl}
                onChange={(e) => setFormData((p) => ({ ...p, eventUrl: e.target.value }))}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Target Branches</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {DEPARTMENTS.map((dept) => {
                const active = formData.targetBranches.includes(dept);
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => toggleBranch(dept)}
                    className={active ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                  >
                    {dept}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Technical Focus Areas</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <input
                type="text"
                className="form-input"
                style={{ flex: 1, minWidth: '200px' }}
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                placeholder="Add skill topic..."
              />
              <button type="button" onClick={() => addSkill(skillInput)} className="btn btn-secondary">
                Add Skill
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {formData.targetSkills.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFormData((p) => ({ ...p, targetSkills: p.targetSkills.filter((x) => x !== s) }))}
                  className="btn btn-secondary btn-sm"
                >
                  {s} ×
                </button>
              ))}
              {COMMON_SKILLS.slice(0, 5)
                .filter((s) => !formData.targetSkills.includes(s))
                .map((s) => (
                  <button key={s} type="button" onClick={() => addSkill(s)} className="btn btn-secondary btn-sm" style={{ opacity: 0.75 }}>
                    + {s}
                  </button>
                ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Proposal Agenda &amp; Student Outcomes *</label>
            <textarea
              rows={3}
              className="form-textarea"
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe eligibility, assessment format, mentor availability, and expected outcomes..."
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setShowForm(false)} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Submitting...' : 'Submit Proposal'}
            </button>
          </div>
        </form>
      )}

      {collaborations.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="No campus collaborations yet"
          description="Propose a campus placement drive, technical workshop, or apprenticeship MoU to engage directly with student cohorts."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {collaborations.map((item) => {
            const safeUrl = sanitizeSafeUrl(item.eventUrl);
            const canWithdraw = item.createdBy === currentUser?.uid && item.status === COLLABORATION_STATUSES.PROPOSED;
            return (
              <div key={item.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--purple)' }}>
                      {item.type} {item.institutionName ? `· ${item.institutionName}` : ''}
                    </div>
                    <h3 style={{ fontSize: '1.1rem', color: 'var(--text-main)' }}>{item.title}</h3>
                  </div>
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '6px',
                    backgroundColor: item.status === 'active' ? 'var(--success-light)' : item.status === 'scheduled' ? 'var(--primary-light)' : 'var(--warning-light)',
                    color: item.status === 'active' ? 'var(--success)' : item.status === 'scheduled' ? 'var(--primary)' : 'var(--warning)',
                  }}>
                    {COLLABORATION_STATUS_LABELS[item.status] || item.status}
                  </span>
                </div>

                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>
                  {item.description}
                </p>

                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', fontVariantNumeric: 'tabular-nums' }}>
                  {item.scheduledDate && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={14} /> {item.scheduledDate}
                    </span>
                  )}
                  {item.seatsOrTarget > 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Users size={14} /> {item.seatsOrTarget} seats
                    </span>
                  )}
                  {Array.isArray(item.targetSkills) && item.targetSkills.length > 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Sparkles size={14} /> {item.targetSkills.join(', ')}
                    </span>
                  )}
                  {safeUrl && (
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <ExternalLink size={13} /> Event Link
                    </a>
                  )}
                </div>

                {item.reviewNotes && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', padding: '8px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-subtle)', marginTop: '6px' }}>
                    <strong>Institution T&amp;P Note:</strong> {item.reviewNotes}
                  </div>
                )}

                {canWithdraw && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleWithdraw(item.id)}
                      className="btn btn-secondary btn-sm"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} /> Withdraw Proposal
                    </button>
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
