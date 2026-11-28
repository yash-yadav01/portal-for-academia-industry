import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  getUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  sanitizeInternalActionPath,
} from '../services/firestoreService';
import { NOTIFICATION_TYPES, getDashboardPath } from '../constants';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import {
  Bell,
  CheckCheck,
  Briefcase,
  Award,
  FolderCheck,
  Handshake,
  Info,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: NOTIFICATION_TYPES.APPLICATION, label: 'Applications' },
  { id: NOTIFICATION_TYPES.LIFECYCLE, label: 'Lifecycle & Certificates' },
  { id: NOTIFICATION_TYPES.COLLABORATION, label: 'Collaborations' },
  { id: NOTIFICATION_TYPES.PORTFOLIO, label: 'Portfolio' },
];

export default function NotificationsPage() {
  const { currentUser, userRole } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [updatingId, setUpdatingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadNotifications() {
      if (!currentUser?.uid) {
        setLoading(false);
        return;
      }
      try {
        const list = await getUserNotifications(currentUser.uid, userRole);
        if (active) {
          setNotifications(list || []);
        }
      } catch (err) {
        console.error('Error loading notifications:', err);
        if (active) {
          setError('Unable to load notifications right now. Please refresh and try again.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadNotifications();
    return () => {
      active = false;
    };
  }, [currentUser, userRole]);

  const emitRefreshSignal = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sih:notifications-updated'));
    }
  };

  const handleMarkRead = async (notif) => {
    if (!currentUser?.uid || notif.read) return;
    setUpdatingId(notif.id);
    setError('');
    try {
      await markNotificationRead(notif.id, currentUser.uid, Boolean(notif.synthetic));
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
      );
      emitRefreshSignal();
    } catch (err) {
      setError('Could not update notification status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (!currentUser?.uid) return;
    setMarkingAll(true);
    setError('');
    setNotice('');
    try {
      await markAllNotificationsRead(currentUser.uid, notifications);
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      emitRefreshSignal();
      setNotice('All notifications marked as read.');
      setTimeout(() => setNotice(''), 3000);
    } catch (err) {
      setError('Could not mark all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'all') return notifications;
    if (activeTab === 'unread') return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.type === activeTab);
  }, [notifications, activeTab]);

  const getTypeMeta = (type) => {
    switch (type) {
      case NOTIFICATION_TYPES.APPLICATION:
        return {
          icon: Briefcase,
          label: 'Application',
          color: 'var(--primary)',
          bg: 'var(--primary-light)',
        };
      case NOTIFICATION_TYPES.LIFECYCLE:
        return {
          icon: Award,
          label: 'Lifecycle & Credential',
          color: 'var(--purple)',
          bg: 'var(--purple-light)',
        };
      case NOTIFICATION_TYPES.COLLABORATION:
        return {
          icon: Handshake,
          label: 'Collaboration',
          color: 'var(--success)',
          bg: 'var(--success-light)',
        };
      case NOTIFICATION_TYPES.PORTFOLIO:
        return {
          icon: FolderCheck,
          label: 'Portfolio',
          color: 'var(--warning)',
          bg: 'var(--warning-light)',
        };
      default:
        return {
          icon: Info,
          label: 'Portal Update',
          color: 'var(--text-secondary)',
          bg: 'var(--bg-subtle)',
        };
    }
  };

  if (loading) return <LoadingSpinner text="Loading activity & notification center..." />;

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '22px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Bell size={22} style={{ color: 'var(--primary)' }} />
            Activity &amp; Notification Center
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
            Cross-role updates across applications, internship milestones, certificates, portfolio verification, and campus partnerships.{' '}
            <strong>{unreadCount} unread</strong> of {notifications.length} total.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to={getDashboardPath(userRole)} className="btn btn-secondary btn-sm">
            Back to Dashboard
          </Link>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleMarkAllRead}
            disabled={markingAll || unreadCount === 0}
          >
            <CheckCheck size={15} /> {markingAll ? 'Updating...' : 'Mark All Read'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            border: '1px solid var(--danger-glow)',
            borderRadius: 'var(--border-radius)',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--success-light)',
            color: 'var(--success)',
            border: '1px solid var(--success-glow)',
            borderRadius: 'var(--border-radius)',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={18} /> {notice}
        </div>
      )}

      {/* Filter Tabs */}
      <div
        className="card"
        style={{
          padding: '10px 14px',
          marginBottom: '18px',
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count =
            tab.id === 'all'
              ? notifications.length
              : tab.id === 'unread'
                ? unreadCount
                : notifications.filter((n) => n.type === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={isActive}
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: isActive ? 700 : 500,
                cursor: 'pointer',
                border: isActive ? '1px solid var(--border-glow)' : '1px solid var(--border-color)',
                background: isActive ? 'var(--primary-light)' : 'var(--bg-subtle)',
                color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>{tab.label}</span>
              <span
                style={{
                  fontSize: '0.72rem',
                  padding: '1px 6px',
                  borderRadius: '6px',
                  background: isActive ? 'var(--bg-card)' : 'var(--bg-card)',
                  color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
                }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Notification Feed */}
      {filteredNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={activeTab === 'unread' ? 'All caught up' : 'No notifications in this category'}
          description={
            activeTab === 'unread'
              ? 'You have reviewed all pending alerts across your workspace.'
              : 'New updates from applications, mentor reviews, portfolio verification, and campus partnerships will appear here.'
          }
          action={
            activeTab !== 'all' ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveTab('all')}>
                View All Notifications
              </button>
            ) : null
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredNotifications.map((notif) => {
            const meta = getTypeMeta(notif.type);
            const IconComp = meta.icon;
            const safePath = sanitizeInternalActionPath(notif.actionPath);
            const formattedDate = notif.createdAt
              ? new Date(notif.createdAt).toLocaleString([], {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'Recent';

            return (
              <div
                key={notif.id}
                className="card"
                style={{
                  padding: '16px 18px',
                  borderColor: !notif.read ? 'var(--border-glow)' : 'var(--border-color)',
                  backgroundColor: !notif.read ? 'var(--bg-card)' : 'var(--bg-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '14px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: '14px', flex: '1 1 320px', alignItems: 'flex-start' }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      backgroundColor: meta.bg,
                      color: meta.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <IconComp size={18} />
                  </div>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                      {!notif.read && (
                        <span
                          title="Unread"
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: 'var(--primary)',
                            boxShadow: '0 0 8px var(--primary)',
                            display: 'inline-block',
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                          color: meta.color,
                          backgroundColor: meta.bg,
                          padding: '2px 7px',
                          borderRadius: '5px',
                        }}
                      >
                        {meta.label}
                      </span>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          color: 'var(--text-muted)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Clock size={12} /> {formattedDate}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '4px' }}>
                      {notif.title}
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {notif.message}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  {!notif.read && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={updatingId === notif.id}
                      onClick={() => handleMarkRead(notif)}
                    >
                      {updatingId === notif.id ? 'Saving...' : 'Mark Read'}
                    </button>
                  )}
                  {safePath && (
                    <Link
                      to={safePath}
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        if (!notif.read) {
                          handleMarkRead(notif);
                        }
                      }}
                    >
                      Open Workspace <ArrowRight size={14} />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
