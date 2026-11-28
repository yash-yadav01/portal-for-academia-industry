import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getStudentProfile, updateStudentProfile, createUserProfile } from '../../services/firestoreService';
import { DEPARTMENTS } from '../../constants';
import { isValidSafeUrl } from '../../utils/urlValidation';
import LoadingSpinner from '../../components/LoadingSpinner';
import { Save, Check, User, GraduationCap, FileText, AlertCircle } from 'lucide-react';

export default function StudentProfile() {
  const { currentUser } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    photoURL: '',
    collegeName: '',
    university: '',
    degree: 'B.Tech',
    branch: 'Computer Science & Engineering',
    graduationYear: '2025',
    cgpa: '',
    activeBacklogs: '0',
    careerGoals: '',
    location: '',
    resumeURL: '',
    about: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadProfile() {
      if (!currentUser) return;
      try {
        const studentData = await getStudentProfile(currentUser.uid);
        setFormData({
          name: currentUser.name || studentData.name || '',
          email: currentUser.email || studentData.email || '',
          photoURL: currentUser.photoURL || studentData.photoURL || '',
          collegeName: studentData.collegeName || '',
          university: studentData.university || '',
          degree: studentData.degree || 'B.Tech',
          branch: studentData.branch || 'Computer Science & Engineering',
          graduationYear: studentData.graduationYear || '2025',
          cgpa: studentData.cgpa !== undefined && studentData.cgpa !== null ? String(studentData.cgpa) : '',
          activeBacklogs: studentData.activeBacklogs !== undefined && studentData.activeBacklogs !== null ? String(studentData.activeBacklogs) : '0',
          careerGoals: studentData.careerGoals || '',
          location: studentData.location || '',
          resumeURL: studentData.resumeURL || '',
          about: studentData.about || '',
        });
      } catch (err) {
        console.error('Error loading profile:', err);
        setError('Failed to load your student profile. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [currentUser]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedSuccess(false);

    if (!isValidSafeUrl(formData.photoURL)) {
      setError('Profile Picture URL must be a valid http:// or https:// link.');
      return;
    }
    if (!isValidSafeUrl(formData.resumeURL)) {
      setError('Resume Link must be a valid http:// or https:// link.');
      return;
    }

    if (formData.cgpa !== '') {
      const parsedCgpa = Number(formData.cgpa);
      if (Number.isNaN(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        setError('CGPA must be a valid number between 0 and 10.');
        return;
      }
    }

    const parsedBacklogs = formData.activeBacklogs === '' ? 0 : Number(formData.activeBacklogs);
    if (Number.isNaN(parsedBacklogs) || parsedBacklogs < 0 || parsedBacklogs > 20 || !Number.isInteger(parsedBacklogs)) {
      setError('Active backlogs must be a whole number between 0 and 20.');
      return;
    }

    setSaving(true);
    try {
      await updateStudentProfile(currentUser.uid, {
        name: formData.name,
        email: formData.email,
        photoURL: formData.photoURL,
        collegeName: formData.collegeName,
        university: formData.university,
        degree: formData.degree,
        branch: formData.branch,
        graduationYear: formData.graduationYear,
        cgpa: formData.cgpa === '' ? '' : Number(formData.cgpa),
        activeBacklogs: parsedBacklogs,
        careerGoals: formData.careerGoals,
        location: formData.location,
        resumeURL: formData.resumeURL,
        about: formData.about,
      });

      await createUserProfile({
        uid: currentUser.uid,
        name: formData.name,
        email: formData.email,
        photoURL: formData.photoURL,
        role: currentUser.role,
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err) {
      console.error('Failed to update student profile:', err);
      setError(err?.message || 'Failed to save profile changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading profile details..." />;

  return (
    <div style={{ maxWidth: '850px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem' }}>Student Profile & Academic Record</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Manage your personal information, academic credentials, and resume link for recruiter discovery.
        </p>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {savedSuccess && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Check size={18} /> Profile details saved successfully to database.
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Personal Details */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={18} style={{ color: 'var(--primary)' }} /> Basic Information
          </h3>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                name="name"
                className="form-input"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email Address (Read-only)</label>
              <input
                type="email"
                name="email"
                className="form-input"
                value={formData.email}
                disabled
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Profile Picture URL</label>
              <input
                type="url"
                name="photoURL"
                className="form-input"
                placeholder="https://..."
                value={formData.photoURL}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Current Location (City, State)</label>
              <input
                type="text"
                name="location"
                className="form-input"
                placeholder="e.g. New Delhi, India"
                value={formData.location}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* Academic Details */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <GraduationCap size={18} style={{ color: 'var(--purple)' }} /> Academic Credentials
          </h3>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">College / Institution Name</label>
              <input
                type="text"
                name="collegeName"
                className="form-input"
                placeholder="e.g. National Institute of Technology"
                value={formData.collegeName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Affiliated University</label>
              <input
                type="text"
                name="university"
                className="form-input"
                placeholder="e.g. Delhi University / Autonomous"
                value={formData.university}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Degree Program</label>
              <select
                name="degree"
                className="form-select"
                value={formData.degree}
                onChange={handleChange}
              >
                <option value="B.Tech">B.Tech / B.E.</option>
                <option value="M.Tech">M.Tech / M.E.</option>
                <option value="BCA">BCA</option>
                <option value="MCA">MCA</option>
                <option value="B.Sc">B.Sc Computer Science / IT</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Branch / Specialization</label>
              <select
                name="branch"
                className="form-select"
                value={formData.branch}
                onChange={handleChange}
              >
                {DEPARTMENTS.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Graduation Year</label>
              <select
                name="graduationYear"
                className="form-select"
                value={formData.graduationYear}
                onChange={handleChange}
              >
                <option value="2024">2024</option>
                <option value="2025">2025</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Current CGPA (0 – 10 scale)</label>
              <input
                type="number"
                name="cgpa"
                step="0.01"
                min="0"
                max="10"
                className="form-input"
                placeholder="e.g. 8.4"
                value={formData.cgpa}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Active Backlogs (Count)</label>
              <input
                type="number"
                name="activeBacklogs"
                step="1"
                min="0"
                max="20"
                className="form-input"
                placeholder="0"
                value={formData.activeBacklogs}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Resume Link (PDF URL / Google Drive)</label>
              <input
                type="url"
                name="resumeURL"
                className="form-input"
                placeholder="https://drive.google.com/..."
                value={formData.resumeURL}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* Bio / About */}
        <div className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--success)' }} /> Career Goals & Professional Summary
          </h3>

          <div className="form-group">
            <label className="form-label">Target Career Track / Goals</label>
            <input
              type="text"
              name="careerGoals"
              className="form-input"
              placeholder="e.g. Full-Stack Web Engineering, Applied AI & Machine Learning, Cloud DevOps..."
              value={formData.careerGoals}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label">About Me & Engineering Summary</label>
            <textarea
              name="about"
              rows={4}
              className="form-textarea"
              placeholder="Highlight your key interests, career goals, major engineering projects, and problem-solving focus..."
              value={formData.about}
              onChange={handleChange}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            <Save size={18} /> {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
