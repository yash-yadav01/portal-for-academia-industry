import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAcademicianProfile,
  getIndustryPrograms,
  getFacultyApplicationsByAcademician,
  applyToIndustryProgram,
} from '../../services/firestoreService';
import { ACADEMICIAN_PROGRAM_CATEGORIES } from '../../constants';
import { sanitizeSafeUrl } from '../../utils/urlValidation';
import {
  BookOpen,
  Search,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  Send,
} from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AcademicianPrograms() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [applications, setApplications] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [statement, setStatement] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadData = useCallback(async () => {
    if (!currentUser?.uid) return;
    setLoading(true);
    try {
      const [prof, progs, apps] = await Promise.all([
        getAcademicianProfile(currentUser.uid),
        getIndustryPrograms({ audience: 'academician' }),
        getFacultyApplicationsByAcademician(currentUser.uid),
      ]);
      setProfile(prof);
      setPrograms(progs || []);
      setApplications(apps || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to load industry programs.' });
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const appliedMap = new Map(applications.map((a) => [a.programId, a]));

  const filteredPrograms = programs.filter((prog) => {
    if (categoryFilter !== 'all' && prog.category !== categoryFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const haystack = `${prog.title} ${prog.companyName} ${prog.category} ${(prog.skillsCovered || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    }
    return true;
  });

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!selectedProgram || submitting || !currentUser?.uid) return;
    setFeedback({ type: '', message: '' });
    setSubmitting(true);
    try {
      const created = await applyToIndustryProgram({
        program: selectedProgram,
        academicianId: currentUser.uid,
        applicantName: profile?.name || currentUser.name || 'Faculty Member',
        department: profile?.department || '',
        institutionName: profile?.institutionName || '',
        researchFocus: (profile?.researchAreas || []).slice(0, 2).join(', '),
        statement,
      });
      setApplications((prev) => [created, ...prev]);
      setSelectedProgram(null);
      setStatement('');
      setFeedback({
        type: 'success',
        message: `Application submitted for "${created.programTitle}". Track review updates in My Applications.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to submit application.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading Faculty Internships, FDPs & Research Calls..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <BookOpen size={20} style={{ color: 'var(--warning)' }} />
          <h1 style={{ fontSize: '1.55rem', margin: 0, color: 'var(--text-main)' }}>
            Industry Programs, FDPs &amp; Research Grants
          </h1>
        </div>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: '0 0 18px' }}>
          Explore faculty internships, industrial training residencies, AICTE-aligned FDPs, consultancy projects, and collaborative R&amp;D tracks published by industry partners.
        </p>

        {/* Interactive Filter Controls */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search by title, company, or technology..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '230px' }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Program Categories ({programs.length})</option>
            {ACADEMICIAN_PROGRAM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
      </div>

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

      {/* Program List */}
      {filteredPrograms.length === 0 ? (
        <div className="card" style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No faculty programs match your current filter. Try clearing the search box or switching categories.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
          {filteredPrograms.map((prog) => {
            const existingApp = appliedMap.get(prog.id);
            const safeExtUrl = sanitizeSafeUrl(prog.externalUrl || '');
            return (
              <div key={prog.id} className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--warning)' }}>
                  {prog.category} · {prog.companyName}
                </div>
                <h2 style={{ fontSize: '1.08rem', margin: 0, color: 'var(--text-main)' }}>
                  {prog.title}
                </h2>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {prog.duration} · {prog.mode} · {prog.seats || 20} seats
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0, flex: 1 }}>
                  {prog.description}
                </p>

                {Array.isArray(prog.skillsCovered) && prog.skillsCovered.length > 0 && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    <strong>Focus Areas:</strong> {prog.skillsCovered.join(' · ')}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '10px', borderTop: '1px solid var(--border-color)', flexWrap: 'wrap' }}>
                  {safeExtUrl ? (
                    <a
                      href={safeExtUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.8rem', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 600 }}
                    >
                      Program Brief <ExternalLink size={13} />
                    </a>
                  ) : (
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {prog.certificateIncluded ? 'Certificate Eligible' : 'Industry Collaboration'}
                    </span>
                  )}

                  {existingApp ? (
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <CheckCircle2 size={15} /> Applied ({existingApp.status})
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setSelectedProgram(prog);
                        setStatement('');
                      }}
                    >
                      Apply / Nominate
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Application Modal / Inline Drawer */}
      {selectedProgram && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1000,
          }}
        >
          <div className="card" style={{ maxWidth: '520px', width: '100%', padding: '24px' }}>
            <h2 style={{ fontSize: '1.2rem', margin: '0 0 6px', color: 'var(--text-main)' }}>
              Apply to {selectedProgram.title}
            </h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
              {selectedProgram.companyName} · {selectedProgram.category}
            </div>

            <form onSubmit={handleApplySubmit}>
              <div className="form-group">
                <label className="form-label">Proposal / Curriculum Impact Statement *</label>
                <textarea
                  className="form-textarea"
                  rows={4}
                  placeholder="Share how this residency, FDP, or research grant aligns with your lab or department curriculum..."
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedProgram(null)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                  <Send size={14} /> {submitting ? 'Submitting...' : 'Submit Faculty Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
