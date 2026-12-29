import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './i18n/i18n';
import { LocationProvider } from './context/LocationContext';
import { PWAProvider } from './context/PWAContext';
import { WeatherGPTProvider, useWeatherGPT } from './context/WeatherGPTContext';
import { EnvironmentProvider } from './context/EnvironmentContext';
import { initNativeApp, registerBackButtonHandler } from './services/nativeService';

// Core Eager Shell Components (Home & Immediate SOS Modal remain zero-delay)
import ModernNav, { WorkspaceTopHeader } from './components/ModernNav';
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

// Route-Level Code Splitting (Avoids loading Admin, Academy, Map, Transparency on Home boot)
const EmergencyHelpPage = lazy(() => import(/* webpackChunkName: "route-emergency" */ './pages/EmergencyHelpPage'));
const SheltersPage = lazy(() => import(/* webpackChunkName: "route-shelters" */ './pages/SheltersPage'));
const ModernSafetyPage = lazy(() => import(/* webpackChunkName: "route-safety" */ './pages/ModernSafetyPage'));
const TransparencyLedgerPage = lazy(() => import(/* webpackChunkName: "route-transparency" */ './pages/TransparencyLedgerPage'));
const ModernWeatherPage = lazy(() => import(/* webpackChunkName: "route-weather" */ './pages/ModernWeatherPage'));
const ModernMapPage = lazy(() => import(/* webpackChunkName: "route-map" */ './pages/ModernMapPage'));
const ModernAcademyPage = lazy(() => import(/* webpackChunkName: "route-academy" */ './pages/ModernAcademyPage'));
const AcademyCoursePage = lazy(() => import(/* webpackChunkName: "route-academy-course" */ './pages/AcademyCoursePage'));
const AcademySimulationsPage = lazy(() => import(/* webpackChunkName: "route-academy-sims" */ './pages/AcademySimulationsPage'));
const ProfilePage = lazy(() => import(/* webpackChunkName: "route-profile" */ './pages/ProfilePage'));
const AdminDashboard = lazy(() => import(/* webpackChunkName: "route-admin" */ './pages/AdminDashboard'));
const LoginPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/LoginPage'));
const RegisterPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import(/* webpackChunkName: "route-auth" */ './pages/VerifyEmailPage'));

// Secondary Modals & Assistant Widgets (Lazy Loaded)
const CinematicIntro = lazy(() => import(/* webpackChunkName: "ui-intro" */ './components/CinematicIntro'));
const OnboardingTour = lazy(() => import(/* webpackChunkName: "ui-tour" */ './components/OnboardingTour'));
const LivingEnvironment = lazy(() => import(/* webpackChunkName: "ui-env" */ './components/LivingEnvironment'));
const GlobalVoiceAssistant = lazy(() => import(/* webpackChunkName: "ui-assistant" */ './components/GlobalVoiceAssistant'));
const IncidentModal = lazy(() => import(/* webpackChunkName: "ui-incident-modal" */ './components/IncidentModal'));
const DesktopAppDownloadModal = lazy(() => import(/* webpackChunkName: "ui-desktop-app" */ './components/DesktopAppDownloadModal'));

