import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Plus,
  Clock,
  MapPin,
  CheckCircle2,
  ChevronRight,
  X,
  Camera,
  Send,
  Loader2,
} from 'lucide-react';
import { fetchIncidents, createIncident, checkIncidentDuplicates } from '../services/api';
import IncidentDetailModal from '../components/IncidentDetailModal';
import { useTranslation } from '../i18n/i18n';
import { useDCLocation } from '../context/LocationContext';
import offlineSyncService from '../services/offlineSyncService';

function formatIncidentDistance(inc, userCoords) {
  if (typeof inc.distance === 'number' && Number.isFinite(inc.distance)) {
    return `${inc.distance.toFixed(1)} km away`;
  }
  const iLat = Number(inc.latitude ?? inc.location?.coordinates?.[1]);
  const iLon = Number(inc.longitude ?? inc.location?.coordinates?.[0]);
  if (
    userCoords?.lat != null &&
    userCoords?.lon != null &&
    Number.isFinite(iLat) &&
    Number.isFinite(iLon) &&
    (inc.latitude != null || inc.location?.coordinates?.[1] != null)
  ) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(iLat - userCoords.lat);
    const dLon = toRad(iLon - userCoords.lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(userCoords.lat)) * Math.cos(toRad(iLat)) * Math.sin(dLon / 2) ** 2;
    const km = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return `${km.toFixed(1)} km away`;
  }
  return null;
}

