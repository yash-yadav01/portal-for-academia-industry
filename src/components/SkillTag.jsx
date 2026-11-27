import React from 'react';
import { X, Check, AlertCircle } from 'lucide-react';

export default function SkillTag({
  name,
  level,
  isMatched,
  isMissing,
  onRemove,
  showIcon = true,
}) {
  let tagClass = 'skill-tag';
  if (isMatched) tagClass += ' matched';
  if (isMissing) tagClass += ' missing';

  return (
    <span className={tagClass}>
      {showIcon && isMatched && <Check size={13} style={{ strokeWidth: 3 }} />}
      {showIcon && isMissing && <AlertCircle size={13} />}
      <span>{name}</span>
      {level && <span className="level">{level}</span>}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(name);
          }}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            padding: '2px',
            display: 'inline-flex',
            alignItems: 'center',
            color: 'var(--text-muted)'
          }}
        >
          <X size={12} />
        </button>
      )}
    </span>
  );
}
