import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './i18n/i18n';
import { LocationProvider } from './context/LocationContext';
import { PWAProvider } from './context/PWAContext';
import { WeatherGPTProvider, useWeatherGPT } from './context/WeatherGPTContext';
import { EnvironmentProvider } from './context/EnvironmentContext';
import { initNativeApp, registerBackButtonHandler } from './services/nativeService';

// Core Eager Original Components (Cinematic Intro + Sidebar Navigation + Home Overview + Instant SOS)
import CinematicIntro from './components/CinematicIntro';
import ModernNav from './components/ModernNav';
import ModernHomePage from './pages/ModernHomePage';
import OfflineDetectionBanner from './components/OfflineDetectionBanner';
import ModernSosModal from './components/ModernSosModal';
import { VoiceAssistantProvider } from './context/VoiceAssistantContext';
import CitySelectorModal from './components/CitySelectorModal';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import ErrorBoundary from './components/ErrorBoundary';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import PWAUpdateToast from './components/PWAUpdateToast';

// Lazy-loaded Routes & Secondary Overlays (Preserves fast initial load without altering original routes or UI)
const LivingEnvironment = lazy(() => import(/* webpackChunkName: "ui-env" */ './components/LivingEnvironment'));
const OnboardingTour = lazy(() => import(/* webpackChunkName: "ui-tour" */ './components/OnboardingTour'));
const GlobalVoiceAssistant = lazy(() => import(/* webpackChunkName: "ui-assistant" */ './components/GlobalVoiceAssistant'));
const IncidentModal = lazy(() => import(/* webpackChunkName: "ui-incident-modal" */ './components/IncidentModal'));
const DesktopAppDownloadModal = lazy(() => import(/* webpackChunkName: "ui-desktop-app" */ './components/DesktopAppDownloadModal'));

const ModernWeatherPage = lazy(() => import(/* webpackChunkName: "route-weather" */ './pages/ModernWeatherPage'));
const ModernMapPage = lazy(() => import(/* webpackChunkName: "route-map" */ './pages/ModernMapPage'));
const ModernIncidentsPage = lazy(() => import(/* webpackChunkName: "route-incidents" */ './pages/ModernIncidentsPage'));
const ModernSafetyPage = lazy(() => import(/* webpackChunkName: "route-safety" */ './pages/ModernSafetyPage'));
const ModernAcademyPage = lazy(() => import(/* webpackChunkName: "route-academy" */ './pages/ModernAcademyPage'));
const AcademyCoursePage = lazy(() => import(/* webpackChunkName: "route-academy-course" */ './pages/AcademyCoursePage'));
const AcademySimulationsPage = lazy(() => import(/* webpackChunkName: "route-academy-sims" */ './pages/AcademySimulationsPage'));
const ModernOfflineEmergencyPage = lazy(() => import(/* webpackChunkName: "route-offline" */ './pages/ModernOfflineEmergencyPage'));
const SheltersPage = lazy(() => import(/* webpackChunkName: "route-shelters" */ './pages/SheltersPage'));
const DisasterGuidesPage = lazy(() => import(/* webpackChunkName: "route-guides" */ './pages/DisasterGuidesPage'));
const DonationsPage = lazy(() => import(/* webpackChunkName: "route-donations" */ './pages/DonationsPage'));
const TransparencyLedgerPage = lazy(() => import(/* webpackChunkName: "route-transparency" */ './pages/TransparencyLedgerPage'));
const ProfilePage = lazy(() => import(/* webpackChunkName: "route-profile" */ './pages/ProfilePage'));
const AdminDashboard = lazy(() => import(/* webpackChunkName: "route-admin" */ './pages/AdminDashboard'));
const LoginPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/LoginPage'));
const RegisterPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/VerifyEmailPage'));

const RouteSuspenseFallback = () => (
  <div
    style={{
      padding: '3rem 1.5rem',
      textAlign: 'center',
      color: 'var(--dc-text-secondary, #65706B)',
      fontSize: '0.9rem',
      fontWeight: 600,
    }}
  >
    Loading DisasterChain module...
  </div>
);

const AppLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const isPublicStandalone =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password' ||
    location.pathname === '/verify-email';

  // Original full-screen Cinematic Intro plays on fresh browser page load / reload
  const [showIntro, setShowIntro] = useState(() => {
    try {
      const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
      const search = window.location.search || '';

      if (search.includes('skip_intro=1')) {
        return false;
      }

      if (
        pathname.startsWith('/verify-email') ||
        pathname.startsWith('/reset-password') ||
        search.includes('token=')
      ) {
        return false;
      }

      return true;
    } catch (e) {
      return false;
    }
  });
  const [isReplay, setIsReplay] = useState(false);

  // Clean up legacy intro persistence keys so fresh browser loads play the cinematic intro
  useEffect(() => {
    try {
      sessionStorage.removeItem('disasterchain_intro_seen');
      localStorage.removeItem('disasterchain_intro_seen');
    } catch (e) {}
  }, []);

  // Global Modals State
  const [isSosOpen, setIsSosOpen] = useState(false);
  const [isIncidentOpen, setIsIncidentOpen] = useState(false);
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);

  // Initialize native status bar and splash screen
  useEffect(() => {
    initNativeApp();
  }, []);

  // Hardware Back-Button hierarchy for native / Android
  useEffect(() => {
    const unregister = registerBackButtonHandler({
      isDrawerOpen: () => false,
      closeDrawer: () => {},
      isAiOpen: () => false,
      closeAi: () => {},
      isModalOpen: () => isSosOpen || isIncidentOpen || isAppModalOpen,
      closeModal: () => {
        setIsSosOpen(false);
        setIsIncidentOpen(false);
        setIsAppModalOpen(false);
      },
      navigateBack: () => navigate(-1),
      canGoBack: () => window.history.length > 1 && location.pathname !== '/' && location.pathname !== '/dashboard',
    });

    return () => unregister();
  }, [isSosOpen, isIncidentOpen, isAppModalOpen, location.pathname, navigate]);

  const [showTour, setShowTour] = useState(false);

  const handleEnterIntro = () => {
    setShowIntro(false);
    try {
      const tourDone = localStorage.getItem('disasterchain_tour_completed');
      if (tourDone !== 'true' && !isPublicStandalone) {
        setTimeout(() => setShowTour(true), 550);
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (!showIntro && !isPublicStandalone) {
      try {
        const tourDone = localStorage.getItem('disasterchain_tour_completed');
        if (tourDone !== 'true') {
          const timer = setTimeout(() => setShowTour(true), 750);
          return () => clearTimeout(timer);
        }
      } catch (e) {}
    }
  }, [showIntro, isPublicStandalone]);

  const handleStartTour = () => {
    setShowTour(true);
  };

  const handleReplayIntro = () => {
    setIsReplay(true);
    setShowIntro(true);
  };

  return (
    <VoiceAssistantProvider
      onOpenSos={() => setIsSosOpen(true)}
      onCloseSos={() => setIsSosOpen(false)}
      onOpenIncident={() => setIsIncidentOpen(true)}
      onOpenContacts={() => window.dispatchEvent(new CustomEvent('dc:openContacts'))}
      onOpenSettings={() => window.dispatchEvent(new CustomEvent('dc:openSettings'))}
    >
      <div className="dc-app-layout">
        <a href="#dc-main-content" className="dc-skip-link">
          Skip to main content
        </a>

        {/* Offline Detection & Transition Banner */}
        <OfflineDetectionBanner />

        {/* 0. LIVING ENVIRONMENT ATMOSPHERIC CANVAS */}
        <Suspense fallback={null}>
          <LivingEnvironment />
        </Suspense>

        {/* 1. FULL-SCREEN PHOTOREALISTIC CINEMATIC INTRO */}
        <AnimatePresence>
          {showIntro && (
            <CinematicIntro
              onEnter={handleEnterIntro}
              isReplay={isReplay}
            />
          )}
        </AnimatePresence>

        {/* 2. ORIGINAL EARTH INTELLIGENCE COLLAPSIBLE SIDEBAR */}
        <ModernNav
          onOpenSos={() => setIsSosOpen(true)}
          onReplayIntro={handleReplayIntro}
          onOpenAppModal={() => setIsAppModalOpen(true)}
          onStartTour={handleStartTour}
        />

        {/* 3. MAIN APPLICATION VIEWPORT */}
        <main id="dc-main-content" className="dc-main-viewport" tabIndex={-1}>
          <Suspense fallback={<RouteSuspenseFallback />}>
            <AnimatePresence mode="wait">
              <Routes location={location} key={location.pathname}>
                {/* 1. Home & Regional Overview */}
                <Route
                  path="/"
                  element={
                    <ModernHomePage
                      onOpenSos={() => setIsSosOpen(true)}
                      onOpenIncident={() => setIsIncidentOpen(true)}
                      refreshKey={refreshCount}
                    />
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <ModernHomePage
                      onOpenSos={() => setIsSosOpen(true)}
                      onOpenIncident={() => setIsIncidentOpen(true)}
                      refreshKey={refreshCount}
                    />
                  }
                />

                {/* Weather Intelligence & AI */}
                <Route path="/weather" element={<ModernWeatherPage />} />
                <Route path="/weather-gpt" element={<WeatherGPTRedirect />} />

                {/* Interactive Map & Hazard Zones */}
                <Route path="/map" element={<ModernMapPage />} />
                <Route path="/risk-heatmap" element={<ModernMapPage />} />
                <Route path="/affected-areas" element={<ModernMapPage />} />

                {/* Incidents & Alerts */}
                <Route
                  path="/incidents"
                  element={<ModernIncidentsPage onOpenIncident={() => setIsIncidentOpen(true)} />}
                />
                <Route
                  path="/alerts"
                  element={<ModernIncidentsPage onOpenIncident={() => setIsIncidentOpen(true)} />}
                />

                {/* Safety, SOS & Emergency Contacts */}
                <Route
                  path="/safety"
                  element={<ModernSafetyPage onOpenSos={() => setIsSosOpen(true)} />}
                />
                <Route
                  path="/sos"
                  element={<ModernSafetyPage onOpenSos={() => setIsSosOpen(true)} />}
                />
                <Route
                  path="/emergency"
                  element={<ModernSafetyPage onOpenSos={() => setIsSosOpen(true)} />}
                />

                {/* Disaster Academy & Interactive Simulations */}
                <Route path="/academy" element={<ModernAcademyPage />} />
                <Route path="/academy/course/:courseId" element={<AcademyCoursePage />} />
                <Route path="/academy/simulations" element={<AcademySimulationsPage />} />

                {/* Offline Emergency Mode & Sync Queue */}
                <Route path="/offline" element={<ModernOfflineEmergencyPage />} />
                <Route path="/offline-mode" element={<ModernOfflineEmergencyPage />} />

                {/* Shelters, Guides, Donations & Transparency */}
                <Route path="/shelters" element={<SheltersPage />} />
                <Route path="/resources" element={<SheltersPage />} />
                <Route path="/guides" element={<DisasterGuidesPage />} />
                <Route path="/preparedness" element={<DisasterGuidesPage />} />
                <Route path="/donations" element={<DonationsPage />} />
                <Route path="/transparency" element={<TransparencyLedgerPage />} />
                <Route path="/resource-tracking" element={<TransparencyLedgerPage />} />
                <Route path="/explorer" element={<TransparencyLedgerPage />} />
                <Route path="/blockchain" element={<TransparencyLedgerPage />} />
                <Route path="/ledger" element={<TransparencyLedgerPage />} />

                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-reports"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminDashboard />
                    </AdminRoute>
                  }
                />

                {/* Public Standalone Auth Routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />

                {/* 404 Route Fallback */}
                <Route
                  path="*"
                  element={
                    <NotFoundRecoveryView onOpenSos={() => setIsSosOpen(true)} />
                  }
                />
              </Routes>
            </AnimatePresence>
          </Suspense>

          {/* 4. GLOBAL APPLICATION FOOTER & DEVELOPER CREDIT */}
          {!isPublicStandalone && <Footer />}
        </main>

        {/* 4. UNIFIED CONVERSATIONAL AI ASSISTANT */}
        {!isPublicStandalone && (
          <Suspense fallback={null}>
            <GlobalVoiceAssistant />
          </Suspense>
        )}

        {/* 5. PERSISTENT EMERGENCY SOS MODAL */}
        <ModernSosModal
          isOpen={isSosOpen}
          onClose={() => setIsSosOpen(false)}
          onSosSubmitted={() => setRefreshCount((c) => c + 1)}
        />

        {/* 6. MODALS FOR FIELD REPORTING & DESKTOP APP DOWNLOAD */}
        <Suspense fallback={null}>
          {isIncidentOpen && (
            <IncidentModal
              isOpen={isIncidentOpen}
              onClose={() => setIsIncidentOpen(false)}
              onIncidentSubmitted={() => setRefreshCount((c) => c + 1)}
            />
          )}

          {isAppModalOpen && (
            <DesktopAppDownloadModal
              isOpen={isAppModalOpen}
              onClose={() => setIsAppModalOpen(false)}
            />
          )}
        </Suspense>

        {/* 7. GLOBAL CITY / LOCATION SELECTOR MODAL */}
        <CitySelectorModal />

        {/* 8. INTERACTIVE FIRST-VISIT ONBOARDING TOUR */}
        {!isPublicStandalone && showTour && (
          <Suspense fallback={null}>
            <OnboardingTour
              isActive={showTour}
              onComplete={() => setShowTour(false)}
              onDismiss={() => setShowTour(false)}
            />
          </Suspense>
        )}

        {/* 9. PWA INSTALL & UPDATE PROMPTS */}
        <PWAInstallPrompt />
        <PWAUpdateToast />
      </div>
    </VoiceAssistantProvider>
  );
};