export default function ModernIncidentsPage({ onOpenIncident: externalOpenIncident }) {
  const { t } = useTranslation();
  const { coords: activeCoords, locationName: activeLocationName } = useDCLocation();
  const [incidents, setIncidents] = useState([]);
  const [loadingIncidents, setLoadingIncidents] = useState(true);
  const [incidentsError, setIncidentsError] = useState('');

  const [selectedIncident, setSelectedIncident] = useState(null);
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'VERIFIED' | 'CRITICAL'
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitQueuedOffline, setSubmitQueuedOffline] = useState(false);
  const [reportError, setReportError] = useState('');

  // Duplicate warning state
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [proceedAsSeparate, setProceedAsSeparate] = useState(false);

  // Report Form State (Photo, Location, Category, Description, Submit)
  const [reportForm, setReportForm] = useState({
    photoUrl: '',
    location: activeLocationName || '',
    category: 'Flooding',
    description: '',
  });

  // Load backend incidents honestly without hardcoded fake incidents or fake distances
  const loadIncidents = async () => {
    setLoadingIncidents(true);
    setIncidentsError('');
    try {
      const data = await fetchIncidents();
      if (Array.isArray(data)) {
        const formatted = data.map((d, i) => ({
          ...d,
          id: d._id || d.incidentId || `backend-${i}`,
          _id: d._id,
          incidentId: d.incidentId || `INC-${3000 + i}`,
          category: d.category || d.type || 'Disruption',
          type: d.type || d.category || 'Disruption',
          title: d.title || `${d.category || d.type || 'Incident'} Reported`,
          severity: d.severity ? d.severity.charAt(0).toUpperCase() + d.severity.slice(1) : 'Moderate',
          distance: formatIncidentDistance(d, activeCoords),
          time: d.createdAt ? new Date(d.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
          verified: d.verificationStatus === 'Officially Verified' || d.verificationStatus === 'Community Corroborated' || d.status === 'Resolved',
          verificationStatus: d.verificationStatus || (d.status === 'Pending' ? 'Received' : d.status),
          trustScore: d.trustScore ?? 50,
          trustLevel: d.trustLevel || 'Moderate confidence',
          witnessStats: d.witnessStats || { confirmedCount: 0, disputedCount: 0 },
          description: d.description || 'Citizen reported field incident under verification.',
          location: typeof d.location === 'string' ? d.location : (d.location?.address || 'Location Unspecified'),
          reportsCount: d.upvotes || d.witnessStats?.confirmedCount || 1,
        }));
        setIncidents(formatted);
      }
    } catch (err) {
      console.error('ModernIncidents load error:', err);
      setIncidentsError('Unable to reach backend incidents feed right now.');
    } finally {
      setLoadingIncidents(false);
    }
  };

  useEffect(() => {
    loadIncidents();
  }, [activeCoords?.lat, activeCoords?.lon]);

  useEffect(() => {
    if (!isReportModalOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsReportModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isReportModalOpen]);

  const handleOpenReport = () => {
    setDuplicateWarning(null);
    setProceedAsSeparate(false);
    setReportError('');
    setSubmitQueuedOffline(false);
    setReportForm((prev) => ({
      ...prev,
      location: prev.location || activeLocationName || '',
    }));
    setIsReportModalOpen(true);
  };

  const executeIncidentCreation = async () => {
    setSubmitting(true);
    setReportError('');
    const locText = (reportForm.location || activeLocationName || '').trim();
    if (!locText || reportForm.description.trim().length < 5) {
      setReportError('Please enter a location and a description of at least 5 characters.');
      setSubmitting(false);
      return;
    }

    const payload = {
      title: `${reportForm.category} reported at ${locText}`.slice(0, 140),
      type: reportForm.category,
      category: reportForm.category,
      description: reportForm.description.trim(),
      location: locText,
      latitude: activeCoords?.lat ?? null,
      longitude: activeCoords?.lon ?? null,
      severity: reportForm.category === 'Medical emergency' ? 'Critical' : 'Medium',
      imageUrl: reportForm.photoUrl || '',
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const queued = offlineSyncService.enqueueEmergency('incident', payload);
      setSubmitQueuedOffline(true);
      setSubmitSuccess(true);
      setSubmitting(false);
      setTimeout(() => {
        setSubmitSuccess(false);
        setSubmitQueuedOffline(false);
        setIsReportModalOpen(false);
        setReportForm({ photoUrl: '', location: activeLocationName || '', category: 'Flooding', description: '' });
        setDuplicateWarning(null);
        setProceedAsSeparate(false);
      }, 1500);
      return queued;
    }

    try {
      await createIncident(payload);
      setSubmitQueuedOffline(false);
      setSubmitSuccess(true);
      await loadIncidents();
      setTimeout(() => {
        setSubmitSuccess(false);
        setIsReportModalOpen(false);
        setReportForm({
          photoUrl: '',
          location: activeLocationName || '',
          category: 'Flooding',
          description: '',
        });
        setDuplicateWarning(null);
        setProceedAsSeparate(false);
      }, 1400);
    } catch (err) {
      if (!err.response) {
        offlineSyncService.enqueueEmergency('incident', payload);
        setSubmitQueuedOffline(true);
        setSubmitSuccess(true);
        setTimeout(() => {
          setSubmitSuccess(false);
          setSubmitQueuedOffline(false);
          setIsReportModalOpen(false);
          setDuplicateWarning(null);
          setProceedAsSeparate(false);
        }, 1500);
      } else {
        setReportError(err.response?.data?.message || err.message || 'Failed to submit incident report.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!reportForm.description.trim()) return;

    // Pre-submission duplicate check if not already acknowledged
    if (!duplicateWarning && !proceedAsSeparate) {
      setCheckingDuplicates(true);
      try {
        const dupResult = await checkIncidentDuplicates({
          title: `${reportForm.category} reported at ${reportForm.location}`,
          category: reportForm.category,
          description: reportForm.description,
          location: reportForm.location,
          mediaUrl: reportForm.photoUrl,
        });

        const dupList = dupResult?.duplicates || dupResult?.candidates || [];
        if (dupResult?.hasDuplicates && dupList.length > 0) {
          setDuplicateWarning({
            ...dupResult,
            duplicates: dupList,
          });
          setCheckingDuplicates(false);
          return;
        }
      } catch (e) {
        // Continue if duplicate check unavailable
      } finally {
        setCheckingDuplicates(false);
      }
    }

    await executeIncidentCreation();
  };

  const filteredIncidents = useMemo(() => {
    if (filter === 'VERIFIED') return incidents.filter((i) => i.verified);
    if (filter === 'CRITICAL') {
      return incidents.filter(
        (i) => i.severity.toLowerCase() === 'critical' || i.severity.toLowerCase() === 'high'
      );
    }
    return incidents;
  }, [incidents, filter]);

  return (
    <motion.div
      className="dc-incidents-container"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="dc-incidents-content">
        {/* Header with Prominent Primary Action */}
        <div className="dc-incidents-header">
          <div>
            <span className="dc-section-subtitle">{t('incidents.communityReports', 'COMMUNITY & FIELD REPORTS')}</span>
            <h1 className="dc-page-title">{t('incidents.title', 'Incidents Near You')}</h1>
          </div>
          <button
            id="dc-report-incident-btn"
            onClick={handleOpenReport}
            className="dc-btn-primary"
          >
            <Plus size={18} />
            <span>{t('incidents.reportIncident', 'Report incident')}</span>
          </button>
        </div>

        {/* Filter Pills */}
        <div className="dc-home-quick-strip" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`dc-hub-pill ${filter === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilter('ALL')}
            style={filter === 'ALL' ? { backgroundColor: 'var(--dc-forest)', color: '#FFFDF8' } : {}}
          >
            {t('incidents.allReports', 'All Reports')} ({incidents.length})
          </button>
          <button
            type="button"
            className={`dc-hub-pill ${filter === 'VERIFIED' ? 'active' : ''}`}
            onClick={() => setFilter('VERIFIED')}
            style={filter === 'VERIFIED' ? { backgroundColor: 'var(--dc-earth-green)', color: '#FFFDF8' } : {}}
          >
            {t('incidents.verifiedOnly', 'Verified Only')} ({incidents.filter((i) => i.verified).length})
          </button>
          <button
            type="button"
            className={`dc-hub-pill ${filter === 'CRITICAL' ? 'active' : ''}`}
            onClick={() => setFilter('CRITICAL')}
            style={filter === 'CRITICAL' ? { backgroundColor: 'var(--dc-emergency)', color: '#FFFDF8' } : {}}
          >
            {t('incidents.criticalHigh', 'High / Critical')} ({incidents.filter((i) => i.severity.toLowerCase() === 'critical' || i.severity.toLowerCase() === 'high').length})
          </button>
        </div>

        {/* INCIDENT LIST OR EMPTY STATE */}
        {loadingIncidents ? (
          <div className="dc-empty-shelter-card">
            <Loader2 size={24} className="dc-spin" style={{ color: 'var(--dc-earth-green, #496B5A)' }} />
            <h4>{t('common.syncing', 'Syncing field reports...')}</h4>
          </div>
        ) : incidentsError && incidents.length === 0 ? (
          <div className="dc-empty-shelter-card">
            <AlertTriangle size={24} style={{ color: 'var(--dc-emergency, #C94B4B)' }} />
            <h4>Unable to load field incidents</h4>
            <p>{incidentsError}</p>
          </div>
        ) : filteredIncidents.length === 0 ? (
          <div className="dc-empty-shelter-card">
            <AlertTriangle size={24} className="dc-empty-icon" />
            <h4>No Reports Matching Current Filter</h4>
            <p>
              No active field reports match this filter criteria. If you observe waterlogging, downed power lines, or structural disruptions, submit a report to alert your sector.
            </p>
          </div>
        ) : (
          <div className="dc-incidents-list">
            {filteredIncidents.map((inc) => (
            <div
              key={inc.id}
              className="dc-incident-card"
              onClick={() => setSelectedIncident(inc)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedIncident(inc);
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className="dc-incident-left">
                <div className="dc-incident-badge-row" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span className="dc-incident-category">{inc.category}</span>
                  <span
                    className={`dc-severity-tag ${
                      inc.severity.toLowerCase() === 'critical'
                        ? 'critical'
                        : inc.severity.toLowerCase() === 'high'
                        ? 'high'
                        : 'moderate'
                    }`}
                  >
                    {inc.severity}
                  </span>

                  {/* Verification Status Pill */}
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      background:
                        inc.verificationStatus === 'Officially Verified'
                          ? 'rgba(79, 128, 96, 0.14)'
                          : inc.verificationStatus === 'Community Corroborated'
                          ? 'rgba(93, 137, 144, 0.14)'
                          : inc.verificationStatus === 'Disputed'
                          ? 'rgba(184, 111, 82, 0.14)'
                          : 'rgba(195, 138, 53, 0.14)',
                      color:
                        inc.verificationStatus === 'Officially Verified'
                          ? 'var(--dc-safe, #4F8060)'
                          : inc.verificationStatus === 'Community Corroborated'
                          ? 'var(--dc-water, #5D8990)'
                          : inc.verificationStatus === 'Disputed'
                          ? 'var(--dc-clay, #B86F52)'
                          : 'var(--dc-warning, #C38A35)',
                      border: '1px solid currentColor',
                    }}
                  >
                    {inc.verificationStatus || 'Received'}
                  </span>

                  {/* Trust Score */}
                  {inc.trustScore !== undefined && (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '6px',
                        background: 'var(--dc-surface-2, #EFE9DC)',
                        color: inc.trustScore >= 70 ? 'var(--dc-forest, #263F35)' : inc.trustScore >= 50 ? '#8B5A12' : 'var(--dc-emergency, #C94B4B)',
                        border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
                      }}
                    >
                      ★ {inc.trustScore}/100 Trust
                    </span>
                  )}
                </div>

                <h3 className="dc-incident-title">{inc.title}</h3>

                <div className="dc-incident-meta">
                  {inc.distance && (
                    <span className="dc-meta-item">
                      <MapPin size={13} />
                      <span>{inc.distance}</span>
                    </span>
                  )}
                  <span className="dc-meta-item">
                    <Clock size={13} />
                    <span>{inc.time}</span>
                  </span>
                  <span className="dc-meta-item">
                    <span>{inc.location}</span>
                  </span>
                  {inc.witnessStats?.confirmedCount > 0 && (
                    <span className="dc-meta-item" style={{ color: 'var(--dc-safe, #4F8060)', fontWeight: 600 }}>
                      <span>✓ {inc.witnessStats.confirmedCount} Witness{inc.witnessStats.confirmedCount > 1 ? 'es' : ''}</span>
                    </span>
                  )}
                </div>
              </div>
              <ChevronRight size={18} className="dc-incident-arrow" />
            </div>
          ))}
        </div>
        )}
      </div>

      {/* FULL INCIDENT DETAIL & WITNESS MODAL */}
      {selectedIncident && (
        <IncidentDetailModal
          isOpen={!!selectedIncident}
          onClose={() => setSelectedIncident(null)}
          incident={selectedIncident}
          onStatusUpdated={loadIncidents}
        />
      )}

      {/* STREAMLINED REPORT MODAL WITH PRE-SUBMISSION DUPLICATE DETECTION */}
      <AnimatePresence>
        {isReportModalOpen && (
          <div className="dc-modal-backdrop" onClick={() => setIsReportModalOpen(false)}>
            <motion.div
              className="dc-modal-card dc-report-modal"
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{ maxWidth: '620px' }}
            >
              <div className="dc-modal-header">
                <div>
                  <span className="dc-section-subtitle">NEW FIELD TRANSMISSION</span>
                  <h2 className="dc-modal-title">Report Incident</h2>
                </div>
                <button
                  type="button"
                  className="dc-close-icon-btn"
                  onClick={() => setIsReportModalOpen(false)}
                  aria-label="Close report modal"
                >
                  <X size={18} />
                </button>
              </div>

              {reportError && !submitSuccess && (
                <div style={{ padding: '0.7rem 0.9rem', background: 'rgba(201, 75, 75, 0.08)', border: '1px solid rgba(201, 75, 75, 0.3)', borderRadius: '8px', color: 'var(--dc-emergency, #C94B4B)', fontSize: '0.82rem', marginBottom: '0.9rem' }}>
                  {reportError}
                </div>
              )}

              {submitSuccess ? (
                <div className="dc-report-success-view">
                  <CheckCircle2 size={48} className="dc-success-icon" />
                  <h3>{submitQueuedOffline ? 'Saved to Offline Request Queue' : 'Incident Transmitted'}</h3>
                  <p>
                    {submitQueuedOffline
                      ? 'Your device is offline or unreachable. Review and manually submit from the Offline Emergency Queue when connected.'
                      : 'AI forensics & local witness verification checks initiated.'}
                  </p>
                </div>
              ) : duplicateWarning && duplicateWarning.duplicates?.length > 0 ? (
                /* PRE-SUBMISSION DUPLICATE WARNING CARD */
                <div className="dc-duplicate-warning-banner" style={{ background: 'rgba(195, 138, 53, 0.1)', border: '1px solid rgba(195, 138, 53, 0.35)', borderRadius: '10px', padding: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#8B5A12', fontWeight: 800, fontSize: '1rem', marginBottom: '0.5rem' }}>
                    <AlertTriangle size={20} color="#8B5A12" />
                    <span>Potential Duplicate Incident Detected</span>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--dc-text-secondary, #65706B)', lineHeight: 1.5, marginBottom: '1rem' }}>
                    An incident of the same category has recently been reported in this immediate vicinity.
                    To prevent fragmented response efforts, you can add witness confirmation or evidence to the existing report, or proceed as a separate emergency.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.25rem' }}>
                    {duplicateWarning.duplicates.map((dup) => (
                      <div
                        key={dup._id}
                        style={{
                          background: 'var(--dc-elevated, #FFFDF8)',
                          padding: '0.75rem 1rem',
                          borderRadius: '8px',
                          border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                        }}
                      >
                        <div>
                          <strong style={{ color: 'var(--dc-text, #1E2725)', fontSize: '0.88rem' }}>
                            {dup.incidentId}: {dup.title}
                          </strong>
                          <div style={{ fontSize: '0.74rem', color: '#8B5A12', marginTop: '0.2rem', fontWeight: 600 }}>
                            {dup.matchReason || 'Nearby geographical & category match'} • {dup.similarityPercentage ? `${dup.similarityPercentage}% Similarity` : 'Proximity Match'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsReportModalOpen(false);
                            setSelectedIncident(dup);
                          }}
                          className="dc-btn-secondary"
                          style={{ fontSize: '0.76rem', padding: '0.35rem 0.75rem' }}
                        >
                          Witness Existing Report
                        </button>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setProceedAsSeparate(true);
                        executeIncidentCreation();
                      }}
                      className="dc-btn-primary"
                      style={{ flex: 1, background: 'var(--dc-forest, #263F35)', color: '#FFFDF8', fontSize: '0.82rem' }}
                    >
                      {submitting ? 'Transmitting...' : 'Submit as Separate Emergency'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuplicateWarning(null)}
                      className="dc-btn-secondary"
                      style={{ fontSize: '0.82rem' }}
                    >
                      Modify Details
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="dc-report-form">
                  {/* 1. PHOTO */}
                  <div className="dc-form-group">
                    <label className="dc-form-label">1. Photo / Video Evidence (Optional)</label>
                    <label
                      className="dc-photo-upload-box"
                      style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    >
                      <Camera size={20} />
                      <span>{reportForm.photoUrl ? 'Media attached (Tap to replace)' : 'Tap to attach photo or video from scene'}</span>
                      <input
                        type="file"
                        accept="image/*,video/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = () => setReportForm({ ...reportForm, photoUrl: reader.result });
                            reader.readAsDataURL(file);
                          }
                        }}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {reportForm.photoUrl && (
                      <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <img
                          src={reportForm.photoUrl}
                          alt="Attached scene"
                          style={{ width: '48px', height: '36px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #38bdf8' }}
                        />
                        <span style={{ fontSize: '0.78rem', color: '#34d399' }}>✓ Media attached for AI authenticity analysis</span>
                        <button
                          type="button"
                          onClick={() => setReportForm({ ...reportForm, photoUrl: '' })}
                          className="btn btn-ghost"
                          style={{ padding: '0.1rem 0.35rem', fontSize: '0.72rem', color: '#f87171' }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 2. LOCATION */}
                  <div className="dc-form-group">
                    <label htmlFor="dc-rep-location" className="dc-form-label">2. Location</label>
                    <div className="dc-input-with-icon">
                      <MapPin size={16} />
                      <input
                        id="dc-rep-location"
                        type="text"
                        value={reportForm.location}
                        onChange={(e) =>
                          setReportForm({ ...reportForm, location: e.target.value })
                        }
                        className="dc-form-input"
                        placeholder="Location or GPS"
                        required
                      />
                    </div>
                  </div>

                  {/* 3. CATEGORY */}
                  <div className="dc-form-group">
                    <span className="dc-form-label">3. Category</span>
                    <div className="dc-category-pill-select">
                      {['Flooding', 'Road blocked', 'Power outage', 'Medical emergency'].map(
                        (cat) => (
                          <button
                            type="button"
                            key={cat}
                            className={`dc-category-pill ${
                              reportForm.category === cat ? 'active' : ''
                            }`}
                            onClick={() => setReportForm({ ...reportForm, category: cat })}
                          >
                            {cat}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* 4. DESCRIPTION */}
                  <div className="dc-form-group">
                    <label htmlFor="dc-rep-desc" className="dc-form-label">4. Description</label>
                    <textarea
                      id="dc-rep-desc"
                      rows={3}
                      value={reportForm.description}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, description: e.target.value })
                      }
                      className="dc-form-textarea"
                      placeholder="Briefly describe what is happening..."
                      required
                    />
                  </div>

                  {/* 5. SUBMIT ACTION */}
                  <div className="dc-form-actions">
                    <button
                      type="button"
                      onClick={() => setIsReportModalOpen(false)}
                      className="dc-btn-secondary"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || checkingDuplicates}
                      className="dc-btn-primary"
                    >
                      {submitting || checkingDuplicates ? (
                        <>
                          <Loader2 size={16} className="dc-spin" />
                          <span>{checkingDuplicates ? 'Checking Duplicates...' : 'Transmitting...'}</span>
                        </>
                      ) : (
                        <>
                          <Send size={16} />
                          <span>Submit Report</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
