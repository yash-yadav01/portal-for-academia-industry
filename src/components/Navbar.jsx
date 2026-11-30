import React, { useState, useEffect, useCallback } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { ROLES, normalizeRole } from '../constants';
import { getUserNotifications } from '../services/firestoreService';
import {
  LogOut,
  User,
  Sparkles,
  Building2,
  Briefcase,
  Menu,
  X,
  LayoutDashboard,
  Bookmark,
  FileCheck,
  PlusCircle,
  Users,
  BarChart3,
  TrendingUp,
  Building,
  Zap,
  Bell,
  ShieldCheck,
  ClipboardCheck,
  GraduationCap,
  FolderKanban,
  Handshake,
  BookOpen,
  LineChart,
  Award,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import { sanitizeSafeUrl } from '../utils/urlValidation';

export default function Navbar() {
  const { currentUser, userRole, logout, isAuthenticated } = useAuth();
  const normalizedRole = normalizeRole(userRole);
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const safePhotoUrl = sanitizeSafeUrl(currentUser?.photoURL);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated || !currentUser?.uid) {
      setUnreadCount(0);
      return;
    }
    try {
      const list = await getUserNotifications(currentUser.uid, normalizedRole);
      setUnreadCount((list || []).filter((n) => !n.read).length);
    } catch (_) {
      // Keep previous count silently
    }
  }, [isAuthenticated, currentUser?.uid, normalizedRole]);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount, location.pathname]);

  useEffect(() => {
    const handleNotifEvent = () => {
      refreshUnreadCount();
    };
    window.addEventListener('sih:notifications-updated', handleNotifEvent);
    return () => window.removeEventListener('sih:notifications-updated', handleNotifEvent);
  }, [refreshUnreadCount]);

  // Prevent background scroll when mobile navigation drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileMenuOpen]);

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const getRoleLabel = () => {
    switch (normalizedRole) {
      case ROLES.STUDENT:
        return 'Student';
      case ROLES.ACADEMICIAN:
        return 'Academician / Faculty';
      case ROLES.RECRUITER:
        return 'Recruiter / Industry';
      case ROLES.INSTITUTION_ADMIN:
        return 'Institute Admin';
      default:
        return 'Authenticated User';
    }
  };

  const getRoleColor = () => {
    switch (normalizedRole) {
      case ROLES.STUDENT:
        return 'var(--primary)';
      case ROLES.ACADEMICIAN:
        return 'var(--warning)';
      case ROLES.RECRUITER:
        return 'var(--purple)';
      case ROLES.INSTITUTION_ADMIN:
        return 'var(--success)';
      default:
        return 'var(--text-muted)';
    }
  };

  const mobileNavLinkStyle = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '11px 14px',
    borderRadius: 'var(--border-radius)',
    fontSize: '0.9rem',
    fontWeight: isActive ? 700 : 500,
    color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
    background: isActive ? 'var(--primary-light)' : 'transparent',
    border: isActive ? '1px solid var(--border-glow)' : '1px solid transparent',
    boxShadow: isActive ? '0 0 14px var(--primary-glow)' : 'none',
    textDecoration: 'none',
    transition: 'all 0.2s ease',
  });

  return (
    <>
      <header className="top-navbar">
        {/* Brand Identity */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 16px var(--primary-glow)',
              border: '1px solid var(--border-glow)',
              background: 'var(--bg-card)',
              flexShrink: 0
            }}>
              <img src="/favicon.png" alt="Skill Connect" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div>
              <div style={{
                fontSize: '1.05rem',
                fontWeight: 800,
                fontFamily: 'var(--font-heading)',
                color: 'var(--text-main)',
                letterSpacing: '-0.01em',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                Skill Connect <span style={{ fontSize: '0.66rem', padding: '1px 5px', borderRadius: '4px', background: 'var(--primary-light)', color: 'var(--primary)', border: '1px solid var(--border-color)' }}>SIH26044</span>
              </div>
              <div className="navbar-subtitle" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', letterSpacing: '0.01em' }}>
                Academia–Industry Collaboration Platform
              </div>
            </div>
          </Link>
        </div>

        {/* Desktop Controls (>= 1025px) */}
        <div className="desktop-navbar-controls" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* Setting: Theme Switcher Toggle */}
          <ThemeToggle showLabel={false} />

          {/* User Identity & Actions */}
          {isAuthenticated ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <Link
                to="/notifications"
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
                title="Activity & Notification Center"
                style={{
                  position: 'relative',
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'var(--bg-glass)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textDecoration: 'none',
                }}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-5px',
                      right: '-5px',
                      minWidth: '18px',
                      height: '18px',
                      padding: '0 4px',
                      borderRadius: '9px',
                      backgroundColor: 'var(--primary)',
                      color: 'var(--btn-primary-text)',
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontVariantNumeric: 'tabular-nums',
                      boxShadow: '0 0 8px var(--primary-glow)',
                    }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: 'var(--bg-glass)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: getRoleColor(),
                  border: `2px solid ${getRoleColor()}`,
                  boxShadow: `0 0 14px ${getRoleColor()}44`
                }}>
                  {safePhotoUrl ? (
                    <img src={safePhotoUrl} alt="Avatar" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <User size={19} />
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.2 }}>
                    {currentUser?.name || 'Authorized User'}
                  </div>
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    color: getRoleColor(),
                    letterSpacing: '0.03em',
                    textTransform: 'uppercase'
                  }}>
                    {getRoleLabel()}
                  </span>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="btn btn-secondary btn-sm"
                title="Sign Out"
                style={{
                  color: 'var(--danger)',
                  borderColor: 'var(--border-color)',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--danger-light)'
                }}
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm" style={{ padding: '8px 18px', borderRadius: '9999px' }}>
              Sign In Portal
            </Link>
          )}
        </div>

        {/* Mobile & Tablet Controls (< 1025px) */}
        <div className="mobile-navbar-controls" style={{ display: 'none', alignItems: 'center', gap: '10px' }}>
          {isAuthenticated && (
            <Link
              to="/notifications"
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              style={{
                position: 'relative',
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-glass)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-main)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
              }}
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    minWidth: '17px',
                    height: '17px',
                    padding: '0 4px',
                    borderRadius: '9px',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--btn-primary-text)',
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
          )}

          <ThemeToggle showLabel={false} />

          <button
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-label="Toggle Navigation Menu"
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-glass)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)',
              transition: 'all 0.2s ease',
            }}
          >
            {mobileMenuOpen ? <X size={22} style={{ color: 'var(--primary)' }} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Backdrop */}
      <div
        className={`mobile-nav-backdrop ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Mobile Slide-Over Navigation Drawer */}
      <div className={`mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-nav-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 12px var(--primary-glow)',
              border: '1px solid var(--border-glow)',
              background: 'var(--bg-card)'
            }}>
              <img src="/favicon.png" alt="Skill Connect" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--text-main)' }}>
                Skill Connect
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Navigation Hub</div>
            </div>
          </div>

          <button
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: 'var(--bg-glass)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="mobile-nav-content">
          {/* User Profile Card */}
          {isAuthenticated ? (
            <div style={{
              padding: '14px',
              borderRadius: 'var(--border-radius)',
              backgroundColor: 'var(--bg-glass)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '50%',
                background: 'var(--bg-card)',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: getRoleColor(),
                border: `2px solid ${getRoleColor()}`,
                boxShadow: `0 0 12px ${getRoleColor()}33`,
                flexShrink: 0
              }}>
                {safePhotoUrl ? (
                  <img src={safePhotoUrl} alt="Avatar" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <User size={20} />
                )}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentUser?.name || 'Authorized User'}
                </div>
                <div style={{
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: getRoleColor(),
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase'
                }}>
                  {getRoleLabel()}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="btn btn-primary"
                style={{ width: '100%', borderRadius: '10px' }}
              >
                Sign In to Platform
              </Link>
            </div>
          )}

          {/* Role Navigation Links */}
          {isAuthenticated && (
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: getRoleColor(), textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Zap size={12} style={{ color: getRoleColor() }} /> Dashboard Modules
              </div>

              {normalizedRole === ROLES.STUDENT && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <NavLink to="/student/dashboard" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <LayoutDashboard size={18} /> Dashboard Overview
                  </NavLink>
                  <NavLink to="/student/profile" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <User size={18} /> Profile &amp; Academics
                  </NavLink>
                  <NavLink to="/student/skills" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Sparkles size={18} /> Skill Profiler &amp; Simulator
                  </NavLink>
                  <NavLink to="/student/assessments" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <ClipboardCheck size={18} /> Skill Assessments
                  </NavLink>
                  <NavLink to="/student/learning" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <GraduationCap size={18} /> Learning &amp; Career
                  </NavLink>
                  <NavLink to="/student/portfolio" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <FolderKanban size={18} /> Digital Portfolio
                  </NavLink>
                  <NavLink to="/student/opportunities" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Briefcase size={18} /> Browse Opportunities
                  </NavLink>
                  <NavLink to="/student/applications" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <FileCheck size={18} /> Track Applications
                  </NavLink>
                  <NavLink to="/student/saved" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Bookmark size={18} /> Saved Roles
                  </NavLink>
                </div>
              )}

              {normalizedRole === ROLES.ACADEMICIAN && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <NavLink to="/academician/dashboard" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <LayoutDashboard size={18} /> Faculty Dashboard
                  </NavLink>
                  <NavLink to="/academician/profile" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <User size={18} /> Faculty Profile
                  </NavLink>
                  <NavLink to="/academician/programs" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <BookOpen size={18} /> Industry Programs &amp; FDPs
                  </NavLink>
                  <NavLink to="/academician/applications" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <FileCheck size={18} /> My Applications
                  </NavLink>
                </div>
              )}

              {normalizedRole === ROLES.RECRUITER && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <NavLink to="/recruiter/dashboard" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <LayoutDashboard size={18} /> Talent Dashboard
                  </NavLink>
                  <NavLink to="/recruiter/profile" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Building size={18} /> Company Profile
                  </NavLink>
                  <NavLink to="/recruiter/opportunities/create" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <PlusCircle size={18} /> Post Opportunity
                  </NavLink>
                  <NavLink to="/recruiter/opportunities" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Briefcase size={18} /> Manage Postings
                  </NavLink>
                  <NavLink to="/recruiter/applicants" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Users size={18} /> Candidates &amp; Applicants
                  </NavLink>
                  <NavLink to="/recruiter/programs" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Award size={18} /> Programs &amp; Assessments
                  </NavLink>
                  <NavLink to="/recruiter/analytics" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <LineChart size={18} /> Hiring Analytics
                  </NavLink>
                  <NavLink to="/recruiter/collaborations" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Handshake size={18} /> Campus Collaborations
                  </NavLink>
                </div>
              )}

              {normalizedRole === ROLES.INSTITUTION_ADMIN && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <NavLink to="/institution/dashboard" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <LayoutDashboard size={18} /> Placement Overview
                  </NavLink>
                  <NavLink to="/institution/profile" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Building2 size={18} /> Institution Profile
                  </NavLink>
                  <NavLink to="/institution/students" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Users size={18} /> Student &amp; Faculty Directory
                  </NavLink>
                  <NavLink to="/institution/skill-analysis" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <BarChart3 size={18} /> Skill Gap Analytics
                  </NavLink>
                  <NavLink to="/institution/placements" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <TrendingUp size={18} /> Placement Tracking
                  </NavLink>
                  <NavLink to="/institution/analytics" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <LineChart size={18} /> Ecosystem Analytics
                  </NavLink>
                  <NavLink to="/institution/collaborations" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                    <Handshake size={18} /> Collaborations &amp; MoUs
                  </NavLink>
                </div>
              )}

              {/* Shared Phase 6 Tools */}
              <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <NavLink to="/notifications" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                  <Bell size={18} /> Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                </NavLink>
                <NavLink to="/verify" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
                  <ShieldCheck size={18} /> Verify Certificate
                </NavLink>
              </div>
            </div>
          )}

          {/* Quick Home Link */}
          <NavLink to="/" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>
            <Building2 size={18} /> Portal Landing Page
          </NavLink>

          {/* Action Row */}
          {isAuthenticated && (
            <div style={{ marginTop: 'auto', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={handleLogout}
                className="btn btn-secondary"
                style={{
                  width: '100%',
                  color: 'var(--danger)',
                  borderColor: 'var(--border-color)',
                  background: 'var(--danger-light)',
                  borderRadius: '10px',
                  justifyContent: 'center'
                }}
              >
                <LogOut size={16} /> Sign Out Account
              </button>
            </div>
          )}
        </div>

        {/* Drawer Telemetry Footer */}
        <div className="mobile-nav-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: 'var(--primary)',
              boxShadow: '0 0 8px var(--primary)',
              animation: 'beaconPulse 2s infinite'
            }} />
            <span>SIH26044 SECURE NODE • Cloud Active</span>
          </div>
        </div>
      </div>

      {/* Embedded CSS for responsive navbar toggle display */}
      <style>{`
        @media (max-width: 1024px) {
          .desktop-navbar-controls {
            display: none !important;
          }
          .mobile-navbar-controls {
            display: flex !important;
          }
        }
        @media (max-width: 580px) {
          .navbar-subtitle {
            display: none !important;
          }
        }
      `}</style>
    </>
  );
}

