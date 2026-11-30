import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getStudentProfile,
  updateStudentProfile,
  getStudentPortfolioDocuments,
  createPortfolioDocument,
  deletePortfolioDocument,
  addStudentProject,
  updateStudentProject,
  deleteStudentProject,
  addStudentAchievement,
  updateStudentAchievement,
  deleteStudentAchievement,
} from '../../services/firestoreService';
import {
  uploadPortfolioFile,
  deletePortfolioFile,
  validatePortfolioFile,
  validatePortfolioImageFile,
  formatFileSize,
} from '../../services/storageService';
import { isValidSafeUrl, sanitizeSafeUrl, sanitizeSafeMediaUrl } from '../../utils/urlValidation';
import { isFirebaseConfigured, isStorageConfigured } from '../../services/firebase';
import { EXTERNAL_CERT_PROVIDERS } from '../../constants';
import LoadingSpinner from '../../components/LoadingSpinner';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import {
  FolderKanban,
  UploadCloud,
  FileText,
  Award,
  GraduationCap,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Trash2,
  ExternalLink,
  Plus,
  Save,
  AlertCircle,
  Check,
  Code2,
  X,
  Eye,
  Download,
  Edit3,
  RefreshCw,
  Calendar,
  Tag,
  Image as ImageIcon,
  ShieldCheck,
} from 'lucide-react';

const DOC_TYPE_LABELS = {
  resume: 'Resume / CV',
  certificate: 'Certificate',
  internship_report: 'Internship Report',
  academic_record: 'Academic Transcript',
};

const PROJECT_CATEGORIES = [
  'Web Development',
  'AI / Machine Learning',
  'Cloud & DevOps',
  'Mobile Application',
  'Data Engineering',
  'Cybersecurity',
  'IoT / Embedded Systems',
  'Research / Academic',
  'Other',
];

const ACHIEVEMENT_CATEGORIES = [
  'Hackathon / Competition',
  'Certification',
  'Academic Honor / Award',
  'Research Publication',
  'Scholarship / Fellowship',
  'Open Source / Community',
  'Leadership / Extracurricular',
  'Other',
];

const INITIAL_PROJECT_FORM = {
  title: '',
  category: PROJECT_CATEGORIES[0],
  techStack: '',
  description: '',
  startDate: '',
  completionDate: '',
  isOngoing: false,
  projectUrl: '',
  liveUrl: '',
  imageUrl: '',
  imageStoragePath: '',
  imageFileName: '',
  isLocalFallback: false,
};

const INITIAL_ACHIEVEMENT_FORM = {
  title: '',
  category: ACHIEVEMENT_CATEGORIES[0],
  issuer: '',
  achievementDate: '',
  description: '',
  credentialId: '',
  credentialUrl: '',
  attachmentUrl: '',
  attachmentStoragePath: '',
  attachmentFileName: '',
  attachmentMimeType: '',
  isLocalFallback: false,
};

function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function VerificationBadge({ status }) {
  if (status === 'verified') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)' }}>
        <CheckCircle2 size={12} /> Verified
      </span>
    );
  }
  if (status === 'needs_revision') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)' }}>
        <AlertTriangle size={12} /> Needs Revision
      </span>
    );
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, backgroundColor: 'var(--warning-light)', color: 'var(--warning)', border: '1px solid var(--warning-glow)' }}>
      <Clock size={12} /> Pending Verification
    </span>
  );
}

