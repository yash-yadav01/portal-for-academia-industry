import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ROLES, DEPARTMENTS, ACADEMICIAN_DESIGNATIONS, normalizeRole, getDashboardPath } from '../constants';
import { isFirebaseConfigured } from '../services/firebase';
import { getReadableAuthError } from '../services/firebaseAuth';
import {
  GraduationCap,
  Briefcase,
  Building2,
  BookOpen,
  AlertCircle,
  Sparkles,
  Info,
  ShieldCheck,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Lock,
  LogOut,
  Mail,
  ArrowLeft,
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import BackgroundEffects from '../components/BackgroundEffects';
import HeroEcosystem3D from '../components/HeroEcosystem3D';
import ThemeToggle from '../components/ThemeToggle';

const ROLE_OPTIONS = [
  {
    id: ROLES.STUDENT,
    label: 'Student',
    icon: GraduationCap,
    color: 'var(--primary)',
    bg: 'var(--primary-light)',
  },
  {
    id: ROLES.ACADEMICIAN,
    label: 'Academician',
    icon: BookOpen,
    color: 'var(--warning)',
    bg: 'rgba(245, 158, 11, 0.14)',
  },
  {
    id: ROLES.RECRUITER,
    label: 'Recruiter',
    icon: Briefcase,
    color: 'var(--purple)',
    bg: 'var(--purple-light)',
  },
  {
    id: ROLES.INSTITUTION_ADMIN,
    label: 'Institute Admin',
    icon: Building2,
    color: 'var(--success)',
    bg: 'var(--success-light)',
  },
];

export default function LoginPage() {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendPasswordReset,
    assignRole,
    logout,
    currentUser,
    userRole,
    isAuthenticated,
    needsRoleSelection,
    authError,
    clearAuthError,
    loading,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [selectedRole, setSelectedRole] = useState(ROLES.STUDENT);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetEmailInput, setResetEmailInput] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Google first-time Institute Admin verification panel
  const [showGoogleAdminVerify, setShowGoogleAdminVerify] = useState(false);
  const [googleAdminData, setGoogleAdminData] = useState({
    institutionName: '',
    university: '',
    location: '',
    authorizationCode: '',
  });

  // Form state for Sign In & Registration
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    // Student fields
    collegeName: '',
    university: '',
    degree: 'B.Tech',
    branch: DEPARTMENTS[0],
    graduationYear: '2026',
    location: '',
    // Recruiter fields
    companyName: '',
    industry: 'Software & Technology',
    website: '',
    // Institute Admin fields
    institutionName: '',
    institutionCode: '',
    authorizationCode: '',
    // Academician fields
    department: DEPARTMENTS[0],
    designation: ACADEMICIAN_DESIGNATIONS[2],
    experienceYears: '5',
    researchAreas: '',
  });

  // Sync optional ?role=, ?mode=forgot, or ?reset=success query params
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const queryRole = normalizeRole(params.get('role'));
    if (queryRole) {
      setSelectedRole(queryRole);
    }
    if (params.get('mode') === 'forgot') {
      setAuthMode('forgot');
    }
    if (params.get('reset') === 'success') {
      setResetMessage('Your password has been updated. Sign in below using your email and new password.');
    }
  }, [location.search]);

  // Redirect already-authenticated users to their assigned dashboard
  useEffect(() => {
    const normalizedRole = normalizeRole(userRole);
    const targetPath = getDashboardPath(normalizedRole);
    if (!loading && isAuthenticated && normalizedRole && !needsRoleSelection && targetPath !== '/') {
      navigate(targetPath, { replace: true });
    }
  }, [loading, isAuthenticated, userRole, needsRoleSelection, navigate]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
    if (authError) clearAuthError();
    if (resetMessage) setResetMessage('');
  };

  const handleModeSwitch = (mode) => {
    if (isSubmitting || isSendingReset) return;
    setAuthMode(mode);
    setError('');
    if (authError) clearAuthError();
    setResetMessage('');
    if (mode === 'forgot') {
      setResetEmailInput((prev) => prev || formData.email.trim());
    }
  };

  const handleRoleTabClick = (role) => {
    const canonical = normalizeRole(role) || ROLES.STUDENT;
    setSelectedRole(canonical);
    setError('');
    if (authError) clearAuthError();
    setResetMessage('');
  };

  const openForgotPasswordPanel = () => {
    setError('');
    if (authError) clearAuthError();
    setResetMessage('');
    setResetEmailInput(formData.email.trim());
    setAuthMode('forgot');
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    if (isSendingReset) return;

    setError('');
    setResetMessage('');
    const trimmedEmail = resetEmailInput.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid registered email address to receive a password reset link.');
      return;
    }

    setIsSendingReset(true);
    try {
      const result = await sendPasswordReset(trimmedEmail);
      const targetEmail = result?.email || trimmedEmail.toLowerCase();
      setFormData((prev) => ({ ...prev, email: targetEmail }));
      setResetMessage(
        `If an Email/Password account is registered for ${targetEmail}, a password reset link has been sent. Check your inbox and spam folder. Note: Google-only accounts should use "Continue with Google Workspace" above.`
      );
    } catch (err) {
      setError(getReadableAuthError(err));
    } finally {
      setIsSendingReset(false);
    }
  };

  const validateForm = () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.email.trim()) {
      return 'Email address is required.';
    }
    if (!emailRegex.test(formData.email.trim())) {
      return 'Invalid email address format. Please enter a valid email.';
    }
    if (!formData.password) {
      return 'Password is required.';
    }

    if (authMode === 'register') {
      if (!formData.name.trim()) {
        return 'Full name is required.';
      }
      if (formData.password.length < 6) {
        return 'Weak password: Password must be at least 6 characters long.';
      }
      if (formData.password !== formData.confirmPassword) {
        return 'Passwords do not match. Please confirm your password.';
      }

      if (selectedRole === ROLES.STUDENT) {
        if (!formData.collegeName.trim()) {
          return 'College / Institution name is required for student registration.';
        }
      } else if (selectedRole === ROLES.ACADEMICIAN) {
        if (!formData.institutionName.trim()) {
          return 'Institution / College name is required for Academician registration.';
        }
      } else if (selectedRole === ROLES.RECRUITER) {
        if (!formData.companyName.trim()) {
          return 'Company / Organization name is required for recruiter registration.';
        }
        if (!formData.industry.trim()) {
          return 'Industry sector is required for recruiter registration.';
        }
      } else if (selectedRole === ROLES.INSTITUTION_ADMIN) {
        if (!formData.institutionName.trim()) {
          return 'Institution name is required for Institute Admin registration.';
        }
        if (!formData.location.trim()) {
          return 'Institution city/location is required.';
        }
      }
    }

    return null;
  };

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError('');
    setResetMessage('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      if (authMode === 'login') {
        const result = await loginWithEmail({
          email: formData.email,
          password: formData.password,
          expectedRole: selectedRole,
        });
        const resolvedRole = normalizeRole(result?.role);
        if (resolvedRole) {
          setSelectedRole(resolvedRole);
          navigate(getDashboardPath(resolvedRole), { replace: true });
        }
      } else {
        const result = await registerWithEmail({
          role: selectedRole,
          formData,
        });
        const resolvedRole = normalizeRole(result?.role);
        if (resolvedRole) {
          navigate(getDashboardPath(resolvedRole), { replace: true });
        }
      }
    } catch (err) {
      setError(getReadableAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Existing Google Sign-In flow preserved
  const handleGoogleLogin = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    setResetMessage('');
    try {
      const user = await loginWithGoogle();
      if (user?.role) {
        navigate(getDashboardPath(user.role), { replace: true });
      }
    } catch (err) {
      setError(getReadableAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  // First-time Google user role assignment
  const handleRoleSelection = async (role, extraData = {}) => {
    setIsSubmitting(true);
    setError('');
    try {
      await assignRole(role, extraData);
      navigate(getDashboardPath(role), { replace: true });
    } catch (err) {
      setError(getReadableAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAdminSubmit = async (e) => {
    e.preventDefault();
    if (!googleAdminData.institutionName.trim()) {
      setError('Institution name is required.');
      return;
    }
    await handleRoleSelection(ROLES.INSTITUTION_ADMIN, googleAdminData);
  };

  if (loading) {
    return <LoadingSpinner text="Authenticating Credentials & Role Permissions..." />;
  }

  // First-time Google Sign-In user role assignment screen
  if (needsRoleSelection) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', backgroundColor: 'var(--bg-cosmos)', position: 'relative' }}>
        <BackgroundEffects />
        <div style={{ position: 'absolute', top: '24px', right: '24px', zIndex: 50 }}>
          <ThemeToggle showLabel={true} />
        </div>
        <div style={{ maxWidth: '540px', width: '100%', position: 'relative', zIndex: 2 }}>
          <div className="card" style={{ textAlign: 'center', padding: '36px 30px', border: '1px solid var(--border-glow)', boxShadow: 'var(--shadow-lg)' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'var(--primary-light)',
              border: '2px solid var(--border-color)',
              boxShadow: '0 0 20px var(--primary-glow)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 18px'
            }}>
              <ShieldCheck size={28} />
            </div>
            <h2 style={{ fontSize: '1.6rem', marginBottom: '8px', color: 'var(--text-main)' }}>Complete Account Setup</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '24px' }}>
              Welcome, <strong style={{ color: 'var(--text-main)' }}>{currentUser?.name || currentUser?.displayName || currentUser?.email}</strong>! Select your role to initialize your dashboard.
            </p>

            {error && (
              <div style={{ padding: '12px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--danger-glow)', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '18px', display: 'flex', alignItems: 'flex-start', gap: '8px', textAlign: 'left' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            {!showGoogleAdminVerify ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <button
                  onClick={() => handleRoleSelection(ROLES.STUDENT)}
                  className="btn btn-secondary"
                  style={{ justifyContent: 'flex-start', padding: '14px 18px', textAlign: 'left', borderRadius: '12px' }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '14px', flexShrink: 0 }}>
                    <GraduationCap size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>Student</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Build skills, find internships &amp; get placed</div>
                  </div>
                </button>

                <button
                  onClick={() => handleRoleSelection(ROLES.ACADEMICIAN)}
                  className="btn btn-secondary"
                  style={{ justifyContent: 'flex-start', padding: '14px 18px', textAlign: 'left', borderRadius: '12px' }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: 'rgba(245, 158, 11, 0.14)', color: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '14px', flexShrink: 0 }}>
                    <BookOpen size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>Academician / Faculty</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Explore FDPs, faculty internships &amp; joint research</div>
                  </div>
                </button>

                <button
                  onClick={() => handleRoleSelection(ROLES.RECRUITER)}
                  className="btn btn-secondary"
                  style={{ justifyContent: 'flex-start', padding: '14px 18px', textAlign: 'left', borderRadius: '12px' }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: 'var(--purple-light)', color: 'var(--purple)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '14px', flexShrink: 0 }}>
                    <Briefcase size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>Recruiter / Industry</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Post job opportunities &amp; discover matched candidates</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setError('');
                    setShowGoogleAdminVerify(true);
                  }}
                  className="btn btn-secondary"
                  style={{ justifyContent: 'flex-start', padding: '14px 18px', textAlign: 'left', borderRadius: '12px' }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '8px', backgroundColor: 'var(--success-light)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '14px', flexShrink: 0 }}>
                    <Building2 size={22} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>Institute Admin (Authorized Only)</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Requires pre-approved institutional email</div>
                  </div>
                </button>
              </div>
            ) : (
              <form onSubmit={handleGoogleAdminSubmit} style={{ textAlign: 'left' }}>
                <div style={{ padding: '10px 12px', backgroundColor: 'var(--bg-glass)', border: '1px solid var(--border-color)', borderRadius: '8px', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '14px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <Lock size={15} style={{ color: 'var(--success)', flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    Verifying institutional authorization for <strong>{currentUser?.email}</strong>. Create <code>authorizedAdmins/{(currentUser?.email || 'your-email').toLowerCase()}</code> with boolean <code>active: true</code> and ensure <code>firestore.rules</code> is published.
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">Institution Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. National Institute of Technology"
                    value={googleAdminData.institutionName}
                    onChange={(e) => setGoogleAdminData(prev => ({ ...prev, institutionName: e.target.value }))}
                    required
                  />
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Affiliated University</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Autonomous / State Univ"
                      value={googleAdminData.university}
                      onChange={(e) => setGoogleAdminData(prev => ({ ...prev, university: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Location</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="City, State"
                      value={googleAdminData.location}
                      onChange={(e) => setGoogleAdminData(prev => ({ ...prev, location: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Institution Authorization Code (if issued)</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Enter authorization code"
                    value={googleAdminData.authorizationCode}
                    onChange={(e) => setGoogleAdminData(prev => ({ ...prev, authorizationCode: e.target.value }))}
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setShowGoogleAdminVerify(false);
                      setError('');
                    }}
                  >
                    Back
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                    Verify & Continue
                  </button>
                </div>
              </form>
            )}

            <button
              type="button"
              onClick={logout}
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '18px', color: 'var(--danger)' }}
            >
              <LogOut size={14} /> Sign Out & Use Another Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeRoleMeta = ROLE_OPTIONS.find(r => r.id === selectedRole) || ROLE_OPTIONS[0];
  const displayError = error || authError;

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 'clamp(16px, 3vw, 32px) clamp(12px, 3vw, 20px)',
      backgroundColor: 'var(--bg-cosmos)',
      position: 'relative',
      width: '100%',
      maxWidth: '100vw',
      overflowX: 'hidden'
    }}>
      <BackgroundEffects />

      {/* Top Floating Theme Switcher Setting */}
      <div style={{ position: 'absolute', top: '16px', right: '16px', zIndex: 50 }}>
        <ThemeToggle showLabel={false} />
      </div>

      {/* Spatial Dual-Panel Container */}
      <div style={{
        maxWidth: '1120px',
        width: '100%',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
        gap: 'clamp(16px, 3vw, 32px)',
        alignItems: 'center',
        zIndex: 1,
      }}>
        {/* Left Side: 3D Spatial Mission Showcase */}
        <div style={{
          padding: 'clamp(12px, 2vw, 24px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          textAlign: 'left'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
            <div style={{
              width: '96px',
              height: '48px',
              borderRadius: '12px',
              overflow: 'hidden',
              background: '#000000',
              border: '1px solid var(--border-glow)',
              boxShadow: '0 0 18px var(--primary-glow)',
              padding: '3px 5px',
              flexShrink: 0,
            }}>
              <img
                src="/assets/aistudio/SkillBridge__Bridging_Academia_and_Industry_dc6477dc.png"
                alt="SkillBridge-Ai"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '4px 14px',
              borderRadius: '9999px',
              backgroundColor: 'var(--primary-light)',
              border: '1px solid var(--border-color)',
              color: 'var(--primary)',
              fontSize: '0.8rem',
              fontWeight: 700,
              width: 'fit-content',
              maxWidth: '100%'
            }}>
              <Sparkles size={14} /> SkillBridge-Ai Secure Portal
            </div>
          </div>

          <h1 style={{
            fontSize: 'clamp(1.7rem, 3.5vw, 2.8rem)',
            fontWeight: 800,
            lineHeight: 1.2,
            marginBottom: '14px',
            color: 'var(--text-main)'
          }}>
            Connecting Academic Potential With{' '}
            <span style={{
              background: 'var(--primary-gradient)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              Industrial Opportunity
            </span>
          </h1>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '20px' }}>
            Enter the central collaboration hub for AI-driven skill mapping, real-time curriculum gap diagnostics, and automated candidate compatibility matching.
          </p>

          {/* Mini 3D Preview Widget */}
          <div style={{
            background: 'var(--bg-glass)',
            borderRadius: '16px',
            border: '1px solid var(--border-color)',
            padding: '12px',
            boxShadow: 'var(--shadow-md)',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <div style={{ height: '180px' }}>
              <HeroEcosystem3D height={180} />
            </div>
          </div>
        </div>

        {/* Right Side: Cyber-Glass Authentication Cockpit (static surface so clicks & touch never drift) */}
        <div style={{ width: '100%', position: 'relative', zIndex: 2 }}>
          <div className="card" style={{
            padding: 'clamp(20px, 3vw, 32px) clamp(16px, 3vw, 28px)',
            border: '1px solid var(--border-glow)',
            boxShadow: 'var(--shadow-lg)'
          }}>
            <div style={{ textAlign: 'center', marginBottom: '18px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'var(--primary-gradient)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--btn-primary-text, #060709)',
                fontWeight: 800,
                fontSize: '1.35rem',
                margin: '0 auto 12px',
                boxShadow: '0 0 20px var(--primary-glow)',
                border: '1px solid rgba(255, 255, 255, 0.4)'
              }}>
                S
              </div>
              <h2 style={{ fontSize: '1.45rem', marginBottom: '4px', color: 'var(--text-main)' }}>
                {authMode === 'forgot'
                  ? 'Reset Your Password'
                  : authMode === 'login'
                  ? 'Sign In to Portal Hub'
                  : 'Create Verified Account'}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                {authMode === 'forgot'
                  ? 'Enter your registered email address to receive a Firebase password reset link'
                  : authMode === 'login'
                  ? 'Authenticate with your registered credentials or Google Workspace'
                  : `Register as ${activeRoleMeta.label} to access your role-specific dashboard`}
              </p>
            </div>

            {displayError && (
              <div role="alert" style={{
                padding: '11px 13px',
                backgroundColor: 'var(--danger-light)',
                color: 'var(--danger)',
                border: '1px solid var(--danger-glow)',
                borderRadius: '8px',
                fontSize: '0.83rem',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px'
              }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{displayError}</span>
              </div>
            )}

            {resetMessage && (
              <div role="status" style={{
                padding: '11px 13px',
                backgroundColor: 'var(--success-light)',
                color: 'var(--success)',
                border: '1px solid var(--success-glow)',
                borderRadius: '8px',
                fontSize: '0.83rem',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px'
              }}>
                <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{resetMessage}</span>
              </div>
            )}

            {/* Preserved Google Authentication Button */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting || isSendingReset}
              className="btn btn-secondary"
              style={{
                width: '100%',
                padding: '12px',
                fontSize: '0.9rem',
                borderRadius: '12px',
                border: '1px solid var(--border-color)'
              }}
            >
              <svg width="18" height="18" viewBox="0 0 18 18">
                <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.616z"/>
                <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
                <path fill="#FBBC05" d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
                <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.166 6.656 3.58 9 3.58z"/>
              </svg>
              {isSubmitting && authMode === 'login' ? 'Connecting...' : 'Continue with Google Workspace'}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', margin: '18px 0', gap: '12px' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }} />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
                {authMode === 'forgot' ? 'Password Recovery' : 'Or Continue With Email'}
              </span>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }} />
            </div>

            {authMode === 'forgot' ? (
              <form onSubmit={handleForgotPasswordSubmit} noValidate>
                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                    Registered Email Address *
                  </label>
                  <input
                    type="email"
                    name="resetEmail"
                    autoComplete="email"
                    className="form-input"
                    placeholder="you@institution.edu"
                    value={resetEmailInput}
                    onChange={(e) => {
                      setResetEmailInput(e.target.value);
                      if (error) setError('');
                      if (resetMessage) setResetMessage('');
                    }}
                    disabled={isSendingReset}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '12px', fontSize: '0.94rem', borderRadius: '12px' }}
                  disabled={isSendingReset}
                >
                  <Mail size={17} /> {isSendingReset ? 'Sending Reset Link...' : 'Send Password Reset Link'}
                </button>

                <button
                  type="button"
                  onClick={() => handleModeSwitch('login')}
                  disabled={isSendingReset}
                  className="btn btn-secondary"
                  style={{ width: '100%', marginTop: '10px', padding: '10px', borderRadius: '12px' }}
                >
                  <ArrowLeft size={15} /> Back to Sign In
                </button>
              </form>
            ) : (
              <>
                {/* Mode Switcher: Sign In vs Create Account */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px',
                  padding: '4px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  marginBottom: '14px'
                }}>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('login')}
                    disabled={isSubmitting}
                    className={`btn btn-sm ${authMode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ border: 'none', borderRadius: '8px', padding: '8px 10px' }}
                  >
                    <LogIn size={15} /> Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('register')}
                    disabled={isSubmitting}
                    className={`btn btn-sm ${authMode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ border: 'none', borderRadius: '8px', padding: '8px 10px' }}
                  >
                    <UserPlus size={15} /> Register
                  </button>
                </div>

                {/* 3 Role Options */}
                <div style={{ marginBottom: '16px', position: 'relative', zIndex: 2 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <label className="form-label" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 0 }}>
                      Select Role
                    </label>
                    {authMode === 'login' && (
                      <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                        Auto-routes to your registered role
                      </span>
                    )}
                  </div>
              <div
                role="group"
                aria-label="Select Role"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
                  gap: '8px'
                }}
              >
                {ROLE_OPTIONS.map((roleOpt) => {
                  const Icon = roleOpt.icon;
                  const isActive = selectedRole === roleOpt.id;
                  return (
                    <button
                      key={roleOpt.id}
                      type="button"
                      data-role={roleOpt.id}
                      aria-pressed={isActive}
                      aria-label={`Select ${roleOpt.label} role`}
                      onClick={() => handleRoleTabClick(roleOpt.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        padding: '10px 8px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        pointerEvents: 'auto',
                        position: 'relative',
                        zIndex: 2,
                        touchAction: 'manipulation',
                        userSelect: 'none',
                        WebkitTapHighlightColor: 'transparent',
                        backgroundColor: isActive ? roleOpt.bg : 'var(--bg-glass)',
                        border: isActive ? `1.5px solid ${roleOpt.color}` : '1px solid var(--border-color)',
                        color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                        fontWeight: isActive ? 700 : 500,
                        fontSize: '0.78rem',
                        transition: 'background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease',
                        boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      <Icon size={17} style={{ color: roleOpt.color, pointerEvents: 'none' }} />
                      <span style={{ pointerEvents: 'none' }}>{roleOpt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real Credentials Form */}
            <form onSubmit={handleCredentialsSubmit} noValidate>
              {authMode === 'register' && (
                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    className="form-input"
                    placeholder={
                      selectedRole === ROLES.INSTITUTION_ADMIN
                        ? 'e.g. Dr. Sunita Rao'
                        : selectedRole === ROLES.ACADEMICIAN
                        ? 'e.g. Dr. Ananya Deshmukh'
                        : selectedRole === ROLES.RECRUITER
                        ? 'e.g. Vikram Malhotra'
                        : 'e.g. Aarav Sharma'
                    }
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                  />
                </div>
              )}

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                  {selectedRole === ROLES.STUDENT ? 'Email Address *' : 'Official Email Address *'}
                </label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  className="form-input"
                  placeholder={
                    selectedRole === ROLES.STUDENT
                      ? 'student@college.edu.in'
                      : selectedRole === ROLES.ACADEMICIAN
                      ? 'faculty@college.edu.in'
                      : selectedRole === ROLES.RECRUITER
                      ? 'recruiter@company.com'
                      : 'placement@institution.ac.in'
                  }
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div className="form-group" style={{ marginBottom: authMode === 'register' ? '12px' : '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                  <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: 0 }}>
                    Password *
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={openForgotPasswordPanel}
                      disabled={isSubmitting || isSendingReset}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        color: 'var(--primary)',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    className="form-input"
                    style={{ paddingRight: '40px' }}
                    placeholder={authMode === 'register' ? 'Minimum 6 characters' : 'Enter your password'}
                    value={formData.password}
                    onChange={handleInputChange}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(prev => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {authMode === 'register' && (
                <>
                  <div className="form-group" style={{ marginBottom: '12px' }}>
                    <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                      Confirm Password *
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      autoComplete="new-password"
                      className="form-input"
                      placeholder="Re-enter your password"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* STUDENT REGISTRATION FIELDS */}
                  {selectedRole === ROLES.STUDENT && (
                    <div style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-glass)',
                      border: '1px solid var(--border-color)',
                      marginBottom: '14px'
                    }}>
                      <div className="form-group" style={{ marginBottom: '10px' }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>
                          College / Institution Name *
                        </label>
                        <input
                          type="text"
                          name="collegeName"
                          className="form-input"
                          placeholder="e.g. National Institute of Technology, Delhi"
                          value={formData.collegeName}
                          onChange={handleInputChange}
                          required
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginBottom: '10px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Degree</label>
                          <select name="degree" className="form-select" value={formData.degree} onChange={handleInputChange}>
                            <option value="B.Tech">B.Tech / B.E.</option>
                            <option value="M.Tech">M.Tech / M.E.</option>
                            <option value="BCA">BCA</option>
                            <option value="MCA">MCA</option>
                            <option value="B.Sc">B.Sc CS / IT</option>
                          </select>
                        </div>

                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Graduation Year</label>
                          <select name="graduationYear" className="form-select" value={formData.graduationYear} onChange={handleInputChange}>
                            <option value="2025">2025</option>
                            <option value="2026">2026</option>
                            <option value="2027">2027</option>
                            <option value="2028">2028</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Branch / Specialization</label>
                        <select name="branch" className="form-select" value={formData.branch} onChange={handleInputChange}>
                          {DEPARTMENTS.map(dept => (
                            <option key={dept} value={dept}>{dept}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* ACADEMICIAN REGISTRATION FIELDS */}
                  {selectedRole === ROLES.ACADEMICIAN && (
                    <div style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-glass)',
                      border: '1px solid var(--border-color)',
                      marginBottom: '14px'
                    }}>
                      <div style={{
                        display: 'flex',
                        gap: '8px',
                        alignItems: 'flex-start',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(245, 158, 11, 0.12)',
                        color: 'var(--warning)',
                        fontSize: '0.74rem',
                        lineHeight: 1.4,
                        marginBottom: '10px'
                      }}>
                        <ShieldCheck size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>
                          Faculty accounts activate immediately with a <strong>Pending Verification</strong> badge until endorsed by your Institute Admin.
                        </span>
                      </div>

                      <div className="form-group" style={{ marginBottom: '10px' }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>
                          Institution / College Name *
                        </label>
                        <input
                          type="text"
                          name="institutionName"
                          className="form-input"
                          placeholder="e.g. National Institute of Technology, Delhi"
                          value={formData.institutionName}
                          onChange={handleInputChange}
                          required
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginBottom: '10px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Designation</label>
                          <select name="designation" className="form-select" value={formData.designation} onChange={handleInputChange}>
                            {ACADEMICIAN_DESIGNATIONS.map((d) => (
                              <option key={d} value={d}>{d}</option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Experience (Yrs)</label>
                          <input
                            type="number"
                            name="experienceYears"
                            min="0"
                            max="60"
                            className="form-input"
                            value={formData.experienceYears}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      <div className="form-group" style={{ marginBottom: '10px' }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Academic Department</label>
                        <select name="department" className="form-select" value={formData.department} onChange={handleInputChange}>
                          {DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>{dept}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Research / Teaching Areas</label>
                        <input
                          type="text"
                          name="researchAreas"
                          className="form-input"
                          placeholder="e.g. Cloud Systems, Edge AI, Cybersecurity"
                          value={formData.researchAreas}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                  )}

                  {/* RECRUITER REGISTRATION FIELDS */}
                  {selectedRole === ROLES.RECRUITER && (
                    <div style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-glass)',
                      border: '1px solid var(--border-color)',
                      marginBottom: '14px'
                    }}>
                      <div className="form-group" style={{ marginBottom: '10px' }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>
                          Company / Organization Name *
                        </label>
                        <input
                          type="text"
                          name="companyName"
                          className="form-input"
                          placeholder="e.g. NexGen Cloud Solutions"
                          value={formData.companyName}
                          onChange={handleInputChange}
                          required
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginBottom: '10px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Industry Sector *</label>
                          <input
                            type="text"
                            name="industry"
                            className="form-input"
                            placeholder="e.g. Enterprise Software"
                            value={formData.industry}
                            onChange={handleInputChange}
                            required
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Office Location</label>
                          <input
                            type="text"
                            name="location"
                            className="form-input"
                            placeholder="e.g. Bengaluru, India"
                            value={formData.location}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Company Website</label>
                        <input
                          type="url"
                          name="website"
                          className="form-input"
                          placeholder="https://company.com"
                          value={formData.website}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                  )}

                  {/* INSTITUTE ADMIN REGISTRATION FIELDS */}
                  {selectedRole === ROLES.INSTITUTION_ADMIN && (
                    <div style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-glass)',
                      border: '1px solid var(--border-color)',
                      marginBottom: '14px'
                    }}>
                      <div style={{
                        display: 'flex',
                        gap: '8px',
                        alignItems: 'flex-start',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        backgroundColor: 'var(--success-light)',
                        color: 'var(--success)',
                        fontSize: '0.74rem',
                        lineHeight: 1.4,
                        marginBottom: '10px'
                      }}>
                        <Lock size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>
                          <strong>Authorized Admin Registration:</strong> Pre-approve your email in Firestore at <code>authorizedAdmins/&lt;lowercase-email&gt;</code> with boolean field <code>active: true</code> (and publish <code>firestore.rules</code>). Already registered? Switch to <strong>Sign In</strong> above.
                        </span>
                      </div>

                      <div className="form-group" style={{ marginBottom: '10px' }}>
                        <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>
                          Institution Name *
                        </label>
                        <input
                          type="text"
                          name="institutionName"
                          className="form-input"
                          placeholder="e.g. National Institute of Technology, Delhi"
                          value={formData.institutionName}
                          onChange={handleInputChange}
                          required
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginBottom: '10px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>University / Affiliation</label>
                          <input
                            type="text"
                            name="university"
                            className="form-input"
                            placeholder="e.g. Autonomous / AICTE"
                            value={formData.university}
                            onChange={handleInputChange}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Location *</label>
                          <input
                            type="text"
                            name="location"
                            className="form-input"
                            placeholder="e.g. New Delhi, India"
                            value={formData.location}
                            onChange={handleInputChange}
                            required
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Institution Code</label>
                          <input
                            type="text"
                            name="institutionCode"
                            className="form-input"
                            placeholder="e.g. AISHE / UDISE"
                            value={formData.institutionCode}
                            onChange={handleInputChange}
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', marginBottom: '4px' }}>Authorization Code</label>
                          <input
                            type="password"
                            name="authorizationCode"
                            className="form-input"
                            placeholder="Admin invite code"
                            value={formData.authorizationCode}
                            onChange={handleInputChange}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px', fontSize: '0.94rem', borderRadius: '12px' }}
                disabled={isSubmitting}
              >
                {authMode === 'login' ? (
                  <>
                    <LogIn size={17} /> {isSubmitting ? 'Signing In...' : `Sign In as ${activeRoleMeta.label}`}
                  </>
                ) : (
                  <>
                    <UserPlus size={17} /> {isSubmitting ? 'Creating Account...' : `Create ${activeRoleMeta.label} Account`}
                  </>
                )}
              </button>
            </form>
              </>
            )}

            {/* Config & Security Telemetry Notice */}
            <div style={{
              marginTop: '18px',
              padding: '11px 13px',
              backgroundColor: 'var(--bg-glass)',
              borderRadius: '10px',
              border: '1px solid var(--border-color)',
              display: 'flex',
              gap: '10px',
              alignItems: 'flex-start'
            }}>
              <Info size={16} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {isFirebaseConfigured ? (
                  <span><strong style={{ color: 'var(--success)' }}>● Firebase Security Active:</strong> Real Firebase Authentication & Firestore role-based access control enabled.</span>
                ) : (
                  <span><strong style={{ color: 'var(--danger)' }}>● Firebase Credentials Required:</strong> Configure <code>VITE_FIREBASE_*</code> in <code>.env</code> (local) or your host&apos;s Environment Variables (Vercel → Settings → Environment Variables + Redeploy).</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
