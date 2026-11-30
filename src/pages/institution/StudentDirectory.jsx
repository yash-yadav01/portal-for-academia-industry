import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAllStudents,
  getStudentPortfolioDocuments,
  verifyPortfolioDocument,
  getAllAcademicians,
  verifyAcademicianProfile,
  getInstitutionalRecords,
  importInstitutionalRecordsBatch,
  getInstitutionProfile,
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
  UploadCloud,
  Download,
  ShieldCheck,
  Clock,
  BookOpen,
} from 'lucide-react';

const SAMPLE_ROSTER_CSV = [
  'name,email,rollNumber,branch,degree,graduationYear,cgpa,activeBacklogs',
  'Aarav Sharma,aarav.sharma@nit.edu.in,22CS101,Computer Science & Engineering,B.Tech,2026,8.74,0',
  'Diya Verma,diya.verma@nit.edu.in,22IT108,Information Technology,B.Tech,2026,9.12,0',
  'Rohan Kulkarni,rohan.k@nit.edu.in,23AI042,Data Science & AI,B.Tech,2027,8.35,0',
].join('\n');

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseRosterCsv(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { validRows: [], skippedRows: [], headerError: 'CSV must contain a header row and at least one student row.' };
  }

  const rawHeaders = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[\s_-]+/g, ''));
  const findCol = (aliases) => rawHeaders.findIndex((h) => aliases.includes(h));

  const nameIdx = findCol(['name', 'studentname', 'fullname']);
  const emailIdx = findCol(['email', 'emailaddress', 'studentemail']);
  const rollIdx = findCol(['rollnumber', 'rollno', 'roll', 'regno', 'registrationnumber']);
  const branchIdx = findCol(['branch', 'department', 'dept']);
  const degreeIdx = findCol(['degree', 'program']);
  const yearIdx = findCol(['graduationyear', 'year', 'batch', 'cohort']);
  const cgpaIdx = findCol(['cgpa', 'gpa']);
  const backlogsIdx = findCol(['activebacklogs', 'backlogs']);

  if (nameIdx < 0 || emailIdx < 0) {
    return {
      validRows: [],
      skippedRows: [],
      headerError: 'CSV header must include at least "name" and "email" columns.',
    };
  }

  const validRows = [];
  const skippedRows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const name = (cols[nameIdx] || '').trim();
    const email = (cols[emailIdx] || '').trim().toLowerCase();
    if (!name || !email || !email.includes('@')) {
      skippedRows.push({ line: i + 1, reason: 'Missing valid name or email' });
      continue;
    }
    const parsedCgpa = cgpaIdx >= 0 ? Number(cols[cgpaIdx] || 0) : 0;
    const parsedBacklogs = backlogsIdx >= 0 ? parseInt(cols[backlogsIdx] || '0', 10) : 0;

    validRows.push({
      name,
      email,
      rollNumber: rollIdx >= 0 ? (cols[rollIdx] || '').trim() : '',
      branch: branchIdx >= 0 && cols[branchIdx] ? cols[branchIdx].trim() : 'Computer Science & Engineering',
      degree: degreeIdx >= 0 && cols[degreeIdx] ? cols[degreeIdx].trim() : 'B.Tech',
      graduationYear: yearIdx >= 0 && cols[yearIdx] ? cols[yearIdx].trim() : '2026',
      cgpa: Number.isFinite(parsedCgpa) ? Math.max(0, Math.min(10, parsedCgpa)) : 0,
      activeBacklogs: Number.isFinite(parsedBacklogs) ? Math.max(0, parsedBacklogs) : 0,
    });
  }

  return { validRows, skippedRows, headerError: '' };
}

