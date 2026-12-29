import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  Building2,
  Bell,
  PhoneCall,
  Radio,
  PlusCircle,
  CloudRain,
  Navigation,
  Activity,
} from 'lucide-react';
import {
  fetchSosRequests,
  fetchShelters,
  fetchAlerts,
  fetchIncidents,
  fetchResources,
} from '../services/api';
import { fetchCompleteWeather } from '../services/weatherApi';
import { useDCLocation } from '../context/LocationContext';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../i18n/i18n';
import { translateWeatherConditionText } from '../utils/weatherUtils';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';

function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] != null && center[1] != null) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

const createPinIcon = (color, size = 20) =>
  L.divIcon({
    className: 'dc-clean-leaflet-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

const userPinIcon = createPinIcon('#0F2942', 18);
const shelterPinIcon = createPinIcon('#0F766E', 18);
const incidentPinIcon = createPinIcon('#DC2626', 16);

export default function ModernHomePage({ onOpenSos, onOpenIncident, refreshKey }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { user } = useAuth();
  const {
    coords,
    locationName,
    city,
    isLocating,
    requestGpsLocation,
    openCitySelector,
  } = useDCLocation();

  // Operational data states from backend APIs
  const [sosRequests, setSosRequests] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [resources, setResources] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [apiStatus, setApiStatus] = useState({
    sosOk: true,
    sheltersOk: true,
    alertsOk: true,
    incidentsOk: true,
  });

  // Live weather state
  const [weatherData, setWeatherData] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const weatherReqIdRef = useRef(0);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = setInterval(() => setCurrentHour(new Date().getHours()), 60000);
    return () => clearInterval(timer);
  }, []);

  const greetingText = useMemo(() => {
    const salutation =
      currentHour < 12
        ? t('common.goodMorning', 'Good morning')
        : currentHour < 17
        ? t('common.goodAfternoon', 'Good afternoon')
        : t('common.goodEvening', 'Good evening');

    const rawName = user?.name || user?.username || '';
    const cleanName = typeof rawName === 'string' ? rawName.trim().split(' ')[0] : '';
    return cleanName ? `${salutation}, ${cleanName}.` : `${salutation}.`;
  }, [currentHour, user, t]);

  // Fetch genuine operational feeds
  useEffect(() => {
    let isMounted = true;
    setDataLoading(true);

    Promise.allSettled([
      fetchSosRequests(),
      fetchShelters(),
      fetchAlerts(),
      fetchIncidents(),
      fetchResources(),
    ]).then(([sosRes, shelterRes, alertRes, incRes, resRes]) => {
      if (!isMounted) return;
      setSosRequests(sosRes.status === 'fulfilled' && Array.isArray(sosRes.value) ? sosRes.value : []);
      setShelters(shelterRes.status === 'fulfilled' && Array.isArray(shelterRes.value) ? shelterRes.value : []);
      setAlerts(alertRes.status === 'fulfilled' && Array.isArray(alertRes.value) ? alertRes.value : []);
      setIncidents(incRes.status === 'fulfilled' && Array.isArray(incRes.value) ? incRes.value : []);
      setResources(resRes.status === 'fulfilled' && Array.isArray(resRes.value) ? resRes.value : []);
      setApiStatus({
        sosOk: sosRes.status === 'fulfilled',
        sheltersOk: shelterRes.status === 'fulfilled',
        alertsOk: alertRes.status === 'fulfilled',
        incidentsOk: incRes.status === 'fulfilled',
      });
      setDataLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [refreshKey]);

  // Fetch live weather from Open-Meteo / backend
  useEffect(() => {
    if (!coords || coords.lat == null || coords.lon == null) return;
    const reqId = ++weatherReqIdRef.current;
    setWeatherLoading(true);

    fetchCompleteWeather(coords.lat, coords.lon)
      .then((data) => {
        if (reqId !== weatherReqIdRef.current) return;
        setWeatherData(data);
        setWeatherLoading(false);
      })
      .catch(() => {
        if (reqId !== weatherReqIdRef.current) return;
        setWeatherLoading(false);
      });
  }, [coords?.lat, coords?.lon, refreshKey]);

  // Active alerts & relevant local alert
  const activeAlerts = useMemo(
    () => alerts.filter((a) => a && a.status !== 'resolved' && a.status !== 'Expired'),
    [alerts]
  );

  const primaryAlert = useMemo(() => {
    if (activeAlerts.length === 0) return null;
    const activeCityLower = (city || '').toLowerCase().trim();
    const activeLocLower = (locationName || '').toLowerCase();

    const matched = activeAlerts.filter((a) => {
      const loc = (a.location || a.target || a.area || '').toLowerCase();
      const title = (a.title || '').toLowerCase();
      const msg = (a.message || a.description || '').toLowerCase();
      const isGlobal =
        !loc ||
        loc.includes('national') ||
        loc.includes('all') ||
        loc.includes('campus');
      if (isGlobal) return true;
      if (activeCityLower && (loc.includes(activeCityLower) || title.includes(activeCityLower) || msg.includes(activeCityLower))) {
        return true;
      }
      if (activeLocLower && activeLocLower.split(',')[0] && loc.includes(activeLocLower.split(',')[0].trim())) {
        return true;
      }
      return false;
    });

    const pool = matched.length > 0 ? matched : activeAlerts;
    return (
      pool.find((a) => ['critical', 'danger', 'emergency', 'warning'].includes((a.severity || '').toLowerCase())) ||
      pool[0]
    );
  }, [activeAlerts, city, locationName]);

  // Real computed KPI metrics
  const activeSosCount = useMemo(
    () => sosRequests.filter((s) => s.status !== 'Resolved' && s.status !== 'Cancelled').length,
    [sosRequests]
  );
  const openShelters = useMemo(
    () => shelters.filter((s) => s.status === 'Open' && (Number(s.capacity) || 0) - (Number(s.occupancy) || 0) > 0),
    [shelters]
  );
  const totalOpenBeds = useMemo(
    () => shelters.reduce((acc, s) => acc + Math.max(0, (Number(s.capacity) || 0) - (Number(s.occupancy) || 0)), 0),
    [shelters]
  );
  const verifiedIncidentsCount = useMemo(
    () =>
      incidents.filter(
        (i) => i.verificationStatus === 'Officially Verified' || i.verificationStatus === 'Community Corroborated' || i.status === 'Resolved'
      ).length,
    [incidents]
  );

  const curWeather = weatherData?.current || null;
  const currentTemp = curWeather?.temperature_2m ?? curWeather?.temperature ?? curWeather?.temp ?? null;
  const currentCondition = weatherData?.conditionText || curWeather?.conditionText || curWeather?.weather_code_text || null;
  const feelsLike = curWeather?.apparent_temperature ?? curWeather?.apparentTemperature ?? curWeather?.feelsLike ?? null;

  return (
    <div className="dc-page-shell" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. COMPACT WELCOME HEADER & IMMEDIATE EMERGENCY ACTIONS (Above the Fold on Mobile & Desktop) */}
      <section className="dc-section-header-card" id="dc-home-header">
        <div style={{ flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
              {greetingText}
            </span>
            <button
              type="button"
              onClick={openCitySelector}
              className="dc-header-pill-btn"
              style={{ padding: '3px 9px', fontSize: '0.76rem' }}
              title={t('common.selectLocation', 'Change sector / city')}
            >
              <MapPin size={12} color="#0F2942" />
              <span>{locationName || 'Select Location'}</span>
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  requestGpsLocation();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    requestGpsLocation();
                  }
                }}
                title={t('common.useDeviceLocation', 'Detect live GPS location')}
                style={{ display: 'inline-flex', marginLeft: '2px', cursor: 'pointer' }}
              >
                <RefreshCw size={11} className={isLocating ? 'dc-spin' : ''} />
              </span>
            </button>
          </div>
          <h1 className="dc-section-title" style={{ fontSize: '1.65rem' }}>
            {t('home.heroTitle', 'Disaster Response & Coordination')}
          </h1>
          <p className="dc-section-subtitle-text">
            {t('home.heroSubtitle', 'Live incident alerts, verified shelter capacity, emergency contacts, and relief supply tracking.')}
          </p>
        </div>

        {/* Immediate Critical Actions Row (No scroll required on mobile) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            id="dc-home-sos-btn"
            onClick={onOpenSos}
            className="btn btn-emergency"
            style={{ minHeight: '44px', padding: '0 18px' }}
          >
            <Radio size={17} />
            <span>{t('emergency.broadcastSos', 'Emergency SOS')}</span>
          </button>

          <button
            type="button"
            id="dc-quick-report"
            onClick={onOpenIncident}
            className="btn btn-primary"
            style={{ minHeight: '44px' }}
          >
            <PlusCircle size={16} />
            <span>{t('home.reportHazard', 'Report Incident')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/emergency?tab=directory')}
            className="btn btn-outline"
            style={{ minHeight: '44px' }}
          >
            <PhoneCall size={15} />
            <span>{t('nav.emergencyContacts', 'Emergency Contacts')}</span>
          </button>
        </div>
      </section>

      {/* 2. IMPORTANT EMERGENCY ALERT BANNER (When active alerts exist) */}
      {primaryAlert ? (
        <section
          role="region"
          aria-label="Active Emergency Alert"
          style={{
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            borderLeft: '4px solid #DC2626',
            borderRadius: '12px',
            padding: '16px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ flex: '1 1 300px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
              <span className="badge badge-critical">{primaryAlert.severity || 'ALERT'}</span>
              {primaryAlert.location && (
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#7F1D1D' }}>
                  Sector: {primaryAlert.location}
                </span>
              )}
              <span style={{ fontSize: '0.75rem', color: '#991B1B' }}>
                {primaryAlert.source || 'Backend Alert Registry'}
              </span>
            </div>
            <div style={{ fontSize: '1.02rem', fontWeight: 700, color: '#7F1D1D' }}>
              {primaryAlert.title}
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#991B1B', lineHeight: 1.45 }}>
              {primaryAlert.message || primaryAlert.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate('/emergency?tab=directory')}
            className="btn btn-outline btn-sm"
            style={{ borderColor: '#FCA5A5', color: '#991B1B' }}
          >
            <span>{t('alerts.viewDetails', 'View All Alerts')}</span>
            <ArrowRight size={14} />
          </button>
        </section>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            padding: '10px 16px',
            borderRadius: '10px',
            background: '#F0FDFA',
            border: '1px solid #99F6E4',
            color: '#0F766E',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={17} />
            <span>{t('alerts.noActiveAlerts', 'No active emergency alerts logged for your sector.')}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/safety')}
            className="btn btn-ghost btn-sm"
            style={{ color: '#0F766E', padding: '4px 8px' }}
          >
            <span>{t('nav.safetyGuides', 'Review Safety Guides')}</span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* 3. FOUR COMPACT KPI CARDS (Strictly real API counts) */}
      <section className="dc-kpi-row-4" aria-label="Operational Overview">
        <button
          type="button"
          className="dc-home-kpi-card"
          onClick={() => navigate('/emergency')}
          style={{ borderLeft: '4px solid #DC2626' }}
        >
          <div className="dc-home-kpi-label">
            <span>{t('home.activeSosCard', 'Active Emergency Requests')}</span>
            <Radio size={15} color="#DC2626" />
          </div>
          <div className="dc-home-kpi-value" style={{ color: activeSosCount > 0 ? '#DC2626' : '#0F172A' }}>
            {dataLoading ? '...' : apiStatus.sosOk ? activeSosCount : 'Unavailable'}
          </div>
          <div className="dc-home-kpi-meta">
            {apiStatus.sosOk
              ? `${sosRequests.length} total recorded requests`
              : 'Live SOS backend unavailable'}
          </div>
        </button>

        <button
          type="button"
          id="dc-quick-help"
          className="dc-home-kpi-card"
          onClick={() => navigate('/shelters')}
          style={{ borderLeft: '4px solid #0F766E' }}
        >
          <div className="dc-home-kpi-label">
            <span>{t('home.availableSheltersCard', 'Available Shelters')}</span>
            <Building2 size={15} color="#0F766E" />
          </div>
          <div className="dc-home-kpi-value" style={{ color: '#0F766E' }}>
            {dataLoading ? '...' : apiStatus.sheltersOk ? openShelters.length : 'Unavailable'}
          </div>
          <div className="dc-home-kpi-meta">
            {apiStatus.sheltersOk
              ? `${totalOpenBeds.toLocaleString()} open beds across ${shelters.length} shelters`
              : 'Shelter directory unavailable'}
          </div>
        </button>

        <button
          type="button"
          className="dc-home-kpi-card"
          onClick={() => navigate('/emergency?tab=directory')}
          style={{ borderLeft: '4px solid #B45309' }}
        >
          <div className="dc-home-kpi-label">
            <span>{t('home.activeAlertsCard', 'Active Alerts')}</span>
            <Bell size={15} color="#B45309" />
          </div>
          <div className="dc-home-kpi-value">
            {dataLoading ? '...' : apiStatus.alertsOk ? activeAlerts.length : 'Unavailable'}
          </div>
          <div className="dc-home-kpi-meta">
            {apiStatus.alertsOk
              ? `${alerts.length} advisories in registry`
              : 'Alert feed unavailable'}
          </div>
        </button>

        <button
          type="button"
          className="dc-home-kpi-card"
          onClick={() => navigate('/emergency?tab=incidents')}
          style={{ borderLeft: '4px solid #0F2942' }}
        >
          <div className="dc-home-kpi-label">
            <span>{t('home.recentIncidentsCard', 'Recent Incidents')}</span>
            <AlertTriangle size={15} color="#0F2942" />
          </div>
          <div className="dc-home-kpi-value">
            {dataLoading ? '...' : apiStatus.incidentsOk ? incidents.length : 'Unavailable'}
          </div>
          <div className="dc-home-kpi-meta">
            {apiStatus.incidentsOk
              ? `${verifiedIncidentsCount} verified · ${Math.max(0, incidents.length - verifiedIncidentsCount)} unverified`
              : 'Incident feed unavailable'}
          </div>
        </button>
      </section>

      {/* 4. MAIN TWO-COLUMN CONTENT GRID */}
      <section className="dc-home-main-grid">
        {/* LEFT COLUMN: MAP OVERVIEW + RECENT INCIDENTS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Regional Map Overview */}
          <div className="dc-panel-card dc-map-preview-wrap dc-home-map-card">
            <div className="dc-panel-card-header">
              <div>
                <h2 className="dc-panel-card-title">
                  <MapPin size={16} color="#0F2942" />
                  <span>{t('map.regionalMap', 'Regional Map & Sector Overview')}</span>
                </h2>
                <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                  {coords.lat.toFixed(4)}°N, {coords.lon.toFixed(4)}°E · Showing real backend shelter & incident coordinates
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/map')}
                className="btn btn-outline btn-sm"
              >
                <span>{t('common.openFullMap', 'Full Map')}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="dc-map-preview-leaflet-box" style={{ height: '270px' }}>
              <MapContainer
                center={[coords.lat, coords.lon]}
                zoom={12}
                scrollWheelZoom={false}
                className="dc-clean-map-canvas"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  maxZoom={18}
                />
                <MapRecenter center={[coords.lat, coords.lon]} />

                <Marker position={[coords.lat, coords.lon]} icon={userPinIcon}>
                  <Popup>
                    <strong>Active Location</strong>
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>{locationName}</div>
                  </Popup>
                </Marker>

                {shelters.slice(0, 8).map((s, idx) => {
                  const sLat = Number(s.latitude);
                  const sLon = Number(s.longitude);
                  if (isNaN(sLat) || isNaN(sLon)) return null;
                  return (
                    <Marker key={s._id || `s-${idx}`} position={[sLat, sLon]} icon={shelterPinIcon}>
                      <Popup>
                        <strong>{s.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#475569' }}>{s.address}</div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F766E', marginTop: '4px' }}>
                          Available: {Math.max(0, (s.capacity || 0) - (s.occupancy || 0))} beds
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}

                {incidents.slice(0, 8).map((inc, idx) => {
                  const iLat = Number(inc.latitude ?? inc.location?.coordinates?.[1]);
                  const iLon = Number(inc.longitude ?? inc.location?.coordinates?.[0]);
                  if (isNaN(iLat) || isNaN(iLon)) return null;
                  return (
                    <Marker key={inc._id || `inc-${idx}`} position={[iLat, iLon]} icon={incidentPinIcon}>
                      <Popup>
                        <strong>{inc.title}</strong>
                        <div style={{ fontSize: '0.76rem', color: '#B91C1C', fontWeight: 600 }}>
                          {inc.verificationStatus || inc.status || 'Submitted'} · {inc.severity}
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>
          </div>

          {/* Recent Incidents Feed (Genuine API records with clear verification badge) */}
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">
                <Activity size={16} color="#0F2942" />
                <span>{t('incidents.recentFeed', 'Recent Incident Activity')}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/emergency?tab=incidents')}
                className="btn btn-ghost btn-sm"
              >
                <span>{t('common.viewAll', 'Manage & Report')}</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {dataLoading ? (
                <div style={{ padding: '16px 0', textAlign: 'center', fontSize: '0.85rem', color: '#64748B' }}>
                  {t('common.loading', 'Loading incidents...')}
                </div>
              ) : !apiStatus.incidentsOk ? (
                <div className="dc-honest-notice">
                  Incident service unavailable. You can still submit an SOS or report when back online.
                </div>
              ) : incidents.length === 0 ? (
                <div style={{ padding: '16px 0', textAlign: 'center', fontSize: '0.85rem', color: '#64748B' }}>
                  No incidents currently reported in the backend database.
                </div>
              ) : (
                incidents.slice(0, 4).map((inc) => {
                  const isVerified =
                    inc.verificationStatus === 'Officially Verified' ||
                    inc.verificationStatus === 'Community Corroborated' ||
                    inc.status === 'Resolved';
                  return (
                    <div
                      key={inc._id || inc.incidentId}
                      onClick={() => navigate('/emergency?tab=incidents')}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        background: '#F8FAFC',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '12px',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0F172A', marginBottom: '2px' }}>
                          {inc.title}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                          {typeof inc.location === 'string' ? inc.location : inc.location?.address || 'Sector Logged'} · {inc.type || inc.category || 'Incident'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                        <span className={`badge ${isVerified ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.68rem' }}>
                          {isVerified ? 'Verified' : 'User Submitted'}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#64748B' }}>{inc.severity || 'Moderate'}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: NEARBY SHELTERS & RESOURCES + WEATHER SNAPSHOT + RELIEF LEDGER */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Nearby Shelters & Resources */}
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">
                <Building2 size={16} color="#0F766E" />
                <span>{t('shelters.nearbyResources', 'Shelters & Essential Services')}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/shelters')}
                className="btn btn-ghost btn-sm"
              >
                <span>{t('common.browseAll', 'Directory')}</span>
                <ArrowRight size={13} />
              </button>
            </div>

            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {dataLoading ? (
                <div style={{ padding: '14px 0', textAlign: 'center', fontSize: '0.85rem', color: '#64748B' }}>
                  {t('common.loading', 'Loading shelters...')}
                </div>
              ) : shelters.length === 0 ? (
                <div style={{ padding: '12px 0', fontSize: '0.84rem', color: '#64748B' }}>
                  No shelter records currently available from server.
                </div>
              ) : (
                shelters.slice(0, 3).map((s) => {
                  const openBeds = Math.max(0, (Number(s.capacity) || 0) - (Number(s.occupancy) || 0));
                  const lat = Number(s.latitude) || 28.6139;
                  const lon = Number(s.longitude) || 77.2090;
                  return (
                    <div
                      key={s._id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        background: '#F8FAFC',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0F172A' }}>{s.name}</div>
                        <div style={{ fontSize: '0.76rem', color: '#64748B' }}>{s.address}</div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: openBeds > 0 ? '#0F766E' : '#B91C1C', marginTop: '3px' }}>
                          {openBeds > 0 ? `${openBeds} beds open` : 'Full'} · Status: {s.status || 'Open'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        {s.phone && (
                          <a href={`tel:${s.phone}`} className="btn btn-outline btn-sm" title={`Call ${s.name}`}>
                            <PhoneCall size={13} />
                          </a>
                        )}
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                          title="Directions"
                        >
                          <Navigation size={13} />
                        </a>
                      </div>
                    </div>
                  );
                })
              )}

              {resources.length > 0 && (
                <div style={{ marginTop: '4px', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '8px' }}>
                    Essential Facilities ({resources.length})
                  </div>
                  {resources.slice(0, 2).map((res) => (
                    <div
                      key={res._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.82rem',
                        padding: '6px 0',
                      }}
                    >
                      <span style={{ color: '#0F172A', fontWeight: 500 }}>
                        {res.name} <span style={{ color: '#64748B' }}>({res.type})</span>
                      </span>
                      {res.phone && (
                        <a href={`tel:${res.phone}`} style={{ color: '#0F2942', fontWeight: 600 }}>
                          {res.phone}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Local Weather Telemetry Snapshot */}
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">
                <CloudRain size={16} color="#0284C7" />
                <span>{t('weather.currentConditions', 'Local Weather Conditions')}</span>
              </h2>
              <button
                type="button"
                onClick={() => navigate('/weather')}
                className="btn btn-ghost btn-sm"
              >
                <span>{t('home.viewWeather', 'Forecast')}</span>
                <ArrowRight size={13} />
              </button>
            </div>
            <div className="dc-panel-card-body">
              {weatherLoading ? (
                <div style={{ fontSize: '0.85rem', color: '#64748B' }}>Loading weather telemetry...</div>
              ) : currentTemp != null ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '2.1rem', fontWeight: 700, color: '#0F172A', lineHeight: 1 }}>
                      {Math.round(currentTemp)}°C
                    </div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155', marginTop: '4px' }}>
                      {translateWeatherConditionText(currentCondition || 'Clear', t)}
                    </div>
                    {feelsLike != null && (
                      <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                        {t('weather.feelsLike', 'Feels like')} {Math.round(feelsLike)}°C · Source: Open-Meteo
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/weather')}
                    className="btn btn-outline btn-sm"
                  >
                    <span>7-Day & AQI</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              ) : (
                <div style={{ fontSize: '0.84rem', color: '#64748B' }}>
                  Live weather telemetry unavailable. Select a sector or view Weather Forecast.
                </div>
              )}
            </div>
          </div>

          {/* Relief Transparency Shortcut */}
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0F172A' }}>
                  {t('nav.transparencyLedger', 'Relief Transparency & Audit Ledger')}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                  Inspect in-kind donations, supply journeys, and prototype SHA-256 verification receipts.
                </div>
              </div>
              <button
                type="button"
                id="dc-quick-transparency"
                onClick={() => navigate('/transparency')}
                className="btn btn-outline btn-sm"
                style={{ flexShrink: 0 }}
              >
                <span>Open</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
