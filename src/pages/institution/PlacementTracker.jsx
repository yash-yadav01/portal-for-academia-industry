import React, { useState, useEffect } from 'react';
import { getAllStudents, getOpportunities, getAllApplications, getAllInternshipLogs } from '../../services/firestoreService';
import { OPPORTUNITY_TYPE_LIST, DEPARTMENTS } from '../../constants';
import { downloadCsvFile } from '../../utils/exportCsv';
import ApplicationStatusBadge from '../../components/ApplicationStatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import { TrendingUp, Award, Download, Printer } from 'lucide-react';

export default function PlacementTracker() {
  const [students, setStudents] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [internshipLogs, setInternshipLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');

  useEffect(() => {
    async function loadData() {
      setError('');
      try {
        const [allStudents, allOpps, allApps, allLogs] = await Promise.all([
          getAllStudents(),
          getOpportunities(),
          getAllApplications(),
          getAllInternshipLogs(),
        ]);
        setStudents(allStudents || []);
        setOpportunities(allOpps || []);
        setApplications(allApps || []);
        setInternshipLogs(allLogs || []);
      } catch (err) {
        console.error(err);
        setError('Failed to load placement metrics. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) return <LoadingSpinner text="Compiling placement metrics..." />;

  const oppMap = new Map(opportunities.map(o => [o.id, o]));
  const studentMap = new Map(students.map(s => [s.uid, s]));

  // Categorize applications across all engagement types
  const internshipApps = applications.filter(a => oppMap.get(a.opportunityId)?.type === 'Internship');
  const experientialApps = applications.filter(a => {
    const type = oppMap.get(a.opportunityId)?.type;
    return type === 'Apprenticeship' || type === 'Live Project';
  });
  const jobApps = applications.filter(a => oppMap.get(a.opportunityId)?.type === 'Job');

  const shortlistedApps = applications.filter(a => a.status === 'shortlisted' || a.status === 'interview');
  const selectedApps = applications.filter(a => a.status === 'selected');
  const completedApps = selectedApps.filter(a => a.completionRecord?.status === 'completed');
  const approvedLogsCount = internshipLogs.filter(l => l.status === 'approved').length;

  // Unique counts
  const totalStudents = students.length;
  const seekingStudents = new Set(applications.map(a => a.studentId)).size;
  const uniqueSelectedStudents = new Set(selectedApps.map(a => a.studentId)).size;
  const placementRate = totalStudents > 0 ? Math.round((uniqueSelectedStudents / totalStudents) * 100) : 0;

  // Department-wise placement breakdown
  const branchNames = Array.from(
    new Set([
      ...DEPARTMENTS.filter(d => students.some(s => s.branch === d)),
      ...students.map(s => s.branch || 'Unspecified'),
    ])
  );

  const departmentBreakdown = branchNames.map((branchName) => {
    const branchStudents = students.filter(s => (s.branch || 'Unspecified') === branchName);
    const branchIds = new Set(branchStudents.map(s => s.uid));
    const branchApps = applications.filter(a => branchIds.has(a.studentId));
    const branchAppliedStudents = new Set(branchApps.map(a => a.studentId)).size;
    const branchSelectedStudents = new Set(
      branchApps.filter(a => a.status === 'selected').map(a => a.studentId)
    ).size;
    const branchCompletions = branchApps.filter(
      a => a.status === 'selected' && a.completionRecord?.status === 'completed'
    ).length;
    const rate = branchStudents.length > 0
      ? Math.round((branchSelectedStudents / branchStudents.length) * 100)
      : 0;
    return {
      branchName,
      total: branchStudents.length,
      applied: branchAppliedStudents,
      selected: branchSelectedStudents,
      completions: branchCompletions,
      rate,
    };
  }).filter(row => row.total > 0);

  const filteredApplications = applications.filter((app) => {
    const student = studentMap.get(app.studentId) || {};
    const opp = oppMap.get(app.opportunityId) || {};
    if (typeFilter !== 'all' && opp.type !== typeFilter) return false;
    if (branchFilter !== 'all' && (student.branch || '') !== branchFilter) return false;
    return true;
  });

  const handleExportPlacementCsv = () => {
    const headers = [
      'Student Name',
      'Branch',
      'Graduation Year',
      'Opportunity Title',
      'Company',
      'Engagement Type',
      'Applied Date',
      'Status',
      'Completion Certificate ID',
      'Final Grade',
      'Verified Hours',
    ];
    const rows = filteredApplications.map((app) => {
      const student = studentMap.get(app.studentId) || {};
      const opp = oppMap.get(app.opportunityId) || {};
      const comp = app.completionRecord || {};
      return [
        student.name || 'Candidate',
        student.branch || 'Eng',
        student.graduationYear || '',
        opp.title || 'Role',
        opp.companyName || 'Company',
        opp.type || 'N/A',
        app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : '',
        app.status || '',
        comp.certificateId || '',
        comp.finalGrade || '',
        comp.totalHours ?? '',
      ];
    });
    downloadCsvFile('sih26044-accreditation-placement-report.csv', headers, rows);
  };

  return (
    <div>
      {error && (
        <div className="alert alert-danger" style={{ marginBottom: '20px' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp style={{ color: 'var(--success)' }} /> Institutional Placement &amp; Accreditation Tracker
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Real-time metrics tracking campus interview cycles, internships, apprenticeships, live projects, and accreditation exports.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={handleExportPlacementCsv} className="btn btn-secondary">
            <Download size={15} /> Export Accreditation CSV
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-secondary">
            <Printer size={15} /> Print Summary
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid-3" style={{ marginBottom: '24px' }}>
        <div className="card">
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Total Enrolled Students</span>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {totalStudents}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Across all engineering departments
          </div>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Students Seeking Opportunities</span>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--primary)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {seekingStudents}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Actively applied to campus drives
          </div>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Students Selected / Placed</span>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--success)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {uniqueSelectedStudents} <span style={{ fontSize: '1rem', fontWeight: 600 }}>({placementRate}% Rate)</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {completedApps.length} verified completion(s) · {approvedLogsCount}/{internshipLogs.length} approved logs
          </div>
        </div>
      </div>

      {/* Sub-Metrics Grid */}
      <div className="grid-4" style={{ marginBottom: '28px' }}>
        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Internship Applications</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--purple)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {internshipApps.length}
          </div>
        </div>

        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Apprenticeships &amp; Live Projects</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--warning)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {experientialApps.length}
          </div>
        </div>

        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Job &amp; Shortlist Pipeline</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--primary)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {jobApps.length} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>({shortlistedApps.length} in review)</span>
          </div>
        </div>

        <div className="card" style={{ padding: '16px' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Verified Completions</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--success)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            {completedApps.length} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-muted)' }}>/ {selectedApps.length} selected</span>
          </div>
        </div>
      </div>

      {/* Department-Wise Readiness Breakdown */}
      <div className="card" style={{ marginBottom: '28px' }}>
        <div className="card-header">
          <div>
            <h3 style={{ fontSize: '1.15rem' }}>Department-Wise Placement &amp; Engagement Readiness</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Branch-level cohort summary for NAAC / NIRF accreditation reporting
            </p>
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Academic Department / Branch</th>
                <th>Enrolled</th>
                <th>Active Applicants</th>
                <th>Selected / Placed</th>
                <th>Verified Completions</th>
                <th>Placement Rate</th>
              </tr>
            </thead>
            <tbody>
              {departmentBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>
                    No student department records found.
                  </td>
                </tr>
              ) : (
                departmentBreakdown.map((row) => (
                  <tr key={row.branchName}>
                    <td style={{ fontWeight: 600 }}>{row.branchName}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{row.total}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{row.applied}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: 'var(--success)' }}>{row.selected}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{row.completions}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{row.rate}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Applications Audit Trail Table */}
      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem' }}>Campus Applications &amp; Engagement Audit Log</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Complete record of student applications, employer selections, and verified internship/project completions
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <select
              className="form-select"
              aria-label="Filter audit log by engagement type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{ minWidth: '170px' }}
            >
              <option value="all">All Engagement Types</option>
              {OPPORTUNITY_TYPE_LIST.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <select
              className="form-select"
              aria-label="Filter audit log by department"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              style={{ minWidth: '190px' }}
            >
              <option value="all">All Branches</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student Candidate</th>
                <th>Branch / Cohort</th>
                <th>Opportunity</th>
                <th>Employer / Company</th>
                <th>Type</th>
                <th>Application Date</th>
                <th>Outcome / Completion</th>
              </tr>
            </thead>
            <tbody>
              {filteredApplications.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                    No student applications match the active filter criteria.
                  </td>
                </tr>
              ) : (
                filteredApplications.map(app => {
                  const student = studentMap.get(app.studentId) || {};
                  const opp = oppMap.get(app.opportunityId) || {};
                  const isCompleted = app.completionRecord?.status === 'completed';

                  return (
                    <tr key={app.id}>
                      <td style={{ fontWeight: 600 }}>{student.name || 'Candidate'}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {student.branch || 'Eng'} ({student.graduationYear || '2025'})
                      </td>
                      <td>{opp.title || 'Role'}</td>
                      <td>{opp.companyName || 'Company'}</td>
                      <td>
                        <span style={{ fontSize: '0.75rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'var(--bg-subtle)' }}>
                          {opp.type || 'N/A'}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>{new Date(app.appliedAt).toLocaleDateString()}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <ApplicationStatusBadge status={app.status} />
                          {isCompleted && (
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Award size={12} /> {app.completionRecord.certificateId}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

