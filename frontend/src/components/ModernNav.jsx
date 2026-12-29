import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  AlertTriangle,
  Building2,
  BookOpen,
  ShieldCheck,
  ShieldAlert,
  CloudRain,
  MapPin,
  Sparkles,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  User,
  LogOut,
  Radio,
  Download,
  Compass,
  Volume2,
  VolumeX,
  Globe,
  Search,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWeatherGPT } from '../context/WeatherGPTContext';
import { useEnvironment } from '../context/EnvironmentContext';
import { useDCLocation } from '../context/LocationContext';
import { useTranslation } from '../i18n/i18n';
import NotificationDropdown from './NotificationDropdown';
import ProfileDropdown from './ProfileDropdown';

const SIDEBAR_COLLAPSED_KEY = 'disasterchain_sidebar_collapsed';

export default function ModernNav({ onOpenSos, onReplayIntro, onOpenAppModal, onStartTour }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const weatherGPT = useWeatherGPT();
  const { isSoundEnabled, toggleSound } = useEnvironment();
  const { locationName, openCitySelector } = useDCLocation();
  const { t, currentLanguage, setLanguage, languages, languageConfig } = useTranslation();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch (e) {
      return false;
    }
  });

  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');

  useEffect(() => {
    const width = isCollapsed ? '72px' : '248px';
    document.documentElement.style.setProperty('--dc-sidebar-width', width);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, isCollapsed ? 'true' : 'false');
    } catch (e) {}
  }, [isCollapsed]);

  useEffect(() => {
    setIsMobileDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isSettingsOpen && !isMobileDrawerOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsSettingsOpen(false);
        setIsMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, isMobileDrawerOpen]);

  useEffect(() => {
    const handleOpenSettings = () => setIsSettingsOpen(true);
    const handleOpenContacts = () => navigate('/emergency?tab=directory');
    window.addEventListener('dc:openSettings', handleOpenSettings);
    window.addEventListener('dc:openContacts', handleOpenContacts);
    return () => {
      window.removeEventListener('dc:openSettings', handleOpenSettings);
      window.removeEventListener('dc:openContacts', handleOpenContacts);
    };
  }, [navigate]);

  const isCurrentActive = (path, exact = false) => {
    const p = location.pathname;
    if (exact) {
      return p === '/' || p === '/dashboard';
    }
    if (path === '/emergency') {
      return (
        p.startsWith('/emergency') ||
        p.startsWith('/sos') ||
        p.startsWith('/incidents') ||
        p.startsWith('/alerts') ||
        p.startsWith('/my-reports')
      );
    }
    if (path === '/shelters') {
      return p.startsWith('/shelters') || p.startsWith('/resources');
    }
    if (path === '/safety') {
      return (
        p.startsWith('/safety') ||
        p.startsWith('/guides') ||
        p.startsWith('/preparedness') ||
        p.startsWith('/offline') ||
        p.startsWith('/academy')
      );
    }
    if (path === '/transparency') {
      return (
        p.startsWith('/transparency') ||
        p.startsWith('/donations') ||
        p.startsWith('/resource-tracking') ||
        p.startsWith('/explorer') ||
        p.startsWith('/blockchain') ||
        p.startsWith('/ledger')
      );
    }
    if (path === '/map') {
      return p === '/map' || p === '/affected-areas';
    }
    return p.startsWith(path);
  };

  // Primary 5 user sections (+ Admin section strictly for administrators)
  const primaryNavItems = [
    { to: '/', label: t('nav.home', 'Home'), mobileLabel: t('nav.home', 'Home'), icon: Home, exact: true, id: 'dc-sidebar-home' },
    { to: '/emergency', label: t('nav.emergencyHelp', 'Emergency Help'), mobileLabel: t('nav.emergency', 'Help'), icon: AlertTriangle, id: 'dc-sidebar-emergency' },
    { to: '/shelters', label: t('nav.sheltersResources', 'Shelters & Resources'), mobileLabel: t('nav.shelters', 'Shelters'), icon: Building2, id: 'dc-sidebar-shelters' },
    { to: '/safety', label: t('nav.safetyGuides', 'Safety Guides'), mobileLabel: t('nav.safety', 'Safety'), icon: BookOpen, id: 'dc-sidebar-safety' },
    { to: '/transparency', label: t('nav.transparencyLedger', 'Relief Transparency'), mobileLabel: t('nav.ledger', 'Relief'), icon: ShieldCheck, id: 'dc-sidebar-transparency' },
  ];

  // Compact secondary tools (Weather & Map)
  const utilityNavItems = [
    { to: '/weather', label: t('nav.weather', 'Weather Forecast'), icon: CloudRain, id: 'dc-sidebar-weather' },
    { to: '/map', label: t('nav.map', 'Hazard Map'), icon: MapPin, id: 'dc-sidebar-map' },
  ];

  return (
    <>
      {/* =========================================================================
          DESKTOP & TABLET FIXED DEEP-NAVY SIDEBAR (> 768px)
          ========================================================================= */}
      <aside
        className={`dc-sidebar ${isCollapsed ? 'collapsed' : ''}`}
        aria-label="Main Navigation Sidebar"
      >
        <div className="dc-sidebar-header">
          <NavLink to="/" className="dc-sidebar-brand" title="DisasterChain Home">
            <span className="dc-brand-earth-dot" />
            {!isCollapsed && (
              <div className="dc-sidebar-brand-text">
                <span className="dc-brand-title">
                  DISASTER<span className="dc-brand-accent">CHAIN</span>
                </span>
                <span className="dc-brand-tag">Response Platform</span>
              </div>
            )}
          </NavLink>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="dc-sidebar-toggle-btn"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <div className="dc-sidebar-scroll-body dc-sidebar-nav">
          {/* Primary Sections */}
          <div className="dc-sidebar-section">
            {!isCollapsed && (
              <span className="dc-sidebar-section-title">
                {t('nav.main', 'OPERATIONS')}
              </span>
            )}
            <nav className="dc-sidebar-items" aria-label="Primary Sections">
              {primaryNavItems.map((item) => {
                const active = isCurrentActive(item.to, item.exact);
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    id={item.id}
                    to={item.to}
                    className={`dc-sidebar-link ${active ? 'active' : ''}`}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon size={18} className="dc-sidebar-icon" />
                    {!isCollapsed && <span className="dc-sidebar-label">{item.label}</span>}
                    {active && <span className="dc-sidebar-active-indicator" />}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Secondary Situation Tools */}
          <div className="dc-sidebar-section">
            {!isCollapsed && (
              <span className="dc-sidebar-section-title">
                {t('nav.tools', 'TOOLS')}
              </span>
            )}
            <nav className="dc-sidebar-items" aria-label="Situational Tools">
              {utilityNavItems.map((item) => {
                const active = isCurrentActive(item.to);
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    id={item.id}
                    to={item.to}
                    className={`dc-sidebar-link ${active ? 'active' : ''}`}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon size={18} className="dc-sidebar-icon" />
                    {!isCollapsed && <span className="dc-sidebar-label">{item.label}</span>}
                    {active && <span className="dc-sidebar-active-indicator" />}
                  </NavLink>
                );
              })}

              <button
                type="button"
                id="dc-sidebar-weathergpt"
                onClick={() => {
                  if (weatherGPT?.openWeatherGPT) {
                    weatherGPT.openWeatherGPT();
                  } else {
                    navigate('/weather');
                  }
                }}
                className="dc-sidebar-link dc-sidebar-action-btn"
                title={isCollapsed ? 'WeatherGPT Assistant' : undefined}
              >
                <Sparkles size={18} className="dc-sidebar-icon" />
                {!isCollapsed && (
                  <span className="dc-sidebar-label">WeatherGPT AI</span>
                )}
              </button>

              <button
                type="button"
                id="dc-sidebar-settings"
                onClick={() => setIsSettingsOpen(true)}
                className="dc-sidebar-link dc-sidebar-action-btn"
                title={isCollapsed ? t('nav.settings', 'Settings') : undefined}
              >
                <Settings size={18} className="dc-sidebar-icon" />
                {!isCollapsed && (
                  <span className="dc-sidebar-label">{t('nav.settings', 'Settings & Language')}</span>
                )}
              </button>
            </nav>
          </div>

          {/* Administrator Section (Strictly separated and only visible for admin role) */}
          {isAdmin && (
            <div className="dc-sidebar-section" id="dc-sidebar-admin-section">
              {!isCollapsed && (
                <span className="dc-sidebar-section-title">
                  {t('admin.adminCommand', 'ADMINISTRATION')}
                </span>
              )}
              <nav className="dc-sidebar-items" aria-label="Administrator Console">
                <NavLink
                  to="/admin"
                  id="dc-sidebar-admin"
                  className={`dc-sidebar-link dc-sidebar-admin-link ${isCurrentActive('/admin') ? 'active' : ''}`}
                  title={isCollapsed ? t('admin.adminTitle', 'Admin Console') : undefined}
                >
                  <ShieldAlert size={18} className="dc-sidebar-icon dc-admin-icon" />
                  {!isCollapsed && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <span className="dc-sidebar-label">{t('admin.adminCommand', 'Admin Console')}</span>
                      <span className="dc-admin-badge">ADMIN</span>
                    </div>
                  )}
                  {isCurrentActive('/admin') && <span className="dc-sidebar-active-indicator" />}
                </NavLink>
              </nav>
            </div>
          )}
        </div>

        {/* Pinned Sidebar Footer: Prominent SOS Button & Account Status */}
        <div className="dc-sidebar-footer">
          <button
            type="button"
            id="dc-sidebar-sos-btn"
            onClick={onOpenSos}
            className="dc-sidebar-sos-btn"
            title="Submit Emergency SOS Request"
            aria-label="Emergency SOS"
          >
            <Radio size={16} />
            {!isCollapsed && <span>{t('emergency.broadcastSos', 'EMERGENCY SOS')}</span>}
          </button>

          <div className="dc-sidebar-account-row">
            {isAuthenticated ? (
              <div className="dc-sidebar-user-info" title={user?.email || 'Signed In'}>
                <div className="dc-sidebar-avatar">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                {!isCollapsed && (
                  <div className="dc-sidebar-user-meta">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                      <span className="dc-sidebar-username">{user?.name?.split(' ')[0] || 'User'}</span>
                      {isAdmin && (
                        <span className="dc-admin-badge" style={{ fontSize: '0.62rem', padding: '1px 5px' }}>
                          ADMIN
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        navigate('/');
                      }}
                      className="dc-sidebar-signout-btn"
                      title="Sign Out"
                    >
                      <LogOut size={12} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <NavLink
                to="/login"
                className="dc-sidebar-login-link"
                title={isCollapsed ? 'Sign In' : undefined}
              >
                <User size={16} />
                {!isCollapsed && <span>Sign In</span>}
              </NavLink>
            )}
          </div>
        </div>
      </aside>

      {/* =========================================================================
          MOBILE TOP HEADER (< 768px)
          ========================================================================= */}
      <header className="dc-mobile-header" role="banner">
        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          className="dc-mobile-menu-btn"
          aria-label="Open Navigation Menu"
        >
          <Menu size={20} />
        </button>

        <NavLink to="/" className="dc-mobile-brand">
          <span className="dc-brand-earth-dot" />
          <span className="dc-brand-title">
            DISASTER<span className="dc-brand-accent">CHAIN</span>
          </span>
        </NavLink>

        <button
          type="button"
          id="dc-mobile-sos-btn"
          onClick={onOpenSos}
          className="dc-mobile-sos-header-btn"
          title="Emergency SOS"
          aria-label="Emergency SOS"
        >
          <Radio size={14} />
          <span>SOS</span>
        </button>
      </header>

      {/* =========================================================================
          MOBILE OFF-CANVAS DRAWER (< 768px)
          ========================================================================= */}
      {isMobileDrawerOpen && (
        <>
          <div
            className="dc-mobile-drawer-backdrop"
            onClick={() => setIsMobileDrawerOpen(false)}
          />

          <div
            className="dc-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation Drawer"
          >
            <div className="dc-drawer-header">
              <div className="dc-sidebar-brand-text">
                <span className="dc-brand-title">
                  DISASTER<span className="dc-brand-accent">CHAIN</span>
                </span>
                <span className="dc-brand-tag">Emergency Coordination</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="dc-drawer-close-btn"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className="dc-drawer-content">
              <span className="dc-sidebar-section-title">OPERATIONS</span>
              <nav className="dc-drawer-nav">
                {primaryNavItems.map((item) => {
                  const active = isCurrentActive(item.to, item.exact);
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setIsMobileDrawerOpen(false)}
                      className={`dc-drawer-link ${active ? 'active' : ''}`}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>

              <div className="dc-drawer-divider" />
              <span className="dc-sidebar-section-title">TOOLS & SETTINGS</span>
              <nav className="dc-drawer-nav">
                {utilityNavItems.map((item) => {
                  const active = isCurrentActive(item.to);
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setIsMobileDrawerOpen(false)}
                      className={`dc-drawer-link ${active ? 'active' : ''}`}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileDrawerOpen(false);
                    if (weatherGPT?.openWeatherGPT) weatherGPT.openWeatherGPT();
                  }}
                  className="dc-drawer-link dc-drawer-btn"
                >
                  <Sparkles size={18} />
                  <span>WeatherGPT AI</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileDrawerOpen(false);
                    setIsSettingsOpen(true);
                  }}
                  className="dc-drawer-link dc-drawer-btn"
                >
                  <Settings size={18} />
                  <span>Settings & Language</span>
                </button>
              </nav>

              {isAdmin && (
                <>
                  <div className="dc-drawer-divider" />
                  <span className="dc-sidebar-section-title">ADMINISTRATION</span>
                  <nav className="dc-drawer-nav">
                    <NavLink
                      to="/admin"
                      onClick={() => setIsMobileDrawerOpen(false)}
                      className={`dc-drawer-link ${isCurrentActive('/admin') ? 'active' : ''}`}
                    >
                      <ShieldAlert size={18} />
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                        <span>{t('admin.adminCommand', 'Admin Console')}</span>
                        <span className="dc-admin-badge">ADMIN</span>
                      </div>
                    </NavLink>
                  </nav>
                </>
              )}
            </div>

            <div className="dc-drawer-footer">
              <button
                type="button"
                onClick={() => {
                  setIsMobileDrawerOpen(false);
                  onOpenSos();
                }}
                className="dc-sidebar-sos-btn"
              >
                <Radio size={16} />
                <span>EMERGENCY SOS</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* =========================================================================
          MOBILE BOTTOM NAVIGATION (< 768px)
          ========================================================================= */}
      <nav className="dc-mobile-bottom-nav" role="navigation" aria-label="Mobile Navigation">
        {primaryNavItems.map((item) => {
          const active = isCurrentActive(item.to, item.exact);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={`dc-mobile-tab ${active ? 'active' : ''}`}
            >
              <Icon size={18} className="dc-mobile-tab-icon" />
              <span className="dc-mobile-tab-label">{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* =========================================================================
          PLATFORM SETTINGS & LANGUAGE MODAL
          ========================================================================= */}
      {isSettingsOpen && (
        <div className="dc-modal-overlay" onClick={() => setIsSettingsOpen(false)}>
          <div
            className="dc-settings-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dc-settings-modal-title"
          >
            <div className="dc-modal-header">
              <div>
                <h3 id="dc-settings-modal-title" className="dc-modal-title">
                  {t('settings.title', 'Platform Settings & Preferences')}
                </h3>
                <span className="dc-modal-subtitle">
                  {t('settings.subtitle', 'Configure language (20 supported), sound preferences, and quick guide')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="dc-modal-close-btn"
                aria-label="Close settings"
              >
                <X size={18} />
              </button>
            </div>

            <div className="dc-settings-modal-body">
              {/* Language Switcher */}
              <div className="dc-settings-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span className="dc-settings-section-title" style={{ margin: 0 }}>
                    {t('common.language', 'Language')} ({languages.length})
                  </span>
                  <span style={{ fontSize: '0.76rem', color: '#0F766E', fontWeight: 600 }}>
                    Active: {languageConfig?.nativeName || 'English'}
                  </span>
                </div>
                <div style={{ position: 'relative', marginBottom: 10 }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: 10, color: '#64748B' }} />
                  <input
                    type="text"
                    value={langSearch}
                    onChange={(e) => setLangSearch(e.target.value)}
                    placeholder={t('common.searchLanguage', 'Search language...')}
                    style={{
                      width: '100%',
                      padding: '8px 12px 8px 32px',
                      borderRadius: 8,
                      border: '1px solid #CBD5E1',
                      background: '#FFFFFF',
                      fontSize: '0.82rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div className="dc-lang-grid">
                  {languages
                    .filter((l) =>
                      l.name.toLowerCase().includes(langSearch.toLowerCase()) ||
                      l.nativeName.toLowerCase().includes(langSearch.toLowerCase()) ||
                      l.code.toLowerCase().includes(langSearch.toLowerCase())
                    )
                    .map((lang) => {
                      const isSelected = currentLanguage === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          data-lang-code={lang.code}
                          onClick={() => setLanguage(lang.code)}
                          className={`dc-lang-card-btn ${isSelected ? 'active' : ''}`}
                        >
                          <span style={{ fontSize: '0.86rem', fontWeight: 600, color: '#0F172A' }}>
                            {lang.nativeName}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                            {lang.name} {lang.isRtl ? '· RTL' : ''}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Ambient Sound Toggle */}
              <div className="dc-settings-section dc-settings-row-between">
                <div>
                  <span className="dc-settings-row-label">Audio Notifications & Ambient Sound</span>
                  <span className="dc-settings-row-desc">
                    Optional subtle Web Audio ambient sound texture
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`dc-sound-toggle-btn ${isSoundEnabled ? 'enabled' : ''}`}
                >
                  {isSoundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  <span>{isSoundEnabled ? 'Enabled' : 'Muted'}</span>
                </button>
              </div>

              {/* Optional Short Orientation */}
              {onStartTour && (
                <div className="dc-settings-section dc-settings-row-between">
                  <div>
                    <span className="dc-settings-row-label">Quick Orientation Guide</span>
                    <span className="dc-settings-row-desc">
                      Short 3-step introduction to core DisasterChain sections
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      onStartTour();
                    }}
                    className="dc-settings-action-btn"
                  >
                    <Compass size={14} />
                    <span>Open Guide</span>
                  </button>
                </div>
              )}

              {/* Optional Platform Overview */}
              {onReplayIntro && (
                <div className="dc-settings-section dc-settings-row-between">
                  <div>
                    <span className="dc-settings-row-label">Platform Overview</span>
                    <span className="dc-settings-row-desc">
                      View quick summary of platform modules and 112 notice
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      onReplayIntro();
                    }}
                    className="dc-settings-action-btn"
                  >
                    <RefreshCw size={14} />
                    <span>View Overview</span>
                  </button>
                </div>
              )}

              {/* Android Mobile App */}
              {onOpenAppModal && (
                <div className="dc-settings-section dc-settings-row-between">
                  <div>
                    <span className="dc-settings-row-label">Android Mobile Package</span>
                    <span className="dc-settings-row-desc">
                      Download APK / install Progressive Web App
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      onOpenAppModal();
                    }}
                    className="dc-settings-action-btn"
                  >
                    <Download size={14} />
                    <span>Mobile App</span>
                  </button>
                </div>
              )}
            </div>

            <div className="dc-modal-footer">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="btn btn-primary btn-sm"
              >
                {t('common.done', 'Done')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Compact Workspace Top Bar containing Page Title, Active Location, Language Switcher,
 * Notifications Bell, and User Profile menu.
 */
export function WorkspaceTopHeader({ onOpenLanguageSettings }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { locationName, openCitySelector } = useDCLocation();
  const { t, currentLanguage } = useTranslation();

  const getPageTitle = () => {
    const p = location.pathname;
    if (p === '/' || p === '/dashboard') return t('nav.home', 'Home Dashboard');
    if (p.startsWith('/emergency') || p.startsWith('/sos') || p.startsWith('/incidents') || p.startsWith('/alerts') || p.startsWith('/my-reports')) {
      return t('nav.emergencyHelp', 'Emergency Help');
    }
    if (p.startsWith('/shelters') || p.startsWith('/resources')) return t('nav.sheltersResources', 'Shelters & Resources');
    if (p.startsWith('/safety') || p.startsWith('/guides') || p.startsWith('/preparedness') || p.startsWith('/offline')) {
      return t('nav.safetyGuides', 'Safety Guides');
    }
    if (p.startsWith('/academy')) return t('nav.academy', 'Safety Guides — Academy');
    if (p.startsWith('/transparency') || p.startsWith('/donations') || p.startsWith('/resource-tracking') || p.startsWith('/explorer') || p.startsWith('/blockchain') || p.startsWith('/ledger')) {
      return t('nav.transparencyLedger', 'Relief Transparency');
    }
    if (p.startsWith('/weather')) return t('nav.weather', 'Weather Intelligence');
    if (p.startsWith('/map') || p.startsWith('/affected-areas')) return t('nav.map', 'Hazard & Resource Map');
    if (p.startsWith('/admin')) return isAdmin ? t('admin.adminCommand', 'Admin Console') : t('adminRoute.accessRestricted', 'Access Restricted');
    if (p.startsWith('/profile')) return t('nav.profile', 'User Profile');
    return 'DisasterChain';
  };

  return (
    <div className="dc-top-header">
      <div className="dc-top-header-left">
        <h2 className="dc-top-header-title">{getPageTitle()}</h2>
      </div>

      <div className="dc-top-header-right">
        <button
          type="button"
          onClick={openCitySelector}
          className="dc-header-pill-btn"
          title={t('common.selectLocation', 'Change active sector or city')}
        >
          <MapPin size={14} color="#0F2942" />
          <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {locationName || 'Select Sector'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/weather')}
          className="dc-header-pill-btn dc-header-weather-pill"
          title="Open Weather Forecast"
        >
          <CloudRain size={14} color="#0284C7" />
          <span>{t('nav.weatherShort', 'Weather')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenLanguageSettings) onOpenLanguageSettings();
            else window.dispatchEvent(new CustomEvent('dc:openSettings'));
          }}
          className="dc-header-pill-btn"
          title="Language & Platform Settings"
          aria-label="Language Settings"
        >
          <Globe size={14} color="#0F766E" />
          <span>{currentLanguage.toUpperCase()}</span>
        </button>

        <NotificationDropdown />

        {isAuthenticated ? (
          <ProfileDropdown
            user={user}
            onLogout={() => {
              logout();
              navigate('/');
            }}
          />
        ) : (
          <NavLink to="/login" className="btn btn-primary btn-sm">
            {t('auth.signIn', 'Sign In')}
          </NavLink>
        )}
      </div>
    </div>
  );
}
