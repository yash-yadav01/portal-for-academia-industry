import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  verifyCompletionCertificate,
  getStudentApplications,
  getRecruiterApplications,
  getAllApplications,
  getFacultyApplicationsByAcademician,
} from '../services/firestoreService';
import { ROLES, normalizeRole, getDashboardPath } from '../constants';
import { sanitizeSafeUrl } from '../utils/urlValidation';
import {
  ShieldCheck,
  Search,
  Award,
  Building,
  UserCheck,
  Clock,
  Calendar,
  AlertCircle,
  XCircle,
  Printer,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';

export default function CertificateVerification() {
  const { currentUser, userRole } = useAuth();
  const normalizedRole = normalizeRole(userRole);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [queryId, setQueryId] = useState(initialId);
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [scopedCertificates, setScopedCertificates] = useState([]);

  const runVerification = async (targetId) => {
    const clean = String(targetId || '').trim();
    if (!clean) {
      setError('Enter a Certificate ID to verify (for example, CERT-SIH-2026-000104).');
      setResult(null);
      return;
    }
    setSearching(true);
    setError('');
    try {
      const verification = await verifyCompletionCertificate(clean, {
        actorUid: currentUser?.uid || '',
      });
      setResult(verification);
      setSearchParams({ id: clean });
    } catch (err) {
      console.error('Certificate verification error:', err);
      setError(err?.message || 'Could not complete certificate lookup.');
      setResult(null);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      setQueryId(initialId);
      runVerification(initialId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialId]);

  useEffect(() => {
    let active = true;
    async function loadScopedCertificates() {
      if (!currentUser?.uid) return;
      try {
        let issued = [];
        if (normalizedRole === ROLES.ACADEMICIAN) {
          const facApps = await getFacultyApplicationsByAcademician(currentUser.uid);
          issued = (facApps || [])
            .filter((a) => a?.status === 'completed' && a?.certificateId)
            .map((a) => ({
              certificateId: a.certificateId,
              grade: 'FDP Completed',
              hours: 30,
            }));
        } else {
          let apps = [];
          if (normalizedRole === ROLES.STUDENT) {
            apps = await getStudentApplications(currentUser.uid);
          } else if (normalizedRole === ROLES.RECRUITER) {
            apps = await getRecruiterApplications(currentUser.uid);
          } else if (normalizedRole === ROLES.INSTITUTION_ADMIN) {
            apps = await getAllApplications();
          }
          issued = (apps || [])
            .filter((a) => a?.completionRecord?.status === 'completed' && a.completionRecord?.certificateId)
            .map((a) => ({
              certificateId: a.completionRecord.certificateId,
              grade: a.completionRecord.finalGrade || 'Completed',
              hours: a.completionRecord.totalHours || 0,
            }));
        }
        if (active) {
          setScopedCertificates(issued.slice(0, 6));
        }
      } catch (_) {
        // Ignore optional shortcut list failures
      }
    }
    loadScopedCertificates();
    return () => {
      active = false;
    };
  }, [currentUser, normalizedRole]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runVerification(queryId);
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '22px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ShieldCheck size={22} style={{ color: 'var(--success)' }} />
            Credential &amp; Completion Certificate Verification
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Verify official SkillBridge-Ai internship credentials (<span style={{ fontFamily: 'monospace' }}>CERT-SIH-...</span>), faculty FDP credentials (<span style={{ fontFamily: 'monospace' }}>CERT-FDP-...</span>), or institution-verified external certification IDs.
          </p>
        </div>
        <Link to={getDashboardPath(userRole)} className="btn btn-secondary btn-sm">
          Back to Dashboard
        </Link>
      </div>

      {/* Lookup Card */}
      <div className="card" style={{ padding: '22px', marginBottom: '20px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 300px' }}>
            <label htmlFor="certificate-id-input" className="form-label" style={{ marginBottom: '6px' }}>
              Certificate / External Credential ID
            </label>
            <input
              id="certificate-id-input"
              type="text"
              className="form-input"
              placeholder="e.g. CERT-SIH-2026-000104, CERT-FDP-2026-..., or NPTEL ID"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              style={{ fontFamily: 'monospace', letterSpacing: '0.03em' }}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={searching} style={{ height: '42px' }}>
            <Search size={16} /> {searching ? 'Verifying...' : 'Verify Credential'}
          </button>
        </form>

        {scopedCertificates.length > 0 && (
          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Issued Credentials in Your Workspace Scope
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {scopedCertificates.map((item) => (
                <button
                  key={item.certificateId}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setQueryId(item.certificateId);
                    runVerification(item.certificateId);
                  }}
                  style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                >
                  <Award size={13} style={{ color: 'var(--success)' }} /> {item.certificateId} ({item.hours} hrs)
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            border: '1px solid var(--danger-glow)',
            borderRadius: 'var(--border-radius)',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* Result Display */}
      {result && result.valid && (
        <div
          className="card"
          style={{
            padding: '26px',
            borderColor: 'var(--success-glow)',
            background: 'var(--bg-card)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '14px',
              paddingBottom: '18px',
              borderBottom: '1px solid var(--border-color)',
              marginBottom: '20px',
            }}
          >
            <div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: 'var(--success)',
                  backgroundColor: 'var(--success-light)',
                  border: '1px solid var(--success-glow)',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  marginBottom: '10px',
                }}
              >
                <CheckCircle2 size={14} /> Authentic Verified Credential
              </div>
              <h3 style={{ fontSize: '1.35rem', color: 'var(--text-main)' }}>
                {result.opportunityTitle}
              </h3>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px', fontFamily: 'monospace' }}>
                Registry ID: <strong style={{ color: 'var(--text-main)' }}>{result.certificateId}</strong> · {result.verificationScope}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => typeof window !== 'undefined' && window.print && window.print()}
            >
              <Printer size={15} /> Print Verification
            </button>
          </div>

          <div className="grid-2" style={{ gap: '16px', marginBottom: '18px' }}>
            <div style={{ padding: '14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <UserCheck size={14} style={{ color: 'var(--primary)' }} /> Candidate Recipient
              </div>
              <div style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-main)' }}>{result.candidateName}</div>
              <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {result.branch}{result.graduationYear ? ` · Class of ${result.graduationYear}` : ''}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>{result.collegeName}</div>
            </div>

            <div style={{ padding: '14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Building size={14} style={{ color: 'var(--purple)' }} /> Issuing Industry Partner
              </div>
              <div style={{ fontSize: '1.02rem', fontWeight: 700, color: 'var(--text-main)' }}>{result.companyName}</div>
              <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Engagement Type: {result.opportunityType}{result.duration ? ` · ${result.duration}` : ''}
              </div>
              {result.mentorName && (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Verified Signatory: {result.mentorName}
                </div>
              )}
            </div>
          </div>

          <div className="grid-3" style={{ gap: '12px', marginBottom: '18px' }}>
            <div style={{ padding: '12px 14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Final Evaluation</div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--success)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Award size={15} /> {result.finalGrade}
              </div>
            </div>

            <div style={{ padding: '12px 14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Verified Work Hours</div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
                <Clock size={15} style={{ color: 'var(--primary)' }} /> {result.totalHours} hrs
              </div>
            </div>

            <div style={{ padding: '12px 14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Completion Date</div>
              <div style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
                <Calendar size={15} style={{ color: 'var(--purple)' }} />{' '}
                {result.completedAt ? new Date(result.completedAt).toLocaleDateString() : 'Recorded'}
              </div>
            </div>
          </div>

          {result.mentorRemarks && (
            <div style={{ padding: '14px', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--success-light)', border: '1px solid var(--success-glow)' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Official Mentor / Authority Sign-Off Remarks
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-main)', lineHeight: 1.55 }}>{result.mentorRemarks}</p>
            </div>
          )}

          {sanitizeSafeUrl(result.verificationUrl) && (
            <div style={{ marginTop: '14px' }}>
              <a
                href={sanitizeSafeUrl(result.verificationUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Verify on External Provider Portal <ExternalLink size={14} />
              </a>
            </div>
          )}
        </div>
      )}

      {result && !result.valid && (
        <div
          className="card"
          style={{
            padding: '24px',
            borderColor: 'var(--danger-glow)',
            backgroundColor: 'var(--danger-light)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '14px',
          }}
        >
          <XCircle size={24} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--danger)', marginBottom: '4px' }}>
              No Matching Verified Credential Found
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-main)', lineHeight: 1.5 }}>
              No completed engagement record matched Certificate ID <strong style={{ fontFamily: 'monospace' }}>{result.certificateId}</strong> within your authorized registry view. Double-check the ID format (for example, <span style={{ fontFamily: 'monospace' }}>CERT-SIH-2026-000104</span>) or ask the issuing organization to confirm completion sign-off.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
