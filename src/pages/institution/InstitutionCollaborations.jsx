import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getCollaborations,
  createCollaboration,
  updateCollaborationStatus,
  deleteCollaboration,
  getAllRecruiters,
  getInstitutionProfile,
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
  Building2,
  CheckCircle2,
  Clock,
  Trash2,
  ExternalLink,
  AlertCircle,
  Check,
  Users,
  Sparkles,
} from 'lucide-react';

function StatusBadge({ status }) {
  const styles = {
    proposed: { bg: 'var(--warning-light)', color: 'var(--warning)', border: 'var(--warning-glow)' },
    active: { bg: 'var(--success-light)', color: 'var(--success)', border: 'var(--success-glow)' },
    scheduled: { bg: 'var(--primary-light)', color: 'var(--primary)', border: 'var(--border-glow)' },
    completed: { bg: 'var(--purple-light)', color: 'var(--purple)', border: 'var(--purple-glow)' },
  }[status] || { bg: 'var(--bg-subtle)', color: 'var(--text-muted)', border: 'var(--border-color)' };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 9px',
        borderRadius: '6px',
        fontSize: '0.74rem',
        fontWeight: 700,
        backgroundColor: styles.bg,
        color: styles.color,
        border: `1px solid ${styles.border}`,
      }}
    >
      {COLLABORATION_STATUS_LABELS[status] || status}
    </span>
  );
}

