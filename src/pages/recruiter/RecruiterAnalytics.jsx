import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getRecruiterProfile,
  getOpportunities,
  getRecruiterApplications,
  getAllStudents,
  getIndustryPrograms,
  getFacultyApplicationsByRecruiter,
  getIndustryAssessments,
} from '../../services/firestoreService';
import { calculateSkillMatch, normalizeSkill } from '../../utils/skillMatching';
import LoadingSpinner from '../../components/LoadingSpinner';
import {
  BarChart3,
  Briefcase,
  Users,
  UserCheck,
  TrendingUp,
  Download,
  AlertCircle,
  BookOpen,
} from 'lucide-react';

const FUNNEL_STAGES = [
  { key: 'applied', label: 'Applied', color: 'var(--primary)' },
  { key: 'under_review', label: 'Under Review', color: 'var(--warning)' },
  { key: 'shortlisted', label: 'Shortlisted', color: 'var(--purple)' },
  { key: 'interview', label: 'Interview', color: 'var(--primary)' },
  { key: 'selected', label: 'Selected / Hired', color: 'var(--success)' },
  { key: 'rejected', label: 'Rejected', color: 'var(--danger)' },
];

export default function RecruiterAnalytics() {
  const { currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [students, setStudents] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [facultyApps, setFacultyApps] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadAnalytics() {
      if (!currentUser?.uid) return;
      setLoading(true);
      setError('');
      try {
        const [prof, opps, apps, allStudents, progList, facList, assessList] = await Promise.all([
          getRecruiterProfile(currentUser.uid),
          getOpportunities({ recruiterId: currentUser.uid }),
          getRecruiterApplications(currentUser.uid),
          getAllStudents(),
          getIndustryPrograms({ recruiterId: currentUser.uid }),
          getFacultyApplicationsByRecruiter(currentUser.uid),
          getIndustryAssessments({ recruiterId: currentUser.uid }),
        ]);
        if (!active) return;
        setProfile(prof || null);
        setOpportunities(opps || []);
        setApplications(apps || []);
        setStudents(allStudents || []);
        setPrograms(progList || []);
        setFacultyApps(facList || []);
        setAssessments(assessList || []);
      } catch (err) {
        console.error('Recruiter analytics load error:', err);
        if (active) setError(err?.message || 'Unable to load hiring analytics.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAnalytics();
    return () => {
      active = false;
    };
  }, [currentUser?.uid]);

  const analytics = useMemo(() => {
    const studentMap = new Map(students.map((s) => [s.uid, s]));
    const oppMap = new Map(opportunities.map((o) => [o.id, o]));

    const stageCounts = {};
    FUNNEL_STAGES.forEach((s) => {
      stageCounts[s.key] = 0;
    });

    let totalMatch = 0;
    let matchSamples = 0;
    const oppStatsMap = new Map();
    opportunities.forEach((opp) => {
      oppStatsMap.set(opp.id, {
        id: opp.id,
        title: opp.title,
        type: opp.type,
        totalApps: 0,
        qualifiedApps: 0,
        selectedApps: 0,
        completedApps: 0,
        matchSum: 0,
      });
    });

    applications.forEach((app) => {
      const stage = String(app.status || 'applied').toLowerCase();
      if (stageCounts[stage] !== undefined) {
        stageCounts[stage] += 1;
      } else {
        stageCounts.applied += 1;
      }

      const student = studentMap.get(app.studentId);
      const opp = oppMap.get(app.opportunityId);
      let matchPct = Number(app.matchPercentage || 0);
      if (!matchPct && student && opp) {
        matchPct = calculateSkillMatch(student.skills || [], opp.requiredSkills, opp.preferredSkills, {
          studentProfile: student,
          opportunity: opp,
        }).matchPercentage;
      }
      if (matchPct > 0) {
        totalMatch += matchPct;
        matchSamples += 1;
      }

      const oppBucket = oppStatsMap.get(app.opportunityId);
      if (oppBucket) {
        oppBucket.totalApps += 1;
        oppBucket.matchSum += matchPct;
        if (['shortlisted', 'interview', 'selected'].includes(stage)) {
          oppBucket.qualifiedApps += 1;
        }
        if (stage === 'selected') {
          oppBucket.selectedApps += 1;
        }
        if (app.completionRecord?.status === 'completed') {
          oppBucket.completedApps += 1;
        }
      }
    });

    // Required skills coverage across candidate pool
    const demandSkillMap = new Map();
    opportunities.forEach((opp) => {
      (opp.requiredSkills || []).forEach((rawSkill) => {
        const clean = typeof rawSkill === 'string' ? rawSkill.trim() : rawSkill?.name || '';
        const norm = normalizeSkill(clean);
        if (!norm) return;
        if (!demandSkillMap.has(norm)) {
          demandSkillMap.set(norm, { displayName: clean, rolesDemanding: 0, studentSupply: 0 });
        }
        demandSkillMap.get(norm).rolesDemanding += 1;
      });
    });

    students.forEach((stu) => {
      const ownedSet = new Set(
        (stu.skills || []).map((s) => normalizeSkill(typeof s === 'string' ? s : s?.name || '')).filter(Boolean)
      );
      demandSkillMap.forEach((entry, norm) => {
        if (ownedSet.has(norm)) {
          entry.studentSupply += 1;
        }
      });
    });

    const skillCoverage = Array.from(demandSkillMap.values())
      .map((entry) => ({
        ...entry,
        supplyRate: students.length > 0 ? Math.round((entry.studentSupply / students.length) * 100) : 0,
      }))
      .sort((a, b) => b.rolesDemanding - a.rolesDemanding || a.supplyRate - b.supplyRate)
      .slice(0, 8);

    const totalApps = applications.length;
    const qualifiedCount = stageCounts.shortlisted + stageCounts.interview + stageCounts.selected;
    const selectedCount = stageCounts.selected;
    const conversionRate = totalApps > 0 ? Math.round((selectedCount / totalApps) * 100) : 0;
    const avgMatch = matchSamples > 0 ? Math.round(totalMatch / matchSamples) : 0;

    return {
      totalApps,
      qualifiedCount,
      selectedCount,
      conversionRate,
      avgMatch,
      stageCounts,
      opportunityRows: Array.from(oppStatsMap.values()).sort((a, b) => b.totalApps - a.totalApps),
      skillCoverage,
    };
  }, [opportunities, applications, students]);

  const exportCsv = () => {
    const header = ['Opportunity Title', 'Type', 'Applications', 'Qualified Pipeline', 'Selected', 'Completed', 'Avg Match %'];
    const rows = analytics.opportunityRows.map((row) => [
      `"${String(row.title || '').replace(/"/g, '""')}"`,
      row.type || '',
      row.totalApps,
      row.qualifiedApps,
      row.selectedApps,
      row.completedApps,
      row.totalApps > 0 ? Math.round(row.matchSum / row.totalApps) : 0,
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `recruiter-hiring-funnel-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <LoadingSpinner text="Computing Hiring Funnel & Talent Pipeline Telemetry..." />;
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
          <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--purple)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            Talent Acquisition Telemetry
          </div>
          <h1 style={{ fontSize: '1.55rem', margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={22} style={{ color: 'var(--purple)' }} />
            {profile?.companyName || 'Recruiter'} Hiring Funnel &amp; Skill Supply
          </h1>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Conversion efficiency, role-wise candidate match averages, and campus skill supply alignment.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={exportCsv} className="btn btn-secondary btn-sm">
            <Download size={14} /> Export Funnel CSV
          </button>
          <Link to="/recruiter/programs" className="btn btn-primary btn-sm">
            <BookOpen size={14} /> Programs &amp; Assessments
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
          <AlertCircle size={16} /> <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>ACTIVE OPPORTUNITIES</span>
            <Briefcase size={16} style={{ color: 'var(--primary)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {opportunities.length}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {programs.length} learning / FDP tracks · {assessments.length} rubrics
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>CANDIDATE SUBMISSIONS</span>
            <Users size={16} style={{ color: 'var(--purple)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {analytics.totalApps}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {analytics.qualifiedCount} shortlisted / interview / selected
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>HIRE CONVERSION RATE</span>
            <UserCheck size={16} style={{ color: 'var(--success)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--success)', fontVariantNumeric: 'tabular-nums' }}>
            {analytics.conversionRate}%
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {analytics.selectedCount} selected · {facultyApps.length} faculty apps
          </div>
        </div>

        <div className="card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
            <span>AVG APPLICANT MATCH</span>
            <TrendingUp size={16} style={{ color: 'var(--warning)' }} />
          </div>
          <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {analytics.avgMatch}%
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Weighted 75% required / 25% preferred
          </div>
        </div>
      </div>

      {/* Pipeline Funnel + Skill Coverage */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: '20px' }}>
        <div className="card" style={{ padding: '22px' }}>
          <h2 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px' }}>
            Stage-by-Stage Hiring Funnel
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {FUNNEL_STAGES.map((stage) => {
              const count = analytics.stageCounts[stage.key] || 0;
              const pct = analytics.totalApps > 0 ? Math.round((count / analytics.totalApps) * 100) : 0;
              return (
                <div key={stage.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '5px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{stage.label}</span>
                    <span style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: '7px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, backgroundColor: stage.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card" style={{ padding: '22px' }}>
          <h2 style={{ fontSize: '1.12rem', color: 'var(--text-main)', marginBottom: '14px' }}>
            Required Skill Supply Across Campus Pool ({students.length} students)
          </h2>
          {analytics.skillCoverage.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', padding: '16px 0' }}>
              Publish opportunities with required skills to benchmark campus talent availability.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {analytics.skillCoverage.map((item) => (
                <div key={item.displayName}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '5px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                      {item.displayName} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({item.rolesDemanding} roles)</span>
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      {item.studentSupply} students ({item.supplyRate}%)
                    </span>
                  </div>
                  <div style={{ height: '7px', backgroundColor: 'var(--bg-subtle)', borderRadius: '9999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${item.supplyRate}%`,
                        backgroundColor: item.supplyRate >= 60 ? 'var(--success)' : item.supplyRate >= 30 ? 'var(--warning)' : 'var(--danger)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Role Performance Table */}
      <div className="card" style={{ padding: '0', overflowX: 'auto' }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: '1.12rem', margin: 0, color: 'var(--text-main)' }}>
            Opportunity Conversion Matrix
          </h2>
        </div>
        {analytics.opportunityRows.length === 0 ? (
          <div style={{ padding: '28px 22px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No published opportunities found yet.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.86rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 18px' }}>Opportunity</th>
                <th style={{ padding: '12px 18px' }}>Type</th>
                <th style={{ padding: '12px 18px' }}>Applications</th>
                <th style={{ padding: '12px 18px' }}>Qualified</th>
                <th style={{ padding: '12px 18px' }}>Selected</th>
                <th style={{ padding: '12px 18px' }}>Completed</th>
                <th style={{ padding: '12px 18px', textAlign: 'right' }}>Avg Match</th>
              </tr>
            </thead>
            <tbody>
              {analytics.opportunityRows.map((row) => {
                const avg = row.totalApps > 0 ? Math.round(row.matchSum / row.totalApps) : 0;
                return (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--border-color)', fontVariantNumeric: 'tabular-nums' }}>
                    <td style={{ padding: '12px 18px', fontWeight: 700, color: 'var(--text-main)' }}>{row.title}</td>
                    <td style={{ padding: '12px 18px', color: 'var(--text-secondary)' }}>{row.type}</td>
                    <td style={{ padding: '12px 18px' }}>{row.totalApps}</td>
                    <td style={{ padding: '12px 18px', color: 'var(--purple)', fontWeight: 600 }}>{row.qualifiedApps}</td>
                    <td style={{ padding: '12px 18px', color: 'var(--success)', fontWeight: 600 }}>{row.selectedApps}</td>
                    <td style={{ padding: '12px 18px' }}>{row.completedApps}</td>
                    <td style={{ padding: '12px 18px', textAlign: 'right', fontWeight: 700 }}>{avg}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