// WeatherGPT Redirect Helper
const WeatherGPTRedirect = () => {
  const { openWeatherGPT } = useWeatherGPT();
  const navigate = useNavigate();
  useEffect(() => {
    openWeatherGPT();
    navigate('/weather', { replace: true });
  }, [openWeatherGPT, navigate]);
  return null;
};

const NotFoundRecoveryView = ({ onOpenSos }) => {
  const navigate = useNavigate();
  return (
    <div
      className="dc-home-clean-page"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '62vh',
        padding: '2rem 1.25rem',
      }}
    >
      <div
        className="spatial-panel"
        style={{
          maxWidth: '520px',
          width: '100%',
          background: 'var(--dc-elevated, #FFFDF8)',
          border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
          borderRadius: '16px',
          padding: '2rem',
          textAlign: 'center',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: 'var(--dc-earth-green, #496B5A)',
            textTransform: 'uppercase',
            marginBottom: '0.45rem',
          }}
        >
          ROUTE NOT FOUND · 404
        </div>
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.65rem',
            fontWeight: 800,
            color: 'var(--dc-text, #1E2725)',
            margin: '0 0 0.65rem 0',
          }}
        >
          This emergency sector page could not be found
        </h1>
        <p
          style={{
            color: 'var(--dc-text-secondary, #65706B)',
            fontSize: '0.9rem',
            lineHeight: 1.5,
            marginBottom: '1.5rem',
          }}
        >
          The requested URL may have moved or been mistyped. Return to the main dashboard or open immediate emergency tools below.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' }}>
          <button type="button" onClick={() => navigate('/')} className="btn btn-primary">
            Return to Home
          </button>
          <button type="button" onClick={() => navigate('/shelters')} className="btn btn-secondary">
            Shelters Directory
          </button>
          <button
            type="button"
            onClick={onOpenSos}
            className="btn"
            style={{ background: 'var(--dc-emergency, #C94B4B)', color: '#FFFDF8', border: 'none' }}
          >
            Emergency SOS
          </button>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PWAProvider>
        <LanguageProvider>
          <LocationProvider>
            <AuthProvider>
              <EnvironmentProvider>
                <Router>
                  <WeatherGPTProvider>
                    <MotionConfig reducedMotion="user">
                      <AppLayout />
                    </MotionConfig>
                  </WeatherGPTProvider>
                </Router>
              </EnvironmentProvider>
            </AuthProvider>
          </LocationProvider>
        </LanguageProvider>
      </PWAProvider>
    </ErrorBoundary>
  );
}
