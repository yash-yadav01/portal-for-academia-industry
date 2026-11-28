import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getOpportunities,
  deleteOpportunity,
  updateOpportunity,
  getRecruiterApplications,
} from '../../services/firestoreService';
import { COMMON_SKILLS, DEPARTMENTS, OPPORTUNITY_TYPES, OPPORTUNITY_TYPE_LIST } from '../../constants';
import Modal from '../../components/Modal';
import SkillTag from '../../components/SkillTag';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import {
  Briefcase,
  PlusCircle,
  Users,
  Edit3,
  Trash2,
  Calendar,
  MapPin,
  Plus,
  AlertCircle,
  Check,
} from 'lucide-react';

export default function OpportunityManager() {
  const { currentUser } = useAuth();
  const location = useLocation();
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Edit Modal state
  const [editingOpp, setEditingOpp] = useState(null);
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [newReqSkill, setNewReqSkill] = useState('');
  const [newPrefSkill, setNewPrefSkill] = useState('');

  // Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function loadOpps() {
      if (!currentUser) return;
      try {
        const [opps, apps] = await Promise.all([
          getOpportunities({ recruiterId: currentUser.uid }),
          getRecruiterApplications(currentUser.uid),
        ]);
        setOpportunities(opps || []);
        setApplications(apps || []);

        const params = new URLSearchParams(location.search);
        const editId = params.get('edit');
        if (editId && opps?.length) {
          const target = opps.find(o => o.id === editId);
          if (target) {
            setEditingOpp(buildEditState(target));
          }
        }
      } catch (err) {
        console.error(err);
        setError('Could not load your opportunities. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadOpps();
  }, [currentUser, location.search]);

  const buildEditState = (opp) => ({
    ...opp,
    requiredSkills: [...(opp.requiredSkills || [])],
    preferredSkills: [...(opp.preferredSkills || [])],
    status: opp.status || 'active',
    mentorName: opp.mentorName || '',
    editMinCGPA: opp.eligibility?.minCGPA !== undefined && opp.eligibility?.minCGPA !== null ? String(opp.eligibility.minCGPA) : '',
    editGraduationYears: Array.isArray(opp.eligibility?.graduationYears) ? opp.eligibility.graduationYears.join(', ') : '',
    editMaxBacklogs: opp.eligibility?.maxBacklogs !== undefined && opp.eligibility?.maxBacklogs !== null ? String(opp.eligibility.maxBacklogs) : '',
    editBranches: Array.isArray(opp.eligibility?.branches) ? [...opp.eligibility.branches] : [],
  });

  const openEditModal = (opp) => {
    setEditError('');
    setNewReqSkill('');
    setNewPrefSkill('');
    setEditingOpp(buildEditState(opp));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteOpportunity(deleteTarget.id);
      setOpportunities(prev => prev.filter(o => o.id !== deleteTarget.id));
      setDeleteTarget(null);
      setSuccessMessage('Opportunity deleted.');
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Failed to delete opportunity. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddSkill = (field, rawName) => {
    const trimmed = (rawName || '').trim();
    if (!trimmed || !editingOpp) return;
    const currentList = editingOpp[field] || [];
    if (!currentList.some(s => s.toLowerCase() === trimmed.toLowerCase())) {
      setEditingOpp(prev => ({
        ...prev,
        [field]: [...(prev[field] || []), trimmed],
      }));
    }
    if (field === 'requiredSkills') setNewReqSkill('');
    else setNewPrefSkill('');
    if (editError) setEditError('');
  };

  const handleRemoveSkill = (field, skillName) => {
    setEditingOpp(prev => ({
      ...prev,
      [field]: (prev[field] || []).filter(s => s.toLowerCase() !== skillName.toLowerCase()),
    }));
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editingOpp) return;
    setEditError('');

    if (!editingOpp.title?.trim()) {
      setEditError('Position title is required.');
      return;
    }
    if (!editingOpp.requiredSkills || editingOpp.requiredSkills.length === 0) {
      setEditError('At least one required skill must be specified.');
      return;
    }

    setSavingEdit(true);
    try {
      const parsedYears = (editingOpp.editGraduationYears || '')
        .split(',')
        .map(y => y.trim())
        .filter(Boolean);
      const parsedMinCgpa = editingOpp.editMinCGPA !== '' && editingOpp.editMinCGPA !== undefined ? Number(editingOpp.editMinCGPA) : null;
      const parsedMaxBacklogs = editingOpp.editMaxBacklogs !== '' && editingOpp.editMaxBacklogs !== undefined ? Number(editingOpp.editMaxBacklogs) : null;
      const editBranches = Array.isArray(editingOpp.editBranches) ? editingOpp.editBranches : [];

      const eligibility =
        parsedMinCgpa !== null || parsedYears.length > 0 || parsedMaxBacklogs !== null || editBranches.length > 0
          ? {
              ...(parsedMinCgpa !== null && !Number.isNaN(parsedMinCgpa) ? { minCGPA: parsedMinCgpa } : {}),
              ...(parsedYears.length > 0 ? { graduationYears: parsedYears } : {}),
              ...(parsedMaxBacklogs !== null && !Number.isNaN(parsedMaxBacklogs) ? { maxBacklogs: parsedMaxBacklogs } : {}),
              ...(editBranches.length > 0 ? { branches: editBranches } : {}),
            }
          : null;

      const payload = {
        ...editingOpp,
        title: editingOpp.title.trim(),
        location: (editingOpp.location || '').trim(),
        compensation: (editingOpp.compensation || '').trim(),
        duration: (editingOpp.duration || '').trim(),
        description: (editingOpp.description || '').trim(),
        mentorName: (editingOpp.mentorName || '').trim(),
        openings: Math.max(1, Number(editingOpp.openings) || 1),
        status: editingOpp.status || 'active',
        eligibility,
        updatedAt: new Date().toISOString(),
      };
      delete payload.editMinCGPA;
      delete payload.editGraduationYears;
      delete payload.editMaxBacklogs;
      delete payload.editBranches;

      await updateOpportunity(editingOpp.id, payload);
      setOpportunities(prev => prev.map(o => o.id === editingOpp.id ? payload : o));
      setEditingOpp(null);
      setSuccessMessage('Opportunity updated successfully.');
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err) {
      console.error(err);
      setEditError(err?.message || 'Failed to save changes. Please try again.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading published postings..." />;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem' }}>Manage Opportunities</h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Track active openings, edit requirements, and review applicant pipelines.
          </p>
        </div>

        <Link to="/recruiter/opportunities/create" className="btn btn-primary" style={{ backgroundColor: 'var(--purple)' }}>
          <PlusCircle size={16} /> Post New Opportunity
        </Link>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {successMessage && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Check size={18} /> {successMessage}
        </div>
      )}

      {opportunities.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No opportunities found"
          description="Create your first internship or job vacancy to start receiving matched candidates."
          action={
            <Link to="/recruiter/opportunities/create" className="btn btn-primary">
              Post Opportunity
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {opportunities.map(opp => {
            const oppApps = applications.filter(a => a.opportunityId === opp.id);
            const isClosed = opp.status === 'closed';
            return (
              <div key={opp.id} className="card" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--purple)', backgroundColor: 'var(--purple-light)', padding: '2px 8px', borderRadius: '4px' }}>
                        {opp.type}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: isClosed ? 'var(--text-muted)' : 'var(--success)', fontWeight: 600 }}>
                        {isClosed ? 'Closed' : 'Active'}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1.2rem', marginBottom: '4px' }}>{opp.title}</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MapPin size={14} /> {opp.location}</span>
                      <span>•</span>
                      <span>{opp.openings} Openings</span>
                      <span>•</span>
                      <span>{opp.compensation}</span>
                      {opp.deadline && (
                        <>
                          <span>•</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Calendar size={14} /> Deadline: {new Date(opp.deadline).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Link
                      to={`/recruiter/applicants?opportunityId=${opp.id}`}
                      className="btn btn-secondary btn-sm"
                    >
                      <Users size={15} /> Applicants ({oppApps.length})
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => openEditModal(opp)}
                    >
                      <Edit3 size={15} /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      aria-label={`Delete ${opp.title}`}
                      onClick={() => setDeleteTarget(opp)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>MANDATORY SKILLS:</span>
                  {(opp.requiredSkills || []).map(s => (
                    <span key={s} className="skill-tag" style={{ fontSize: '0.75rem', padding: '2px 8px' }}>{s}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Opportunity Modal */}
      {editingOpp && (
        <Modal
          isOpen={Boolean(editingOpp)}
          onClose={() => !savingEdit && setEditingOpp(null)}
          title={`Edit Opportunity: ${editingOpp.title}`}
          maxWidth="680px"
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditingOpp(null)}
                disabled={savingEdit}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-opportunity-form"
                className="btn btn-primary"
                disabled={savingEdit}
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="edit-opportunity-form" onSubmit={handleUpdate}>
            {editError && (
              <div role="alert" style={{ padding: '10px 14px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: '8px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                <AlertCircle size={16} /> {editError}
              </div>
            )}

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Position Title *</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingOpp.title || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, title: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Opportunity Type</label>
                <select
                  className="form-select"
                  value={editingOpp.type || OPPORTUNITY_TYPES.INTERNSHIP}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, type: e.target.value }))}
                >
                  {OPPORTUNITY_TYPE_LIST.map(t => (
                    <option key={t} value={t}>{t === OPPORTUNITY_TYPES.JOB ? 'Full-Time Job Placement' : t}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Location</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingOpp.location || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, location: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Duration</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingOpp.duration || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, duration: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Compensation</label>
                <input
                  type="text"
                  className="form-input"
                  value={editingOpp.compensation || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, compensation: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Deadline</label>
                <input
                  type="date"
                  className="form-input"
                  value={editingOpp.deadline || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, deadline: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Openings</label>
                <input
                  type="number"
                  min="1"
                  className="form-input"
                  value={editingOpp.openings || 1}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, openings: Number(e.target.value) }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Posting Status</label>
                <select
                  className="form-select"
                  value={editingOpp.status || 'active'}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, status: e.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Minimum CGPA</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  className="form-input"
                  placeholder="Optional"
                  value={editingOpp.editMinCGPA || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, editMinCGPA: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Max Backlogs</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  className="form-input"
                  placeholder="Optional"
                  value={editingOpp.editMaxBacklogs || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, editMaxBacklogs: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Graduation Years</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. 2025, 2026"
                  value={editingOpp.editGraduationYears || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, editGraduationYears: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Mentor / Lead Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Optional"
                  value={editingOpp.mentorName || ''}
                  onChange={(e) => setEditingOpp(prev => ({ ...prev, mentorName: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Eligible Branches (optional)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                {DEPARTMENTS.map(dept => {
                  const checked = (editingOpp.editBranches || []).includes(dept);
                  return (
                    <label key={dept} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setEditingOpp(prev => {
                            const current = prev.editBranches || [];
                            return {
                              ...prev,
                              editBranches: checked
                                ? current.filter(b => b !== dept)
                                : [...current, dept],
                            };
                          })
                        }
                      />
                      {dept}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                rows={3}
                className="form-textarea"
                value={editingOpp.description || ''}
                onChange={(e) => setEditingOpp(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>

            {/* Required Skills */}
            <div className="form-group">
              <label className="form-label">Required Skills *</label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                <select
                  className="form-select"
                  style={{ flex: 1, minWidth: '160px' }}
                  value=""
                  onChange={(e) => handleAddSkill('requiredSkills', e.target.value)}
                >
                  <option value="">-- Add common skill --</option>
                  {COMMON_SKILLS.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  className="form-input"
                  style={{ flex: 1, minWidth: '160px' }}
                  placeholder="Custom required skill..."
                  value={newReqSkill}
                  onChange={(e) => setNewReqSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkill('requiredSkills', newReqSkill);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleAddSkill('requiredSkills', newReqSkill)}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                {(editingOpp.requiredSkills || []).length === 0 ? (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No required skills selected.</span>
                ) : (
                  (editingOpp.requiredSkills || []).map(skill => (
                    <SkillTag
                      key={skill}
                      name={skill}
                      showIcon={false}
                      onRemove={(name) => handleRemoveSkill('requiredSkills', name)}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Preferred Skills */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Preferred / Bonus Skills</label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ flex: 1, minWidth: '180px' }}
                  placeholder="Add preferred skill..."
                  value={newPrefSkill}
                  onChange={(e) => setNewPrefSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSkill('preferredSkills', newPrefSkill);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleAddSkill('preferredSkills', newPrefSkill)}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}>
                {(editingOpp.preferredSkills || []).length === 0 ? (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No preferred skills specified.</span>
                ) : (
                  (editingOpp.preferredSkills || []).map(skill => (
                    <SkillTag
                      key={skill}
                      name={skill}
                      showIcon={false}
                      onRemove={(name) => handleRemoveSkill('preferredSkills', name)}
                    />
                  ))
                )}
              </div>
            </div>
          </form>
        </Modal>
      )}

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
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Posting'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Are you sure you want to delete <strong style={{ color: 'var(--text-main)' }}>{deleteTarget.title}</strong>? This action cannot be undone.
          </p>
        </Modal>
      )}
    </div>
  );
}
