import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  verifyPasswordResetToken,
  confirmPasswordResetWithCode,
  resetPasswordWithEmail,
  getReadableAuthError,
} from '../services/firebaseAuth';
import {
  KeyRound,
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
  Mail,
  Loader2,
} from 'lucide-react';
import BackgroundEffects from '../components/BackgroundEffects';
import ThemeToggle from '../components/ThemeToggle';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const oobCode = (searchParams.get('oobCode') || '').trim();
  const mode = (searchParams.get('mode') || '').trim();
  const resetQueryFlag = searchParams.get('reset') === 'success';

  const [verifyingCode, setVerifyingCode] = useState(Boolean(oobCode));
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [resetCompleted, setResetCompleted] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Fallback request-reset form state when visited without oobCode
  const [requestEmail, setRequestEmail] = useState('');
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState('');
  const [requestError, setRequestError] = useState('');

  useEffect(() => {
    let active = true;

    async function checkToken() {
      if (!oobCode) {
        setVerifyingCode(false);
        return;
      }

      if (mode && mode !== 'resetPassword') {
        setTokenError('This verification link is not a password reset link. Please request a new password reset.');
        setVerifyingCode(false);
        return;
      }

      setVerifyingCode(true);
      setTokenError('');
      try {
        const accountEmail = await verifyPasswordResetToken(oobCode);
        if (active) {
          setVerifiedEmail(accountEmail);
        }
      } catch (err) {
        if (active) {
          setTokenError(getReadableAuthError(err));
        }
      } finally {
        if (active) {
          setVerifyingCode(false);
        }
      }
    }

    checkToken();
    return () => {
      active = false;
    };
  }, [oobCode, mode]);

  const hasMinLength = newPassword.length >= 6;
  const hasLetterAndNumber = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);
  const passwordsMatch = Boolean(newPassword) && newPassword === confirmPassword;

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError('');

    if (!newPassword) {
      setFormError('Please enter a new password.');
      return;
    }
    if (!hasMinLength) {
      setFormError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Passwords do not match. Please re-enter your confirmation password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmPasswordResetWithCode(oobCode, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setResetCompleted(true);
    } catch (err) {
      const readable = getReadableAuthError(err);
      if (err?.code === 'auth/expired-action-code' || err?.code === 'auth/invalid-action-code') {
        setTokenError(readable);
      } else {
        setFormError(readable);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestResetLink = async (e) => {
    e.preventDefault();
    if (isSendingRequest) return;

    setRequestError('');
    setRequestSuccess('');

    const trimmed = requestEmail.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      setRequestError('Please enter a valid registered email address.');
      return;
    }

    setIsSendingRequest(true);
    try {
      const res = await resetPasswordWithEmail(trimmed);
      setRequestSuccess(
        `If an Email/Password account exists for ${res.email}, a password reset link has been sent. Please check your inbox and spam folder.`
      );
    } catch (err) {
      setRequestError(getReadableAuthError(err));
    } finally {
      setIsSendingRequest(false);
    }
  };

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
      overflowX: 'hidden',
    }}>
      <BackgroundEffects />

      <div style={{ position: 'absolute', top: '16px', right: '16px', zIndex: 50 }}>
        <ThemeToggle showLabel={false} />
      </div>

      <div style={{ maxWidth: '480px', width: '100%', position: 'relative', zIndex: 2 }}>
        <div className="card" style={{
          padding: 'clamp(22px, 3vw, 32px)',
          border: '1px solid var(--border-glow)',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <div style={{
              width: '50px',
              height: '50px',
              borderRadius: '12px',
              background: 'var(--primary-light)',
              border: '1px solid var(--border-glow)',
              boxShadow: '0 0 18px var(--primary-glow)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 12px',
            }}>
              {resetCompleted ? <ShieldCheck size={24} /> : <KeyRound size={24} />}
            </div>
            <h1 style={{ fontSize: '1.45rem', marginBottom: '6px', color: 'var(--text-main)' }}>
              {resetCompleted
                ? 'Password Updated'
                : oobCode && !tokenError
                ? 'Create New Password'
                : 'Reset Account Password'}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: 1.5 }}>
              {resetCompleted
                ? 'Your account password has been changed and this reset link has been invalidated.'
                : verifiedEmail && !tokenError
                ? `Updating credentials for ${verifiedEmail}`
                : 'Recover access to your SkillBridge-Ai portal account'}
            </p>
          </div>

          {verifyingCode ? (
            <div style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: 'var(--text-secondary)',
              fontSize: '0.9rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}>
              <Loader2 size={28} style={{ color: 'var(--primary)', animation: 'spin 1s linear infinite' }} />
              <span>Verifying your password reset token...</span>
            </div>
          ) : resetCompleted ? (
            <div>
              <div role="status" style={{
                padding: '13px 14px',
                backgroundColor: 'var(--success-light)',
                color: 'var(--success)',
                border: '1px solid var(--success-glow)',
                borderRadius: '10px',
                fontSize: '0.85rem',
                marginBottom: '18px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
              }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  Your new password is active. Sign in now using your email and updated password.
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigate('/login?reset=success', { replace: true })}
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px', borderRadius: '12px' }}
              >
                Continue to Sign In
              </button>
            </div>
          ) : oobCode && !tokenError ? (
            <form onSubmit={handleConfirmReset} noValidate>
              {formError && (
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
                  gap: '8px',
                }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                  New Password *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    name="newPassword"
                    autoComplete="new-password"
                    className="form-input"
                    style={{ paddingRight: '40px' }}
                    placeholder="Enter new password (min 6 characters)"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (formError) setFormError('');
                    }}
                    disabled={isSubmitting}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    onClick={() => setShowNewPassword((prev) => !prev)}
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
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                  Confirm New Password *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    autoComplete="new-password"
                    className="form-input"
                    style={{ paddingRight: '40px' }}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (formError) setFormError('');
                    }}
                    disabled={isSubmitting}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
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
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Password Requirement Checklist */}
              <div style={{
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-glass)',
                border: '1px solid var(--border-color)',
                marginBottom: '16px',
                fontSize: '0.76rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '5px',
              }}>
                <div style={{ color: hasMinLength ? 'var(--success)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={14} /> At least 6 characters (required)
                </div>
                <div style={{ color: hasLetterAndNumber ? 'var(--success)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={14} /> Mix of letters and numbers (recommended)
                </div>
                <div style={{ color: passwordsMatch ? 'var(--success)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={14} /> Passwords match
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px', borderRadius: '12px' }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          ) : (
            <div>
              {tokenError && (
                <div role="alert" style={{
                  padding: '12px 13px',
                  backgroundColor: 'var(--danger-light)',
                  color: 'var(--danger)',
                  border: '1px solid var(--danger-glow)',
                  borderRadius: '8px',
                  fontSize: '0.83rem',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{tokenError}</span>
                </div>
              )}

              {resetQueryFlag && !tokenError && (
                <div role="status" style={{
                  padding: '12px 13px',
                  backgroundColor: 'var(--success-light)',
                  color: 'var(--success)',
                  border: '1px solid var(--success-glow)',
                  borderRadius: '8px',
                  fontSize: '0.83rem',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                }}>
                  <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>Password reset completed. You can sign in with your new password.</span>
                </div>
              )}

              {requestError && (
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
                  gap: '8px',
                }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{requestError}</span>
                </div>
              )}

              {requestSuccess && (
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
                  gap: '8px',
                }}>
                  <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{requestSuccess}</span>
                </div>
              )}

              <form onSubmit={handleRequestResetLink} noValidate>
                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label className="form-label" style={{ fontSize: '0.8rem', marginBottom: '5px' }}>
                    Registered Email Address *
                  </label>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    className="form-input"
                    placeholder="you@institution.edu"
                    value={requestEmail}
                    onChange={(e) => {
                      setRequestEmail(e.target.value);
                      if (requestError) setRequestError('');
                    }}
                    disabled={isSendingRequest}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '12px', borderRadius: '12px' }}
                  disabled={isSendingRequest}
                >
                  <Mail size={16} /> {isSendingRequest ? 'Sending Reset Link...' : 'Send Password Reset Link'}
                </button>
              </form>
            </div>
          )}

          <div style={{ marginTop: '18px', textAlign: 'center' }}>
            <Link
              to="/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.84rem',
                fontWeight: 600,
                color: 'var(--primary)',
                textDecoration: 'none',
              }}
            >
              <ArrowLeft size={15} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
