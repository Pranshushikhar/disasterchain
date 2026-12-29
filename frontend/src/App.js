import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './i18n/i18n';
import { LocationProvider } from './context/LocationContext';
import { PWAProvider } from './context/PWAContext';
import { WeatherGPTProvider, useWeatherGPT } from './context/WeatherGPTContext';
import { EnvironmentProvider } from './context/EnvironmentContext';
import { initNativeApp, registerBackButtonHandler } from './services/nativeService';

// Modern Redesigned Core Components
import CinematicIntro from './components/CinematicIntro';
import OnboardingTour from './components/OnboardingTour';
import LivingEnvironment from './components/LivingEnvironment';
import ModernNav, { WorkspaceTopHeader } from './components/ModernNav';
import ModernHomePage from './pages/ModernHomePage';
import EmergencyHelpPage from './pages/EmergencyHelpPage';
import ModernWeatherPage from './pages/ModernWeatherPage';
import ModernMapPage from './pages/ModernMapPage';
import ModernSafetyPage from './pages/ModernSafetyPage';
import ModernAcademyPage from './pages/ModernAcademyPage';
import AcademyCoursePage from './pages/AcademyCoursePage';
import AcademySimulationsPage from './pages/AcademySimulationsPage';
import OfflineDetectionBanner from './components/OfflineDetectionBanner';
import ModernSosModal from './components/ModernSosModal';
import GlobalVoiceAssistant from './components/GlobalVoiceAssistant';
import { VoiceAssistantProvider } from './context/VoiceAssistantContext';
import CitySelectorModal from './components/CitySelectorModal';
import Footer from './components/Footer';

// Consolidated & Preserved Secondary Pages
import SheltersPage from './pages/SheltersPage';
import TransparencyLedgerPage from './pages/TransparencyLedgerPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import AdminDashboard from './pages/AdminDashboard';
import IncidentModal from './components/IncidentModal';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import ErrorBoundary from './components/ErrorBoundary';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import PWAUpdateToast from './components/PWAUpdateToast';
import DesktopAppDownloadModal from './components/DesktopAppDownloadModal';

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
      {/* Offline Detection & Transition Banner */}
      <OfflineDetectionBanner />

      {/* 0. LIVING ENVIRONMENT ATMOSPHERIC CANVAS */}
      <LivingEnvironment />

      {/* 1. CINEMATIC FIRST-OPEN INTRO (Plays once per session, smooth shared exit) */}
      <AnimatePresence>
        {showIntro && (
          <CinematicIntro
            onEnter={handleEnterIntro}
            isReplay={isReplay}
          />
        )}
      </AnimatePresence>

      {/* 2. PRIMARY NAVIGATION (Top on desktop, bottom on mobile) */}
      <ModernNav
        onOpenSos={() => setIsSosOpen(true)}
        onReplayIntro={handleReplayIntro}
        onOpenAppModal={() => setIsAppModalOpen(true)}
        onStartTour={handleStartTour}
      />

      {/* 3. MAIN APPLICATION VIEWPORT WITH TOP HEADER & CLEAN ROUTING */}
      <main className="dc-main-viewport">
        {!isPublicStandalone && <WorkspaceTopHeader />}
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

        {/* 4. GLOBAL APPLICATION FOOTER & DEVELOPER CREDIT */}
        {!isPublicStandalone && <Footer />}
      </main>

      {/* 4. UNIFIED CONVERSATIONAL AI ASSISTANT (INTEGRATES DISASTERCHAIN + WEATHERGPT) */}
      {!isPublicStandalone && <GlobalVoiceAssistant />}

      {/* 5. PERSISTENT EMERGENCY SOS MODAL */}
      <ModernSosModal
        isOpen={isSosOpen}
        onClose={() => setIsSosOpen(false)}
        onSosSubmitted={() => setRefreshCount((c) => c + 1)}
      />

      {/* 6. MODALS FOR FIELD REPORTING & DESKTOP APP DOWNLOAD */}
      <IncidentModal
        isOpen={isIncidentOpen}
        onClose={() => setIsIncidentOpen(false)}
        onIncidentSubmitted={() => setRefreshCount((c) => c + 1)}
      />

      <DesktopAppDownloadModal
        isOpen={isAppModalOpen}
        onClose={() => setIsAppModalOpen(false)}
      />

      {/* 7. GLOBAL CITY / LOCATION SELECTOR MODAL */}
      <CitySelectorModal />

      {/* 8. INTERACTIVE FIRST-VISIT ONBOARDING TOUR */}
      {!isPublicStandalone && (
        <OnboardingTour
          isActive={showTour}
          onComplete={() => setShowTour(false)}
          onDismiss={() => setShowTour(false)}
        />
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
