import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROLES } from '../constants';

// Auth & Protected Routes
import ProtectedRoute from '../components/ProtectedRoute';
import RoleProtectedRoute from '../components/RoleProtectedRoute';
import DashboardLayout from '../components/DashboardLayout';

// Public Pages
import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';

// Student Pages
import StudentDashboard from '../pages/student/StudentDashboard';
import StudentProfile from '../pages/student/StudentProfile';
import StudentSkills from '../pages/student/StudentSkills';
import StudentOpportunities from '../pages/student/StudentOpportunities';
import StudentApplications from '../pages/student/StudentApplications';
import StudentSaved from '../pages/student/StudentSaved';
import StudentAssessments from '../pages/student/StudentAssessments';
import StudentPortfolio from '../pages/student/StudentPortfolio';
import StudentLearning from '../pages/student/StudentLearning';

// Recruiter Pages
import RecruiterDashboard from '../pages/recruiter/RecruiterDashboard';
import RecruiterProfile from '../pages/recruiter/RecruiterProfile';
import OpportunityManager from '../pages/recruiter/OpportunityManager';
import CreateOpportunity from '../pages/recruiter/CreateOpportunity';
import RecruiterApplicants from '../pages/recruiter/RecruiterApplicants';
import RecruiterCollaborations from '../pages/recruiter/RecruiterCollaborations';
import RecruiterPrograms from '../pages/recruiter/RecruiterPrograms';
import RecruiterAnalytics from '../pages/recruiter/RecruiterAnalytics';

// Academician Pages (Phase 8)
import AcademicianDashboard from '../pages/academician/AcademicianDashboard';
import AcademicianProfile from '../pages/academician/AcademicianProfile';
import AcademicianPrograms from '../pages/academician/AcademicianPrograms';
import AcademicianApplications from '../pages/academician/AcademicianApplications';

// Institution Pages
import InstitutionDashboard from '../pages/institution/InstitutionDashboard';
import InstitutionProfile from '../pages/institution/InstitutionProfile';
import InstitutionCollaborations from '../pages/institution/InstitutionCollaborations';
import StudentDirectory from '../pages/institution/StudentDirectory';
import SkillGapAnalysis from '../pages/institution/SkillGapAnalysis';
import PlacementTracker from '../pages/institution/PlacementTracker';
import EcosystemAnalytics from '../pages/institution/EcosystemAnalytics';

// Shared Phase 6 Pages
import NotificationsPage from '../pages/NotificationsPage';
import CertificateVerification from '../pages/CertificateVerification';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/auth/action" element={<ResetPasswordPage />} />

      {/* STUDENT ROUTES */}
      <Route
        path="/student"
        element={
          <RoleProtectedRoute allowedRoles={[ROLES.STUDENT]}>
            <DashboardLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/student/dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />} />
        <Route path="profile" element={<StudentProfile />} />
        <Route path="skills" element={<StudentSkills />} />
        <Route path="assessments" element={<StudentAssessments />} />
        <Route path="learning" element={<StudentLearning />} />
        <Route path="portfolio" element={<StudentPortfolio />} />
        <Route path="opportunities" element={<StudentOpportunities />} />
        <Route path="applications" element={<StudentApplications />} />
        <Route path="saved" element={<StudentSaved />} />
      </Route>

      {/* RECRUITER ROUTES */}
      <Route
        path="/recruiter"
        element={
          <RoleProtectedRoute allowedRoles={[ROLES.RECRUITER]}>
            <DashboardLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/recruiter/dashboard" replace />} />
        <Route path="dashboard" element={<RecruiterDashboard />} />
        <Route path="profile" element={<RecruiterProfile />} />
        <Route path="opportunities" element={<OpportunityManager />} />
        <Route path="opportunities/create" element={<CreateOpportunity />} />
        <Route path="applicants" element={<RecruiterApplicants />} />
        <Route path="programs" element={<RecruiterPrograms />} />
        <Route path="analytics" element={<RecruiterAnalytics />} />
        <Route path="collaborations" element={<RecruiterCollaborations />} />
      </Route>

      {/* ACADEMICIAN ROUTES (PHASE 8) */}
      <Route
        path="/academician"
        element={
          <RoleProtectedRoute allowedRoles={[ROLES.ACADEMICIAN]}>
            <DashboardLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/academician/dashboard" replace />} />
        <Route path="dashboard" element={<AcademicianDashboard />} />
        <Route path="profile" element={<AcademicianProfile />} />
        <Route path="programs" element={<AcademicianPrograms />} />
        <Route path="applications" element={<AcademicianApplications />} />
      </Route>

      {/* INSTITUTION ADMIN ROUTES */}
      <Route
        path="/institution"
        element={
          <RoleProtectedRoute allowedRoles={[ROLES.INSTITUTION_ADMIN]}>
            <DashboardLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/institution/dashboard" replace />} />
        <Route path="dashboard" element={<InstitutionDashboard />} />
        <Route path="profile" element={<InstitutionProfile />} />
        <Route path="students" element={<StudentDirectory />} />
        <Route path="skill-analysis" element={<SkillGapAnalysis />} />
        <Route path="analytics" element={<EcosystemAnalytics />} />
        <Route path="placements" element={<PlacementTracker />} />
        <Route path="collaborations" element={<InstitutionCollaborations />} />
      </Route>

      {/* SHARED AUTHENTICATED WORKSPACE ROUTES (PHASE 6) */}
      <Route
        element={
          <RoleProtectedRoute allowedRoles={[ROLES.STUDENT, ROLES.ACADEMICIAN, ROLES.RECRUITER, ROLES.INSTITUTION_ADMIN]}>
            <DashboardLayout />
          </RoleProtectedRoute>
        }
      >
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/verify" element={<CertificateVerification />} />
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
