import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getInstitutionProfile,
  getAllStudents,
  getAllAcademicians,
  getOpportunities,
  getAllApplications,
  getCollaborations,
  getIndustryPrograms,
  getAllFacultyApplications,
  getInstitutionalRecords,
  getAllLearningEnrollments,
} from '../../services/firestoreService';
import { calculateCurriculumSkillGap } from '../../utils/skillMatching';
import { DEPARTMENTS } from '../../constants';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  BarChart3,
  GraduationCap,
  Briefcase,
  Handshake,
  ShieldCheck,
  Download,
  Printer,
  AlertCircle,
  BookOpen,
  TrendingUp,
} from 'lucide-react';

export default function EcosystemAnalytics() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [students, setStudents] = useState([]);
  const [academicians, setAcademicians] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [collaborations, setCollaborations] = useState([]);
  const [industryPrograms, setIndustryPrograms] = useState([]);
  const [facultyApps, setFacultyApps] = useState([]);
  const [rosterRecords, setRosterRecords] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Cohort Filters
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');

  useEffect(() => {
    let active = true;
    async function loadMacroData() {
      if (!currentUser?.uid) return;
      setLoading(true);
      setError('');
      try {
        const [
          instProf,
          stuList,
          acadList,
          oppList,
          appList,
          collabList,
          progList,
          facAppList,
          rosterList,
          enrollList,
        ] = await Promise.all([
          getInstitutionProfile(currentUser.uid),
          getAllStudents(),
          getAllAcademicians(),
          getOpportunities(),
          getAllApplications(),
          getCollaborations(),
          getIndustryPrograms(),
          getAllFacultyApplications(),
          getInstitutionalRecords(),
          getAllLearningEnrollments(),
        ]);
        if (!active) return;
        setProfile(instProf || null);
        setStudents(stuList || []);
        setAcademicians(acadList || []);
        setOpportunities(oppList || []);
        setApplications(appList || []);
        setCollaborations(collabList || []);
        setIndustryPrograms(progList || []);
        setFacultyApps(facAppList || []);
        setRosterRecords(rosterList || []);
        setEnrollments(enrollList || []);
      } catch (err) {
        console.error('Ecosystem analytics load error:', err);
        if (active) setError(err?.message || 'Unable to compute ecosystem analytics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadMacroData();
    return () => {
      active = false;
    };
  }, [currentUser?.uid]);

  const cohortYears = useMemo(() => {
    const years = new Set(['2024', '2025', '2026', '2027']);
    students.forEach((s) => {
      if (s.graduationYear) years.add(String(s.graduationYear));
    });
    return Array.from(years).sort();
  }, [students]);

  const report = useMemo(() => {
    const rosterEmailSet = new Set(
      rosterRecords.map((r) => String(r.email || '').trim().toLowerCase()).filter(Boolean)
    );

    const filteredStudents = students.filter((s) => {
      if (selectedDept !== 'all' && s.branch !== selectedDept) return false;
      if (selectedYear !== 'all' && String(s.graduationYear || '') !== selectedYear) return false;
      return true;
    });

    const filteredStudentIds = new Set(filteredStudents.map((s) => s.uid));
    const filteredApps = applications.filter((a) => filteredStudentIds.has(a.studentId));
    const filteredEnrollments = enrollments.filter((e) => filteredStudentIds.has(e.studentId));

    const applicantSet = new Set(filteredApps.map((a) => a.studentId));
    const shortlistedSet = new Set(
      filteredApps
        .filter((a) => ['shortlisted', 'interview', 'selected'].includes(String(a.status || '').toLowerCase()))
        .map((a) => a.studentId)
    );
    const placedSet = new Set(
      filteredApps.filter((a) => String(a.status || '').toLowerCase() === 'selected').map((a) => a.studentId)
    );

    let portfolioReadyCount = 0;
    let rosterVerifiedCount = 0;
    let employabilityScoreSum = 0;

    filteredStudents.forEach((s) => {
      const skillsCount = Array.isArray(s.skills) ? s.skills.length : 0;
      const projectsCount = Array.isArray(s.projects) ? s.projects.length : 0;
      const hasResume = Boolean(s.resumeURL);
      const isRoster = Boolean(
        s.verifiedAcademicRecord || rosterEmailSet.has(String(s.email || '').trim().toLowerCase())
      );
      if (isRoster) rosterVerifiedCount += 1;
      if (hasResume || projectsCount > 0) portfolioReadyCount += 1;

      const score =
        Math.min(40, skillsCount * 10) +
        (hasResume ? 25 : 0) +
        Math.min(20, projectsCount * 10) +
        (isRoster ? 15 : 0);
      employabilityScoreSum += score;
    });

    const totalStudents = filteredStudents.length;
    const employabilityIndex = totalStudents > 0 ? Math.round(employabilityScoreSum / totalStudents) : 0;
    const portfolioCoveragePct = totalStudents > 0 ? Math.round((portfolioReadyCount / totalStudents) * 100) : 0;
    const rosterCoveragePct = totalStudents > 0 ? Math.round((rosterVerifiedCount / totalStudents) * 100) : 0;
    const placementRatePct = totalStudents > 0 ? Math.round((placedSet.size / totalStudents) * 100) : 0;

    // Department Matrix
    const deptNames = Array.from(
      new Set([...DEPARTMENTS, ...filteredStudents.map((s) => s.branch).filter(Boolean)])
    );
    const departmentRows = deptNames
      .map((dept) => {
        const deptStudents = filteredStudents.filter((s) => s.branch === dept);
        if (deptStudents.length === 0) return null;
        const deptIds = new Set(deptStudents.map((s) => s.uid));
        const deptApps = filteredApps.filter((a) => deptIds.has(a.studentId));
        const deptApplicants = new Set(deptApps.map((a) => a.studentId)).size;
        const deptShortlisted = new Set(
          deptApps
            .filter((a) => ['shortlisted', 'interview', 'selected'].includes(String(a.status || '').toLowerCase()))
            .map((a) => a.studentId)
        ).size;
        const deptPlaced = new Set(
          deptApps.filter((a) => String(a.status || '').toLowerCase() === 'selected').map((a) => a.studentId)
        ).size;
        const deptRoster = deptStudents.filter(
          (s) => s.verifiedAcademicRecord || rosterEmailSet.has(String(s.email || '').trim().toLowerCase())
        ).length;
        const cgpaVals = deptStudents.map((s) => Number(s.cgpa)).filter((n) => Number.isFinite(n) && n > 0);
        const avgCgpa = cgpaVals.length > 0 ? (cgpaVals.reduce((a, b) => a + b, 0) / cgpaVals.length).toFixed(2) : '—';

        return {
          department: dept,
          totalStudents: deptStudents.length,
          avgCgpa,
          rosterVerified: deptRoster,
          applicants: deptApplicants,
          shortlisted: deptShortlisted,
          placed: deptPlaced,
          placementPct: Math.round((deptPlaced / deptStudents.length) * 100),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.totalStudents - a.totalStudents);

    // Curriculum Skill Gap + Interventions
    const activeProgramSkills = new Set(
      industryPrograms.flatMap((p) => (p.skillsCovered || []).map((sk) => String(sk).toLowerCase()))
    );
    const activeCollabSkills = new Set(
      collaborations
        .filter((c) => c.status === 'active' || c.status === 'scheduled')
        .flatMap((c) => (c.targetSkills || []).map((sk) => String(sk).toLowerCase()))
    );
    const skillAlignment = calculateCurriculumSkillGap(filteredStudents, opportunities)
      .slice(0, 8)
      .map((item) => {
        const key = String(item.displayName || item.skill || '').toLowerCase();
        const coveredByProgram = activeProgramSkills.has(key);
        const coveredByCollab = activeCollabSkills.has(key);
        return {
          ...item,
          interventionStatus: coveredByCollab
            ? 'Campus MoU / Intervention Active'
            : coveredByProgram
              ? 'Industry Learning Track Open'
              : item.gap > 0
                ? 'Needs Curriculum Action'
                : 'Aligned',
        };
      });

    const verifiedFacultyCount = academicians.filter((a) => a.verificationStatus === 'verified').length;
    const pendingFacultyCount = academicians.filter((a) => (a.verificationStatus || 'pending') === 'pending').length;
    const completedFdpCount = facultyApps.filter((a) => a.status === 'completed').length;
    const activeCollabsCount = collaborations.filter((c) => c.status === 'active' || c.status === 'scheduled').length;

    return {
      totalStudents,
      employabilityIndex,
      portfolioReadyCount,
      portfolioCoveragePct,
      rosterVerifiedCount,
      rosterCoveragePct,
      applicantsCount: applicantSet.size,
      shortlistedCount: shortlistedSet.size,
      placedCount: placedSet.size,
      placementRatePct,
      completedLearningCount: filteredEnrollments.filter((e) => e.status === 'completed').length,
      departmentRows,
      skillAlignment,
      verifiedFacultyCount,
      pendingFacultyCount,
      completedFdpCount,
      activeCollabsCount,
    };
  }, [
    students,
    applications,
    opportunities,
    academicians,
    facultyApps,
    collaborations,
    industryPrograms,
    rosterRecords,
    enrollments,
    selectedDept,
    selectedYear,
  ]);

  const exportPolicyCsv = () => {
    const header = [
      'Department',
      'Students',
      'Avg CGPA',
      'Roster Verified',
      'Active Applicants',
      'Shortlisted/Interview',
      'Placed/Selected',
      'Placement Rate %',
    ];
    const rows = report.departmentRows.map((row) => [
      `"${row.department.replace(/"/g, '""')}"`,
      row.totalStudents,
      row.avgCgpa,
      row.rosterVerified,
      row.applicants,
      row.shortlisted,
      row.placed,
      row.placementPct,
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ecosystem-policymaker-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <LoadingSpinner text="Compiling Ecosystem & Policymaker Analytics..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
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
          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            Institutional &amp; Policymaker Intelligence
          </div>
          <h1 style={{ fontSize: '1.55rem', margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={22} style={{ color: 'var(--success)' }} />
            {profile?.institutionName || 'Campus'} Ecosystem Analytics Brief
          </h1>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            NAAC / NIRF accreditation telemetry across student employability, roster verification, industry skill gaps, and faculty FDP output.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={exportPolicyCsv} className="btn btn-secondary btn-sm">
            <Download size={14} /> Export CSV Brief
          </button>
          <button
            type="button"
            onClick={() => typeof window !== 'undefined' && window.print && window.print()}
            className="btn btn-primary btn-sm"
          >
            <Printer size={14} /> Print Brief
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {/* Cohort Filter Bar */}
      <div className="card" style={{ padding: '14px 18px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Cohort Scope:
        </span>
        <select
          className="form-select"
          style={{ width: 'auto', minWidth: '220px' }}
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
        >
          <option value="all">All Academic Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          className="form-select"
          style={{ width: 'auto', minWidth: '160px' }}
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
        >
          <option value="all">All Graduation Years</option>
          {cohortYears.map((yr) => (
            <option key={yr} value={yr}>Class of {yr}</option>
          ))}
        </select>

        {(selectedDept !== 'all' || selectedYear !== 'all') && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSelectedDept('all');
              setSelectedYear('all');
            }}
          >
            Reset Scope
          </button>
        )}
      </div>

      {/* Macro KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>EMPLOYABILITY INDEX</span>
            <TrendingUp size={16} style={{ color: 'var(--primary)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {report.employabilityIndex}/100
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Across {report.totalStudents} enrolled student(s)
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>VERIFIED ROSTER &amp; PORTFOLIO</span>
            <ShieldCheck size={16} style={{ color: 'var(--success)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--success)', fontVariantNumeric: 'tabular-nums' }}>
            {report.portfolioCoveragePct}%
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {report.rosterVerifiedCount} CSV-verified ({report.rosterCoveragePct}%)
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>PLACEMENT CONVERSION</span>
            <GraduationCap size={16} style={{ color: 'var(--purple)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {report.placementRatePct}%
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {report.placedCount} selected · {report.shortlistedCount} shortlisted
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>FACULTY &amp; FDP OUTPUT</span>
            <BookOpen size={16} style={{ color: 'var(--warning)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {report.verifiedFacultyCount}/{academicians.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Verified faculty · {report.completedFdpCount} FDPs certified
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>INDUSTRY ECOSYSTEM REACH</span>
            <Handshake size={16} style={{ color: 'var(--primary)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {report.activeCollabsCount + industryPrograms.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {report.activeCollabsCount} MoUs · {industryPrograms.length} partner tracks
          </div>
        </div>
      </div>

      {/* Department-Wise Readiness & Placement Matrix */}
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontSize: '1.12rem', margin: 0, color: 'var(--text-main)' }}>
              Department-Wise Readiness, Verification &amp; Placement Matrix
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Cohort progression broken down by academic branch
            </div>
          </div>
          <Link to="/institution/students" className="btn btn-secondary btn-sm">
            Open Directory &amp; CSV Roster
          </Link>
        </div>

        {report.departmentRows.length === 0 ? (
          <div style={{ padding: '28px 22px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No student records match the selected cohort filters.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 18px' }}>Department / Branch</th>
                <th style={{ padding: '12px 18px' }}>Students</th>
                <th style={{ padding: '12px 18px' }}>Avg CGPA</th>
                <th style={{ padding: '12px 18px' }}>Roster Verified</th>
                <th style={{ padding: '12px 18px' }}>Applicants</th>
                <th style={{ padding: '12px 18px' }}>Shortlisted</th>
                <th style={{ padding: '12px 18px' }}>Placed</th>
                <th style={{ padding: '12px 18px', textAlign: 'right' }}>Placement %</th>
              </tr>
            </thead>
            <tbody>
              {report.departmentRows.map((row) => (
                <tr key={row.department} style={{ borderBottom: '1px solid var(--border-color)', fontVariantNumeric: 'tabular-nums' }}>
                  <td style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-main)' }}>{row.department}</td>
                  <td style={{ padding: '12px 18px' }}>{row.totalStudents}</td>
                  <td style={{ padding: '12px 18px' }}>{row.avgCgpa}</td>
                  <td style={{ padding: '12px 18px', color: 'var(--primary)', fontWeight: 600 }}>{row.rosterVerified}</td>
                  <td style={{ padding: '12px 18px' }}>{row.applicants}</td>
                  <td style={{ padding: '12px 18px', color: 'var(--purple)', fontWeight: 600 }}>{row.shortlisted}</td>
                  <td style={{ padding: '12px 18px', color: 'var(--success)', fontWeight: 600 }}>{row.placed}</td>
                  <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 700 }}>{row.placementPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Market Skill Alignment & Interventions */}
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontSize: '1.12rem', margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Briefcase size={18} style={{ color: 'var(--warning)' }} /> Market Skill Demand vs Campus Supply Alignment
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Cross-references live recruiter requirements against student skills, active industry programs, and campus MoUs
            </div>
          </div>
          <Link to="/institution/skill-analysis" className="btn btn-secondary btn-sm">
            Curriculum Gap Intervention Planner
          </Link>
        </div>

        {report.skillAlignment.length === 0 ? (
          <div style={{ padding: '24px 22px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No recruiter demand records available yet.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 18px' }}>Skill / Competency</th>
                <th style={{ padding: '12px 18px' }}>Industry Demand</th>
                <th style={{ padding: '12px 18px' }}>Campus Supply</th>
                <th style={{ padding: '12px 18px' }}>Readiness Ratio</th>
                <th style={{ padding: '12px 18px' }}>Intervention Status</th>
              </tr>
            </thead>
            <tbody>
              {report.skillAlignment.map((item) => (
                <tr key={item.skill} style={{ borderBottom: '1px solid var(--border-color)', fontVariantNumeric: 'tabular-nums' }}>
                  <td style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-main)' }}>{item.displayName}</td>
                  <td style={{ padding: '12px 18px' }}>{item.demandCount} roles</td>
                  <td style={{ padding: '12px 18px' }}>{item.supplyCount} students</td>
                  <td style={{ padding: '12px 18px', fontWeight: 700, color: item.readinessRatio >= 70 ? 'var(--success)' : item.readinessRatio >= 40 ? 'var(--warning)' : 'var(--danger)' }}>
                    {item.readinessRatio}%
                  </td>
                  <td style={{ padding: '12px 18px', color: item.interventionStatus === 'Needs Curriculum Action' ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>
                    {item.interventionStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