export default function StudentDirectory() {
  const { currentUser } = useAuth();
  const [institutionProfile, setInstitutionProfile] = useState(null);
  const [students, setStudents] = useState([]);
  const [academicians, setAcademicians] = useState([]);
  const [rosterRecords, setRosterRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'faculty'

  // Student Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedSkill, setSelectedSkill] = useState('all');

  // Faculty Verification Filters & State
  const [facultyQuery, setFacultyQuery] = useState('');
  const [facultyStatusFilter, setFacultyStatusFilter] = useState('all');
  const [facultyRemarksMap, setFacultyRemarksMap] = useState({});
  const [verifyingFacultyUid, setVerifyingFacultyUid] = useState('');

  // Portfolio Verification Modal
  const [activeStudent, setActiveStudent] = useState(null);
  const [studentDocs, setStudentDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [verifyingDocId, setVerifyingDocId] = useState(null);
  const [remarksMap, setRemarksMap] = useState({});

  // CSV Import Modal State
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvPreview, setCsvPreview] = useState({ validRows: [], skippedRows: [], headerError: '' });
  const [importingCsv, setImportingCsv] = useState(false);

  const loadDirectoryData = useCallback(async () => {
    setError('');
    try {
      const [instProf, studentList, acadList, rosterList] = await Promise.all([
        currentUser?.uid ? getInstitutionProfile(currentUser.uid) : Promise.resolve(null),
        getAllStudents(),
        getAllAcademicians(),
        getInstitutionalRecords(),
      ]);
      setInstitutionProfile(instProf || null);
      setStudents(studentList || []);
      setAcademicians(acadList || []);
      setRosterRecords(rosterList || []);
    } catch (err) {
      console.error(err);
      setError('Failed to load directory records. Please refresh and try again.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    loadDirectoryData();
  }, [loadDirectoryData]);

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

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
        verifiedByName: currentUser?.name || institutionProfile?.institutionName || 'Institution Admin',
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

  const handleVerifyFaculty = async (faculty, verificationStatus) => {
    if (!currentUser?.uid || verifyingFacultyUid) return;
    setVerifyingFacultyUid(faculty.uid);
    setError('');
    try {
      const remarks = facultyRemarksMap[faculty.uid] ?? faculty.remarks ?? '';
      const updated = await verifyAcademicianProfile(faculty.uid, {
        verificationStatus,
        verifiedBy: currentUser.uid,
        verifiedByName: institutionProfile?.institutionName || currentUser.name || 'Institution Admin',
        remarks,
      });
      setAcademicians((prev) =>
        prev.map((a) => (a.uid === faculty.uid ? { ...a, ...updated } : a))
      );
      showNotice(
        `Updated ${faculty.name || 'faculty account'} verification badge to "${verificationStatus.replace('_', ' ')}".`
      );
    } catch (err) {
      setError(err?.message || 'Failed to update faculty verification status.');
    } finally {
      setVerifyingFacultyUid('');
    }
  };

  const handleCsvTextChange = (text) => {
    setCsvText(text);
    if (!text.trim()) {
      setCsvPreview({ validRows: [], skippedRows: [], headerError: '' });
      return;
    }
    setCsvPreview(parseRosterCsv(text));
  };

  const handleCsvFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      handleCsvTextChange(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const downloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_ROSTER_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'sample-institutional-student-roster.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCommitCsvImport = async () => {
    if (!currentUser?.uid || importingCsv || csvPreview.validRows.length === 0) return;
    setImportingCsv(true);
    setError('');
    try {
      const imported = await importInstitutionalRecordsBatch(csvPreview.validRows, {
        institutionId: currentUser.uid,
        institutionName: institutionProfile?.institutionName || 'Partner Academic Institution',
        importedBy: currentUser.name || currentUser.email || currentUser.uid,
      });
      const updatedRoster = await getInstitutionalRecords();
      setRosterRecords(updatedRoster || []);
      setCsvModalOpen(false);
      setCsvText('');
      setCsvPreview({ validRows: [], skippedRows: [], headerError: '' });
      showNotice(`Imported ${imported.length} verified institutional student record(s) into the campus roster.`);
    } catch (err) {
      setError(err?.message || 'Failed to import student roster records.');
    } finally {
      setImportingCsv(false);
    }
  };

  if (loading) return <LoadingSpinner text="Retrieving student & faculty records..." />;

  const rosterByEmail = new Map(
    rosterRecords.map((r) => [String(r.email || '').trim().toLowerCase(), r])
  );

  const filteredStudents = students.filter((student) => {
    if (selectedDept !== 'all' && student.branch !== selectedDept) return false;
    if (selectedYear !== 'all' && student.graduationYear !== selectedYear) return false;
    if (selectedSkill !== 'all') {
      const hasSkill = (student.skills || []).some(
        (s) => (s.name || s).toLowerCase() === selectedSkill.toLowerCase()
      );
      if (!hasSkill) return false;
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const matchName = (student.name || '').toLowerCase().includes(query);
      const matchCollege = (student.collegeName || '').toLowerCase().includes(query);
      const matchBranch = (student.branch || '').toLowerCase().includes(query);
      const matchSkills = (student.skills || []).some((s) => (s.name || s).toLowerCase().includes(query));
      return matchName || matchCollege || matchBranch || matchSkills;
    }
    return true;
  });

  const filteredAcademicians = academicians.filter((acad) => {
    if (facultyStatusFilter !== 'all' && (acad.verificationStatus || 'pending') !== facultyStatusFilter) {
      return false;
    }
    if (facultyQuery.trim()) {
      const q = facultyQuery.toLowerCase();
      return (
        (acad.name || '').toLowerCase().includes(q) ||
        (acad.department || '').toLowerCase().includes(q) ||
        (acad.institutionName || '').toLowerCase().includes(q) ||
        (acad.designation || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const pendingFacultyCount = academicians.filter((a) => (a.verificationStatus || 'pending') === 'pending').length;

  return (
    <div>
      {error && (
        <div className="alert alert-danger" style={{ marginBottom: '20px' }}>
          {error}
        </div>
      )}

      {notice && (
        <div role="status" style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem' }}>
          <CheckCircle2 size={18} /> {notice}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <Users style={{ color: 'var(--primary)' }} /> Student &amp; Faculty Directory
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Verify student portfolio credentials, import official academic rosters via CSV ({rosterRecords.length} records synced), and verify Academician badges.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCsvModalOpen(true)}
          className="btn btn-primary btn-sm"
        >
          <UploadCloud size={15} /> Import Student Roster (CSV)
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'students' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('students')}
        >
          <GraduationCap size={15} /> Student Directory ({students.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'faculty' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('faculty')}
        >
          <BookOpen size={15} /> Faculty &amp; Academician Verification ({academicians.length}
          {pendingFacultyCount > 0 ? ` · ${pendingFacultyCount} Pending` : ''})
        </button>
      </div>

      {activeTab === 'students' && (
        <>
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
                  {DEPARTMENTS.map((d) => (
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
                  {COMMON_SKILLS.map((s) => (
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
              {filteredStudents.map((student) => {
                const safeResumeUrl = sanitizeSafeUrl(student.resumeURL);
                const rosterMatch = rosterByEmail.get(String(student.email || '').trim().toLowerCase());
                const isRosterVerified = Boolean(student.verifiedAcademicRecord || rosterMatch);
                const rollNo = student.rollNumber || rosterMatch?.rollNumber || '';
                return (
                  <div key={student.uid} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <h3 style={{ fontSize: '1.1rem', margin: 0 }}>{student.name || 'Student Candidate'}</h3>
                          {isRosterVerified && (
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <ShieldCheck size={13} /> Roster Verified{rollNo ? ` (${rollNo})` : ''}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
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
                          (student.skills || []).map((s) => (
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
        </>
      )}

      {activeTab === 'faculty' && (
        <div>
          <div className="card" style={{ marginBottom: '20px', padding: '16px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ flex: '1 1 240px' }}>
              <SearchBar
                value={facultyQuery}
                onChange={setFacultyQuery}
                placeholder="Search faculty by name, department, or institution..."
              />
            </div>
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '180px' }}
              value={facultyStatusFilter}
              onChange={(e) => setFacultyStatusFilter(e.target.value)}
            >
              <option value="all">All Verification States</option>
              <option value="pending">Pending Verification</option>
              <option value="verified">Verified Faculty</option>
              <option value="needs_review">Needs Review</option>
            </select>
          </div>

          {filteredAcademicians.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No academician accounts found"
              description="Registered faculty and academician profiles awaiting or holding verification badges appear here."
            />
          ) : (
            <div className="grid-2">
              {filteredAcademicians.map((fac) => {
                const status = fac.verificationStatus || 'pending';
                const busy = verifyingFacultyUid === fac.uid;
                return (
                  <div key={fac.uid} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                      <div>
                        <h3 style={{ fontSize: '1.08rem', margin: 0, color: 'var(--text-main)' }}>
                          {fac.name || 'Faculty Member'}
                        </h3>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {fac.designation || 'Faculty'} · {fac.department || 'Academic Department'}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {fac.institutionName || 'Academic Institution'} · {fac.experienceYears || 0} yrs experience
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color:
                            status === 'verified'
                              ? 'var(--success)'
                              : status === 'needs_review'
                                ? 'var(--danger)'
                                : 'var(--warning)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        {status === 'verified' ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                        {status === 'verified'
                          ? 'Verified Badge'
                          : status === 'needs_review'
                            ? 'Needs Review'
                            : 'Pending'}
                      </span>
                    </div>

                    {fac.bio && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
                        {fac.bio}
                      </p>
                    )}

                    {(fac.researchAreas || []).length > 0 && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Research: {fac.researchAreas.join(', ')}
                      </div>
                    )}

                    <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <input
                        type="text"
                        className="form-input"
                        style={{ fontSize: '0.8rem' }}
                        placeholder="Verification note or academic review remarks..."
                        value={facultyRemarksMap[fac.uid] ?? fac.remarks ?? ''}
                        onChange={(e) =>
                          setFacultyRemarksMap((prev) => ({ ...prev, [fac.uid]: e.target.value }))
                        }
                      />
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyFaculty(fac, 'verified')}
                          className="btn btn-primary btn-sm"
                        >
                          <ShieldCheck size={14} /> Verify Badge
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyFaculty(fac, 'needs_review')}
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                        >
                          <AlertTriangle size={14} /> Flag Needs Review
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CSV Roster Import Modal */}
      <Modal
        isOpen={csvModalOpen}
        onClose={() => !importingCsv && setCsvModalOpen(false)}
        title="Import Official Institutional Student Roster (CSV)"
        maxWidth="680px"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCsvModalOpen(false)}
              disabled={importingCsv}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCommitCsvImport}
              disabled={importingCsv || csvPreview.validRows.length === 0}
            >
              {importingCsv
                ? 'Importing Roster...'
                : `Import ${csvPreview.validRows.length} Valid Record(s)`}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Upload a CSV or paste rows containing <code>name,email,rollNumber,branch,degree,graduationYear,cgpa,activeBacklogs</code>. Students who register with matching emails receive verified academic records automatically.
            </div>
            <button type="button" onClick={downloadSampleCsv} className="btn btn-secondary btn-sm">
              <Download size={14} /> Download Sample CSV
            </button>
          </div>

          <div>
            <label className="form-label" htmlFor="roster-csv-file">Upload CSV File</label>
            <input
              id="roster-csv-file"
              type="file"
              accept=".csv,text/csv"
              className="form-input"
              onChange={handleCsvFileUpload}
              disabled={importingCsv}
            />
          </div>

          <div>
            <label className="form-label" htmlFor="roster-csv-text">Or Paste CSV Data</label>
            <textarea
              id="roster-csv-text"
              rows={5}
              className="form-textarea"
              placeholder={SAMPLE_ROSTER_CSV}
              value={csvText}
              onChange={(e) => handleCsvTextChange(e.target.value)}
              disabled={importingCsv}
              style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}
            />
          </div>

          {csvPreview.headerError && (
            <div style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>
              {csvPreview.headerError}
            </div>
          )}

          {csvPreview.validRows.length > 0 && (
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflowX: 'auto' }}>
              <div style={{ padding: '8px 12px', fontSize: '0.78rem', fontWeight: 700, borderBottom: '1px solid var(--border-color)', color: 'var(--success)' }}>
                Ready to import: {csvPreview.validRows.length} student(s)
                {csvPreview.skippedRows.length > 0 ? ` · ${csvPreview.skippedRows.length} row(s) skipped` : ''}
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '6px 10px', textAlign: 'left' }}>Name</th>
                    <th style={{ padding: '6px 10px', textAlign: 'left' }}>Email</th>
                    <th style={{ padding: '6px 10px', textAlign: 'left' }}>Roll No</th>
                    <th style={{ padding: '6px 10px', textAlign: 'left' }}>Branch</th>
                    <th style={{ padding: '6px 10px', textAlign: 'right' }}>CGPA</th>
                  </tr>
                </thead>
                <tbody>
                  {csvPreview.validRows.slice(0, 6).map((row) => (
                    <tr key={row.email} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '6px 10px' }}>{row.name}</td>
                      <td style={{ padding: '6px 10px' }}>{row.email}</td>
                      <td style={{ padding: '6px 10px' }}>{row.rollNumber || '—'}</td>
                      <td style={{ padding: '6px 10px' }}>{row.branch}</td>
                      <td style={{ padding: '6px 10px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{row.cgpa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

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
                        {docItem.providerName ? ` · ${docItem.providerName}` : ''}
                        {docItem.externalCredentialId ? ` · ID: ${docItem.externalCredentialId}` : ''}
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

                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
                    {(() => {
                      const safeDocUrl = sanitizeSafeMediaUrl(docItem.downloadURL);
                      if (!safeDocUrl) return null;
                      return (
                        <a
                          href={safeDocUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={safeDocUrl.startsWith('data:') ? (docItem.fileName || `${docItem.title || 'document'}.pdf`) : undefined}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem' }}
                        >
                          <ExternalLink size={12} /> Open Uploaded File
                        </a>
                      );
                    })()}
                    {sanitizeSafeUrl(docItem.verificationUrl) && (
                      <a
                        href={sanitizeSafeUrl(docItem.verificationUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: 'var(--primary)' }}
                      >
                        <ShieldCheck size={12} /> Verify External Link <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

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
