import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ROLES, normalizeRole } from '../constants';
import {
  LayoutDashboard,
  User,
  Sparkles,
  Briefcase,
  FileCheck,
  Bookmark,
  PlusCircle,
  Users,
  BarChart3,
  TrendingUp,
  Building,
  Shield,
  Zap,
  ClipboardCheck,
  FolderKanban,
  GraduationCap,
  Handshake,
  Building2,
  Bell,
  ShieldCheck,
  BookOpen,
  Award,
  LineChart,
} from 'lucide-react';

export default function Sidebar() {
  const { userRole } = useAuth();
  const normalizedRole = normalizeRole(userRole);

  const navItemStyle = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '11px 16px',
    borderRadius: 'var(--border-radius)',
    fontSize: '0.875rem',
    fontWeight: isActive ? 600 : 500,
    color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
    background: isActive ? 'var(--primary-light)' : 'transparent',
    border: isActive ? '1px solid var(--border-glow)' : '1px solid transparent',
    boxShadow: isActive ? '0 0 16px var(--primary-glow)' : 'none',
    textDecoration: 'none',
    transition: 'all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
    marginBottom: '6px',
    position: 'relative',
  });

  return (
    <aside className="sidebar">
      <div style={{ padding: '24px 16px', flex: 1, overflowY: 'auto' }}>
        {/* STUDENT NAVIGATION */}
        {normalizedRole === ROLES.STUDENT && (
          <div>
            <div style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              color: 'var(--primary)',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              padding: '0 12px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Zap size={13} style={{ color: 'var(--primary)' }} /> Student Cockpit
            </div>
            <NavLink to="/student/dashboard" style={navItemStyle}>
              <LayoutDashboard size={18} /> Dashboard Overview
            </NavLink>
            <NavLink to="/student/profile" style={navItemStyle}>
              <User size={18} /> Profile & Academics
            </NavLink>
            <NavLink to="/student/skills" style={navItemStyle}>
              <Sparkles size={18} /> Skill Profiler & Simulator
            </NavLink>
            <NavLink to="/student/assessments" style={navItemStyle}>
              <ClipboardCheck size={18} /> Skill Assessments
            </NavLink>
            <NavLink to="/student/learning" style={navItemStyle}>
              <GraduationCap size={18} /> Learning & Career
            </NavLink>
            <NavLink to="/student/portfolio" style={navItemStyle}>
              <FolderKanban size={18} /> Digital Portfolio
            </NavLink>
            <NavLink to="/student/opportunities" style={navItemStyle}>
              <Briefcase size={18} /> Browse Opportunities
            </NavLink>
            <NavLink to="/student/applications" style={navItemStyle}>
              <FileCheck size={18} /> Track Applications
            </NavLink>
            <NavLink to="/student/saved" style={navItemStyle}>
              <Bookmark size={18} /> Saved Roles
            </NavLink>
          </div>
        )}

        {/* ACADEMICIAN NAVIGATION */}
        {normalizedRole === ROLES.ACADEMICIAN && (
          <div>
            <div style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              color: 'var(--warning)',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              padding: '0 12px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Zap size={13} style={{ color: 'var(--warning)' }} /> Academician Hub
            </div>
            <NavLink to="/academician/dashboard" style={navItemStyle}>
              <LayoutDashboard size={18} /> Dashboard Overview
            </NavLink>
            <NavLink to="/academician/profile" style={navItemStyle}>
              <User size={18} /> Faculty Profile
            </NavLink>
            <NavLink to="/academician/programs" style={navItemStyle}>
              <BookOpen size={18} /> Industry Programs &amp; FDPs
            </NavLink>
            <NavLink to="/academician/applications" style={navItemStyle}>
              <FileCheck size={18} /> My Applications
            </NavLink>
          </div>
        )}

        {/* RECRUITER NAVIGATION */}
        {normalizedRole === ROLES.RECRUITER && (
          <div>
            <div style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              color: 'var(--purple)',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              padding: '0 12px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Zap size={13} style={{ color: 'var(--purple)' }} /> Talent Command Center
            </div>
            <NavLink to="/recruiter/dashboard" style={navItemStyle}>
              <LayoutDashboard size={18} /> Talent Dashboard
            </NavLink>
            <NavLink to="/recruiter/profile" style={navItemStyle}>
              <Building size={18} /> Company Profile
            </NavLink>
            <NavLink to="/recruiter/opportunities/create" style={navItemStyle}>
              <PlusCircle size={18} /> Post Opportunity
            </NavLink>
            <NavLink to="/recruiter/opportunities" style={navItemStyle}>
              <Briefcase size={18} /> Manage Postings
            </NavLink>
            <NavLink to="/recruiter/applicants" style={navItemStyle}>
              <Users size={18} /> Candidates &amp; Applicants
            </NavLink>
            <NavLink to="/recruiter/programs" style={navItemStyle}>
              <Award size={18} /> Programs &amp; Assessments
            </NavLink>
            <NavLink to="/recruiter/analytics" style={navItemStyle}>
              <LineChart size={18} /> Hiring Analytics
            </NavLink>
            <NavLink to="/recruiter/collaborations" style={navItemStyle}>
              <Handshake size={18} /> Campus Collaborations
            </NavLink>
          </div>
        )}

        {/* INSTITUTION ADMIN NAVIGATION */}
        {normalizedRole === ROLES.INSTITUTION_ADMIN && (
          <div>
            <div style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              color: 'var(--success)',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              padding: '0 12px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <Zap size={13} style={{ color: 'var(--success)' }} /> Academic Intelligence
            </div>
            <NavLink to="/institution/dashboard" style={navItemStyle}>
              <LayoutDashboard size={18} /> Placement Overview
            </NavLink>
            <NavLink to="/institution/profile" style={navItemStyle}>
              <Building2 size={18} /> Institution Profile
            </NavLink>
            <NavLink to="/institution/students" style={navItemStyle}>
              <Users size={18} /> Student &amp; Faculty Directory
            </NavLink>
            <NavLink to="/institution/skill-analysis" style={navItemStyle}>
              <BarChart3 size={18} /> Skill Gap Analytics
            </NavLink>
            <NavLink to="/institution/placements" style={navItemStyle}>
              <TrendingUp size={18} /> Placement Tracking
            </NavLink>
            <NavLink to="/institution/analytics" style={navItemStyle}>
              <LineChart size={18} /> Ecosystem Analytics
            </NavLink>
            <NavLink to="/institution/collaborations" style={navItemStyle}>
              <Handshake size={18} /> Collaborations &amp; MoUs
            </NavLink>
          </div>
        )}

        {/* SHARED PORTAL TOOLS */}
        <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
          <div style={{
            fontSize: '0.68rem',
            fontWeight: 700,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            padding: '0 12px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <Shield size={12} /> Portal Tools
          </div>
          <NavLink to="/notifications" style={navItemStyle}>
            <Bell size={18} /> Notifications
          </NavLink>
          <NavLink to="/verify" style={navItemStyle}>
            <ShieldCheck size={18} /> Verify Certificate
          </NavLink>
        </div>
      </div>

      {/* Cyber Telemetry Status Beacon Footer */}
      <div style={{
        padding: '16px',
        borderTop: '1px solid var(--border-color)',
        fontSize: '0.75rem',
        color: 'var(--text-muted)',
        background: 'var(--bg-card)',
        display: 'flex',
        alignItems: 'center',
        gap: '10px'
      }}>
        <div style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: 'var(--primary)',
          boxShadow: '0 0 10px var(--primary)',
          animation: 'beaconPulse 2s infinite'
        }}></div>
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>SkillBridge-Ai Secure Node</div>
          <div style={{ fontSize: '0.68rem' }}>Live Cloud Engine • Match Telemetry Active</div>
        </div>
      </div>
    </aside>
  );
}
