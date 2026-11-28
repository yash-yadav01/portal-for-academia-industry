import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createOpportunity, getRecruiterProfile } from '../../services/firestoreService';
import { COMMON_SKILLS, DEPARTMENTS, OPPORTUNITY_TYPES, OPPORTUNITY_TYPE_LIST } from '../../constants';
import LoadingSpinner from '../../components/LoadingSpinner';
import SkillTag from '../../components/SkillTag';
import { PlusCircle, Plus, ArrowLeft, Briefcase, AlertCircle } from 'lucide-react';

export default function CreateOpportunity() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [companyProfile, setCompanyProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    type: OPPORTUNITY_TYPES.INTERNSHIP,
    description: '',
    location: '',
    duration: '6 Months',
    compensation: '',
    deadline: '',
    openings: 2,
    minCGPA: '',
    graduationYears: '',
    maxBacklogs: '',
    branches: [],
    mentorName: '',
  });

  const [requiredSkills, setRequiredSkills] = useState(['Python', 'React']);
  const [preferredSkills, setPreferredSkills] = useState(['Docker']);
  const [newRequiredSkill, setNewRequiredSkill] = useState('');
  const [newPreferredSkill, setNewPreferredSkill] = useState('');

  useEffect(() => {
    async function loadRecruiter() {
      if (!currentUser) return;
      try {
        const profile = await getRecruiterProfile(currentUser.uid);
        setCompanyProfile(profile);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadRecruiter();
  }, [currentUser]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleAddRequired = (skillName) => {
    const name = skillName.trim();
    if (!name) return;
    if (!requiredSkills.some(s => s.toLowerCase() === name.toLowerCase())) {
      setRequiredSkills(prev => [...prev, name]);
    }
    setNewRequiredSkill('');
    if (error) setError('');
  };

  const handleRemoveRequired = (skillName) => {
    setRequiredSkills(prev => prev.filter(s => s.toLowerCase() !== skillName.toLowerCase()));
  };

  const handleAddPreferred = (skillName) => {
    const name = skillName.trim();
    if (!name) return;
    if (!preferredSkills.some(s => s.toLowerCase() === name.toLowerCase())) {
      setPreferredSkills(prev => [...prev, name]);
    }
    setNewPreferredSkill('');
  };

  const handleRemovePreferred = (skillName) => {
    setPreferredSkills(prev => prev.filter(s => s.toLowerCase() !== skillName.toLowerCase()));
  };

  const toggleBranch = (branchName) => {
    setFormData(prev => {
      const exists = prev.branches.includes(branchName);
      return {
        ...prev,
        branches: exists
          ? prev.branches.filter(b => b !== branchName)
          : [...prev.branches, branchName],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (requiredSkills.length === 0) {
      setError('Please add at least one required skill for compatibility matching.');
      return;
    }

    setSaving(true);
    try {
      const parsedYears = formData.graduationYears
        .split(',')
        .map(y => y.trim())
        .filter(Boolean);
      const parsedMinCgpa = formData.minCGPA !== '' ? Number(formData.minCGPA) : null;
      const parsedMaxBacklogs = formData.maxBacklogs !== '' ? Number(formData.maxBacklogs) : null;
      const hasBranches = formData.branches.length > 0;
      const eligibility =
        parsedMinCgpa !== null || parsedYears.length > 0 || parsedMaxBacklogs !== null || hasBranches
          ? {
              ...(parsedMinCgpa !== null && !Number.isNaN(parsedMinCgpa) ? { minCGPA: parsedMinCgpa } : {}),
              ...(parsedYears.length > 0 ? { graduationYears: parsedYears } : {}),
              ...(parsedMaxBacklogs !== null && !Number.isNaN(parsedMaxBacklogs) ? { maxBacklogs: parsedMaxBacklogs } : {}),
              ...(hasBranches ? { branches: formData.branches } : {}),
            }
          : null;

      await createOpportunity({
        recruiterId: currentUser.uid,
        companyName: companyProfile?.companyName || 'Recruiting Partner',
        title: formData.title,
        type: formData.type,
        description: formData.description,
        requiredSkills,
        preferredSkills,
        ...(eligibility ? { eligibility } : {}),
        ...(formData.mentorName.trim() ? { mentorName: formData.mentorName.trim() } : {}),
        location: formData.location,
        duration: formData.duration,
        compensation: formData.compensation,
        deadline: formData.deadline,
        openings: Number(formData.openings) || 1,
      });

      navigate('/recruiter/opportunities');
    } catch (err) {
      console.error('Failed to create opportunity:', err);
      setError(err?.message || 'Failed to publish opportunity. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner text="Initializing form..." />;

  return (
    <div style={{ maxWidth: '850px', margin: '0 auto' }}>
      <button
        onClick={() => navigate('/recruiter/opportunities')}
        className="btn btn-secondary btn-sm"
        style={{ marginBottom: '16px' }}
      >
        <ArrowLeft size={15} /> Back to Opportunities
      </button>

      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Briefcase style={{ color: 'var(--purple)' }} /> Post New Internship or Placement Vacancy
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Specify required technical competencies to enable automated candidate skill matching.
        </p>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px' }}>Opportunity Overview</h3>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Position / Job Title</label>
              <input
                type="text"
                name="title"
                className="form-input"
                placeholder="e.g. Full Stack React Developer Intern"
                value={formData.title}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Opportunity Type</label>
              <select
                name="type"
                className="form-select"
                value={formData.type}
                onChange={handleChange}
              >
                {OPPORTUNITY_TYPE_LIST.map(t => (
                  <option key={t} value={t}>{t === OPPORTUNITY_TYPES.JOB ? 'Full-Time Job Placement' : t}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Work Location / Model</label>
              <input
                type="text"
                name="location"
                className="form-input"
                placeholder="e.g. Bengaluru (Hybrid) or Remote"
                value={formData.location}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Duration</label>
              <input
                type="text"
                name="duration"
                className="form-input"
                placeholder="e.g. 6 Months or Full-Time"
                value={formData.duration}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Compensation (Stipend / CTC)</label>
              <input
                type="text"
                name="compensation"
                className="form-input"
                placeholder="e.g. ₹35,000 / month or ₹12 LPA"
                value={formData.compensation}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Application Deadline</label>
              <input
                type="date"
                name="deadline"
                className="form-input"
                value={formData.deadline}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Number of Vacancies / Openings</label>
              <input
                type="number"
                name="openings"
                className="form-input"
                min="1"
                value={formData.openings}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Minimum CGPA Eligibility (Optional)</label>
              <input
                type="number"
                name="minCGPA"
                step="0.1"
                min="0"
                max="10"
                className="form-input"
                placeholder="e.g. 7.0 (leave blank for none)"
                value={formData.minCGPA}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Eligible Graduation Years (Optional)</label>
              <input
                type="text"
                name="graduationYears"
                className="form-input"
                placeholder="e.g. 2025, 2026"
                value={formData.graduationYears}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Maximum Active Backlogs (Optional)</label>
              <input
                type="number"
                name="maxBacklogs"
                min="0"
                max="10"
                className="form-input"
                placeholder="e.g. 0 (leave blank for no limit)"
                value={formData.maxBacklogs}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Industry Mentor / Lead (Optional)</label>
              <input
                type="text"
                name="mentorName"
                className="form-input"
                placeholder="e.g. Vikram Malhotra (Principal Architect)"
                value={formData.mentorName}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Eligible Engineering Branches (Optional — leave unchecked for all branches)</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)' }}>
              {DEPARTMENTS.map(dept => {
                const checked = formData.branches.includes(dept);
                return (
                  <label
                    key={dept}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.82rem',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      border: `1px solid ${checked ? 'var(--primary)' : 'var(--border-color)'}`,
                      backgroundColor: checked ? 'var(--primary-light)' : 'var(--bg-card)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBranch(dept)}
                    />
                    {dept}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Detailed Job Description & Responsibilities</label>
            <textarea
              name="description"
              rows={4}
              className="form-textarea"
              placeholder="Detail key responsibilities, project scope, team mentorship, and daily workflows..."
              value={formData.description}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        {/* Required Skills Section */}
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '8px' }}>
            Required Skills <span style={{ color: 'var(--danger)' }}>*</span>
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
            These skills are strictly evaluated by the skill matching engine to calculate candidate compatibility.
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <select
              className="form-select"
              style={{ flex: 1, minWidth: '180px' }}
              value=""
              onChange={(e) => handleAddRequired(e.target.value)}
            >
              <option value="">-- Add from Common Skill List --</option>
              {COMMON_SKILLS.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <input
              type="text"
              className="form-input"
              style={{ flex: 1, minWidth: '180px' }}
              placeholder="Or type custom requirement..."
              value={newRequiredSkill}
              onChange={(e) => setNewRequiredSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddRequired(newRequiredSkill);
                }
              }}
            />

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleAddRequired(newRequiredSkill)}
            >
              <Plus size={16} /> Add
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', minHeight: '42px', padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)' }}>
            {requiredSkills.length === 0 ? (
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No required skills specified yet.</span>
            ) : (
              requiredSkills.map(skill => (
                <SkillTag
                  key={skill}
                  name={skill}
                  showIcon={false}
                  onRemove={handleRemoveRequired}
                />
              ))
            )}
          </div>
        </div>

        {/* Preferred Skills */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '8px' }}>Preferred / Bonus Skills (Optional)</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
            Secondary competencies that give candidates an edge in review.
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-input"
              style={{ flex: 1, minWidth: '220px' }}
              placeholder="Type preferred bonus tool (e.g. Docker, GraphQL)..."
              value={newPreferredSkill}
              onChange={(e) => setNewPreferredSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddPreferred(newPreferredSkill);
                }
              }}
            />

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleAddPreferred(newPreferredSkill)}
            >
              <Plus size={16} /> Add
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', minHeight: '42px', padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)' }}>
            {preferredSkills.length === 0 ? (
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No preferred skills added.</span>
            ) : (
              preferredSkills.map(skill => (
                <SkillTag
                  key={skill}
                  name={skill}
                  showIcon={false}
                  onRemove={handleRemovePreferred}
                />
              ))
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button
            type="button"
            className="btn btn-secondary btn-lg"
            onClick={() => navigate('/recruiter/opportunities')}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ backgroundColor: 'var(--purple)' }}
            disabled={saving}
          >
            <PlusCircle size={18} /> {saving ? 'Publishing...' : 'Publish Opportunity'}
          </button>
        </div>
      </form>
    </div>
  );
}
