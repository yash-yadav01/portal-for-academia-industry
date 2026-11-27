import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getStudentProfile, updateStudentProfile, getOpportunities } from '../../services/firestoreService';
import { calculateSkillMatch } from '../../utils/skillMatching';
import SkillSelector from '../../components/SkillSelector';
import SkillMatchCard from '../../components/SkillMatchCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import SkillConstellation from '../../components/SkillConstellation';
import TiltCard from '../../components/TiltCard';
import { Sparkles, Save, Check, Layers, Target, Info, Zap } from 'lucide-react';

export default function StudentSkills() {
  const { currentUser } = useAuth();
  const [skills, setSkills] = useState([]);
  const [sampleOpportunities, setSampleOpportunities] = useState([]);
  const [selectedOppId, setSelectedOppId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!currentUser) return;
      try {
        const [studentData, opps] = await Promise.all([
          getStudentProfile(currentUser.uid),
          getOpportunities(),
        ]);
        setSkills(studentData?.skills || []);
        setSampleOpportunities(opps || []);
        if (opps && opps.length > 0) {
          setSelectedOppId(opps[0].id);
        }
      } catch (err) {
        console.error('Failed to load skills:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  const handleSaveSkills = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      await updateStudentProfile(currentUser.uid, { skills });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error('Error saving skills:', err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading skill inventory telemetry..." />;

  const currentOpportunity = sampleOpportunities.find(o => o.id === selectedOppId);
  const simulationResult = currentOpportunity
    ? calculateSkillMatch(skills, currentOpportunity.requiredSkills, currentOpportunity.preferredSkills)
    : null;

  return (
    <div style={{ maxWidth: '1050px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles style={{ color: 'var(--primary)' }} /> Student Skill Profiler & Mapping
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Curate your technical competencies with verified proficiency levels. Changes directly impact your compatibility across recruiter postings.
          </p>
        </div>

        <button
          onClick={handleSaveSkills}
          className="btn btn-primary"
          disabled={saving}
          style={{ borderRadius: '10px' }}
        >
          <Save size={16} /> {saving ? 'Saving...' : 'Save Skill Profile'}
        </button>
      </div>

      {saveSuccess && (
        <div style={{ padding: '14px 18px', backgroundColor: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 'var(--border-radius)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Check size={18} /> Mapped skills updated successfully in live Firestore database!
        </div>
      )}

      {/* Live Visual Constellation Display */}
      <div style={{ marginBottom: '28px' }}>
        <SkillConstellation skills={skills} height={260} />
      </div>

      {/* Skill Selector Area */}
      <div className="card" style={{ marginBottom: '28px' }}>
        <h3 style={{ fontSize: '1.2rem', color: '#ffffff', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Zap size={18} style={{ color: 'var(--primary)' }} /> Add & Manage Your Verified Skills
        </h3>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '18px' }}>
          Select from standardized industry keywords or enter custom tools, then assign your experience tier (Beginner, Intermediate, Advanced).
        </p>

        <SkillSelector
          skills={skills}
          onChange={(newSkills) => setSkills(newSkills)}
        />
      </div>

      {/* Interactive Live Skill Mapping Simulator */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Target size={18} style={{ color: 'var(--purple)' }} /> Live Skill Mapping Simulator
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Select an active job/internship to preview your instant match percentage, identify exact missing skill gaps, and receive upskilling targets.
            </p>
          </div>

          {sampleOpportunities.length > 0 && (
            <select
              className="form-select"
              style={{ width: '100%', maxWidth: '320px', borderRadius: '8px', minWidth: 0 }}
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
            >
              {sampleOpportunities.map(opp => (
                <option key={opp.id} value={opp.id}>
                  {opp.title} ({opp.companyName})
                </option>
              ))}
            </select>
          )}
        </div>

        {simulationResult && currentOpportunity ? (
          <div>
            <div style={{ padding: '12px 16px', backgroundColor: 'rgba(10, 15, 29, 0.7)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 'var(--border-radius)', marginBottom: '18px', fontSize: '0.85rem', color: '#f8fafc' }}>
              <strong style={{ color: 'var(--primary)' }}>Role:</strong> {currentOpportunity.title} at <strong style={{ color: '#ffffff' }}>{currentOpportunity.companyName}</strong> ({currentOpportunity.type})
            </div>

            <SkillMatchCard matchResult={simulationResult} compact={false} />

            {simulationResult.missingSkills.length > 0 && (
              <div style={{ marginTop: '18px', padding: '16px', backgroundColor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 'var(--border-radius)', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <Info size={20} style={{ color: '#fbbf24', flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.86rem', color: '#fef3c7', lineHeight: 1.5 }}>
                  <strong style={{ color: '#fbbf24' }}>Upskilling Recommendation:</strong> Recruiters for this position prioritize <em>{simulationResult.missingSkills.join(', ')}</em>. Completing projects or certifications in these areas will elevate your match to 100%!
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            No opportunities available to test.
          </div>
        )}
      </div>
    </div>
  );
}
