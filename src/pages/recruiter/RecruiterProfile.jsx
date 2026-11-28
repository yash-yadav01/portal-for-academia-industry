import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getRecruiterProfile, updateRecruiterProfile } from '../../services/firestoreService';
import { isValidSafeUrl } from '../../utils/urlValidation';
import LoadingSpinner from '../../components/LoadingSpinner';
import { Save, Check, AlertCircle } from 'lucide-react';

export default function RecruiterProfile() {
  const { currentUser } = useAuth();
  const [formData, setFormData] = useState({
    companyName: '',
    industry: 'Enterprise Software & Cloud',
    description: '',
    website: '',
    location: '',
    logoURL: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState('');
  const [permissionNotice, setPermissionNotice] = useState('');

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const data = await getRecruiterProfile(currentUser.uid);
        if (data) {
          setFormData({
            companyName: data.companyName || '',
            industry: data.industry || 'Enterprise Software & Cloud',
            description: data.description || '',
            website: data.website || '',
            location: data.location || '',
            logoURL: data.logoURL || '',
          });
          if (data._permissionLimited) {
            setPermissionNotice('Cloud Firestore read access for recruiters is restricted. Publish firestore.rules in Firebase Console to load and save synced company profiles.');
          }
        }
      } catch (err) {
        console.error('Error loading recruiter profile:', err);
        setError('Could not load company profile. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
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

    if (!isValidSafeUrl(formData.website)) {
      setError('Official Website URL must be a valid http:// or https:// link.');
      return;
    }
    if (!isValidSafeUrl(formData.logoURL)) {
      setError('Company Logo URL must be a valid http:// or https:// link.');
      return;
    }

    setSaving(true);
    try {
      await updateRecruiterProfile(currentUser.uid, formData);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err) {
      console.error('Error saving recruiter profile:', err);
      setError(err?.message || 'Failed to save company profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading company profile..." />;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem' }}>Company Profile & Hiring Identity</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Information configured here is presented to students browsing your open internships and placement vacancies.
        </p>
      </div>

      {permissionNotice && !error && (
        <div role="status" style={{ padding: '12px 16px', backgroundColor: 'var(--warning-light)', color: 'var(--text-main)', border: '1px solid var(--warning-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
          <AlertCircle size={18} style={{ color: 'var(--warning)', flexShrink: 0 }} /> {permissionNotice}
        </div>
      )}

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {savedSuccess && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Check size={18} /> Company profile updated successfully!
        </div>
      )}

      <form onSubmit={handleSubmit} className="card">
        <div className="grid-2" style={{ marginBottom: '16px' }}>
          <div className="form-group">
            <label className="form-label">Company / Organization Name</label>
            <input
              type="text"
              name="companyName"
              className="form-input"
              value={formData.companyName}
              onChange={handleChange}
              placeholder="e.g. Acme Tech Solutions"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Industry Sector</label>
            <input
              type="text"
              name="industry"
              className="form-input"
              value={formData.industry}
              onChange={handleChange}
              placeholder="e.g. Information Technology / Fintech / AI"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Headquarters / Office Location</label>
            <input
              type="text"
              name="location"
              className="form-input"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g. Bengaluru, India"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Official Website URL</label>
            <input
              type="url"
              name="website"
              className="form-input"
              value={formData.website}
              onChange={handleChange}
              placeholder="https://acme.io"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Company Logo URL</label>
          <input
            type="url"
            name="logoURL"
            className="form-input"
            value={formData.logoURL}
            onChange={handleChange}
            placeholder="https://..."
          />
        </div>

        <div className="form-group">
          <label className="form-label">About the Company & Work Culture</label>
          <textarea
            name="description"
            rows={4}
            className="form-textarea"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe your organization's mission, technology stack, internship learning opportunities, and work culture..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            <Save size={18} /> {saving ? 'Saving...' : 'Save Company Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
