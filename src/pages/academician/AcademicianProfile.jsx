import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getAcademicianProfile, updateAcademicianProfile } from '../../services/firestoreService';
import { DEPARTMENTS, ACADEMICIAN_DESIGNATIONS, COMMON_SKILLS } from '../../constants';
import {
  User,
  CheckCircle2,
  Clock,
  AlertCircle,
  Save,
  Plus,
  X,
} from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AcademicianProfile() {
  const { currentUser } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    designation: ACADEMICIAN_DESIGNATIONS[2],
    department: DEPARTMENTS[0],
    institutionName: '',
    experienceYears: 0,
    expertiseSkills: [],
    researchAreas: [],
    bio: '',
    verificationStatus: 'pending',
    verifiedByName: '',
    remarks: '',
  });
  const [newSkill, setNewSkill] = useState('');
  const [newResearch, setNewResearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    let active = true;
    async function load() {
      if (!currentUser?.uid) return;
      setLoading(true);
      try {
        const prof = await getAcademicianProfile(currentUser.uid);
        if (active && prof) {
          setFormData({
            name: prof.name || currentUser.name || '',
            email: prof.email || currentUser.email || '',
            designation: prof.designation || ACADEMICIAN_DESIGNATIONS[2],
            department: prof.department || DEPARTMENTS[0],
            institutionName: prof.institutionName || '',
            experienceYears: Number(prof.experienceYears || 0),
            expertiseSkills: Array.isArray(prof.expertiseSkills) ? prof.expertiseSkills : [],
            researchAreas: Array.isArray(prof.researchAreas) ? prof.researchAreas : [],
            bio: prof.bio || '',
            verificationStatus: prof.verificationStatus || 'pending',
            verifiedByName: prof.verifiedByName || '',
            remarks: prof.remarks || '',
          });
        }
      } catch (err) {
        if (active) {
          setFeedback({ type: 'error', message: err?.message || 'Failed to load faculty profile.' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [currentUser?.uid, currentUser?.name, currentUser?.email]);

  const addSkill = (skillLabel) => {
    const clean = String(skillLabel || newSkill).trim();
    if (!clean) return;
    setFormData((prev) => ({
      ...prev,
      expertiseSkills: prev.expertiseSkills.includes(clean)
        ? prev.expertiseSkills
        : [...prev.expertiseSkills, clean],
    }));
    setNewSkill('');
  };

  const removeSkill = (skill) => {
    setFormData((prev) => ({
      ...prev,
      expertiseSkills: prev.expertiseSkills.filter((s) => s !== skill),
    }));
  };

  const addResearchArea = () => {
    const clean = newResearch.trim();
    if (!clean) return;
    setFormData((prev) => ({
      ...prev,
      researchAreas: prev.researchAreas.includes(clean)
        ? prev.researchAreas
        : [...prev.researchAreas, clean],
    }));
    setNewResearch('');
  };

  const removeResearchArea = (area) => {
    setFormData((prev) => ({
      ...prev,
      researchAreas: prev.researchAreas.filter((a) => a !== area),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser?.uid || saving) return;
    setFeedback({ type: '', message: '' });

    if (!formData.name.trim() || !formData.institutionName.trim()) {
      setFeedback({ type: 'error', message: 'Full name and institution name are required.' });
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAcademicianProfile(currentUser.uid, formData);
      setFormData((prev) => ({ ...prev, ...updated }));
      setFeedback({ type: 'success', message: 'Faculty profile saved cleanly.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to save faculty profile.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading Faculty Credentials & Research Profile..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div
        className="card"
        style={{
          padding: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.55rem', marginBottom: '4px', color: 'var(--text-main)' }}>
            Faculty Profile &amp; Research Credentials
          </h1>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Maintain your teaching domain, consultancy capabilities, and institutional verification badge.
          </div>
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            backgroundColor:
              formData.verificationStatus === 'verified'
                ? 'var(--success-light)'
                : formData.verificationStatus === 'needs_review'
                  ? 'var(--danger-light)'
                  : 'rgba(245, 158, 11, 0.14)',
            color:
              formData.verificationStatus === 'verified'
                ? 'var(--success)'
                : formData.verificationStatus === 'needs_review'
                  ? 'var(--danger)'
                  : 'var(--warning)',
            fontSize: '0.82rem',
            fontWeight: 600,
          }}
        >
          {formData.verificationStatus === 'verified' ? <CheckCircle2 size={16} /> : <Clock size={16} />}
          <span>
            {formData.verificationStatus === 'verified'
              ? `Verified by ${formData.verifiedByName || 'Institute Admin'}`
              : formData.verificationStatus === 'needs_review'
                ? 'Needs Admin Review'
                : 'Pending Institute Admin Verification'}
          </span>
        </div>
      </div>

      {formData.remarks && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: 'var(--bg-glass)',
            border: '1px solid var(--border-color)',
            fontSize: '0.85rem',
            color: 'var(--text-secondary)',
          }}
        >
          <strong>Institution Admin Remarks:</strong> {formData.remarks}
        </div>
      )}

      {feedback.message && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: feedback.type === 'error' ? 'var(--danger-light)' : 'var(--success-light)',
            color: feedback.type === 'error' ? 'var(--danger)' : 'var(--success)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.86rem',
          }}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.message}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
          <User size={18} style={{ color: 'var(--warning)' }} />
          <h2 style={{ fontSize: '1.15rem', margin: 0, color: 'var(--text-main)' }}>
            Academic Appointment Details
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Full Name *</label>
            <input
              type="text"
              className="form-input"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Official Email</label>
            <input type="email" className="form-input" value={formData.email} disabled />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Institution / College Name *</label>
            <input
              type="text"
              className="form-input"
              value={formData.institutionName}
              onChange={(e) => setFormData((prev) => ({ ...prev, institutionName: e.target.value }))}
              required
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '18px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Designation</label>
            <select
              className="form-select"
              value={formData.designation}
              onChange={(e) => setFormData((prev) => ({ ...prev, designation: e.target.value }))}
            >
              {ACADEMICIAN_DESIGNATIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Department</label>
            <select
              className="form-select"
              value={formData.department}
              onChange={(e) => setFormData((prev) => ({ ...prev, department: e.target.value }))}
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Teaching / Industry Experience (Years)</label>
            <input
              type="number"
              min="0"
              max="60"
              className="form-input"
              value={formData.experienceYears}
              onChange={(e) => setFormData((prev) => ({ ...prev, experienceYears: Number(e.target.value || 0) }))}
            />
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: '18px' }}>
          <label className="form-label">Domain &amp; Technical Expertise</label>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
            <select
              className="form-select"
              style={{ flex: 1, minWidth: '220px' }}
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
            >
              <option value="">Select or type an expertise skill...</option>
              {COMMON_SKILLS.filter((s) => !formData.expertiseSkills.includes(s)).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => addSkill()}>
              <Plus size={14} /> Add Skill
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {formData.expertiseSkills.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => removeSkill(skill)}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.78rem' }}
                title="Remove skill"
              >
                {skill} <X size={13} />
              </button>
            ))}
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: '18px' }}>
          <label className="form-label">Research &amp; Consultancy Focus Areas</label>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-input"
              style={{ flex: 1, minWidth: '220px' }}
              placeholder="e.g. Federated Learning, Cloud SRE Labs"
              value={newResearch}
              onChange={(e) => setNewResearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addResearchArea();
                }
              }}
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={addResearchArea}>
              <Plus size={14} /> Add Area
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {formData.researchAreas.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => removeResearchArea(area)}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.78rem' }}
                title="Remove area"
              >
                {area} <X size={13} />
              </button>
            ))}
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: '20px' }}>
          <label className="form-label">Academic Bio &amp; Consultancy Brief</label>
          <textarea
            className="form-textarea"
            rows={4}
            placeholder="Describe courses taught, lab leadership, patents, or industry consultancy interests..."
            value={formData.bio}
            onChange={(e) => setFormData((prev) => ({ ...prev, bio: e.target.value }))}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          <Save size={16} /> {saving ? 'Saving Profile...' : 'Save Faculty Profile'}
        </button>
      </form>
    </div>
  );
}
