import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, MapPin, ShieldCheck, ArrowRight } from 'lucide-react';
import { useTranslation } from '../i18n/i18n';
import { fetchAlerts } from '../services/api';

/**
 * Notification bell dropdown showing genuine active emergency alerts from backend.
 * Never fabricates alerts when backend returns 0 active bulletins.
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
          setAlerts(Array.isArray(data) ? data : []);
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
    if (s === 'CRITICAL' || s === 'DANGER' || s === 'EMERGENCY') return 'badge-severity-critical';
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
        <Bell size={17} />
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
          <div className="popover-header">
            <div className="popover-title-row">
              <span className="popover-title">
                {t('nav.alerts', 'EMERGENCY ALERTS')}
              </span>
              <span className="popover-badge">
                {unreadCount} {t('common.active', 'Active')}
              </span>
            </div>
            <div className="popover-subtitle">
              {t('alerts.liveFeedSubtitle', 'Verified advisories and active civil bulletins')}
            </div>
          </div>

          <div className="popover-list">
            {loading ? (
              <div style={{ padding: '16px', textAlign: 'center', fontSize: '0.8rem', color: '#64748B' }}>
                {t('common.loading', 'Loading alerts...')}
              </div>
            ) : loadError ? (
              <div style={{ padding: '16px', textAlign: 'center', fontSize: '0.8rem', color: '#B91C1C' }}>
                Unable to reach alert service right now. Check connection or open Emergency Help.
              </div>
            ) : alerts.length === 0 ? (
              <div style={{ padding: '18px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={20} color="#0F766E" />
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0F172A' }}>
                  No Active Emergency Alerts
                </span>
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                  {t('alerts.noActiveAlerts', 'No active emergency bulletins recorded in backend registry.')}
                </span>
              </div>
            ) : (
              alerts.slice(0, 5).map((alert, idx) => (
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
                    <span className="notif-item-time">
                      {alert.createdAt
                        ? new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : 'Active'}
                    </span>
                  </div>
                  {alert.location && (
                    <div className="notif-item-location">
                      <MapPin size={12} />
                      <span>{alert.location}</span>
                    </div>
                  )}
                </Link>
              ))
            )}
          </div>

          <div className="popover-footer">
            <Link
              to="/alerts"
              className="popover-footer-link"
              onClick={() => setIsOpen(false)}
            >
              <span>{t('common.viewAll', 'Open Emergency Directory & Alerts')}</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationDropdown;