export default function StudentPortfolio() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Upload Document Form
  const fileInputRef = useRef(null);
  const cancelUploadRef = useRef(null);
  const [docType, setDocType] = useState('resume');
  const [docTitle, setDocTitle] = useState('');
  const [docIssuer, setDocIssuer] = useState('');
  const [providerName, setProviderName] = useState('');
  const [externalCredentialId, setExternalCredentialId] = useState('');
  const [verificationUrl, setVerificationUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [docToDelete, setDocToDelete] = useState(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);

  // Academic Record State
  const [academicForm, setAcademicForm] = useState({
    cgpa: '',
    semester: '',
    activeBacklogs: '0',
    careerGoals: '',
  });
  const [savingAcademics, setSavingAcademics] = useState(false);

  // Projects State (Modal-based Add/Edit + Delete confirmation)
  const projectImageInputRef = useRef(null);
  const [projects, setProjects] = useState([]);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [projectForm, setProjectForm] = useState(INITIAL_PROJECT_FORM);
  const [projectImageFile, setProjectImageFile] = useState(null);
  const [projectImageProgress, setProjectImageProgress] = useState(0);
  const [projectModalError, setProjectModalError] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [deletingProject, setDeletingProject] = useState(false);

  // Achievements State (Modal-based Add/Edit + Delete confirmation)
  const achievementFileInputRef = useRef(null);
  const [achievements, setAchievements] = useState([]);
  const [achievementModalOpen, setAchievementModalOpen] = useState(false);
  const [editingAchievementId, setEditingAchievementId] = useState(null);
  const [achievementForm, setAchievementForm] = useState(INITIAL_ACHIEVEMENT_FORM);
  const [achievementAttachmentFile, setAchievementAttachmentFile] = useState(null);
  const [achievementAttachmentProgress, setAchievementAttachmentProgress] = useState(0);
  const [achievementModalError, setAchievementModalError] = useState('');
  const [savingAchievement, setSavingAchievement] = useState(false);
  const [achievementToDelete, setAchievementToDelete] = useState(null);
  const [deletingAchievement, setDeletingAchievement] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadPortfolio() {
      if (!currentUser) {
        if (active) setLoading(false);
        return;
      }
      setError('');
      try {
        const [studentData, docs] = await Promise.all([
          getStudentProfile(currentUser.uid),
          getStudentPortfolioDocuments(currentUser.uid),
        ]);
        if (!active) return;
        setProfile(studentData);
        setDocuments(docs || []);
        setProjects(Array.isArray(studentData?.projects) ? studentData.projects : []);
        setAchievements(Array.isArray(studentData?.achievements) ? studentData.achievements : []);
        setAcademicForm({
          cgpa: studentData?.cgpa !== undefined && studentData?.cgpa !== null ? String(studentData.cgpa) : '',
          semester: studentData?.semester || '',
          activeBacklogs: studentData?.activeBacklogs !== undefined ? String(studentData.activeBacklogs) : '0',
          careerGoals: studentData?.careerGoals || '',
        });
      } catch (err) {
        console.error('Error loading digital portfolio:', err);
        if (active) {
          setError('Unable to load your digital portfolio. Please refresh and try again.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPortfolio();
    return () => {
      active = false;
    };
  }, [currentUser]);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4500);
  };

  // -------------------------------------------------------------
  // SECTION 1: DOCUMENT VAULT UPLOAD / PREVIEW / DELETE
  // -------------------------------------------------------------

  const handleFileChange = (e) => {
    setError('');
    setUploadError('');
    setSuccessMsg('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    try {
      validatePortfolioFile(file);
      setSelectedFile(file);
    } catch (err) {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      const msg = err?.message || 'Unsupported file selected.';
      setUploadError(msg);
      setError(msg);
    }
  };

  const handleCancelUpload = () => {
    if (cancelUploadRef.current) {
      cancelUploadRef.current();
    }
  };

  const executeDocumentUpload = async () => {
    if (!currentUser || uploading) return;
    setError('');
    setUploadError('');
    setSuccessMsg('');

    if (!docTitle.trim()) {
      const msg = 'Please enter a title for the document.';
      setUploadError(msg);
      setError(msg);
      return;
    }
    if (!selectedFile) {
      const msg = 'Please select a PDF, PNG, JPG, or WEBP file (max 5 MB).';
      setUploadError(msg);
      setError(msg);
      return;
    }

    if (verificationUrl.trim() && !isValidSafeUrl(verificationUrl.trim())) {
      const msg = 'External verification URL must start with http:// or https://.';
      setUploadError(msg);
      setError(msg);
      return;
    }

    try {
      validatePortfolioFile(selectedFile);
    } catch (validationErr) {
      const msg = validationErr?.message || 'Invalid file selected.';
      setUploadError(msg);
      setError(msg);
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    const docId = `pdoc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    let uploaded = null;
    try {
      uploaded = await uploadPortfolioFile({
        userId: currentUser.uid,
        docId,
        file: selectedFile,
        onProgress: (pct) => setUploadProgress(pct),
        onCancelReady: (cancelFn) => {
          cancelUploadRef.current = cancelFn;
        },
      });

      let savedDoc;
      try {
        savedDoc = await createPortfolioDocument(docId, {
          studentId: currentUser.uid,
          studentName: currentUser.name || profile?.name || 'Student',
          type: docType,
          title: docTitle.trim(),
          issuer: docIssuer.trim(),
          providerName: providerName.trim(),
          externalCredentialId: externalCredentialId.trim(),
          verificationUrl: verificationUrl.trim(),
          ...uploaded,
        });

        // Sync latest Resume URL to student profile when safe http(s) URL is generated
        if (docType === 'resume' && isValidSafeUrl(savedDoc.downloadURL) && savedDoc.downloadURL.startsWith('http')) {
          await updateStudentProfile(currentUser.uid, { resumeURL: savedDoc.downloadURL });
          setProfile((prev) => ({ ...(prev || {}), resumeURL: savedDoc.downloadURL }));
        }
      } catch (metadataErr) {
        if (uploaded?.storagePath && !uploaded.isLocalFallback) {
          await deletePortfolioFile(uploaded.storagePath).catch(() => {});
        }
        throw metadataErr;
      }

      setDocuments((prev) => [savedDoc, ...prev]);
      setDocTitle('');
      setDocIssuer('');
      setProviderName('');
      setExternalCredentialId('');
      setVerificationUrl('');
      setSelectedFile(null);
      setUploadError('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      showSuccess(`${DOC_TYPE_LABELS[docType]} uploaded and queued for institutional verification.`);
    } catch (err) {
      console.error('Upload error:', err);
      const msg = err?.message || 'Document upload failed. Please check file type/size and try again.';
      setUploadError(msg);
      setError(msg);
    } finally {
      cancelUploadRef.current = null;
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    await executeDocumentUpload();
  };

  const confirmDeleteDoc = async () => {
    if (!docToDelete || !currentUser || deletingDoc) return;
    setDeletingDoc(true);
    setError('');
    try {
      await deletePortfolioFile(docToDelete.storagePath);
      await deletePortfolioDocument(docToDelete.id, currentUser.uid);
      const remainingDocs = documents.filter((d) => d.id !== docToDelete.id);
      setDocuments(remainingDocs);

      if (docToDelete.type === 'resume') {
        const nextResume = remainingDocs.find(
          (d) => d.type === 'resume' && isValidSafeUrl(d.downloadURL) && d.downloadURL.startsWith('http')
        );
        const nextResumeUrl = nextResume?.downloadURL || '';
        if (profile?.resumeURL === docToDelete.downloadURL) {
          await updateStudentProfile(currentUser.uid, { resumeURL: nextResumeUrl });
          setProfile((prev) => ({ ...(prev || {}), resumeURL: nextResumeUrl }));
        }
      }

      setDocToDelete(null);
      showSuccess('Portfolio document removed.');
    } catch (err) {
      console.error('Delete error:', err);
      setError(err?.message || 'Failed to delete document.');
    } finally {
      setDeletingDoc(false);
    }
  };

  // -------------------------------------------------------------
  // SECTION 2: ACADEMIC RECORDS
  // -------------------------------------------------------------

  const handleSaveAcademics = async (e) => {
    e.preventDefault();
    if (!currentUser || savingAcademics) return;
    setError('');

    const numericCgpa = academicForm.cgpa.trim() === '' ? null : Number(academicForm.cgpa);
    if (numericCgpa !== null && (Number.isNaN(numericCgpa) || numericCgpa < 0 || numericCgpa > 10)) {
      setError('CGPA must be between 0.0 and 10.0.');
      return;
    }

    setSavingAcademics(true);
    try {
      const payload = {
        cgpa: numericCgpa,
        semester: academicForm.semester.trim(),
        activeBacklogs: Math.max(0, parseInt(academicForm.activeBacklogs || '0', 10) || 0),
        careerGoals: academicForm.careerGoals.trim(),
      };
      await updateStudentProfile(currentUser.uid, payload);
      setProfile((prev) => ({ ...(prev || {}), ...payload }));
      showSuccess('Academic records and career goals saved.');
    } catch (err) {
      setError(err?.message || 'Failed to save academic records.');
    } finally {
      setSavingAcademics(false);
    }
  };

  // -------------------------------------------------------------
  // SECTION 3: PROJECT MANAGEMENT (ADD / EDIT / DELETE)
  // -------------------------------------------------------------

  const openAddProjectModal = () => {
    setEditingProjectId(null);
    setProjectForm(INITIAL_PROJECT_FORM);
    setProjectImageFile(null);
    setProjectImageProgress(0);
    setProjectModalError('');
    setProjectModalOpen(true);
  };

  const openEditProjectModal = (proj) => {
    setEditingProjectId(proj.id);
    setProjectForm({
      title: proj.title || '',
      category: proj.category || PROJECT_CATEGORIES[0],
      techStack: proj.techStack || '',
      description: proj.description || '',
      startDate: proj.startDate || '',
      completionDate: proj.completionDate || '',
      isOngoing: Boolean(proj.isOngoing),
      projectUrl: proj.projectUrl || proj.repoUrl || '',
      liveUrl: proj.liveUrl || '',
      imageUrl: proj.imageUrl || '',
      imageStoragePath: proj.imageStoragePath || '',
      imageFileName: proj.imageFileName || '',
      isLocalFallback: Boolean(proj.isLocalFallback),
    });
    setProjectImageFile(null);
    setProjectImageProgress(0);
    setProjectModalError('');
    setProjectModalOpen(true);
  };

  const closeProjectModal = () => {
    if (savingProject) return;
    setProjectModalOpen(false);
    setProjectModalError('');
    setProjectImageFile(null);
    if (projectImageInputRef.current) projectImageInputRef.current.value = '';
  };

  const handleProjectImageChange = (e) => {
    setProjectModalError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setProjectImageFile(null);
      return;
    }
    try {
      validatePortfolioImageFile(file);
      setProjectImageFile(file);
    } catch (err) {
      setProjectImageFile(null);
      if (projectImageInputRef.current) projectImageInputRef.current.value = '';
      setProjectModalError(err?.message || 'Invalid project image.');
    }
  };

  const handleProjectSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser || savingProject) return;
    setProjectModalError('');
    setError('');

    if (!projectForm.title.trim()) {
      setProjectModalError('Project title is required.');
      return;
    }
    if (!projectForm.category.trim()) {
      setProjectModalError('Please select a project category.');
      return;
    }
    if (!projectForm.techStack.trim()) {
      setProjectModalError('Please list the technologies or skills used.');
      return;
    }
    if (!projectForm.description.trim()) {
      setProjectModalError('Project description is required.');
      return;
    }
    if (!projectForm.startDate.trim()) {
      setProjectModalError('Start date is required.');
      return;
    }
    if (!projectForm.isOngoing && projectForm.completionDate && projectForm.completionDate < projectForm.startDate) {
      setProjectModalError('Completion date cannot be earlier than start date.');
      return;
    }
    if (!isValidSafeUrl(projectForm.projectUrl) || !isValidSafeUrl(projectForm.liveUrl)) {
      setProjectModalError('Project / GitHub and Live Demo URLs must start with http:// or https://.');
      return;
    }

    setSavingProject(true);
    setProjectImageProgress(0);
    let newlyUploadedImage = null;
    const previousStoragePath = editingProjectId
      ? projects.find((p) => p.id === editingProjectId)?.imageStoragePath || ''
      : '';

    try {
      let imagePayload = {
        imageUrl: projectForm.imageUrl,
        imageStoragePath: projectForm.imageStoragePath,
        imageFileName: projectForm.imageFileName,
        isLocalFallback: projectForm.isLocalFallback,
      };

      if (projectImageFile) {
        const imgDocId = `proj_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        newlyUploadedImage = await uploadPortfolioFile({
          userId: currentUser.uid,
          docId: imgDocId,
          file: projectImageFile,
          imageOnly: true,
          onProgress: (pct) => setProjectImageProgress(pct),
        });
        imagePayload = {
          imageUrl: newlyUploadedImage.downloadURL,
          imageStoragePath: newlyUploadedImage.storagePath,
          imageFileName: newlyUploadedImage.fileName,
          isLocalFallback: newlyUploadedImage.isLocalFallback,
        };
      }

      const payload = {
        title: projectForm.title.trim(),
        category: projectForm.category.trim(),
        techStack: projectForm.techStack.trim(),
        description: projectForm.description.trim(),
        startDate: projectForm.startDate,
        completionDate: projectForm.isOngoing ? '' : projectForm.completionDate,
        isOngoing: Boolean(projectForm.isOngoing),
        projectUrl: sanitizeSafeUrl(projectForm.projectUrl),
        repoUrl: sanitizeSafeUrl(projectForm.projectUrl),
        liveUrl: sanitizeSafeUrl(projectForm.liveUrl),
        ...imagePayload,
      };

      const result = editingProjectId
        ? await updateStudentProject(currentUser.uid, editingProjectId, payload)
        : await addStudentProject(currentUser.uid, payload);

      // Clean up superseded Storage image if replaced or removed during edit
      if (previousStoragePath && previousStoragePath !== imagePayload.imageStoragePath) {
        await deletePortfolioFile(previousStoragePath).catch(() => {});
      }

      setProjects(result.projects);
      setProjectModalOpen(false);
      setProjectForm(INITIAL_PROJECT_FORM);
      setProjectImageFile(null);
      if (projectImageInputRef.current) projectImageInputRef.current.value = '';
      showSuccess(editingProjectId ? 'Project updated in your portfolio.' : 'Project added to your portfolio.');
    } catch (err) {
      if (newlyUploadedImage?.storagePath && !newlyUploadedImage.isLocalFallback) {
        await deletePortfolioFile(newlyUploadedImage.storagePath).catch(() => {});
      }
      const msg = err?.message || 'Failed to save project.';
      setProjectModalError(msg);
      setError(msg);
    } finally {
      setSavingProject(false);
      setProjectImageProgress(0);
    }
  };

  const confirmDeleteProject = async () => {
    if (!projectToDelete || !currentUser || deletingProject) return;
    setDeletingProject(true);
    setError('');
    try {
      const { deletedProject, projects: nextProjects } = await deleteStudentProject(
        currentUser.uid,
        projectToDelete.id
      );
      if (deletedProject?.imageStoragePath) {
        await deletePortfolioFile(deletedProject.imageStoragePath).catch(() => {});
      }
      setProjects(nextProjects);
      setProjectToDelete(null);
      showSuccess('Project removed from your digital portfolio.');
    } catch (err) {
      setError(err?.message || 'Failed to delete project.');
    } finally {
      setDeletingProject(false);
    }
  };

  // -------------------------------------------------------------
  // SECTION 4: ACHIEVEMENT MANAGEMENT (ADD / EDIT / DELETE)
  // -------------------------------------------------------------

  const openAddAchievementModal = () => {
    setEditingAchievementId(null);
    setAchievementForm(INITIAL_ACHIEVEMENT_FORM);
    setAchievementAttachmentFile(null);
    setAchievementAttachmentProgress(0);
    setAchievementModalError('');
    setAchievementModalOpen(true);
  };

  const openEditAchievementModal = (ach) => {
    setEditingAchievementId(ach.id);
    setAchievementForm({
      title: ach.title || '',
      category: ach.category || ACHIEVEMENT_CATEGORIES[0],
      issuer: ach.issuer || '',
      achievementDate: ach.achievementDate || (ach.year ? `${ach.year}-01-01` : ''),
      description: ach.description || '',
      credentialId: ach.credentialId || '',
      credentialUrl: ach.credentialUrl || '',
      attachmentUrl: ach.attachmentUrl || '',
      attachmentStoragePath: ach.attachmentStoragePath || '',
      attachmentFileName: ach.attachmentFileName || '',
      attachmentMimeType: ach.attachmentMimeType || '',
      isLocalFallback: Boolean(ach.isLocalFallback),
    });
    setAchievementAttachmentFile(null);
    setAchievementAttachmentProgress(0);
    setAchievementModalError('');
    setAchievementModalOpen(true);
  };

  const closeAchievementModal = () => {
    if (savingAchievement) return;
    setAchievementModalOpen(false);
    setAchievementModalError('');
    setAchievementAttachmentFile(null);
    if (achievementFileInputRef.current) achievementFileInputRef.current.value = '';
  };

  const handleAchievementAttachmentChange = (e) => {
    setAchievementModalError('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setAchievementAttachmentFile(null);
      return;
    }
    try {
      validatePortfolioFile(file);
      setAchievementAttachmentFile(file);
    } catch (err) {
      setAchievementAttachmentFile(null);
      if (achievementFileInputRef.current) achievementFileInputRef.current.value = '';
      setAchievementModalError(err?.message || 'Invalid certificate attachment.');
    }
  };

  const handleAchievementSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser || savingAchievement) return;
    setAchievementModalError('');
    setError('');

    if (!achievementForm.title.trim()) {
      setAchievementModalError('Achievement title is required.');
      return;
    }
    if (!achievementForm.category.trim()) {
      setAchievementModalError('Achievement category is required.');
      return;
    }
    if (!achievementForm.issuer.trim()) {
      setAchievementModalError('Issuing organization is required.');
      return;
    }
    if (!achievementForm.achievementDate.trim()) {
      setAchievementModalError('Achievement date is required.');
      return;
    }
    if (!achievementForm.description.trim()) {
      setAchievementModalError('Achievement description is required.');
      return;
    }
    if (!isValidSafeUrl(achievementForm.credentialUrl)) {
      setAchievementModalError('Credential verification URL must start with http:// or https://.');
      return;
    }

    setSavingAchievement(true);
    setAchievementAttachmentProgress(0);
    let newlyUploadedAttachment = null;
    const previousStoragePath = editingAchievementId
      ? achievements.find((a) => a.id === editingAchievementId)?.attachmentStoragePath || ''
      : '';

    try {
      let attachmentPayload = {
        attachmentUrl: achievementForm.attachmentUrl,
        attachmentStoragePath: achievementForm.attachmentStoragePath,
        attachmentFileName: achievementForm.attachmentFileName,
        attachmentMimeType: achievementForm.attachmentMimeType,
        isLocalFallback: achievementForm.isLocalFallback,
      };

      if (achievementAttachmentFile) {
        const achDocId = `ach_cert_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        newlyUploadedAttachment = await uploadPortfolioFile({
          userId: currentUser.uid,
          docId: achDocId,
          file: achievementAttachmentFile,
          onProgress: (pct) => setAchievementAttachmentProgress(pct),
        });
        attachmentPayload = {
          attachmentUrl: newlyUploadedAttachment.downloadURL,
          attachmentStoragePath: newlyUploadedAttachment.storagePath,
          attachmentFileName: newlyUploadedAttachment.fileName,
          attachmentMimeType: newlyUploadedAttachment.mimeType,
          isLocalFallback: newlyUploadedAttachment.isLocalFallback,
        };
      }

      const payload = {
        title: achievementForm.title.trim(),
        category: achievementForm.category.trim(),
        issuer: achievementForm.issuer.trim(),
        achievementDate: achievementForm.achievementDate,
        description: achievementForm.description.trim(),
        credentialId: achievementForm.credentialId.trim(),
        credentialUrl: sanitizeSafeUrl(achievementForm.credentialUrl),
        ...attachmentPayload,
      };

      const result = editingAchievementId
        ? await updateStudentAchievement(currentUser.uid, editingAchievementId, payload)
        : await addStudentAchievement(currentUser.uid, payload);

      if (previousStoragePath && previousStoragePath !== attachmentPayload.attachmentStoragePath) {
        await deletePortfolioFile(previousStoragePath).catch(() => {});
      }

      setAchievements(result.achievements);
      setAchievementModalOpen(false);
      setAchievementForm(INITIAL_ACHIEVEMENT_FORM);
      setAchievementAttachmentFile(null);
      if (achievementFileInputRef.current) achievementFileInputRef.current.value = '';
      showSuccess(editingAchievementId ? 'Achievement updated in your portfolio.' : 'Achievement added to your portfolio.');
    } catch (err) {
      if (newlyUploadedAttachment?.storagePath && !newlyUploadedAttachment.isLocalFallback) {
        await deletePortfolioFile(newlyUploadedAttachment.storagePath).catch(() => {});
      }
      const msg = err?.message || 'Failed to save achievement.';
      setAchievementModalError(msg);
      setError(msg);
    } finally {
      setSavingAchievement(false);
      setAchievementAttachmentProgress(0);
    }
  };

  const confirmDeleteAchievement = async () => {
    if (!achievementToDelete || !currentUser || deletingAchievement) return;
    setDeletingAchievement(true);
    setError('');
    try {
      const { deletedAchievement, achievements: nextAchievements } = await deleteStudentAchievement(
        currentUser.uid,
        achievementToDelete.id
      );
      if (deletedAchievement?.attachmentStoragePath) {
        await deletePortfolioFile(deletedAchievement.attachmentStoragePath).catch(() => {});
      }
      setAchievements(nextAchievements);
      setAchievementToDelete(null);
      showSuccess('Achievement removed from your digital portfolio.');
    } catch (err) {
      setError(err?.message || 'Failed to delete achievement.');
    } finally {
      setDeletingAchievement(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading student digital portfolio..." />;

  const verifiedCount = documents.filter((d) => d.verificationStatus === 'verified').length;

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FolderKanban style={{ color: 'var(--primary)' }} /> Student Digital Portfolio & Credential Vault
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
          Upload resumes, certificates, and internship reports to Firebase Storage, showcase engineering projects, and manage verified academic records & achievements.
        </p>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div role="status" style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', border: '1px solid var(--success-glow)', borderRadius: 'var(--border-radius)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Check size={18} style={{ flexShrink: 0 }} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Portfolio Summary KPI Strip */}
      <div className="grid-4" style={{ marginBottom: '24px' }}>
        <div className="card" style={{ borderLeft: '3px solid var(--primary)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Uploaded Docs</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{documents.length}</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--success)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Verified Docs</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--success)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{verifiedCount}</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--purple)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Projects Showcase</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--purple)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{projects.length}</div>
        </div>
        <div className="card" style={{ borderLeft: '3px solid var(--warning)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Achievements</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--warning)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>{achievements.length}</div>
        </div>
      </div>

      {/* Section 1: Document Vault Upload + List */}
      <div className="grid-2" style={{ marginBottom: '28px', alignItems: 'start' }}>
        <div className="card">
          <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <UploadCloud size={18} style={{ color: 'var(--primary)' }} /> Upload Resume, Certificate or Report
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
            {isFirebaseConfigured
              ? (isStorageConfigured
                ? 'Stored securely in Firebase Storage (PDF, PNG, JPG, WEBP · Max 5 MB).'
                : 'Firebase Storage bucket (VITE_FIREBASE_STORAGE_BUCKET) is not configured in .env.')
              : 'Local preview mode active (Firebase .env not configured). Validated PDF/image files are stored with local preview metadata.'}
          </p>

          {uploadError && (
            <div role="alert" style={{ padding: '10px 12px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '14px', fontSize: '0.82rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{uploadError}</span>
              </div>
              {selectedFile && docTitle.trim() && !uploading && (
                <button
                  type="button"
                  onClick={executeDocumentUpload}
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: '8px' }}
                >
                  <RefreshCw size={13} /> Retry Upload
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleUploadSubmit}>
            <div className="form-group">
              <label className="form-label">Document Category *</label>
              <select className="form-select" value={docType} onChange={(e) => setDocType(e.target.value)} disabled={uploading}>
                <option value="resume">Resume / CV</option>
                <option value="certificate">Skill / Course Certificate</option>
                <option value="internship_report">Internship Completion / Report</option>
                <option value="academic_record">Academic Transcript / Marksheet</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Document Title *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Software Engineering Resume 2026"
                value={docTitle}
                onChange={(e) => {
                  setDocTitle(e.target.value);
                  if (uploadError) setUploadError('');
                }}
                disabled={uploading}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Issuing Organization / Authority</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. NPTEL, Coursera, NexGen Cloud Solutions"
                value={docIssuer}
                onChange={(e) => setDocIssuer(e.target.value)}
                disabled={uploading}
              />
            </div>

            <div className="grid-2" style={{ gap: '10px' }}>
              <div className="form-group">
                <label className="form-label">External Provider (Optional)</label>
                <input
                  type="text"
                  list="ext-cert-providers"
                  className="form-input"
                  placeholder="e.g. NPTEL, Coursera, Credly"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  disabled={uploading}
                />
                <datalist id="ext-cert-providers">
                  {EXTERNAL_CERT_PROVIDERS.map((prov) => (
                    <option key={prov} value={prov} />
                  ))}
                </datalist>
              </div>
              <div className="form-group">
                <label className="form-label">External Credential ID (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. NPTEL26CS104"
                  value={externalCredentialId}
                  onChange={(e) => setExternalCredentialId(e.target.value)}
                  disabled={uploading}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Provider Verification URL (Optional)</label>
              <input
                type="url"
                className="form-input"
                placeholder="https://nptel.ac.in/noc/E_Certificate/..."
                value={verificationUrl}
                onChange={(e) => {
                  setVerificationUrl(e.target.value);
                  if (uploadError) setUploadError('');
                }}
                disabled={uploading}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Select File (PDF / Image · Max 5 MB) *</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                className="form-input"
                disabled={uploading}
                onChange={handleFileChange}
              />
              {selectedFile && (
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '6px', fontVariantNumeric: 'tabular-nums' }}>
                  Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                </div>
              )}
            </div>

            {uploading && (
              <div style={{ marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '4px', fontVariantNumeric: 'tabular-nums' }}>
                  <span>Uploading document...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div style={{ height: '6px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${uploadProgress}%`, backgroundColor: 'var(--primary)', transition: 'width 0.15s ease' }} />
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="submit" disabled={uploading} className="btn btn-primary" style={{ flex: 1 }}>
                <UploadCloud size={16} /> {uploading ? `Uploading (${uploadProgress}%)...` : 'Upload to Portfolio Vault'}
              </button>
              {uploading && (
                <button type="button" onClick={handleCancelUpload} className="btn btn-secondary" title="Cancel upload">
                  <X size={16} /> Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Uploaded Documents List */}
        <div className="card">
          <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} style={{ color: 'var(--success)' }} /> Stored Portfolio Documents ({documents.length})
          </h3>

          {documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents uploaded yet"
              description="Upload your latest resume, certifications, or internship reports to start institutional verification."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {documents.map((docItem) => (
                <div key={docItem.id} style={{ padding: '14px', borderRadius: 'var(--border-radius)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-glass)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '6px' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>
                        {DOC_TYPE_LABELS[docItem.type] || docItem.type}
                      </div>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.95rem' }}>{docItem.title}</div>
                    </div>
                    <VerificationBadge status={docItem.verificationStatus} />
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '8px', fontVariantNumeric: 'tabular-nums' }}>
                    {docItem.issuer ? `${docItem.issuer} · ` : ''}
                    {docItem.providerName ? `${docItem.providerName} · ` : ''}
                    {docItem.externalCredentialId ? `ID: ${docItem.externalCredentialId} · ` : ''}
                    {docItem.fileName} ({formatFileSize(docItem.sizeBytes)}) ·{' '}
                    {docItem.uploadedAt ? new Date(docItem.uploadedAt).toLocaleDateString() : ''}
                  </div>

                  {sanitizeSafeUrl(docItem.verificationUrl) && (
                    <div style={{ marginBottom: '8px' }}>
                      <a
                        href={sanitizeSafeUrl(docItem.verificationUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: '0.78rem', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                      >
                        <ShieldCheck size={13} /> Verify External Credential <ExternalLink size={12} />
                      </a>
                    </div>
                  )}

                  {docItem.remarks && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '6px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-subtle)', marginBottom: '8px' }}>
                      Reviewer Note: {docItem.remarks}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {(() => {
                      const safeDocUrl = sanitizeSafeMediaUrl(docItem.downloadURL);
                      return safeDocUrl ? (
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ ...docItem, downloadURL: safeDocUrl })}
                            className="btn btn-secondary btn-sm"
                          >
                            <Eye size={13} /> Preview
                          </button>
                          <a
                            href={safeDocUrl}
                            download={docItem.fileName || `${docItem.title || 'document'}.pdf`}
                            className="btn btn-secondary btn-sm"
                          >
                            <Download size={13} /> Download
                          </a>
                          {safeDocUrl.startsWith('http') && (
                            <a
                              href={safeDocUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                            >
                              <ExternalLink size={13} /> Open
                            </a>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Metadata stored</span>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => setDocToDelete(docItem)}
                      className="btn btn-secondary btn-sm"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section 2: Academic Records & Career Goals */}
      <div className="card" style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <GraduationCap size={18} style={{ color: 'var(--purple)' }} /> Academic Records & Career Direction
          </h3>
          {profile?.verifiedAcademicRecord && (
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <ShieldCheck size={15} />
              Verified Institutional Record{profile.rollNumber ? ` · Roll No: ${profile.rollNumber}` : ''}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveAcademics}>
          <div className="grid-3" style={{ marginBottom: '12px' }}>
            <div className="form-group">
              <label className="form-label">Current CGPA (0.0 – 10.0)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                className="form-input"
                placeholder="e.g. 8.45"
                value={academicForm.cgpa}
                onChange={(e) => setAcademicForm((prev) => ({ ...prev, cgpa: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Current Semester / Year</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. 6th Semester"
                value={academicForm.semester}
                onChange={(e) => setAcademicForm((prev) => ({ ...prev, semester: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Active Backlogs</label>
              <input
                type="number"
                min="0"
                className="form-input"
                value={academicForm.activeBacklogs}
                onChange={(e) => setAcademicForm((prev) => ({ ...prev, activeBacklogs: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Target Career Path & Domain Interests</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Backend Engineering, Cloud-Native Systems, Applied ML"
              value={academicForm.careerGoals}
              onChange={(e) => setAcademicForm((prev) => ({ ...prev, careerGoals: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" disabled={savingAcademics} className="btn btn-primary btn-sm">
              <Save size={15} /> {savingAcademics ? 'Saving...' : 'Save Academic Record'}
            </button>
          </div>
        </form>
      </div>

      {/* Section 3: Projects & Achievements Showcase */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Engineering Projects */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Code2 size={18} style={{ color: 'var(--primary)' }} /> Engineering Projects ({projects.length})
            </h3>
            <button type="button" onClick={openAddProjectModal} className="btn btn-primary btn-sm">
              <Plus size={15} /> Add Project
            </button>
          </div>

          {projects.length === 0 ? (
            <EmptyState
              icon={Code2}
              title="No projects added yet"
              description="Showcase academic capstones, open-source tools, and production systems with technologies, timeline, and repository links."
              action={
                <button type="button" onClick={openAddProjectModal} className="btn btn-primary btn-sm">
                  <Plus size={14} /> Add Your First Project
                </button>
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {projects.map((proj) => {
                const safeProjectUrl = sanitizeSafeUrl(proj.projectUrl || proj.repoUrl);
                const safeLive = sanitizeSafeUrl(proj.liveUrl);
                const safeImageUrl = sanitizeSafeMediaUrl(proj.imageUrl);
                const techTags = String(proj.techStack || '')
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean);
                const timelineLabel = proj.startDate
                  ? `${formatDisplayDate(proj.startDate)} – ${proj.isOngoing ? 'Ongoing' : (formatDisplayDate(proj.completionDate) || 'Completed')}`
                  : '';

                return (
                  <div key={proj.id} style={{ padding: '14px', borderRadius: 'var(--border-radius)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-glass)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          {proj.category && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                              <Tag size={11} /> {proj.category}
                            </span>
                          )}
                          {timelineLabel && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              <Calendar size={12} /> {timelineLabel}
                            </span>
                          )}
                        </div>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '1rem' }}>{proj.title}</div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => openEditProjectModal(proj)}
                          className="btn btn-secondary btn-sm"
                          title="Edit project"
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setProjectToDelete(proj)}
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                          title="Delete project"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {safeImageUrl && (
                      <div style={{ marginTop: '10px' }}>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc({
                              title: proj.title,
                              fileName: proj.imageFileName || `${proj.title}.png`,
                              downloadURL: safeImageUrl,
                              mimeType: 'image/png',
                            })
                          }
                          style={{ padding: 0, border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden', background: 'transparent', cursor: 'pointer', display: 'block', width: '100%' }}
                        >
                          <img
                            src={safeImageUrl}
                            alt={proj.title}
                            style={{ width: '100%', maxHeight: '160px', objectFit: 'cover', display: 'block' }}
                          />
                        </button>
                      </div>
                    )}

                    {proj.description && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '8px', lineHeight: 1.5 }}>
                        {proj.description}
                      </p>
                    )}

                    {techTags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {techTags.map((tech, idx) => (
                          <span
                            key={`${proj.id}_tech_${idx}`}
                            style={{ fontSize: '0.73rem', fontWeight: 600, padding: '2px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-subtle)', color: 'var(--text-main)', border: '1px solid var(--border-color)' }}
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}

                    {(safeProjectUrl || safeLive) && (
                      <div style={{ display: 'flex', gap: '12px', marginTop: '10px', fontSize: '0.8rem', flexWrap: 'wrap' }}>
                        {safeProjectUrl && (
                          <a href={safeProjectUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--primary)', fontWeight: 600 }}>
                            <ExternalLink size={12} /> Project / GitHub URL
                          </a>
                        )}
                        {safeLive && (
                          <a href={safeLive} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--success)', fontWeight: 600 }}>
                            <ExternalLink size={12} /> Live Demo
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Achievements & Honors */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '1.12rem', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Award size={18} style={{ color: 'var(--warning)' }} /> Achievements & Honors ({achievements.length})
            </h3>
            <button type="button" onClick={openAddAchievementModal} className="btn btn-primary btn-sm">
              <Plus size={15} /> Add Achievement
            </button>
          </div>

          {achievements.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No achievements recorded yet"
              description="Add hackathon wins, scholarships, publications, and verified honors with issuer credentials and certificate attachments."
              action={
                <button type="button" onClick={openAddAchievementModal} className="btn btn-primary btn-sm">
                  <Plus size={14} /> Add Your First Achievement
                </button>
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {achievements.map((ach) => {
                const safeCredentialUrl = sanitizeSafeUrl(ach.credentialUrl);
                const safeAttachmentUrl = sanitizeSafeMediaUrl(ach.attachmentUrl);
                const dateLabel = ach.achievementDate
                  ? formatDisplayDate(ach.achievementDate)
                  : ach.year || '';

                return (
                  <div key={ach.id} style={{ padding: '14px', borderRadius: 'var(--border-radius)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-glass)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          {ach.category && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: 'var(--warning-light)', color: 'var(--warning)' }}>
                              <Award size={11} /> {ach.category}
                            </span>
                          )}
                          {dateLabel && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              <Calendar size={12} /> {dateLabel}
                            </span>
                          )}
                        </div>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '1rem' }}>{ach.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Issued by {ach.issuer || 'Organization'}
                          {ach.credentialId ? ` · Credential ID: ${ach.credentialId}` : ''}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => openEditAchievementModal(ach)}
                          className="btn btn-secondary btn-sm"
                          title="Edit achievement"
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setAchievementToDelete(ach)}
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                          title="Delete achievement"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {ach.description && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '8px', lineHeight: 1.5 }}>
                        {ach.description}
                      </p>
                    )}

                    {(safeCredentialUrl || safeAttachmentUrl) && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                        {safeCredentialUrl && (
                          <a href={safeCredentialUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                            <ShieldCheck size={13} /> Verify Credential
                          </a>
                        )}
                        {safeAttachmentUrl && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc({
                                  title: ach.title,
                                  fileName: ach.attachmentFileName || 'certificate',
                                  downloadURL: safeAttachmentUrl,
                                  mimeType: ach.attachmentMimeType || 'application/pdf',
                                })
                              }
                              className="btn btn-secondary btn-sm"
                            >
                              <Eye size={13} /> Preview Certificate
                            </button>
                            <a
                              href={safeAttachmentUrl}
                              download={ach.attachmentFileName || 'certificate'}
                              className="btn btn-secondary btn-sm"
                            >
                              <Download size={13} /> Download
                            </a>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Project Modal */}
      <Modal
        isOpen={projectModalOpen}
        onClose={closeProjectModal}
        title={editingProjectId ? 'Edit Engineering Project' : 'Add Engineering Project'}
        maxWidth="680px"
      >
        <form onSubmit={handleProjectSubmit}>
          {projectModalError && (
            <div role="alert" style={{ padding: '10px 12px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{projectModalError}</span>
            </div>
          )}

          <div className="grid-2" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Project Title *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Campus Skill Gap Analytics Engine"
                value={projectForm.title}
                onChange={(e) => {
                  setProjectForm((p) => ({ ...p, title: e.target.value }));
                  if (projectModalError) setProjectModalError('');
                }}
                disabled={savingProject}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Project Category *</label>
              <select
                className="form-select"
                value={projectForm.category}
                onChange={(e) => setProjectForm((p) => ({ ...p, category: e.target.value }))}
                disabled={savingProject}
                required
              >
                {PROJECT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Technologies / Skills Used *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. React, TypeScript, Firebase, Node.js (comma separated)"
              value={projectForm.techStack}
              onChange={(e) => {
                setProjectForm((p) => ({ ...p, techStack: e.target.value }));
                if (projectModalError) setProjectModalError('');
              }}
              disabled={savingProject}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Project Description *</label>
            <textarea
              rows={3}
              className="form-textarea"
              placeholder="Describe the engineering problem, architecture, your role, and measurable results..."
              value={projectForm.description}
              onChange={(e) => {
                setProjectForm((p) => ({ ...p, description: e.target.value }));
                if (projectModalError) setProjectModalError('');
              }}
              disabled={savingProject}
              required
            />
          </div>

          <div className="grid-2" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Start Date *</label>
              <input
                type="date"
                className="form-input"
                value={projectForm.startDate}
                onChange={(e) => {
                  setProjectForm((p) => ({ ...p, startDate: e.target.value }));
                  if (projectModalError) setProjectModalError('');
                }}
                disabled={savingProject}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Completion Date</label>
              <input
                type="date"
                className="form-input"
                value={projectForm.isOngoing ? '' : projectForm.completionDate}
                onChange={(e) => {
                  setProjectForm((p) => ({ ...p, completionDate: e.target.value }));
                  if (projectModalError) setProjectModalError('');
                }}
                disabled={savingProject || projectForm.isOngoing}
              />
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '0.8rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={projectForm.isOngoing}
                  onChange={(e) => setProjectForm((p) => ({ ...p, isOngoing: e.target.checked, completionDate: e.target.checked ? '' : p.completionDate }))}
                  disabled={savingProject}
                />
                Ongoing project
              </label>
            </div>
          </div>

          <div className="grid-2" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Project / GitHub URL</label>
              <input
                type="text"
                className="form-input"
                placeholder="https://github.com/username/project"
                value={projectForm.projectUrl}
                onChange={(e) => {
                  setProjectForm((p) => ({ ...p, projectUrl: e.target.value }));
                  if (projectModalError) setProjectModalError('');
                }}
                disabled={savingProject}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Live Demo URL (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="https://project-demo.example.com"
                value={projectForm.liveUrl}
                onChange={(e) => {
                  setProjectForm((p) => ({ ...p, liveUrl: e.target.value }));
                  if (projectModalError) setProjectModalError('');
                }}
                disabled={savingProject}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ImageIcon size={14} /> Project Cover Image (Optional · PNG, JPG, WEBP · Max 5 MB)
            </label>
            <input
              ref={projectImageInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
              className="form-input"
              onChange={handleProjectImageChange}
              disabled={savingProject}
            />
            {projectImageFile && (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                Selected image: {projectImageFile.name} ({formatFileSize(projectImageFile.size)})
              </div>
            )}
            {!projectImageFile && projectForm.imageUrl && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '8px', padding: '6px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-subtle)', fontSize: '0.78rem' }}>
                <span>Current image: {projectForm.imageFileName || 'Uploaded cover image'}</span>
                <button
                  type="button"
                  onClick={() => setProjectForm((p) => ({ ...p, imageUrl: '', imageStoragePath: '', imageFileName: '' }))}
                  className="btn btn-secondary btn-sm"
                  style={{ color: 'var(--danger)' }}
                >
                  Remove
                </button>
              </div>
            )}
            {savingProject && projectImageFile && (
              <div style={{ marginTop: '8px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Uploading image: {projectImageProgress}%
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
            <button type="button" onClick={closeProjectModal} disabled={savingProject} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingProject} className="btn btn-primary">
              <Save size={15} /> {savingProject ? 'Saving Project...' : (editingProjectId ? 'Update Project' : 'Save Project')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Achievement Modal */}
      <Modal
        isOpen={achievementModalOpen}
        onClose={closeAchievementModal}
        title={editingAchievementId ? 'Edit Achievement' : 'Add Achievement'}
        maxWidth="660px"
      >
        <form onSubmit={handleAchievementSubmit}>
          {achievementModalError && (
            <div role="alert" style={{ padding: '10px 12px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: 'var(--border-radius)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{achievementModalError}</span>
            </div>
          )}

          <div className="grid-2" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Achievement Title *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Smart India Hackathon Winner"
                value={achievementForm.title}
                onChange={(e) => {
                  setAchievementForm((a) => ({ ...a, title: e.target.value }));
                  if (achievementModalError) setAchievementModalError('');
                }}
                disabled={savingAchievement}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Achievement Category *</label>
              <select
                className="form-select"
                value={achievementForm.category}
                onChange={(e) => setAchievementForm((a) => ({ ...a, category: e.target.value }))}
                disabled={savingAchievement}
                required
              >
                {ACHIEVEMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid-2" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Issuing Organization *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Ministry of Education / IEEE"
                value={achievementForm.issuer}
                onChange={(e) => {
                  setAchievementForm((a) => ({ ...a, issuer: e.target.value }));
                  if (achievementModalError) setAchievementModalError('');
                }}
                disabled={savingAchievement}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Achievement Date *</label>
              <input
                type="date"
                className="form-input"
                value={achievementForm.achievementDate}
                onChange={(e) => {
                  setAchievementForm((a) => ({ ...a, achievementDate: e.target.value }));
                  if (achievementModalError) setAchievementModalError('');
                }}
                disabled={savingAchievement}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea
              rows={3}
              className="form-textarea"
              placeholder="Summarize your recognition, rank/scope, and contribution..."
              value={achievementForm.description}
              onChange={(e) => {
                setAchievementForm((a) => ({ ...a, description: e.target.value }));
                if (achievementModalError) setAchievementModalError('');
              }}
              disabled={savingAchievement}
              required
            />
          </div>

          <div className="grid-2" style={{ gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Credential ID (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. SIH-2026-4419"
                value={achievementForm.credentialId}
                onChange={(e) => setAchievementForm((a) => ({ ...a, credentialId: e.target.value }))}
                disabled={savingAchievement}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Credential Verification URL (Optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="https://verify.example.com/credential"
                value={achievementForm.credentialUrl}
                onChange={(e) => {
                  setAchievementForm((a) => ({ ...a, credentialUrl: e.target.value }));
                  if (achievementModalError) setAchievementModalError('');
                }}
                disabled={savingAchievement}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Certificate / Document Attachment (Optional · PDF, PNG, JPG, WEBP · Max 5 MB)</label>
            <input
              ref={achievementFileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
              className="form-input"
              onChange={handleAchievementAttachmentChange}
              disabled={savingAchievement}
            />
            {achievementAttachmentFile && (
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                Selected attachment: {achievementAttachmentFile.name} ({formatFileSize(achievementAttachmentFile.size)})
              </div>
            )}
            {!achievementAttachmentFile && achievementForm.attachmentUrl && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginTop: '8px', padding: '6px 10px', borderRadius: '6px', backgroundColor: 'var(--bg-subtle)', fontSize: '0.78rem' }}>
                <span>Current attachment: {achievementForm.attachmentFileName || 'Certificate file'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setAchievementForm((a) => ({
                      ...a,
                      attachmentUrl: '',
                      attachmentStoragePath: '',
                      attachmentFileName: '',
                      attachmentMimeType: '',
                    }))
                  }
                  className="btn btn-secondary btn-sm"
                  style={{ color: 'var(--danger)' }}
                >
                  Remove
                </button>
              </div>
            )}
            {savingAchievement && achievementAttachmentFile && (
              <div style={{ marginTop: '8px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Uploading attachment: {achievementAttachmentProgress}%
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
            <button type="button" onClick={closeAchievementModal} disabled={savingAchievement} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingAchievement} className="btn btn-primary">
              <Save size={15} /> {savingAchievement ? 'Saving Achievement...' : (editingAchievementId ? 'Update Achievement' : 'Save Achievement')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Document / Certificate / Image Preview Modal */}
      {(() => {
        const safePreviewUrl = sanitizeSafeMediaUrl(previewDoc?.downloadURL);
        return (
          <Modal
            isOpen={Boolean(previewDoc)}
            onClose={() => setPreviewDoc(null)}
            title={previewDoc?.title || 'Document Preview'}
            footer={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', width: '100%', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {previewDoc?.fileName}{previewDoc?.sizeBytes ? ` (${formatFileSize(previewDoc.sizeBytes)})` : ''}
                </span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {safePreviewUrl && (
                    <a
                      href={safePreviewUrl}
                      download={previewDoc.fileName || 'portfolio-document'}
                      className="btn btn-secondary btn-sm"
                    >
                      <Download size={13} /> Download
                    </a>
                  )}
                  {safePreviewUrl.startsWith('http') && (
                    <a
                      href={safePreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      <ExternalLink size={13} /> Open in New Tab
                    </a>
                  )}
                  <button type="button" onClick={() => setPreviewDoc(null)} className="btn btn-primary btn-sm">
                    Close
                  </button>
                </div>
              </div>
            }
          >
            {safePreviewUrl ? (
              previewDoc.mimeType?.startsWith('image/') ? (
                <img
                  src={safePreviewUrl}
                  alt={previewDoc.title || 'Portfolio document preview'}
                  style={{ maxWidth: '100%', maxHeight: '65vh', objectFit: 'contain', display: 'block', margin: '0 auto', borderRadius: 'var(--border-radius)' }}
                />
              ) : (
                <iframe
                  src={safePreviewUrl}
                  title={previewDoc.title || 'PDF Preview'}
                  style={{ width: '100%', height: '65vh', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', backgroundColor: '#fff' }}
                />
              )
            ) : (
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>No preview available for this document.</p>
            )}
          </Modal>
        );
      })()}

      {/* Delete Document Confirmation Modal */}
      <Modal
        isOpen={Boolean(docToDelete)}
        onClose={() => !deletingDoc && setDocToDelete(null)}
        title="Delete Portfolio Document?"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setDocToDelete(null)} disabled={deletingDoc} className="btn btn-secondary">Cancel</button>
            <button type="button" onClick={confirmDeleteDoc} disabled={deletingDoc} className="btn btn-danger">
              {deletingDoc ? 'Deleting...' : 'Delete Document'}
            </button>
          </div>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Remove <strong>{docToDelete?.title}</strong> from your digital portfolio and storage?
        </p>
      </Modal>

      {/* Delete Project Confirmation Modal */}
      <Modal
        isOpen={Boolean(projectToDelete)}
        onClose={() => !deletingProject && setProjectToDelete(null)}
        title="Delete Project?"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setProjectToDelete(null)} disabled={deletingProject} className="btn btn-secondary">Cancel</button>
            <button type="button" onClick={confirmDeleteProject} disabled={deletingProject} className="btn btn-danger">
              {deletingProject ? 'Deleting...' : 'Delete Project'}
            </button>
          </div>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Remove project <strong>{projectToDelete?.title}</strong> from your digital portfolio? This action cannot be undone.
        </p>
      </Modal>

      {/* Delete Achievement Confirmation Modal */}
      <Modal
        isOpen={Boolean(achievementToDelete)}
        onClose={() => !deletingAchievement && setAchievementToDelete(null)}
        title="Delete Achievement?"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={() => setAchievementToDelete(null)} disabled={deletingAchievement} className="btn btn-secondary">Cancel</button>
            <button type="button" onClick={confirmDeleteAchievement} disabled={deletingAchievement} className="btn btn-danger">
              {deletingAchievement ? 'Deleting...' : 'Delete Achievement'}
            </button>
          </div>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Remove achievement <strong>{achievementToDelete?.title}</strong> from your digital portfolio? This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
