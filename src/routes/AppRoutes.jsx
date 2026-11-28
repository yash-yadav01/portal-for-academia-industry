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

// Student Pages
import StudentDashboard from '../pages/student/StudentDashboard';
import StudentProfile from '../pages/student/StudentProfile';
import StudentSkills from '../pages/student/StudentSkills';
import StudentOpportunities from '../pages/student/StudentOpportunities';
import StudentApplications from '../pages/student/StudentApplications';
import StudentSaved from '../pages/student/StudentSaved';
import StudentAssessments from '../pages/student/StudentAssessments';
import StudentPortfolio from '../pages/student/StudentPortfolio';

// Recruiter Pages
import RecruiterDashboard from '../pages/recruiter/RecruiterDashboard';
import RecruiterProfile from '../pages/recruiter/RecruiterProfile';
import OpportunityManager from '../pages/recruiter/OpportunityManager';
import CreateOpportunity from '../pages/recruiter/CreateOpportunity';
import RecruiterApplicants from '../pages/recruiter/RecruiterApplicants';

// Institution Pages
import InstitutionDashboard from '../pages/institution/InstitutionDashboard';
import StudentDirectory from '../pages/institution/StudentDirectory';
import SkillGapAnalysis from '../pages/institution/SkillGapAnalysis';
import PlacementTracker from '../pages/institution/PlacementTracker';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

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
        <Route path="students" element={<StudentDirectory />} />
        <Route path="skill-analysis" element={<SkillGapAnalysis />} />
        <Route path="placements" element={<PlacementTracker />} />
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
