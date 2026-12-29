import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Radio,
  AlertTriangle,
  PhoneCall,
  ClipboardList,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Bell,
  Clock,
  Info,
  RefreshCw,
} from 'lucide-react';
import {
  fetchSosRequests,
  createSosRequest,
  fetchIncidents,
  fetchAlerts,
} from '../services/api';
import { EMERGENCY_HOTLINES } from '../services/offlineEmergencyService';
import offlineSyncService from '../services/offlineSyncService';
import { useAuth } from '../context/AuthContext';
import { useDCLocation } from '../context/LocationContext';
import { useTranslation } from '../i18n/i18n';
import IncidentModal from '../components/IncidentModal';
import IncidentDetailModal from '../components/IncidentDetailModal';

/**
 * Unified Emergency Help Section:
 * Consolidates SOS submission, Incident reporting & feed, Emergency contacts & alerts,
 * and Personal submitted request tracking in a single accessible tabbed workflow.
 */
export default function EmergencyHelpPage({ initialTab = 'sos' }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { coords: activeCoords, locationName } = useDCLocation();

  const urlTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState(urlTab || initialTab || 'sos');

  useEffect(() => {
    const paramTab = new URLSearchParams(location.search).get('tab');
    if (paramTab && ['sos', 'incidents', 'directory', 'my-reports'].includes(paramTab)) {
      setActiveTab(paramTab);
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [location.search, initialTab]);

  // SOS Form State
  const [sosForm, setSosForm] = useState({
    name: user?.name || '',
    emergencyType: 'Medical Emergency',
    severity: 'Critical',
    peopleAffected: 1,
    location: locationName || '',
    latitude: activeCoords?.lat ?? null,
    longitude: activeCoords?.lon ?? null,
    contact: '',
    description: '',
  });
  const [gpsStatus, setGpsStatus] = useState('idle');
  const [sosSubmitting, setSosSubmitting] = useState(false);
  const [sosReceipt, setSosReceipt] = useState(null);
  const [sosError, setSosError] = useState('');
  const sosSubmitLockRef = useRef(false);
  const draftClientIdRef = useRef(`SOS-FORM-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`);

  // Shared Operational Lists
  const [sosList, setSosList] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [usingCachedFeed, setUsingCachedFeed] = useState(false);

  const formatTimestamp = (val) => {
    if (!val) return null;
    const d = new Date(val);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  // Incidents filter & modals
  const [incidentFilter, setIncidentFilter] = useState('ALL');
  const [isIncidentModalOpen, setIsIncidentModalOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);

  useEffect(() => {
    setSosForm((prev) => ({
      ...prev,
      name: prev.name || user?.name || '',
      location: prev.location || locationName || '',
      latitude: activeCoords?.lat ?? prev.latitude,
      longitude: activeCoords?.lon ?? prev.longitude,
    }));
  }, [user, locationName, activeCoords]);

  const loadEmergencyData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [sosRes, incRes, altRes] = await Promise.allSettled([
        fetchSosRequests(),
        fetchIncidents(),
        fetchAlerts(),
      ]);
      const sArr = sosRes.status === 'fulfilled' && Array.isArray(sosRes.value) ? sosRes.value : [];
      const iArr = incRes.status === 'fulfilled' && Array.isArray(incRes.value) ? incRes.value : [];
      const aArr = altRes.status === 'fulfilled' && Array.isArray(altRes.value) ? altRes.value : [];
      setSosList(sArr);
      setIncidents(iArr);
      setAlerts(aArr);
      setUsingCachedFeed(Boolean(sArr._isCached || iArr._isCached || aArr._isCached));
      if (sosRes.status === 'rejected' && incRes.status === 'rejected') {
        setLoadError('Unable to reach backend server right now. Direct emergency hotlines below remain available.');
      }
    } catch (e) {
      setLoadError('Unable to load emergency feeds.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmergencyData();
  }, []);

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unavailable');
      return;
    }
    setGpsStatus('acquiring');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setSosForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lon,
          location: prev.location || `GPS ${lat}, ${lon}`,
        }));
        setGpsStatus('locked');
      },
      () => {
        setGpsStatus('unavailable');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleSosSubmit = async (e) => {
    e.preventDefault();
    if (sosSubmitLockRef.current || sosSubmitting) return;
    setSosError('');
    setSosReceipt(null);

    if (!sosForm.name.trim() || !sosForm.location.trim() || !sosForm.contact.trim() || !sosForm.description.trim()) {
      setSosError('Please complete your name, location, contact number, and brief emergency description.');
      return;
    }

    const reqId = draftClientIdRef.current;
    const payload = {
      requestId: reqId,
      clientRequestId: reqId,
      name: sosForm.name.trim(),
      emergencyType: sosForm.emergencyType,
      severity: sosForm.severity,
      peopleAffected: Number(sosForm.peopleAffected) || 1,
      location: sosForm.location.trim(),
      latitude: sosForm.latitude,
      longitude: sosForm.longitude,
      contact: sosForm.contact.trim(),
      description: sosForm.description.trim(),
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const queued = offlineSyncService.enqueueEmergency('sos', payload);
      setSosReceipt({
        offline: true,
        state: 'QUEUED_OFFLINE',
        queueId: queued?.queueId,
        message: 'Saved locally in offline device queue — NOT yet received by DisasterChain servers. Manual confirmation will be required when reconnected. Dial 112 immediately if telephone service is available.',
      });
      return;
    }

    sosSubmitLockRef.current = true;
    setSosSubmitting(true);
    try {
      const res = await createSosRequest(payload);
      const record = res.data || res;
      setSosReceipt({
        offline: false,
        state: 'CONFIRMED_BACKEND',
        deduplicated: Boolean(res.deduplicated),
        requestId: record.requestId || record._id || reqId,
        status: record.status || 'Pending',
        submittedAt: record.createdAt || new Date().toISOString(),
      });
      draftClientIdRef.current = `SOS-FORM-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      setSosForm((prev) => ({ ...prev, description: '' }));
      loadEmergencyData();
    } catch (err) {
      if (!err.response) {
        const queued = offlineSyncService.enqueueEmergency('sos', payload);
        setSosReceipt({
          offline: true,
          state: 'QUEUED_OFFLINE',
          queueId: queued?.queueId,
          message: 'Backend server unreachable — request saved locally in your offline emergency queue so it is not lost. Dial 112 directly if you have voice service.',
        });
      } else {
        const msg = err.response?.data?.message || err.message || 'Server submission failed.';
        setSosError(`${msg} Please dial 112 directly for urgent emergency response.`);
      }
    } finally {
      setSosSubmitting(false);
      sosSubmitLockRef.current = false;
    }
  };

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const vStatus = inc.verificationStatus || inc.status || '';
      const isVerified =
        vStatus === 'Officially Verified' || vStatus === 'Community Corroborated' || inc.status === 'Resolved';
      if (incidentFilter === 'VERIFIED') return isVerified;
      if (incidentFilter === 'CRITICAL') {
        const s = (inc.severity || '').toLowerCase();
        return s === 'critical' || s === 'high';
      }
      if (incidentFilter === 'PENDING') return !isVerified;
      return true;
    });
  }, [incidents, incidentFilter]);

  const mySosRequests = useMemo(() => {
    if (!user) return [];
    const uid = user._id?.toString();
    const uname = user.name?.toLowerCase().trim();
    return sosList.filter(
      (s) =>
        (uid && (s.reportedBy === uid || s.reportedBy?._id?.toString() === uid)) ||
        (uname && s.name?.toLowerCase().trim() === uname)
    );
  }, [sosList, user]);

  const myIncidents = useMemo(() => {
    if (!user) return [];
    const uid = user._id?.toString();
    const uname = user.name?.toLowerCase().trim();
    return incidents.filter(
      (i) =>
        (uid && (i.reportedBy === uid || i.reportedBy?._id?.toString() === uid)) ||
        (uname && i.reporterName?.toLowerCase().trim() === uname)
    );
  }, [incidents, user]);

  return (
    <div className="dc-page-shell" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Card */}
      <div className="dc-section-header-card">
        <div>
          <h1 className="dc-section-title">{t('nav.emergencyHelp', 'Emergency Help Center')}</h1>
          <p className="dc-section-subtitle-text">
            Submit an SOS request, report hazards, contact emergency services, and track your active submissions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <a href="tel:112" className="btn btn-emergency btn-sm">
            <PhoneCall size={14} />
            <span>Call 112 (Emergency)</span>
          </a>
          <button
            type="button"
            onClick={() => setIsIncidentModalOpen(true)}
            className="btn btn-primary btn-sm"
          >
            <PlusCircle size={14} />
            <span>{t('incidents.reportIncident', 'Report Hazard')}</span>
          </button>
        </div>
      </div>

      {usingCachedFeed && (
        <div className="dc-honest-notice" role="status" style={{ background: '#FFFBEB', borderColor: '#FDE68A', color: '#92400E' }}>
          <Info size={16} style={{ flexShrink: 0 }} />
          <span>Displaying cached offline emergency data. Live records will refresh when connectivity returns.</span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="dc-tabs-bar" role="tablist" aria-label="Emergency Help Sections">
        {[
          { id: 'sos', label: t('emergency.submitSosTab', 'Submit SOS Request'), icon: Radio },
          { id: 'incidents', label: `${t('nav.incidents', 'Incidents')} (${incidents.length})`, icon: AlertTriangle },
          { id: 'directory', label: `${t('nav.emergencyContacts', 'Contacts & Alerts')} (${alerts.length})`, icon: PhoneCall },
          { id: 'my-reports', label: t('nav.myReports', 'My Requests'), icon: ClipboardList },
        ].map((tab) => {
          const IconComp = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`dc-tab-pill ${active ? 'active' : ''}`}
            >
              <IconComp size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SUBMIT SOS REQUEST */}
      {activeTab === 'sos' && (
        <div className="dc-home-main-grid">
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">
                <Radio size={17} color="#DC2626" />
                <span>{t('emergency.sosFormTitle', 'Emergency SOS Dispatch Form')}</span>
              </h2>
            </div>
            <div className="dc-panel-card-body">
              <div className="dc-honest-notice" style={{ marginBottom: '16px', background: '#FEF2F2', borderColor: '#FECACA', color: '#7F1D1D' }}>
                <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  Submissions enter the DisasterChain coordinator dispatch queue. DisasterChain does <strong>not</strong> directly connect to government dispatch networks — for immediate police, ambulance, or fire dispatch, call <strong>112</strong> directly.
                </span>
              </div>

              {sosReceipt && (
                <div
                  role="status"
                  style={{
                    padding: '14px 16px',
                    borderRadius: '8px',
                    marginBottom: '16px',
                    background: sosReceipt.offline ? '#FFFBEB' : '#F0FDF4',
                    border: `1px solid ${sosReceipt.offline ? '#FDE68A' : '#BBF7D0'}`,
                    color: sosReceipt.offline ? '#92400E' : '#166534',
                  }}
                >
                  {sosReceipt.offline ? (
                    <div>
                      <strong>Saved to Offline Queue ({sosReceipt.queueId})</strong>
                      <p style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>{sosReceipt.message}</p>
                    </div>
                  ) : (
                    <div>
                      <strong>Accepted by DisasterChain Server — Reference: {sosReceipt.requestId}</strong>
                      <p style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                        Backend Status: {sosReceipt.status}
                        {sosReceipt.submittedAt ? ` · Logged ${formatTimestamp(sosReceipt.submittedAt)}` : ''}. Keep your phone available and dial 112 immediately for life-saving dispatch.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {sosError && (
                <div
                  role="alert"
                  style={{
                    padding: '12px 14px',
                    borderRadius: '8px',
                    marginBottom: '16px',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B91C1C',
                    fontSize: '0.85rem',
                  }}
                >
                  {sosError}
                </div>
              )}

              <form onSubmit={handleSosSubmit}>
                <div className="grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="sos-name">Your Name *</label>
                    <input
                      id="sos-name"
                      type="text"
                      required
                      className="form-input"
                      value={sosForm.name}
                      onChange={(e) => setSosForm({ ...sosForm, name: e.target.value })}
                      placeholder="Full name"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="sos-contact">Phone / Contact Number *</label>
                    <input
                      id="sos-contact"
                      type="tel"
                      required
                      className="form-input"
                      value={sosForm.contact}
                      onChange={(e) => setSosForm({ ...sosForm, contact: e.target.value })}
                      placeholder="+91 98XXXXXXXX"
                    />
                  </div>
                </div>

                <div className="grid-cols-3">
                  <div className="form-group">
                    <label className="form-label" htmlFor="sos-type">Emergency Type *</label>
                    <select
                      id="sos-type"
                      className="form-select"
                      value={sosForm.emergencyType}
                      onChange={(e) => setSosForm({ ...sosForm, emergencyType: e.target.value })}
                    >
                      <option value="Medical Emergency">Medical Emergency</option>
                      <option value="Flood">Flood / Trapped in Water</option>
                      <option value="Fire">Fire / Smoke</option>
                      <option value="Building Damage">Structural Collapse / Trapped</option>
                      <option value="Other">Other Emergency</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="sos-severity">Severity *</label>
                    <select
                      id="sos-severity"
                      className="form-select"
                      value={sosForm.severity}
                      onChange={(e) => setSosForm({ ...sosForm, severity: e.target.value })}
                    >
                      <option value="Critical">Critical (Life-Threatening)</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="sos-people">People Affected</label>
                    <input
                      id="sos-people"
                      type="number"
                      min={1}
                      max={500}
                      className="form-input"
                      value={sosForm.peopleAffected}
                      onChange={(e) => setSosForm({ ...sosForm, peopleAffected: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" htmlFor="sos-location" style={{ margin: 0 }}>Exact Location / Landmark *</label>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      className="btn btn-outline btn-sm"
                      style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                    >
                      <MapPin size={13} />
                      <span>
                        {gpsStatus === 'acquiring'
                          ? 'Locating...'
                          : gpsStatus === 'locked'
                          ? 'GPS Locked'
                          : gpsStatus === 'unavailable'
                          ? 'GPS Unavailable'
                          : 'Detect GPS'}
                      </span>
                    </button>
                  </div>
                  <input
                    id="sos-location"
                    type="text"
                    required
                    className="form-input"
                    value={sosForm.location}
                    onChange={(e) => setSosForm({ ...sosForm, location: e.target.value })}
                    placeholder="Building, street address, or floor number"
                  />
                  {sosForm.latitude != null && sosForm.longitude != null && (
                    <div style={{ fontSize: '0.74rem', color: '#64748B', marginTop: '4px' }}>
                      Attached Coordinates: {Number(sosForm.latitude).toFixed(4)}, {Number(sosForm.longitude).toFixed(4)}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="sos-desc">Situation Details *</label>
                  <textarea
                    id="sos-desc"
                    required
                    rows={3}
                    className="form-textarea"
                    value={sosForm.description}
                    onChange={(e) => setSosForm({ ...sosForm, description: e.target.value })}
                    placeholder="Describe injuries, access obstacles, or needed supplies..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={sosSubmitting}
                  className="btn btn-emergency"
                  style={{ width: '100%', minHeight: '46px' }}
                >
                  <Radio size={16} />
                  <span>{sosSubmitting ? 'Submitting Request...' : 'Submit SOS Request'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right Column: Live Recent SOS Queue + Direct Helplines */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="dc-panel-card">
              <div className="dc-panel-card-header">
                <h3 className="dc-panel-card-title">
                  <PhoneCall size={16} color="#DC2626" />
                  <span>Direct National Helplines</span>
                </h3>
              </div>
              <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {EMERGENCY_HOTLINES.slice(0, 5).map((h) => (
                  <a
                    key={h.id}
                    href={`tel:${h.number}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      background: '#F8FAFC',
                      textDecoration: 'none',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#0F172A' }}>{h.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{h.service}</div>
                    </div>
                    <span className="badge badge-critical" style={{ fontSize: '0.82rem' }}>{h.number}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="dc-panel-card">
              <div className="dc-panel-card-header">
                <h3 className="dc-panel-card-title">
                  <Clock size={16} color="#0F2942" />
                  <span>Recent Dispatch Queue ({sosList.length})</span>
                </h3>
                <button type="button" onClick={loadEmergencyData} className="btn btn-ghost btn-sm" aria-label="Refresh">
                  <RefreshCw size={14} />
                </button>
              </div>
              <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {loading ? (
                  <div style={{ fontSize: '0.84rem', color: '#64748B' }}>Loading active requests...</div>
                ) : sosList.length === 0 ? (
                  <div style={{ fontSize: '0.84rem', color: '#64748B' }}>No SOS requests recorded.</div>
                ) : (
                  sosList.slice(0, 5).map((s) => (
                    <div
                      key={s._id || s.requestId}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        background: '#FFFFFF',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0F172A' }}>
                          {s.emergencyType} · {s.requestId}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                          {s.location}
                          {formatTimestamp(s.updatedAt || s.createdAt) ? ` · ${formatTimestamp(s.updatedAt || s.createdAt)}` : ''}
                        </div>
                      </div>
                      <span className={`badge ${s.status === 'Resolved' ? 'badge-success' : 'badge-warning'}`}>
                        {s.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INCIDENTS & FIELD REPORTS (Genuine Backend Data Only) */}
      {activeTab === 'incidents' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[
                  { id: 'ALL', label: `All (${incidents.length})` },
                  { id: 'VERIFIED', label: 'Verified Only' },
                  { id: 'CRITICAL', label: 'Critical / High' },
                  { id: 'PENDING', label: 'Unverified / Community' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setIncidentFilter(f.id)}
                    className={`btn btn-sm ${incidentFilter === f.id ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setIsIncidentModalOpen(true)} className="btn btn-primary btn-sm">
                <PlusCircle size={14} />
                <span>Submit New Report</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="dc-panel-card">
              <div className="dc-panel-card-body" style={{ textAlign: 'center', padding: '36px', color: '#64748B' }}>
                Loading incident reports from server...
              </div>
            </div>
          ) : loadError ? (
            <div className="dc-honest-notice">{loadError}</div>
          ) : filteredIncidents.length === 0 ? (
            <div className="dc-panel-card">
              <div className="dc-panel-card-body" style={{ textAlign: 'center', padding: '36px' }}>
                <ShieldCheck size={28} color="#0F766E" style={{ marginBottom: '8px' }} />
                <div style={{ fontWeight: 700, color: '#0F172A' }}>No incidents match this filter</div>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '4px' }}>
                  All records shown here come directly from the DisasterChain database without sample filler data.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid-cols-2">
              {filteredIncidents.map((inc) => {
                const vStatus = inc.verificationStatus || inc.status || 'Submitted';
                const isVerified =
                  vStatus === 'Officially Verified' || vStatus === 'Community Corroborated' || inc.status === 'Resolved';
                return (
                  <div
                    key={inc._id || inc.incidentId}
                    className="dc-panel-card"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedIncident(inc)}
                  >
                    <div className="dc-panel-card-body">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                        <span className={`badge ${isVerified ? 'badge-success' : 'badge-warning'}`}>
                          {isVerified ? vStatus : 'Community Report (Unverified)'}
                        </span>
                        <span className={`badge ${inc.severity?.toLowerCase() === 'critical' ? 'badge-critical' : 'badge-info'}`}>
                          {inc.severity || 'Moderate'}
                        </span>
                      </div>
                      <h3 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
                        {inc.title}
                      </h3>
                      <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: '#475569', lineHeight: 1.45 }}>
                        {inc.description}
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: '#64748B', borderTop: '1px solid #E2E8F0', paddingTop: '8px', gap: '8px', flexWrap: 'wrap' }}>
                        <span>
                          {typeof inc.location === 'string' ? inc.location : inc.location?.address || 'Sector'}
                          {formatTimestamp(inc.updatedAt || inc.createdAt) ? ` · ${formatTimestamp(inc.updatedAt || inc.createdAt)}` : ''}
                        </span>
                        <span style={{ color: '#0F2942', fontWeight: 600 }}>Inspect & Corroborate →</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EMERGENCY DIRECTORY & ACTIVE ALERTS */}
      {activeTab === 'directory' && (
        <div className="dc-home-main-grid">
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">
                <Bell size={16} color="#B45309" />
                <span>Active Official Advisories & Alerts ({alerts.length})</span>
              </h2>
              <button type="button" onClick={loadEmergencyData} className="btn btn-ghost btn-sm">
                <RefreshCw size={14} />
              </button>
            </div>
            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {loading ? (
                <div style={{ fontSize: '0.85rem', color: '#64748B' }}>Loading emergency advisories...</div>
              ) : alerts.length === 0 ? (
                <div className="dc-honest-notice">
                  <ShieldCheck size={16} color="#0F766E" style={{ flexShrink: 0 }} />
                  <span>No active emergency bulletins recorded on the server at this time.</span>
                </div>
              ) : (
                alerts.map((a) => (
                  <div
                    key={a._id}
                    style={{
                      padding: '14px',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      borderLeft: `4px solid ${['critical', 'danger', 'emergency'].includes((a.severity || '').toLowerCase()) ? '#DC2626' : '#B45309'}`,
                      background: '#F8FAFC',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                      <strong style={{ fontSize: '0.94rem', color: '#0F172A' }}>{a.title}</strong>
                      <span className="badge badge-warning">{a.severity || 'Advisory'}</span>
                    </div>
                    <p style={{ margin: '0 0 8px', fontSize: '0.84rem', color: '#475569', lineHeight: 1.45 }}>
                      {a.message || a.description}
                    </p>
                    <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                      Sector: {a.location || 'Regional'} · Source: {a.source || 'Administrator Advisory'}
                      {formatTimestamp(a.updatedAt || a.createdAt) ? ` · Updated ${formatTimestamp(a.updatedAt || a.createdAt)}` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">
                <PhoneCall size={16} color="#DC2626" />
                <span>National Emergency Contact Numbers</span>
              </h2>
            </div>
            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {EMERGENCY_HOTLINES.map((h) => (
                <a
                  key={h.id}
                  href={`tel:${h.number}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    background: '#F8FAFC',
                    textDecoration: 'none',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>{h.name}</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>{h.service} · {h.hours}</div>
                  </div>
                  <span className="btn btn-emergency btn-sm">{h.number}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MY SUBMITTED REQUESTS */}
      {activeTab === 'my-reports' && (
        <div className="dc-panel-card">
          <div className="dc-panel-card-header">
            <h2 className="dc-panel-card-title">
              <ClipboardList size={16} color="#0F2942" />
              <span>My Submitted SOS & Hazard Reports</span>
            </h2>
          </div>
          <div className="dc-panel-card-body">
            {!isAuthenticated ? (
              <div style={{ textAlign: 'center', padding: '28px 16px' }}>
                <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '14px' }}>
                  Sign in to view SOS requests and hazard tickets linked to your account.
                </p>
                <Link to="/login" className="btn btn-primary btn-sm">
                  Sign In to Track Requests
                </Link>
              </div>
            ) : (
              <div className="grid-cols-2">
                <div>
                  <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0F172A', marginBottom: '10px' }}>
                    My SOS Requests ({mySosRequests.length})
                  </h3>
                  {mySosRequests.length === 0 ? (
                    <div className="dc-honest-notice">No SOS requests linked to your account.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {mySosRequests.map((s) => (
                        <div key={s._id} style={{ padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <strong style={{ fontSize: '0.86rem', color: '#0F172A' }}>{s.requestId} · {s.emergencyType}</strong>
                            <span className="badge badge-warning">{s.status}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#475569' }}>{s.location}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0F172A', marginBottom: '10px' }}>
                    My Incident Reports ({myIncidents.length})
                  </h3>
                  {myIncidents.length === 0 ? (
                    <div className="dc-honest-notice">No hazard reports linked to your account.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {myIncidents.map((inc) => (
                        <div
                          key={inc._id}
                          style={{ padding: '12px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F8FAFC', cursor: 'pointer' }}
                          onClick={() => setSelectedIncident(inc)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <strong style={{ fontSize: '0.86rem', color: '#0F172A' }}>{inc.incidentId || inc.title}</strong>
                            <span className="badge badge-info">{inc.verificationStatus || inc.status}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#475569' }}>{inc.title}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Incident Creation & Inspection Modals */}
      <IncidentModal
        isOpen={isIncidentModalOpen}
        onClose={() => setIsIncidentModalOpen(false)}
        onIncidentSubmitted={() => loadEmergencyData()}
      />

      {selectedIncident && (
        <IncidentDetailModal
          isOpen={Boolean(selectedIncident)}
          incident={selectedIncident}
          onClose={() => setSelectedIncident(null)}
          onStatusUpdated={() => loadEmergencyData()}
        />
      )}
    </div>
  );
}
