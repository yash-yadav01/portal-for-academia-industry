import React from 'react';
import { Outlet } from 'react-router-dom';
import { Info, X } from 'lucide-react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import BackgroundEffects from './BackgroundEffects';
import { useAuth } from '../contexts/AuthContext';

export default function DashboardLayout() {
  const { roleNotice, clearRoleNotice } = useAuth();

  return (
    <div style={{ position: 'relative', minHeight: '100vh', backgroundColor: 'var(--bg-cosmos)' }}>
      <BackgroundEffects />
      <Navbar />
      <div className="layout-container">
        <Sidebar />
        <main className="main-content">
          <div className="page-body">
            {roleNotice && (
              <div
                role="status"
                style={{
                  marginBottom: '16px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--primary-light)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  fontSize: '0.84rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Info size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  <span>{roleNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={clearRoleNotice}
                  aria-label="Dismiss notice"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '2px',
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