const RouteSuspenseFallback = () => (
  <div className="dc-page-shell" role="status" aria-live="polite" style={{ padding: '48px 24px', textAlign: 'center', color: '#475569', fontSize: '0.9rem' }}>
    Loading DisasterChain workspace...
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

  // Non-blocking intro: never delay immediate access to dashboard or emergency SOS tools
  const [showIntro, setShowIntro] = useState(false);
  const [isReplay, setIsReplay] = useState(false);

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
  };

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
      <a href="#dc-main-content" className="dc-skip-link">Skip to main content</a>
      {/* Offline Detection & Transition Banner */}
      <OfflineDetectionBanner />

      {/* 0. LIVING ENVIRONMENT ATMOSPHERIC CANVAS */}
      <Suspense fallback={null}>
        <LivingEnvironment />
      </Suspense>

      {/* 1. OPTIONAL NON-BLOCKING OVERVIEW MODAL */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {showIntro && (
            <CinematicIntro
              onEnter={handleEnterIntro}
              isReplay={isReplay}
            />
          )}
        </AnimatePresence>
      </Suspense>

      {/* 2. PRIMARY NAVIGATION (Top on desktop, bottom on mobile) */}
      <ModernNav
        onOpenSos={() => setIsSosOpen(true)}
        onReplayIntro={handleReplayIntro}
        onOpenAppModal={() => setIsAppModalOpen(true)}
        onStartTour={handleStartTour}
      />

      {/* 3. MAIN APPLICATION VIEWPORT WITH TOP HEADER & CLEAN ROUTING */}
      <main id="dc-main-content" className="dc-main-viewport" tabIndex={-1}>
        {!isPublicStandalone && <WorkspaceTopHeader />}
        <Suspense fallback={<RouteSuspenseFallback />}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
            {/* 1. Home Overview */}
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

            {/* 2. Emergency Help (SOS, Incidents, Emergency Contacts & Alerts, My Reports) */}
            <Route
              path="/emergency"
              element={
                <EmergencyHelpPage
                  initialTab="sos"
                  onOpenSos={() => setIsSosOpen(true)}
                  onOpenIncident={() => setIsIncidentOpen(true)}
                  refreshKey={refreshCount}
                />
              }
            />
            <Route
              path="/sos"
              element={
                <EmergencyHelpPage
                  initialTab="sos"
                  onOpenSos={() => setIsSosOpen(true)}
                  onOpenIncident={() => setIsIncidentOpen(true)}
                  refreshKey={refreshCount}
                />
              }
            />
            <Route
              path="/incidents"
              element={
                <EmergencyHelpPage
                  initialTab="incidents"
                  onOpenSos={() => setIsSosOpen(true)}
                  onOpenIncident={() => setIsIncidentOpen(true)}
                  refreshKey={refreshCount}
                />
              }
            />
            <Route
              path="/alerts"
              element={
                <EmergencyHelpPage
                  initialTab="directory"
                  onOpenSos={() => setIsSosOpen(true)}
                  onOpenIncident={() => setIsIncidentOpen(true)}
                  refreshKey={refreshCount}
                />
              }
            />
            <Route
              path="/my-reports"
              element={
                <EmergencyHelpPage
                  initialTab="my-reports"
                  onOpenSos={() => setIsSosOpen(true)}
                  onOpenIncident={() => setIsIncidentOpen(true)}
                  refreshKey={refreshCount}
                />
              }
            />

            {/* 3. Shelters & Essential Services */}
            <Route path="/shelters" element={<SheltersPage initialTab="shelters" />} />
            <Route path="/resources" element={<SheltersPage initialTab="resources" />} />

            {/* 4. Safety Guides, Checklists, Offline Kit & Academy */}
            <Route
              path="/safety"
              element={<ModernSafetyPage initialTab="guides" onOpenSos={() => setIsSosOpen(true)} />}
            />
            <Route
              path="/guides"
              element={<ModernSafetyPage initialTab="guides" onOpenSos={() => setIsSosOpen(true)} />}
            />
            <Route
              path="/preparedness"
              element={<ModernSafetyPage initialTab="guides" onOpenSos={() => setIsSosOpen(true)} />}
            />
            <Route
              path="/offline"
              element={<ModernSafetyPage initialTab="offline" onOpenSos={() => setIsSosOpen(true)} />}
            />
            <Route
              path="/offline-mode"
              element={<ModernSafetyPage initialTab="offline" onOpenSos={() => setIsSosOpen(true)} />}
            />
            <Route path="/academy" element={<ModernAcademyPage />} />
            <Route path="/academy/course/:courseId" element={<AcademyCoursePage />} />
            <Route path="/academy/simulations" element={<AcademySimulationsPage />} />

            {/* 5. Relief Transparency, Donations & Prototype Hash Verifier */}
            <Route path="/transparency" element={<TransparencyLedgerPage initialTab="relief" />} />
            <Route path="/donations" element={<TransparencyLedgerPage initialTab="donations" />} />
            <Route path="/resource-tracking" element={<TransparencyLedgerPage initialTab="distributions" />} />
            <Route path="/explorer" element={<TransparencyLedgerPage initialTab="relief" />} />
            <Route path="/blockchain" element={<TransparencyLedgerPage initialTab="verifier" />} />
            <Route path="/ledger" element={<TransparencyLedgerPage initialTab="relief" />} />

            {/* Situational Tools (Weather, WeatherGPT, Regional Map) */}
            <Route path="/weather" element={<ModernWeatherPage />} />
            <Route path="/weather-gpt" element={<WeatherGPTRedirect />} />
            <Route path="/weathergpt" element={<WeatherGPTRedirect />} />
            <Route path="/map" element={<ModernMapPage />} />
            <Route path="/affected-areas" element={<ModernMapPage />} />

            {/* Account & Role-Protected Admin Console */}
            <Route
              path="/profile"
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

            {/* Catch-all fallback renders Home rather than blank route */}
            <Route
              path="*"
              element={
                <ModernHomePage
                  onOpenSos={() => setIsSosOpen(true)}
                  onOpenIncident={() => setIsIncidentOpen(true)}
                  refreshKey={refreshCount}
                />
              }
            />
          </Routes>
        </AnimatePresence>
        </Suspense>

        {/* 4. GLOBAL APPLICATION FOOTER & DEVELOPER CREDIT */}
        {!isPublicStandalone && <Footer />}
      </main>

      {/* 4. UNIFIED CONVERSATIONAL AI ASSISTANT (LAZY LOADED) */}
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

      {/* 8. OPTIONAL QUICK GUIDE */}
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
                    <AppLayout />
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