export default function InstitutionCollaborations() {
  const { currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const initialSkill = searchParams.get('skill') || '';
  const initialType = searchParams.get('type') || '';

  const [collaborations, setCollaborations] = useState([]);
  const [recruiters, setRecruiters] = useState([]);
  const [institutionProfile, setInstitutionProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filters
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Create Form
  const [showCreateForm, setShowCreateForm] = useState(Boolean(initialSkill || initialType));
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: initialSkill ? `Curriculum Workshop & Lab: ${initialSkill}` : '',
    type: COLLABORATION_TYPE_LIST.includes(initialType) ? initialType : COLLABORATION_TYPES.MOU,
    recruiterId: '',
    partnerName: '',
    scheduledDate: '',
    seatsOrTarget: 60,
    eventUrl: '',
    description: initialSkill
      ? `Targeted academic-industry intervention designed to resolve the institutional skill deficit in ${initialSkill}.`
      : '',
    targetBranches: ['Computer Science & Engineering'],
    targetSkills: initialSkill ? [initialSkill] : [],
    status: COLLABORATION_STATUSES.ACTIVE,
    reviewNotes: '',
  });
  const [skillInput, setSkillInput] = useState('');

  // Action states
  const [updatingId, setUpdatingId] = useState('');
  const [notesById, setNotesById] = useState({});

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      setError('');
      try {
        const [collabList, recList, instProf] = await Promise.all([
          getCollaborations(),
          getAllRecruiters(),
          getInstitutionProfile(currentUser.uid),
        ]);
        setCollaborations(collabList || []);
        setRecruiters(recList || []);
        setInstitutionProfile(instProf || null);
      } catch (err) {
        console.error('Error loading collaborations:', err);
        setError('Unable to load academia-industry collaborations. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const toggleBranch = (branch) => {
    setFormData((prev) => ({
      ...prev,
      targetBranches: prev.targetBranches.includes(branch)
        ? prev.targetBranches.filter((b) => b !== branch)
        : [...prev.targetBranches, branch],
    }));
  };

  const addSkillTag = (skill) => {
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

  const removeSkillTag = (skill) => {
    setFormData((prev) => ({
      ...prev,
      targetSkills: prev.targetSkills.filter((s) => s !== skill),
    }));
  };

  const handleRecruiterSelect = (recruiterId) => {
    const found = recruiters.find((r) => r.uid === recruiterId);
    setFormData((prev) => ({
      ...prev,
      recruiterId,
      partnerName: found?.companyName || prev.partnerName,
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!currentUser || submitting) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const created = await createCollaboration({
        ...formData,
        institutionId: currentUser.uid,
        institutionName: institutionProfile?.institutionName || 'Academic Institution',
        createdBy: currentUser.uid,
        createdByRole: ROLES.INSTITUTION_ADMIN,
      });
      setCollaborations((prev) => [created, ...prev]);
      setShowCreateForm(false);
      setFormData({
        title: '',
        type: COLLABORATION_TYPES.MOU,
        recruiterId: '',
        partnerName: '',
        scheduledDate: '',
        seatsOrTarget: 60,
        eventUrl: '',
        description: '',
        targetBranches: ['Computer Science & Engineering'],
        targetSkills: [],
        status: COLLABORATION_STATUSES.ACTIVE,
        reviewNotes: '',
      });
      setNotice(`Published "${created.title}".`);
    } catch (err) {
      setError(err?.message || 'Failed to publish collaboration initiative.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (collabId, nextStatus) => {
    if (!currentUser || updatingId) return;
    setError('');
    setNotice('');
    setUpdatingId(collabId);
    try {
      const updated = await updateCollaborationStatus(collabId, {
        status: nextStatus,
        reviewNotes: notesById[collabId],
        actorUid: currentUser.uid,
        actorRole: ROLES.INSTITUTION_ADMIN,
      });
      setCollaborations((prev) => prev.map((c) => (c.id === collabId ? { ...c, ...updated } : c)));
      setNotice(`Updated status to "${COLLABORATION_STATUS_LABELS[nextStatus]}".`);
    } catch (err) {
      setError(err?.message || 'Could not update collaboration status.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleDelete = async (collabId) => {
    if (!currentUser || updatingId) return;
    setError('');
    setNotice('');
    setUpdatingId(collabId);
    try {
      await deleteCollaboration(collabId, {
        actorUid: currentUser.uid,
        actorRole: ROLES.INSTITUTION_ADMIN,
      });
      setCollaborations((prev) => prev.filter((c) => c.id !== collabId));
      setNotice('Collaboration record removed.');
    } catch (err) {
      setError(err?.message || 'Could not remove collaboration record.');
    } finally {
      setUpdatingId('');
    }
  };

  if (loading) return <LoadingSpinner text="Loading academia–industry partnerships..." />;

  const proposedCount = collaborations.filter((c) => c.status === COLLABORATION_STATUSES.PROPOSED).length;
  const activeCount = collaborations.filter(
    (c) => c.status === COLLABORATION_STATUSES.ACTIVE || c.status === COLLABORATION_STATUSES.SCHEDULED
  ).length;
  const interventionCount = collaborations.filter((c) => c.type === COLLABORATION_TYPES.CURRICULUM).length;

  const filtered = collaborations.filter((item) => {
    if (filterType !== 'all' && item.type !== filterType) return false;
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    return true;
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Handshake style={{ color: 'var(--success)' }} /> Academia–Industry Collaborations &amp; Curriculum Hub
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Manage industry MoUs, review recruiter campus-drive proposals, and launch targeted curriculum interventions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="btn btn-primary"
        >
          <PlusCircle size={16} /> {showCreateForm ? 'Hide Initiative Form' : 'Launch Initiative / MoU'}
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

      {/* KPI Strip */}
      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Initiatives</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {collaborations.length}
          </div>
        </div>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Active &amp; Scheduled</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--success)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {activeCount}
          </div>
        </div>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pending Proposals</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--warning)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {proposedCount}
          </div>
        </div>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Curriculum Interventions</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--purple)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {interventionCount}
          </div>
        </div>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <form onSubmit={handleCreate} className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '14px' }}>New Collaboration or Curriculum Intervention</h3>

          <div className="grid-2" style={{ marginBottom: '12px' }}>
            <div className="form-group">
              <label className="form-label">Initiative Title *</label>
              <input
                type="text"
                className="form-input"
                value={formData.title}
                onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Cloud Native DevOps Bootcamp & Campus Drive"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Category *</label>
              <select
                className="form-select"
                value={formData.type}
                onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
              >
                {COLLABORATION_TYPE_LIST.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Select Registered Industry Partner (Optional)</label>
              <select
                className="form-select"
                value={formData.recruiterId}
                onChange={(e) => handleRecruiterSelect(e.target.value)}
              >
                <option value="">Internal / External Academic Board</option>
                {recruiters.map((r) => (
                  <option key={r.uid} value={r.uid}>{r.companyName || r.uid}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Partner / Department Name</label>
              <input
                type="text"
                className="form-input"
                value={formData.partnerName}
                onChange={(e) => setFormData((p) => ({ ...p, partnerName: e.target.value }))}
                placeholder="e.g. NexGen Cloud Solutions or Dept. of CSE"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Target Date / Kickoff</label>
              <input
                type="date"
                className="form-input"
                value={formData.scheduledDate}
                onChange={(e) => setFormData((p) => ({ ...p, scheduledDate: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Target Student Intake / Capacity</label>
              <input
                type="number"
                min="0"
                className="form-input"
                value={formData.seatsOrTarget}
                onChange={(e) => setFormData((p) => ({ ...p, seatsOrTarget: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Initial Status</label>
              <select
                className="form-select"
                value={formData.status}
                onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
              >
                <option value={COLLABORATION_STATUSES.ACTIVE}>Active Partnership</option>
                <option value={COLLABORATION_STATUSES.SCHEDULED}>Scheduled Event</option>
                <option value={COLLABORATION_STATUSES.PROPOSED}>Proposed / Draft</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Reference / MoU / Event Link (Optional)</label>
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
            <label className="form-label">Target Academic Branches</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {DEPARTMENTS.map((dept) => {
                const checked = formData.targetBranches.includes(dept);
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => toggleBranch(dept)}
                    className={checked ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                  >
                    {dept}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Focus Skills / Competencies</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <input
                type="text"
                className="form-input"
                style={{ flex: 1, minWidth: '200px' }}
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                placeholder="Add skill focus (e.g. Kubernetes, Docker)"
              />
              <button type="button" onClick={() => addSkillTag(skillInput)} className="btn btn-secondary">
                Add Skill
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {formData.targetSkills.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => removeSkillTag(s)}
                  className="btn btn-secondary btn-sm"
                >
                  {s} ×
                </button>
              ))}
              {formData.targetSkills.length === 0 &&
                COMMON_SKILLS.slice(0, 6).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addSkillTag(s)}
                    className="btn btn-secondary btn-sm"
                    style={{ opacity: 0.8 }}
                  >
                    + {s}
                  </button>
                ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Objectives &amp; Collaboration Scope *</label>
            <textarea
              rows={3}
              className="form-textarea"
              value={formData.description}
              onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
              placeholder="Outline curriculum deliverables, hiring outcomes, mentor commitments, or workshop schedule..."
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">T&amp;P Cell Remarks</label>
            <input
              type="text"
              className="form-input"
              value={formData.reviewNotes}
              onChange={(e) => setFormData((p) => ({ ...p, reviewNotes: e.target.value }))}
              placeholder="Optional administrative approval note..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setShowCreateForm(false)} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? 'Publishing...' : 'Publish Initiative'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="card" style={{ padding: '14px 18px', marginBottom: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="form-select" style={{ maxWidth: '240px' }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
          <option value="all">All Collaboration Types</option>
          {COLLABORATION_TYPE_LIST.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select className="form-select" style={{ maxWidth: '220px' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          {Object.entries(COLLABORATION_STATUS_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </div>

      {/* Collaborations List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="No matching collaborations"
          description="Launch an industry MoU, campus drive, or curriculum intervention to coordinate academia–industry activities."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filtered.map((item) => {
            const safeLink = sanitizeSafeUrl(item.eventUrl);
            return (
              <div key={item.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '10px' }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '4px' }}>
                      {item.type}
                      {item.partnerName ? ` · ${item.partnerName}` : ''}
                    </div>
                    <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)' }}>{item.title}</h3>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '12px', lineHeight: 1.55 }}>
                  {item.description}
                </p>

                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px', fontVariantNumeric: 'tabular-nums' }}>
                  {item.scheduledDate && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Calendar size={14} /> Target Date: {item.scheduledDate}
                    </span>
                  )}
                  {item.seatsOrTarget > 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Users size={14} /> Capacity / Target: {item.seatsOrTarget} students
                    </span>
                  )}
                  {Array.isArray(item.targetSkills) && item.targetSkills.length > 0 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Sparkles size={14} /> Skills: {item.targetSkills.join(', ')}
                    </span>
                  )}
                  {safeLink && (
                    <a href={safeLink} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <ExternalLink size={13} /> Reference Link
                    </a>
                  )}
                </div>

                {Array.isArray(item.targetBranches) && item.targetBranches.length > 0 && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                    Departments: {item.targetBranches.join(' · ')}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ flex: 1, minWidth: '220px', fontSize: '0.82rem' }}
                    placeholder="Institutional approval note / schedule remark..."
                    value={notesById[item.id] ?? item.reviewNotes ?? ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    disabled={updatingId === item.id}
                    onClick={() => handleStatusUpdate(item.id, COLLABORATION_STATUSES.ACTIVE)}
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--success)' }}
                  >
                    <CheckCircle2 size={14} /> Activate
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === item.id}
                    onClick={() => handleStatusUpdate(item.id, COLLABORATION_STATUSES.SCHEDULED)}
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--primary)' }}
                  >
                    <Clock size={14} /> Schedule
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === item.id}
                    onClick={() => handleStatusUpdate(item.id, COLLABORATION_STATUSES.COMPLETED)}
                    className="btn btn-secondary btn-sm"
                  >
                    Complete
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === item.id}
                    onClick={() => handleDelete(item.id)}
                    className="btn btn-secondary btn-sm"
                    style={{ color: 'var(--danger)' }}
                    title="Delete record"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
