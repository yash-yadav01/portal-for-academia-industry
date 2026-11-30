import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getRecruiterProfile,
  getIndustryPrograms,
  createIndustryProgram,
  deleteIndustryProgram,
  getFacultyApplicationsByRecruiter,
  updateFacultyApplicationStatus,
  getIndustryAssessments,
  createIndustryAssessment,
  deleteIndustryAssessment,
} from '../../services/firestoreService';
import {
  INDUSTRY_PROGRAM_AUDIENCES,
  STUDENT_PROGRAM_CATEGORIES,
  ACADEMICIAN_PROGRAM_CATEGORIES,
  FACULTY_APPLICATION_STATUS_LABELS,
  COMMON_SKILLS,
} from '../../constants';
import { isValidSafeUrl, sanitizeSafeUrl } from '../../utils/urlValidation';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import {
  BookOpen,
  ClipboardCheck,
  Users,
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Award,
} from 'lucide-react';

const INITIAL_PROGRAM_FORM = {
  audience: INDUSTRY_PROGRAM_AUDIENCES.STUDENT,
  category: STUDENT_PROGRAM_CATEGORIES[0],
  title: '',
  duration: '4 Weeks',
  mode: 'Remote Live',
  seats: '50',
  skillsText: '',
  externalUrl: '',
  certificateIncluded: true,
  description: '',
};

const createEmptyQuestion = (index = 0) => ({
  id: `q_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 5)}`,
  skill: 'Python',
  prompt: '',
  options: [
    { label: '', points: 4 },
    { label: '', points: 2 },
    { label: '', points: 1 },
    { label: '', points: 0 },
  ],
});

const INITIAL_ASSESSMENT_FORM = {
  title: '',
  targetRole: 'Software Engineering Intern',
  durationMinutes: '15',
  description: '',
  mappedSkillsText: 'Python, SQL',
  questions: [createEmptyQuestion(0)],
};

