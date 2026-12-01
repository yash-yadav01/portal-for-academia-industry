import React from 'react';
import { useTheme } from '../contexts/ThemeContext';

export const DARK_MODE_LOGO = '/assets/aistudio/Gemini_Generated_Image__1__ae82a9ce.jpeg';
export const LIGHT_MODE_LOGO = '/assets/aistudio/Gemini_Generated_Image_34abd281.jpeg';

const SIZE_STYLES = {
  sm: { width: '74px', height: '42px', borderRadius: '9px' },
  md: { width: '88px', height: '48px', borderRadius: '11px' },
  lg: { width: '112px', height: '60px', borderRadius: '13px' },
};

export default function BrandLogo({ size = 'md', className = '', style = {} }) {
  const { isDark } = useTheme();
  const dimensions = SIZE_STYLES[size] || SIZE_STYLES.md;
  const logoSrc = isDark ? DARK_MODE_LOGO : LIGHT_MODE_LOGO;

  return (
    <div
      className={className}
      style={{
        ...dimensions,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isDark ? '#000000' : '#ffffff',
        border: '1px solid var(--border-glow)',
        boxShadow: '0 0 18px var(--primary-glow)',
        flexShrink: 0,
        transition: 'background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease',
        ...style,
      }}
    >
      <img
        src={logoSrc}
        alt="SkillBridge-Ai"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center 47%',
          display: 'block',
        }}
      />
    </div>
  );
}
