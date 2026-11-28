import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAllStudents,
  getStudentPortfolioDocuments,
  verifyPortfolioDocument,
} from '../../services/firestoreService';
import { DEPARTMENTS, COMMON_SKILLS } from '../../constants';
import SkillTag from '../../components/SkillTag';
import SearchBar from '../../components/SearchBar';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import { sanitizeSafeUrl, sanitizeSafeMediaUrl } from '../../utils/urlValidation';
import {
  Users,
  GraduationCap,
  MapPin,
  FileText,
  FolderKanban,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';

export default function StudentDirectory() {
  const { currentUser } = useAuth();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedSkill, setSelectedSkill] = useState('all');

  // Portfolio Verification Modal
  const [activeStudent, setActiveStudent] = useState(null);
  const [studentDocs, setStudentDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [verifyingDocId, setVerifyingDocId] = useState(null);
  const [remarksMap, setRemarksMap] = useState({});

  useEffect(() => {
    async function loadStudents() {
      setError('');
      try {
        const data = await getAllStudents();
        setStudents(data);
      } catch (err) {
        console.error(err);
        setError('Failed to load student directory. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadStudents();
  }, []);

  const openPortfolioModal = async (student) => {
    setActiveStudent(student);
    setLoadingDocs(true);
    setError('');
    try {
      const docs = await getStudentPortfolioDocuments(student.uid);
      setStudentDocs(docs || []);
    } catch (err) {
      console.error(err);
      setError('Could not load student portfolio documents.');
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleVerifyDocument = async (docId, verificationStatus) => {
    setVerifyingDocId(docId);
    setError('');
    try {
      const remarks = remarksMap[docId] || '';
      const updated = await verifyPortfolioDocument(docId, {
        verificationStatus,
        verifiedBy: currentUser?.uid || '',
        verifiedByName: currentUser?.name || 'Institution Admin',
        remarks,
      });
      if (updated) {
        setStudentDocs((prev) =>
          prev.map((d) => (d.id === docId ? { ...d, ...updated } : d))
        );
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Failed to update document verification status.');
    } finally {
      setVerifyingDocId(null);
    }
  };

  if (loading) return <LoadingSpinner text="Retrieving student records..." />;

  const filteredStudents = students.filter(student => {
    if (selectedDept !== 'all' && student.branch !== selectedDept) return false;
    if (selectedYear !== 'all' && student.graduationYear !== selectedYear) return false;
    if (selectedSkill !== 'all') {
      const hasSkill = (student.skills || []).some(
        s => (s.name || s).toLowerCase() === selectedSkill.toLowerCase()
      );
      if (!hasSkill) return false;
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const matchName = (student.name || '').toLowerCase().includes(query);
      const matchCollege = (student.collegeName || '').toLowerCase().includes(query);
      const matchBranch = (student.branch || '').toLowerCase().includes(query);
      const matchSkills = (student.skills || []).some(s => (s.name || s).toLowerCase().includes(query));
      return matchName || matchCollege || matchBranch || matchSkills;
    }
    return true;
  });

  return (
    <div>
      {error && (
        <div className="alert alert-danger" style={{ marginBottom: '20px' }}>
          {error}
        </div>
      )}

      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users style={{ color: 'var(--primary)' }} /> Student Competency Directory
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Search and filter enrolled students across academic branches, graduation cohorts, and verify uploaded portfolio documents.
        </p>
      </div>

      {/* Filter Controls */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '12px' }}>
          <div>
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by student name or skill..."
            />
          </div>

          <div>
            <select
              className="form-select"
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
            >
              <option value="all">All Departments / Branches</option>
              {DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              className="form-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="all">All Cohort Years</option>
              <option value="2024">Class of 2024</option>
              <option value="2025">Class of 2025</option>
              <option value="2026">Class of 2026</option>
              <option value="2027">Class of 2027</option>
            </select>
          </div>

          <div>
            <select
              className="form-select"
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value)}
            >
              <option value="all">Filter by Skill Tag</option>
              {COMMON_SKILLS.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Students List */}
      {filteredStudents.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students found"
          description="Try broadening your department, cohort, or skill filter selections."
        />
      ) : (
        <div className="grid-2">
          {filteredStudents.map(student => {
            const safeResumeUrl = sanitizeSafeUrl(student.resumeURL);
            return (
              <div key={student.uid} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div>
                    <h3 style={{ fontSize: '1.1rem' }}>{student.name || 'Student Candidate'}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      <GraduationCap size={15} />
                      <span>{student.degree} {student.branch}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '2px' }}>
                      Cohort: Class of {student.graduationYear} • {student.collegeName}
                      {student.cgpa ? ` • CGPA: ${student.cgpa}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {safeResumeUrl && (
                      <a
                        href={safeResumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        <FileText size={13} /> Resume
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openPortfolioModal(student)}
                      className="btn btn-secondary btn-sm"
                    >
                      <FolderKanban size={13} /> Portfolio
                    </button>
                  </div>
                </div>

                {student.location && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    <MapPin size={13} /> {student.location}
                  </div>
                )}

                {student.about && (
                  <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {student.about}
                  </p>
                )}

                <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                    VERIFIED COMPETENCIES:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {(student.skills || []).length === 0 ? (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>No skills added</span>
                    ) : (
                      (student.skills || []).map(s => (
                        <SkillTag
                          key={s.name || s}
                          name={s.name || s}
                          level={s.level}
                          showIcon={false}
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Portfolio Verification Modal */}
      <Modal
        isOpen={Boolean(activeStudent)}
        onClose={() => setActiveStudent(null)}
        title={`Portfolio & Credentials — ${activeStudent?.name || 'Student'}`}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setActiveStudent(null)} className="btn btn-secondary">
              Close
            </button>
          </div>
        }
      >
        {loadingDocs ? (
          <LoadingSpinner text="Loading portfolio documents..." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {activeStudent?.degree} {activeStudent?.branch} · Cohort {activeStudent?.graduationYear}
              {activeStudent?.cgpa ? ` · CGPA: ${activeStudent.cgpa}` : ''}
              {Array.isArray(activeStudent?.projects) && ` · Projects: ${activeStudent.projects.length}`}
            </div>

            {studentDocs.length === 0 ? (
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', padding: '12px 0' }}>
                No uploaded portfolio documents found for this student yet.
              </p>
            ) : (
              studentDocs.map((docItem) => (
                <div key={docItem.id} style={{ padding: '12px', borderRadius: 'var(--border-radius)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-glass)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{docItem.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {docItem.type} {docItem.issuer ? `· ${docItem.issuer}` : ''}
                      </div>
                    </div>
                    <span style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: docItem.verificationStatus === 'verified' ? 'var(--success)' : docItem.verificationStatus === 'needs_revision' ? 'var(--danger)' : 'var(--warning)',
                    }}>
                      {docItem.verificationStatus === 'verified' ? 'Verified' : docItem.verificationStatus === 'needs_revision' ? 'Needs Revision' : 'Pending'}
                    </span>
                  </div>

                  {(() => {
                    const safeDocUrl = sanitizeSafeMediaUrl(docItem.downloadURL);
                    if (!safeDocUrl) return null;
                    return (
                      <a
                        href={safeDocUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={safeDocUrl.startsWith('data:') ? (docItem.fileName || `${docItem.title || 'document'}.pdf`) : undefined}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', marginBottom: '8px' }}
                      >
                        <ExternalLink size={12} /> Open Uploaded File
                      </a>
                    );
                  })()}

                  <input
                    type="text"
                    className="form-input"
                    style={{ marginBottom: '8px', fontSize: '0.8rem' }}
                    placeholder="Optional verification remark..."
                    value={remarksMap[docItem.id] ?? docItem.remarks ?? ''}
                    onChange={(e) => setRemarksMap((prev) => ({ ...prev, [docItem.id]: e.target.value }))}
                  />

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      disabled={verifyingDocId === docItem.id}
                      onClick={() => handleVerifyDocument(docItem.id, 'verified')}
                      className="btn btn-secondary btn-sm"
                      style={{ color: 'var(--success)' }}
                    >
                      <CheckCircle2 size={13} /> Verify
                    </button>
                    <button
                      type="button"
                      disabled={verifyingDocId === docItem.id}
                      onClick={() => handleVerifyDocument(docItem.id, 'needs_revision')}
                      className="btn btn-secondary btn-sm"
                      style={{ color: 'var(--danger)' }}
                    >
                      <AlertTriangle size={13} /> Request Revision
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