export default function RecruiterPrograms() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [facultyApps, setFacultyApps] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [activeTab, setActiveTab] = useState('programs'); // 'programs' | 'faculty' | 'assessments'

  // Program Creation Form
  const [programForm, setProgramForm] = useState(INITIAL_PROGRAM_FORM);
  const [creatingProgram, setCreatingProgram] = useState(false);
  const [deleteProgramTarget, setDeleteProgramTarget] = useState(null);
  const [deletingProgram, setDeletingProgram] = useState(false);

  // Faculty Application Review
  const [feedbackMap, setFeedbackMap] = useState({});
  const [updatingAppId, setUpdatingAppId] = useState('');

  // Custom Assessment Builder
  const [assessmentForm, setAssessmentForm] = useState(INITIAL_ASSESSMENT_FORM);
  const [creatingAssessment, setCreatingAssessment] = useState(false);
  const [deleteAssessmentTarget, setDeleteAssessmentTarget] = useState(null);
  const [deletingAssessment, setDeletingAssessment] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!currentUser?.uid) return;
    setLoading(true);
    setError('');
    try {
      const [prof, progList, facList, assessList] = await Promise.all([
        getRecruiterProfile(currentUser.uid),
        getIndustryPrograms({ recruiterId: currentUser.uid }),
        getFacultyApplicationsByRecruiter(currentUser.uid),
        getIndustryAssessments({ recruiterId: currentUser.uid }),
      ]);
      setProfile(prof || null);
      setPrograms(progList || []);
      setFacultyApps(facList || []);
      setAssessments(assessList || []);
    } catch (err) {
      console.error('Error loading recruiter programs:', err);
      setError(err?.message || 'Unable to load industry programs and assessments.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

  const handleAudienceChange = (nextAudience) => {
    const categories =
      nextAudience === INDUSTRY_PROGRAM_AUDIENCES.ACADEMICIAN
        ? ACADEMICIAN_PROGRAM_CATEGORIES
        : STUDENT_PROGRAM_CATEGORIES;
    setProgramForm((prev) => ({
      ...prev,
      audience: nextAudience,
      category: categories[0],
    }));
  };

  const handleCreateProgram = async (e) => {
    e.preventDefault();
    if (!currentUser?.uid || creatingProgram) return;
    setError('');
    setNotice('');

    if (!programForm.title.trim()) {
      setError('Program title is required.');
      return;
    }
    if (!programForm.description.trim()) {
      setError('Program overview / syllabus description is required.');
      return;
    }
    if (programForm.externalUrl.trim() && !isValidSafeUrl(programForm.externalUrl.trim())) {
      setError('External link must start with http:// or https://.');
      return;
    }

    const skillsCovered = programForm.skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setCreatingProgram(true);
    try {
      const created = await createIndustryProgram({
        recruiterId: currentUser.uid,
        companyName: profile?.companyName || currentUser.name || 'Industry Partner',
        audience: programForm.audience,
        category: programForm.category,
        title: programForm.title.trim(),
        duration: programForm.duration.trim() || '4 Weeks',
        mode: programForm.mode,
        seats: Number(programForm.seats || 50),
        skillsCovered,
        externalUrl: programForm.externalUrl.trim(),
        certificateIncluded: programForm.certificateIncluded,
        description: programForm.description.trim(),
      });
      setPrograms((prev) => [created, ...prev]);
      setProgramForm((prev) => ({
        ...INITIAL_PROGRAM_FORM,
        audience: prev.audience,
        category: prev.category,
      }));
      showNotice(`Published "${created.title}" to the ${created.audience === 'academician' ? 'Academician' : 'Student Learning'} catalog.`);
    } catch (err) {
      setError(err?.message || 'Failed to publish industry program.');
    } finally {
      setCreatingProgram(false);
    }
  };

  const confirmDeleteProgram = async () => {
    if (!deleteProgramTarget || !currentUser?.uid || deletingProgram) return;
    setDeletingProgram(true);
    setError('');
    try {
      await deleteIndustryProgram(deleteProgramTarget.id, currentUser.uid);
      setPrograms((prev) => prev.filter((p) => p.id !== deleteProgramTarget.id));
      setDeleteProgramTarget(null);
      showNotice('Program removed from active catalog.');
    } catch (err) {
      setError(err?.message || 'Failed to delete industry program.');
    } finally {
      setDeletingProgram(false);
    }
  };

  const handleFacultyStatusUpdate = async (app, nextStatus) => {
    if (!currentUser?.uid || updatingAppId) return;
    setUpdatingAppId(app.id);
    setError('');
    setNotice('');
    try {
      const feedback = feedbackMap[app.id] !== undefined ? feedbackMap[app.id] : app.mentorFeedback || '';
      const updated = await updateFacultyApplicationStatus(app.id, currentUser.uid, {
        status: nextStatus,
        mentorFeedback: feedback,
      });
      setFacultyApps((prev) => prev.map((item) => (item.id === app.id ? updated : item)));
      showNotice(
        nextStatus === 'completed'
          ? `Marked completed & issued FDP credential ${updated.certificateId}.`
          : `Updated ${app.applicantName}'s stage to ${FACULTY_APPLICATION_STATUS_LABELS[nextStatus] || nextStatus}.`
      );
    } catch (err) {
      setError(err?.message || 'Failed to update faculty application.');
    } finally {
      setUpdatingAppId('');
    }
  };

  const addAssessmentQuestion = () => {
    setAssessmentForm((prev) => ({
      ...prev,
      questions: [...prev.questions, createEmptyQuestion(prev.questions.length)],
    }));
  };

  const removeAssessmentQuestion = (qIndex) => {
    setAssessmentForm((prev) => {
      if (prev.questions.length <= 1) return prev;
      return {
        ...prev,
        questions: prev.questions.filter((_, idx) => idx !== qIndex),
      };
    });
  };

  const updateQuestionField = (qIndex, field, value) => {
    setAssessmentForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) => (idx === qIndex ? { ...q, [field]: value } : q)),
    }));
  };

  const updateQuestionOption = (qIndex, optIndex, field, value) => {
    setAssessmentForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, idx) => {
        if (idx !== qIndex) return q;
        return {
          ...q,
          options: q.options.map((opt, oIdx) =>
            oIdx === optIndex ? { ...opt, [field]: field === 'points' ? Number(value) : value } : opt
          ),
        };
      }),
    }));
  };

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    if (!currentUser?.uid || creatingAssessment) return;
    setError('');
    setNotice('');

    if (!assessmentForm.title.trim()) {
      setError('Assessment title is required.');
      return;
    }

    const mappedSkills = assessmentForm.mappedSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const sanitizedQuestions = assessmentForm.questions.map((q) => ({
      ...q,
      skill: q.skill.trim() || mappedSkills[0] || 'Technical Aptitude',
      prompt: q.prompt.trim(),
      options: q.options.filter((opt) => opt.label.trim()).map((opt) => ({
        label: opt.label.trim(),
        points: Math.max(0, Math.min(4, Number(opt.points ?? 0))),
      })),
    }));

    if (sanitizedQuestions.some((q) => !q.prompt || q.options.length < 2)) {
      setError('Each question needs a prompt and at least 2 filled answer options.');
      return;
    }

    setCreatingAssessment(true);
    try {
      const created = await createIndustryAssessment({
        recruiterId: currentUser.uid,
        companyName: profile?.companyName || currentUser.name || 'Industry Partner',
        title: assessmentForm.title.trim(),
        targetRole: assessmentForm.targetRole.trim() || 'Engineering Intern',
        durationMinutes: Number(assessmentForm.durationMinutes || 15),
        description: assessmentForm.description.trim() || 'Industry-authored skill verification rubric.',
        mappedSkills:
          mappedSkills.length > 0
            ? mappedSkills
            : Array.from(new Set(sanitizedQuestions.map((q) => q.skill))),
        questions: sanitizedQuestions,
      });
      setAssessments((prev) => [created, ...prev]);
      setAssessmentForm({
        ...INITIAL_ASSESSMENT_FORM,
        questions: [createEmptyQuestion(0)],
      });
      showNotice(`Published custom assessment "${created.title}" to Student Assessments.`);
    } catch (err) {
      setError(err?.message || 'Failed to publish custom assessment.');
    } finally {
      setCreatingAssessment(false);
    }
  };

  const confirmDeleteAssessment = async () => {
    if (!deleteAssessmentTarget || !currentUser?.uid || deletingAssessment) return;
    setDeletingAssessment(true);
    setError('');
    try {
      await deleteIndustryAssessment(deleteAssessmentTarget.id, currentUser.uid);
      setAssessments((prev) => prev.filter((a) => a.id !== deleteAssessmentTarget.id));
      setDeleteAssessmentTarget(null);
      showNotice('Custom assessment removed.');
    } catch (err) {
      setError(err?.message || 'Failed to remove assessment.');
    } finally {
      setDeletingAssessment(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading Industry Programs & Assessment Studio..." />;
  }

  const categoryOptions =
    programForm.audience === INDUSTRY_PROGRAM_AUDIENCES.ACADEMICIAN
      ? ACADEMICIAN_PROGRAM_CATEGORIES
      : STUDENT_PROGRAM_CATEGORIES;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div
        className="card"
        style={{
          padding: '22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--purple)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            Industry Engagement &amp; Talent Enablement
          </div>
          <h1 style={{ fontSize: '1.5rem', margin: 0, color: 'var(--text-main)' }}>
            Learning Programs, FDPs &amp; Custom Skill Rubrics
          </h1>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Publish student training/certifications, manage academician FDPs &amp; consultancy tracks, and author industry skill assessments.
          </div>
        </div>
        <Link to="/recruiter/analytics" className="btn btn-secondary btn-sm">
          Hiring Funnel Analytics
        </Link>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {notice && (
        <div role="status" style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
          <CheckCircle2 size={16} /> <span>{notice}</span>
        </div>
      )}

      {/* Tab Controls */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'programs' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('programs')}
        >
          <BookOpen size={15} /> Published Programs &amp; FDPs ({programs.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'faculty' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('faculty')}
        >
          <Users size={15} /> Faculty Applications Review ({facultyApps.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${activeTab === 'assessments' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('assessments')}
        >
          <ClipboardCheck size={15} /> Custom Skill Assessments ({assessments.length})
        </button>
      </div>

      {/* TAB 1: PROGRAMS & FDPs */}
      {activeTab === 'programs' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: '20px', alignItems: 'start' }}>
          {/* Create Form */}
          <div className="card" style={{ padding: '22px' }}>
            <h2 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Plus size={18} style={{ color: 'var(--purple)' }} /> Publish Program / Faculty Track
            </h2>

            <form onSubmit={handleCreateProgram} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Target Audience</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${programForm.audience === INDUSTRY_PROGRAM_AUDIENCES.STUDENT ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleAudienceChange(INDUSTRY_PROGRAM_AUDIENCES.STUDENT)}
                  >
                    Students (Upskilling)
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${programForm.audience === INDUSTRY_PROGRAM_AUDIENCES.ACADEMICIAN ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleAudienceChange(INDUSTRY_PROGRAM_AUDIENCES.ACADEMICIAN)}
                  >
                    Academicians / Faculty
                  </button>
                </div>
              </div>

              <div className="grid-2" style={{ gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="prog-category">Category</label>
                  <select
                    id="prog-category"
                    className="form-select"
                    value={programForm.category}
                    onChange={(e) => setProgramForm((p) => ({ ...p, category: e.target.value }))}
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="prog-mode">Delivery Mode</label>
                  <select
                    id="prog-mode"
                    className="form-select"
                    value={programForm.mode}
                    onChange={(e) => setProgramForm((p) => ({ ...p, mode: e.target.value }))}
                  >
                    <option value="Remote Live">Remote Live</option>
                    <option value="Self-Paced">Self-Paced</option>
                    <option value="Hybrid / Campus">Hybrid / Campus</option>
                    <option value="In-Person Lab">In-Person Lab</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="prog-title">Program Title *</label>
                <input
                  id="prog-title"
                  type="text"
                  className="form-input"
                  placeholder={
                    programForm.audience === 'academician'
                      ? 'e.g. Cloud-Native Microservices FDP for Engineering Faculty'
                      : 'e.g. Applied Kubernetes & CI/CD Certification Bootcamp'
                  }
                  value={programForm.title}
                  onChange={(e) => setProgramForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>

              <div className="grid-2" style={{ gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="prog-duration">Duration</label>
                  <input
                    id="prog-duration"
                    type="text"
                    className="form-input"
                    placeholder="e.g. 4 Weeks · 16 hrs"
                    value={programForm.duration}
                    onChange={(e) => setProgramForm((p) => ({ ...p, duration: e.target.value }))}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="prog-seats">Cohort Seats</label>
                  <input
                    id="prog-seats"
                    type="number"
                    min="1"
                    max="5000"
                    className="form-input"
                    value={programForm.seats}
                    onChange={(e) => setProgramForm((p) => ({ ...p, seats: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="prog-skills">Skills / Domains Covered (comma-separated)</label>
                <input
                  id="prog-skills"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Docker, Kubernetes, Cloud Computing (AWS/GCP)"
                  list="common-skills-hints"
                  value={programForm.skillsText}
                  onChange={(e) => setProgramForm((p) => ({ ...p, skillsText: e.target.value }))}
                />
                <datalist id="common-skills-hints">
                  {COMMON_SKILLS.map((sk) => (
                    <option key={sk} value={sk} />
                  ))}
                </datalist>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="prog-url">Syllabus / Program Portal Link (Optional)</label>
                <input
                  id="prog-url"
                  type="url"
                  className="form-input"
                  placeholder="https://company.example.com/academy"
                  value={programForm.externalUrl}
                  onChange={(e) => setProgramForm((p) => ({ ...p, externalUrl: e.target.value }))}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="prog-desc">Syllabus &amp; Outcomes *</label>
                <textarea
                  id="prog-desc"
                  rows={3}
                  className="form-textarea"
                  placeholder="Outline learning objectives, mentorship cadence, and completion outcomes..."
                  value={programForm.description}
                  onChange={(e) => setProgramForm((p) => ({ ...p, description: e.target.value }))}
                  required
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={programForm.certificateIncluded}
                  onChange={(e) => setProgramForm((p) => ({ ...p, certificateIncluded: e.target.checked }))}
                />
                Issue completion certificate / verified badge upon completion
              </label>

              <button type="submit" disabled={creatingProgram} className="btn btn-primary">
                {creatingProgram ? 'Publishing...' : 'Publish Industry Program'}
              </button>
            </form>
          </div>

          {/* Published Programs List */}
          <div className="card" style={{ padding: '22px' }}>
            <h2 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px' }}>
              Active Organization Programs ({programs.length})
            </h2>

            {programs.length === 0 ? (
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', padding: '24px 0', textAlign: 'center' }}>
                No programs published yet. Use the builder to create student upskilling tracks or academician FDPs.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {programs.map((prog, idx) => {
                  const safeUrl = sanitizeSafeUrl(prog.externalUrl);
                  return (
                    <div
                      key={prog.id}
                      style={{
                        padding: '14px 0',
                        borderTop: idx > 0 ? '1px solid var(--border-color)' : 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: prog.audience === 'academician' ? 'var(--warning)' : 'var(--primary)' }}>
                            {prog.audience === 'academician' ? 'Academician Track' : 'Student Track'} · {prog.category}
                          </div>
                          <div style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)' }}>
                            {prog.title}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteProgramTarget(prog)}
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                          aria-label={`Delete ${prog.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {prog.duration} · {prog.mode} · {prog.seats || 50} seats
                        {prog.certificateIncluded ? ' · Certificate Included' : ''}
                      </div>

                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
                        {prog.description}
                      </p>

                      {(prog.skillsCovered || []).length > 0 && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          Skills: {prog.skillsCovered.join(', ')}
                        </div>
                      )}

                      {safeUrl && (
                        <div>
                          <a href={safeUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.78rem', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            Program Resource <ExternalLink size={12} />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FACULTY APPLICATIONS REVIEW */}
      {activeTab === 'faculty' && (
        <div className="card" style={{ padding: '22px' }}>
          <div style={{ marginBottom: '16px' }}>
            <h2 style={{ fontSize: '1.15rem', color: 'var(--text-main)', margin: 0 }}>
              Faculty &amp; Academician Applications
            </h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Review applications for Faculty Development Programs (FDPs), industrial residencies, and joint research. Marking "Completed" automatically issues a verifiable <code style={{ fontSize: '0.8rem' }}>CERT-FDP-...</code> credential.
            </div>
          </div>

          {facultyApps.length === 0 ? (
            <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No faculty applications received yet. Publish an Academician track in the first tab to invite faculty collaborators.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {facultyApps.map((app, idx) => (
                <div
                  key={app.id}
                  style={{
                    padding: '16px 0',
                    borderTop: idx > 0 ? '1px solid var(--border-color)' : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--warning)', fontWeight: 700 }}>
                        {app.programCategory} · {app.programTitle}
                      </div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
                        {app.applicantName}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {app.department || 'Academic Department'} · {app.institutionName || 'Partner Institution'}
                        {app.researchFocus ? ` · Focus: ${app.researchFocus}` : ''}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: app.status === 'completed' ? 'var(--success)' : app.status === 'declined' ? 'var(--danger)' : 'var(--primary)' }}>
                        {FACULTY_APPLICATION_STATUS_LABELS[app.status] || app.status}
                      </div>
                      {app.certificateId && (
                        <Link
                          to={`/verify?id=${encodeURIComponent(app.certificateId)}`}
                          style={{ fontSize: '0.76rem', color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}
                        >
                          <ShieldCheck size={13} /> {app.certificateId}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    “{app.statement}”
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="form-input"
                      style={{ flex: '1 1 240px', fontSize: '0.82rem' }}
                      placeholder="Mentor feedback or cohort schedule remarks..."
                      value={feedbackMap[app.id] !== undefined ? feedbackMap[app.id] : app.mentorFeedback || ''}
                      onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [app.id]: e.target.value }))}
                    />
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {['shortlisted', 'accepted', 'completed', 'declined'].map((stage) => (
                        <button
                          key={stage}
                          type="button"
                          disabled={updatingAppId === app.id}
                          onClick={() => handleFacultyStatusUpdate(app, stage)}
                          className={`btn btn-sm ${app.status === stage ? 'btn-primary' : 'btn-secondary'}`}
                        >
                          {stage === 'completed' && <Award size={13} />}
                          {FACULTY_APPLICATION_STATUS_LABELS[stage] || stage}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CUSTOM SKILL ASSESSMENTS */}
      {activeTab === 'assessments' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: '20px', alignItems: 'start' }}>
          {/* Assessment Builder */}
          <div className="card" style={{ padding: '22px' }}>
            <h2 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Plus size={18} style={{ color: 'var(--purple)' }} /> Author Company Skill Assessment
            </h2>

            <form onSubmit={handleCreateAssessment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="assess-title">Assessment Title *</label>
                <input
                  id="assess-title"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Backend API & SQL Screening Rubric"
                  value={assessmentForm.title}
                  onChange={(e) => setAssessmentForm((a) => ({ ...a, title: e.target.value }))}
                  required
                />
              </div>

              <div className="grid-2" style={{ gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="assess-role">Target Role</label>
                  <input
                    id="assess-role"
                    type="text"
                    className="form-input"
                    value={assessmentForm.targetRole}
                    onChange={(e) => setAssessmentForm((a) => ({ ...a, targetRole: e.target.value }))}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="assess-duration">Duration (Minutes)</label>
                  <input
                    id="assess-duration"
                    type="number"
                    min="5"
                    max="90"
                    className="form-input"
                    value={assessmentForm.durationMinutes}
                    onChange={(e) => setAssessmentForm((a) => ({ ...a, durationMinutes: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="assess-skills">Mapped Skills (comma-separated)</label>
                <input
                  id="assess-skills"
                  type="text"
                  className="form-input"
                  value={assessmentForm.mappedSkillsText}
                  onChange={(e) => setAssessmentForm((a) => ({ ...a, mappedSkillsText: e.target.value }))}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="assess-desc">Description</label>
                <textarea
                  id="assess-desc"
                  rows={2}
                  className="form-textarea"
                  placeholder="Describe what competencies this rubric benchmarks..."
                  value={assessmentForm.description}
                  onChange={(e) => setAssessmentForm((a) => ({ ...a, description: e.target.value }))}
                />
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.9rem', color: 'var(--text-main)' }}>
                    Questions ({assessmentForm.questions.length})
                  </strong>
                  <button type="button" onClick={addAssessmentQuestion} className="btn btn-secondary btn-sm">
                    <Plus size={14} /> Add Question
                  </button>
                </div>

                {assessmentForm.questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--purple)' }}>
                        Question #{qIdx + 1}
                      </span>
                      {assessmentForm.questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeAssessmentQuestion(qIdx)}
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      className="form-input"
                      placeholder="Evaluated Skill (e.g. Python, REST APIs)"
                      value={q.skill}
                      onChange={(e) => updateQuestionField(qIdx, 'skill', e.target.value)}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Question prompt *"
                      value={q.prompt}
                      onChange={(e) => updateQuestionField(qIdx, 'prompt', e.target.value)}
                      required
                    />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <input
                            type="text"
                            className="form-input"
                            style={{ flex: 1, fontSize: '0.82rem' }}
                            placeholder={`Option ${String.fromCharCode(65 + optIdx)}${optIdx < 2 ? ' *' : ' (optional)'}`}
                            value={opt.label}
                            onChange={(e) => updateQuestionOption(qIdx, optIdx, 'label', e.target.value)}
                          />
                          <select
                            className="form-select"
                            style={{ width: '92px', fontSize: '0.8rem' }}
                            value={opt.points}
                            onChange={(e) => updateQuestionOption(qIdx, optIdx, 'points', e.target.value)}
                            aria-label={`Points for option ${String.fromCharCode(65 + optIdx)}`}
                          >
                            <option value={4}>4 pts</option>
                            <option value={3}>3 pts</option>
                            <option value={2}>2 pts</option>
                            <option value={1}>1 pt</option>
                            <option value={0}>0 pts</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button type="submit" disabled={creatingAssessment} className="btn btn-primary">
                {creatingAssessment ? 'Publishing Assessment...' : 'Publish Assessment to Students'}
              </button>
            </form>
          </div>

          {/* Existing Assessments */}
          <div className="card" style={{ padding: '22px' }}>
            <h2 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px' }}>
              Published Industry Assessments ({assessments.length})
            </h2>

            {assessments.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No custom company assessments published yet. Students will see your published benchmarks alongside platform rubrics.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {assessments.map((assess, idx) => (
                  <div
                    key={assess.id}
                    style={{
                      padding: '14px 0',
                      borderTop: idx > 0 ? '1px solid var(--border-color)' : 'none',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--purple)' }}>
                          Industry Benchmark · {assess.targetRole}
                        </div>
                        <div style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)' }}>
                          {assess.title}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteAssessmentTarget(assess)}
                        className="btn btn-secondary btn-sm"
                        style={{ color: 'var(--danger)' }}
                        aria-label={`Delete ${assess.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {(assess.questions || []).length} Questions · {assess.durationMinutes} min
                    </div>
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0 }}>
                      {assess.description}
                    </p>
                    {(assess.mappedSkills || []).length > 0 && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Skills: {assess.mappedSkills.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Program Modal */}
      {deleteProgramTarget && (
        <Modal
          isOpen={Boolean(deleteProgramTarget)}
          onClose={() => !deletingProgram && setDeleteProgramTarget(null)}
          title="Delete Industry Program"
          maxWidth="440px"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteProgramTarget(null)} disabled={deletingProgram}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDeleteProgram} disabled={deletingProgram}>
                {deletingProgram ? 'Removing...' : 'Delete Program'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Remove <strong style={{ color: 'var(--text-main)' }}>{deleteProgramTarget.title}</strong> from the active catalog?
          </p>
        </Modal>
      )}

      {/* Delete Assessment Modal */}
      {deleteAssessmentTarget && (
        <Modal
          isOpen={Boolean(deleteAssessmentTarget)}
          onClose={() => !deletingAssessment && setDeleteAssessmentTarget(null)}
          title="Delete Custom Assessment"
          maxWidth="440px"
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteAssessmentTarget(null)} disabled={deletingAssessment}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDeleteAssessment} disabled={deletingAssessment}>
                {deletingAssessment ? 'Removing...' : 'Delete Assessment'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Remove custom assessment <strong style={{ color: 'var(--text-main)' }}>{deleteAssessmentTarget.title}</strong>? Past student attempts remain preserved in history.
          </p>
        </Modal>
      )}
    </div>
  );
}
