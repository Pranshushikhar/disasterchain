import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  PlusCircle,
  Home,
  Radio,
} from 'lucide-react';
import { fetchShelters, fetchAlerts, fetchIncidents } from '../services/api';
import { fetchCompleteWeather } from '../services/weatherApi';
import { useDCLocation } from '../context/LocationContext';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../i18n/i18n';
import { translateWeatherConditionText, getWeatherCondition } from '../utils/weatherUtils';

const HomeRegionMap = lazy(() =>
  import(/* webpackChunkName: "home-region-map" */ '../components/HomeRegionMap')
);

export default function ModernHomePage({ onOpenSos, onOpenIncident, refreshKey }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();

  // Centralized unified location state & controls
  const {
    coords,
    locationName,
    city,
    isGpsLocked,
    isLocating,
    requestGpsLocation,
    openCitySelector,
  } = useDCLocation();

  // Weather & Conditions state
  const [weatherData, setWeatherData] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  // Operational intelligence (Alerts, Shelters & Incidents)
  const [alerts, setAlerts] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const weatherReqIdRef = useRef(0);

  // Clock state to automatically update greeting when the time period transitions
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentHour(new Date().getHours());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Time-based greeting using authenticated user's name (e.g. "Good morning, Rahul." or "Good afternoon.")
  // Never uses location or city in greeting; location remains separate in the location pill
  const greetingText = useMemo(() => {
    const salutation =
      currentHour < 12
        ? t('common.goodMorning', 'Good morning')
        : currentHour < 17
        ? t('common.goodAfternoon', 'Good afternoon')
        : t('common.goodEvening', 'Good evening');

    const rawName = user?.name || user?.username || '';
    const cleanName = typeof rawName === 'string' ? rawName.trim().split(' ')[0] : '';

    if (cleanName) {
      return `${salutation}, ${cleanName}.`;
    }

    // Unauthenticated or name unavailable: display salutation alone without location or placeholder
    return `${salutation}.`;
  }, [currentHour, user, t]);

  // Fetch real atmospheric telemetry from Open-Meteo for active coordinates
  useEffect(() => {
    if (!coords || coords.lat == null || coords.lon == null) return;
    const currentReqId = ++weatherReqIdRef.current;
    setWeatherLoading(true);

    fetchCompleteWeather(coords.lat, coords.lon)
      .then((data) => {
        // Discard stale responses if user switched location rapidly
        if (currentReqId !== weatherReqIdRef.current) return;
        setWeatherData(data);
        setWeatherLoading(false);
      })
      .catch((err) => {
        if (currentReqId !== weatherReqIdRef.current) return;
        console.warn('Weather fetch error:', err);
        setWeatherLoading(false);
      });
  }, [coords.lat, coords.lon, refreshKey]);

  // Fetch verified alerts, relief shelters, and incidents
  useEffect(() => {
    let isMounted = true;

    Promise.allSettled([fetchAlerts(), fetchShelters(), fetchIncidents()]).then(([alertsRes, sheltersRes, incRes]) => {
      if (!isMounted) return;
      if (alertsRes.status === 'fulfilled' && Array.isArray(alertsRes.value)) {
        setAlerts(alertsRes.value);
      }
      if (sheltersRes.status === 'fulfilled' && Array.isArray(sheltersRes.value)) {
        setShelters(sheltersRes.value);
      }
      if (incRes.status === 'fulfilled' && Array.isArray(incRes.value)) {
        setIncidents(incRes.value);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  // Strict regional advisory verification: only display warnings confirmed to apply to selected location
  const primaryAlert = useMemo(() => {
    if (!alerts || alerts.length === 0) return null;
    const activeCityLower = (city || '').toLowerCase().trim();
    const activeStateLower = (locationName || '').toLowerCase();

    const localAlerts = alerts.filter((a) => {
      if (!a) return false;
      const alertLoc = (a.location || a.target || a.area || '').toLowerCase();
      const alertTitle = (a.title || '').toLowerCase();
      const alertDesc = (a.description || a.message || '').toLowerCase();

      // Nationwide or pan-India advisories apply everywhere
      const isNationwide =
        alertLoc.includes('national') ||
        alertLoc.includes('pan-india') ||
        alertLoc.includes('all india') ||
        alertLoc.includes('nationwide');
      if (isNationwide) return true;

      // Active city match
      if (activeCityLower && (alertLoc.includes(activeCityLower) || alertTitle.includes(activeCityLower) || alertDesc.includes(activeCityLower))) {
        return true;
      }

      // State-level match
      if (activeStateLower.includes('punjab') && alertLoc.includes('punjab')) return true;
      if (activeStateLower.includes('maharashtra') && alertLoc.includes('maharashtra')) return true;
      if (activeStateLower.includes('delhi') && alertLoc.includes('delhi')) return true;
      if (activeStateLower.includes('karnataka') && alertLoc.includes('karnataka')) return true;
      if (activeStateLower.includes('tamil nadu') && alertLoc.includes('tamil nadu')) return true;
      if (activeStateLower.includes('bengal') && alertLoc.includes('bengal')) return true;

      return false;
    });

    if (localAlerts.length === 0) return null;

    const warning = localAlerts.find(
      (a) => a.severity === 'Warning' || a.severity === 'Critical' || a.priority === 'High'
    );
    return warning || localAlerts[0];
  }, [alerts, city, locationName]);

  // Current temperature and weather condition (supports both backend and direct Open-Meteo keys; no fake 25C fallback)
  const rawTemp = weatherData?.current?.temp ?? weatherData?.current?.temperature;
  const hasTemp = rawTemp != null && !isNaN(Number(rawTemp));
  const currentTemp = hasTemp ? Math.round(Number(rawTemp)) : null;
  const derivedCondition =
    weatherData?.current?.weatherCode != null
      ? getWeatherCondition(weatherData.current.weatherCode, t)?.label
      : null;
  const currentCondition =
    weatherData?.current?.conditionText ||
    derivedCondition ||
    (weatherLoading ? t('common.loading', 'Loading live conditions...') : t('weather.unavailable', 'Telemetry unavailable'));
  const rawFeelsLike = weatherData?.current?.feelsLike ?? weatherData?.current?.apparentTemperature;
  const feelsLike =
    rawFeelsLike != null && !isNaN(Number(rawFeelsLike))
      ? Math.round(Number(rawFeelsLike))
      : currentTemp;

  // Overall simple risk status
  const riskStatus = useMemo(() => {
    if (primaryAlert && (primaryAlert.severity === 'Critical' || primaryAlert.severity === 'Warning')) {
      return {
        label: t('weather.risk.advisoryConditions', 'Advisory Active'),
        className: 'elevated',
        summary: t('weather.moderateRiskDesc', 'Official weather advisory active in your regional corridor.'),
      };
    }
    return {
      label: t('weather.stableTitle', 'Normal Perimeter'),
      className: 'normal',
      summary: t('weather.noHazards', 'Atmospheric telemetry is calm. Perimeter conditions standard.'),
    };
  }, [primaryAlert, t]);

  return (
    <div className="dc-home-clean-page">
      <div className="dc-home-clean-container">
        {/* ===================================================================
            SECTION A & B: LOCATION GREETING & EDITORIAL HEADING
            =================================================================== */}
        <header id="dc-home-header" className="dc-home-header dc-home-clean-header">
          {/* Small Location Greeting */}
          <div className="dc-home-greeting-bar">
            <span className="dc-home-greeting-text">{greetingText}</span>
            <div
              className="dc-home-location-pill"
              onClick={openCitySelector}
              style={{ cursor: 'pointer' }}
              title={t('common.selectLocation', 'Click to change location')}
            >
              <MapPin size={13} className="dc-location-icon" />
              <span>{locationName}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  requestGpsLocation();
                }}
                disabled={isLocating}
                className="dc-detect-gps-icon-btn"
                title={t('common.useDeviceLocation', 'Detect live GPS location')}
              >
                <RefreshCw size={11} className={isLocating ? 'dc-spin' : ''} />
              </button>
            </div>
          </div>

          {/* Main Editorial Heading */}
          <h1 className="dc-home-editorial-title">
            {t('home.heroTitle', 'Stay informed. Stay safe.')}
          </h1>
          <p className="dc-home-editorial-sub">
            {t('home.heroSubtitle', 'Earth intelligence, localized conditions, and emergency coordination for your sector.')}
          </p>
        </header>

        {/* ===================================================================
            SECTION C: ONE ELEGANT WEATHER & CONDITIONS SECTION
            =================================================================== */}
        <section
          className="dc-home-clean-card dc-whats-happening-card dc-home-weather-card"
          aria-label="Current Weather and Conditions"
        >
          <div className="dc-clean-card-body">
            <div className="dc-weather-main-row">
              {/* Temperature & Condition */}
              <div className="dc-weather-temp-block">
                <span className="dc-clean-temp-value" style={currentTemp == null ? { fontSize: '2.4rem', color: 'var(--dc-text-secondary)' } : undefined}>
                  {currentTemp != null ? `${currentTemp}°` : '—°'}
                </span>
                <div className="dc-clean-condition-meta">
                  <span className="dc-clean-condition-text">{translateWeatherConditionText(currentCondition, t)}</span>
                  <span className="dc-clean-feels-like">
                    {feelsLike != null
                      ? `${t('weather.feelsLike', 'Feels like')} ${feelsLike}°C`
                      : weatherLoading
                      ? t('common.syncing', 'Syncing Open-Meteo telemetry...')
                      : t('weather.sourceOpenMeteo', 'Open-Meteo live telemetry')}
                  </span>
                </div>
              </div>

              {/* Simple Risk Status Indicator */}
              <div className="dc-clean-risk-block">
                <div className={`dc-clean-risk-pill ${riskStatus.className}`}>
                  <span className="dc-risk-dot" />
                  <span>{riskStatus.label}</span>
                </div>
                <span className="dc-clean-risk-summary">{riskStatus.summary}</span>
              </div>
            </div>

            {/* Weather Action Link to Full Weather Tab */}
            <div className="dc-clean-card-footer">
              <button
                type="button"
                onClick={() => navigate('/weather')}
                className="dc-clean-link-btn"
              >
                <span>{t('home.viewWeather', 'View complete weather forecast & telemetry')}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* ===================================================================
            SECTION D: ONE IMPORTANT ALERT SECTION
            =================================================================== */}
        {primaryAlert ? (
          <section
            className="dc-home-clean-card dc-home-alert-card"
            aria-label="Verified Weather Advisory"
          >
            <div className="dc-clean-card-body">
              <div className="dc-alert-header-row">
                <div className="dc-alert-badge-group">
                  <span className="dc-alert-priority-tag">
                    {primaryAlert.priority || primaryAlert.severity || t('alerts.notice', 'Notice')} {t('alerts.priority', 'Priority')}
                  </span>
                  {primaryAlert.target && (
                    <span className="dc-alert-target-tag">{t('alerts.target', 'Target')}: {primaryAlert.target}</span>
                  )}
                </div>
                <span className="dc-alert-source-tag">{t('alerts.officialWatch', 'Official Civil Watch')}</span>
              </div>

              <h2 className="dc-alert-title">{primaryAlert.title}</h2>
              <p className="dc-alert-desc">
                {primaryAlert.description ||
                  t('alerts.standardDirective', 'Official advisory issued for your administrative corridor. Monitor surroundings and adhere to safety directives.')}
              </p>

              <div className="dc-alert-footer-row">
                <button
                  type="button"
                  onClick={() => navigate('/weather')}
                  className="dc-alert-action-btn"
                >
                  <span>{t('alerts.viewDetails', 'View Advisory Details')}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div className="dc-clean-calm-banner">
            <ShieldCheck size={16} className="dc-calm-icon" />
            <span>{t('alerts.noActiveAlerts', 'All regional systems normal. No active emergency bulletins for your perimeter.')}</span>
          </div>
        )}

        {/* ===================================================================
            SECTION E: ONE REGIONAL MAP PREVIEW
            =================================================================== */}
        <section
          className="dc-home-clean-card dc-map-preview-wrap dc-home-map-card"
          aria-label="Regional Map Preview"
        >
          <div className="dc-map-preview-header">
            <div className="dc-map-header-left">
              <h2 className="dc-map-preview-title">{t('map.regionalMap', 'Regional Map Preview')}</h2>
              <span className="dc-map-preview-sub">
                {coords.lat.toFixed(4)}°N, {coords.lon.toFixed(4)}°E · {t('map.liveGisOverview', 'Live GIS overview')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/map')}
              className="dc-open-full-map-btn"
              title="Open full interactive map"
            >
              <span>{t('common.openFullMap', 'Open Full Map')}</span>
              <ArrowRight size={14} />
            </button>
          </div>

            <Suspense
              fallback={
                <div className="dc-map-preview-leaflet-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--dc-text-secondary, #65706B)', fontSize: '0.86rem' }}>
                  {t('map.loadingMap', 'Loading interactive regional map...')}
                </div>
              }
            >
              <HomeRegionMap
                coords={coords}
                locationName={locationName}
                shelters={shelters}
                incidents={incidents}
              />
            </Suspense>
        </section>

        {/* ===================================================================
            SECTION F: ONE SMALL QUICK-ACTIONS ROW
            =================================================================== */}
        <section className="dc-home-quick-actions" aria-label="Quick Actions">
          {/* Action 1: Report Incident */}
          <button
            type="button"
            id="dc-quick-report"
            onClick={onOpenIncident}
            className="dc-quick-action-btn dc-action-report"
            title={t('home.reportHazard', 'Submit a verified community hazard report')}
          >
            <PlusCircle size={18} />
            <span>{t('home.reportHazard', 'Report Incident')}</span>
          </button>

          {/* Action 2: Find Shelter */}
          <button
            type="button"
            id="dc-quick-help"
            onClick={() => navigate('/shelters')}
            className="dc-quick-action-btn dc-action-shelter"
            title={t('home.findShelter', 'Browse verified emergency shelters and relief centers')}
          >
            <Home size={18} />
            <span>{t('home.findShelter', 'Find Shelter')}</span>
          </button>

          {/* Action 3: Emergency SOS */}
          <button
            type="button"
            id="dc-home-sos-btn"
            onClick={onOpenSos}
            className="dc-quick-action-btn dc-action-sos"
            title={t('emergency.broadcastSos', 'Broadcast emergency SOS distress beacon')}
          >
            <Radio size={18} className="dc-pulse-icon" />
            <span>{t('emergency.broadcastSos', 'Emergency SOS')}</span>
          </button>

          {/* Action 4: Transparency Ledger & Blockchain Verification */}
          <button
            type="button"
            id="dc-quick-transparency"
            onClick={() => navigate('/transparency')}
            className="dc-quick-action-btn dc-action-transparency"
            title={t('transparency.transparencySubtitle', 'Inspect cryptographic blockchain verification records and aid distribution proofs')}
          >
            <ShieldCheck size={18} />
            <span>{t('nav.transparencyLedger', 'Transparency Ledger')}</span>
          </button>
        </section>
      </div>
    </div>
  );
}
