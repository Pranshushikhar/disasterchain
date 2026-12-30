import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../i18n/i18n';
import Icon from './Icons';
import { fetchAlerts } from '../services/api';

/**
 * Clean Notification Control with Count Badge and Emergency Intelligence Popover
 */
const NotificationDropdown = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    let isMounted = true;
    const loadAlerts = async () => {
      try {
        const data = await fetchAlerts({ activeOnly: 'true' });
        if (isMounted) {
          setAlerts(Array.isArray(data) ? data.slice(0, 6) : []);
          setLoadError(false);
        }
      } catch (err) {
        if (isMounted) {
          setAlerts([]);
          setLoadError(true);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadAlerts();
    return () => {
      isMounted = false;
    };
  }, []);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const unreadCount = alerts.length;

  const getSeverityBadgeClass = (severity = '') => {
    const s = String(severity).toUpperCase();
    if (s === 'CRITICAL' || s === 'DANGER') return 'badge-severity-critical';
    if (s === 'HIGH' || s === 'WARNING') return 'badge-severity-high';
    return 'badge-severity-info';
  };

  return (
    <div className="nav-dropdown-wrapper" ref={dropdownRef}>
      <button
        type="button"
        className={`nav-action-icon-btn ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={t('nav.alerts', 'Emergency Notifications')}
        aria-expanded={isOpen}
        aria-haspopup="true"
        id="navbar-notifications-btn"
        title={t('nav.alerts', 'Emergency Notifications')}
      >
        <Icon name="bell" size={18} color="currentColor" />
        {unreadCount > 0 && (
          <span className="nav-notification-counter" aria-label={`${unreadCount} notifications`}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="nav-popover nav-notifications-popover"
          role="menu"
          aria-label="Emergency Notifications"
        >
          {/* Header */}
          <div className="popover-header">
            <div className="popover-title-row">
              <span className="popover-title">
                {t('nav.alerts', 'EMERGENCY BROADCASTS')}
              </span>
              <span className="popover-badge">
                {unreadCount} {t('common.active', 'Active')}
              </span>
            </div>
            <div className="popover-subtitle">
              Live intelligence feeds and priority broadcasts
            </div>
          </div>

          {/* List */}
          <div className="popover-list">
            {loading ? (
              <div style={{ padding: '1rem', fontSize: '0.8rem', color: 'var(--dc-text-secondary, #65706B)', textAlign: 'center' }}>
                {t('common.loading', 'Loading live alerts...')}
              </div>
            ) : loadError ? (
              <div style={{ padding: '1rem', fontSize: '0.8rem', color: 'var(--dc-emergency, #C94B4B)', textAlign: 'center' }}>
                {t('alerts.loadError', 'Unable to reach alerts feed right now.')}
              </div>
            ) : alerts.length === 0 ? (
              <div style={{ padding: '1rem', fontSize: '0.8rem', color: 'var(--dc-text-secondary, #65706B)', textAlign: 'center' }}>
                {t('alerts.noActiveAlerts', 'No active emergency alerts right now.')}
              </div>
            ) : (
              alerts.map((alert, idx) => (
                <Link
                  key={alert._id || alert.id || idx}
                  to="/alerts"
                  className="popover-item notification-item"
                  onClick={() => setIsOpen(false)}
                  role="menuitem"
                >
                  <div className="notif-item-top">
                    <span className={`notif-severity-dot ${getSeverityBadgeClass(alert.severity)}`} />
                    <span className="notif-item-title">{alert.title}</span>
                    <span className="notif-item-time">{alert.timeAgo || 'Live'}</span>
                  </div>
                  {alert.location && (
                    <div className="notif-item-location">
                      <Icon name="map-pin" size={12} />
                      <span>{alert.location}</span>
                    </div>
                  )}
                </Link>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="popover-footer">
            <Link
              to="/alerts"
              className="popover-footer-link"
              onClick={() => setIsOpen(false)}
            >
              <span>{t('common.viewAll', 'View all crisis alerts')}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;
