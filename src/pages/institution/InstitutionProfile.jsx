import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getInstitutionProfile, updateInstitutionProfile } from '../../services/firestoreService';
import { isValidSafeUrl } from '../../utils/urlValidation';
import LoadingSpinner from '../../components/LoadingSpinner';
import { Building2, Save, Check, AlertCircle } from 'lucide-react';

export default function InstitutionProfile() {
  const { currentUser } = useAuth();
  const [formData, setFormData] = useState({
    institutionName: '',
    university: '',
    accreditation: '',
    tpoName: '',
    officialEmail: '',
    location: '',
    website: '',
    about: '',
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
        const data = await getInstitutionProfile(currentUser.uid);
        if (data) {
          setFormData({
            institutionName: data.institutionName || '',
            university: data.university || '',
            accreditation: data.accreditation || '',
            tpoName: data.tpoName || '',
            officialEmail: data.officialEmail || currentUser.email || '',
            location: data.location || '',
            website: data.website || '',
            about: data.about || '',
          });
          if (data._permissionLimited) {
            setPermissionNotice(
              'Cloud Firestore read access for institutions is restricted. Publish firestore.rules in Firebase Console to load and save synced institutional profiles.'
            );
          }
        }
      } catch (err) {
        console.error('Error loading institution profile:', err);
        setError('Could not load institution profile. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser || saving) return;
    setError('');
    setSavedSuccess(false);

    if (!formData.institutionName.trim()) {
      setError('Institution name is required.');
      return;
    }
    if (!isValidSafeUrl(formData.website)) {
      setError('Official Website URL must start with http:// or https://.');
      return;
    }

    setSaving(true);
    try {
      await updateInstitutionProfile(currentUser.uid, {
        institutionName: formData.institutionName.trim(),
        university: formData.university.trim(),
        accreditation: formData.accreditation.trim(),
        tpoName: formData.tpoName.trim(),
        officialEmail: formData.officialEmail.trim(),
        location: formData.location.trim(),
        website: formData.website.trim(),
        about: formData.about.trim(),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err) {
      console.error('Error saving institution profile:', err);
      setError(err?.message || 'Failed to save institution profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading institution profile..." />;

  return (
    <div style={{ maxWidth: '820px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Building2 style={{ color: 'var(--success)' }} /> Institution & Training &amp; Placement Cell Profile
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Maintain official institutional credentials, accreditation details, and T&amp;P Cell contacts for industry collaboration partners.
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
        <div role="status" style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Check size={18} /> Institution profile updated successfully.
        </div>
      )}

      <form onSubmit={handleSubmit} className="card">
        <div className="grid-2" style={{ marginBottom: '16px' }}>
          <div className="form-group">
            <label className="form-label">Institution / College Name *</label>
            <input
              type="text"
              name="institutionName"
              className="form-input"
              value={formData.institutionName}
              onChange={handleChange}
              placeholder="e.g. National Institute of Technology, Delhi"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Affiliating University / Classification</label>
            <input
              type="text"
              name="university"
              className="form-input"
              value={formData.university}
              onChange={handleChange}
              placeholder="e.g. Institute of National Importance"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Accreditation &amp; Rankings (NAAC / NIRF / NBA)</label>
            <input
              type="text"
              name="accreditation"
              className="form-input"
              value={formData.accreditation}
              onChange={handleChange}
              placeholder="e.g. NAAC A++ · NIRF Rank Band 51-100"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Campus Location</label>
            <input
              type="text"
              name="location"
              className="form-input"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g. New Delhi, India"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Dean / Training &amp; Placement Officer</label>
            <input
              type="text"
              name="tpoName"
              className="form-input"
              value={formData.tpoName}
              onChange={handleChange}
              placeholder="e.g. Dr. Sunita Rao"
            />
          </div>

          <div className="form-group">
            <label className="form-label">Official T&amp;P Contact Email</label>
            <input
              type="email"
              name="officialEmail"
              className="form-input"
              value={formData.officialEmail}
              onChange={handleChange}
              placeholder="placement@institution.ac.in"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Official Website URL</label>
          <input
            type="url"
            name="website"
            className="form-input"
            value={formData.website}
            onChange={handleChange}
            placeholder="https://institution.ac.in"
          />
        </div>

        <div className="form-group">
          <label className="form-label">Placement &amp; Collaboration Charter</label>
          <textarea
            name="about"
            rows={4}
            className="form-textarea"
            value={formData.about}
            onChange={handleChange}
            placeholder="Describe institutional focus areas, engineering departments, and industry apprenticeship guidelines..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            <Save size={18} /> {saving ? 'Saving...' : 'Save Institution Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
