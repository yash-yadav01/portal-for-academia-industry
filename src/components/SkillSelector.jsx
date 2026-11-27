import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { COMMON_SKILLS, SKILL_LEVELS } from '../constants';
import SkillTag from './SkillTag';

export default function SkillSelector({ skills = [], onChange }) {
  const [selectedSkill, setSelectedSkill] = useState('');
  const [customSkill, setCustomSkill] = useState('');
  const [level, setLevel] = useState(SKILL_LEVELS.INTERMEDIATE);

  const handleAddSkill = (e) => {
    e?.preventDefault();
    const skillName = customSkill.trim() || selectedSkill;
    if (!skillName) return;

    // Check duplicate
    const exists = skills.some(
      (s) => (s.name || s).toLowerCase() === skillName.toLowerCase()
    );

    if (!exists) {
      const newSkills = [...skills, { name: skillName, level }];
      onChange(newSkills);
    }

    setSelectedSkill('');
    setCustomSkill('');
  };

  const handleRemove = (skillNameToRemove) => {
    const newSkills = skills.filter(
      (s) => (s.name || s).toLowerCase() !== skillNameToRemove.toLowerCase()
    );
    onChange(newSkills);
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <select
          className="form-select"
          style={{ flex: '1', minWidth: '160px' }}
          value={selectedSkill}
          onChange={(e) => {
            setSelectedSkill(e.target.value);
            if (e.target.value) setCustomSkill('');
          }}
        >
          <option value="">-- Choose Common Skill --</option>
          {COMMON_SKILLS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <input
          type="text"
          className="form-input"
          style={{ flex: '1', minWidth: '160px' }}
          placeholder="Or type custom skill..."
          value={customSkill}
          onChange={(e) => {
            setCustomSkill(e.target.value);
            if (e.target.value) setSelectedSkill('');
          }}
        />

        <select
          className="form-select"
          style={{ width: '140px' }}
          value={level}
          onChange={(e) => setLevel(e.target.value)}
        >
          {Object.values(SKILL_LEVELS).map((lvl) => (
            <option key={lvl} value={lvl}>{lvl}</option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleAddSkill}
          disabled={!selectedSkill && !customSkill.trim()}
        >
          <Plus size={16} /> Add Skill
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', minHeight: '40px', padding: '12px', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius)', backgroundColor: 'var(--bg-subtle)' }}>
        {skills.length === 0 ? (
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            No skills added yet. Select or type skills above to add to your profile.
          </span>
        ) : (
          skills.map((skill) => (
            <SkillTag
              key={skill.name || skill}
              name={skill.name || skill}
              level={skill.level || 'Intermediate'}
              onRemove={handleRemove}
            />
          ))
        )}
      </div>
    </div>
  );
}
