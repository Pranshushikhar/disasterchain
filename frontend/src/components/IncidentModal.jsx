import React, { useState, useEffect, useRef } from 'react';
import { createIncident } from '../services/api';
import offlineSyncService from '../services/offlineSyncService';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../i18n/i18n';
import { useDCLocation } from '../context/LocationContext';
import Icon from './Icons';

const IncidentModal = ({ isOpen, onClose, onIncidentSubmitted }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { coords: activeCoords, locationName: activeLocationName } = useDCLocation();
  const submitLockRef = useRef(false);

  const [formData, setFormData] = useState({
    title: '',
    type: 'Blocked emergency exit',
    description: '',
    severity: 'Medium',
    location: activeLocationName || '',
    latitude: activeCoords?.lat ?? null,
    longitude: activeCoords?.lon ?? null,
    imageUrl: '',
    reporterName: user?.name || 'Anonymous Student',
  });

  const [loading, setLoading] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submittedIncident, setSubmittedIncident] = useState(null);

  useEffect(() => {
    if (isOpen) {
      submitLockRef.current = false;
      setFormData((prev) => ({
        ...prev,
        location: prev.location || activeLocationName || '',
        latitude: activeCoords?.lat ?? prev.latitude,
        longitude: activeCoords?.lon ?? prev.longitude,
        reporterName: user?.name || prev.reporterName || 'Anonymous Student',
      }));
      setErrorMessage('');
      setSubmittedIncident(null);
    }
  }, [isOpen, user, activeCoords, activeLocationName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDetectLocation = () => {
    setDetectingGps(true);
    setGpsStatus('');

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = parseFloat(position.coords.latitude.toFixed(6));
          const lng = parseFloat(position.coords.longitude.toFixed(6));
          const locStr = `Lat: ${lat}, Long: ${lng} (GPS Auto-Detected)`;

          setFormData((prev) => ({
            ...prev,
            location: locStr,
            latitude: lat,
            longitude: lng,
          }));
          setDetectingGps(false);
          setGpsStatus('detected');
        },
        () => {
          setDetectingGps(false);
          setGpsStatus('denied');
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
      );
    } else {
      setDetectingGps(false);
      setGpsStatus('error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || loading) return;
    setErrorMessage('');

    if (!formData.title.trim()) return setErrorMessage('Please provide an incident headline.');
    if (!formData.description.trim() || formData.description.trim().length < 5) {
      return setErrorMessage('Please provide a detailed description (at least 5 characters).');
    }
    if (!formData.location.trim()) return setErrorMessage('Please specify the location or detect GPS.');

    submitLockRef.current = true;
    setLoading(true);

    const payload = {
      title: formData.title.trim(),
      type: formData.type,
      description: formData.description.trim(),
      location: formData.location.trim(),
      latitude: formData.latitude != null && !isNaN(Number(formData.latitude)) ? Number(formData.latitude) : null,
      longitude: formData.longitude != null && !isNaN(Number(formData.longitude)) ? Number(formData.longitude) : null,
      severity: formData.severity,
      imageUrl: formData.imageUrl.trim(),
      reporterName: user?.name || formData.reporterName.trim() || 'Citizen Reporter',
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const queued = offlineSyncService.enqueueEmergency('incident', payload);
      setSubmittedIncident({
        ...payload,
        incidentId: queued?.queueId || 'OFFLINE-QUEUED',
        status: 'Queued Offline (Device Only)',
        isOfflineQueued: true,
      });
      setLoading(false);
      submitLockRef.current = false;
      if (onIncidentSubmitted) onIncidentSubmitted(payload);
      return;
    }

    try {
      const res = await createIncident(payload);
      const newInc = res.data || res;
      setSubmittedIncident(newInc);

      if (onIncidentSubmitted) {
        onIncidentSubmitted(newInc);
      }
    } catch (err) {
      if (!err.response) {
        const queued = offlineSyncService.enqueueEmergency('incident', payload);
        setSubmittedIncident({
          ...payload,
          incidentId: queued?.queueId || 'OFFLINE-QUEUED',
          status: 'Queued Offline (Will Sync When Online)',
          isOfflineQueued: true,
        });
      } else {
        setErrorMessage(err.response?.data?.message || err.message || 'Failed to submit incident report to server.');
      }
    } finally {
      setLoading(false);
      submitLockRef.current = false;
    }
  };

  const handleResetAndClose = () => {
    setSubmittedIncident(null);
    setErrorMessage('');
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={handleResetAndClose} role="dialog" aria-modal="true" aria-labelledby="dc-incident-modal-title">
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', padding: '1.75rem' }}>
        {submittedIncident ? (
          /* Incident Confirmation Screen */
          <div style={{ textAlign: 'center', padding: '0.75rem 0' }}>
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                background: submittedIncident.isOfflineQueued ? '#FEF3C7' : '#ECFDF5',
                border: `2px solid ${submittedIncident.isOfflineQueued ? '#B45309' : '#0F766E'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.25rem',
                color: submittedIncident.isOfflineQueued ? '#B45309' : '#0F766E',
              }}
            >
              <Icon name={submittedIncident.isOfflineQueued ? 'clock' : 'check-circle'} size={36} color={submittedIncident.isOfflineQueued ? '#B45309' : '#0F766E'} />
            </div>

            <span className="badge badge-warning" style={{ fontSize: '0.8rem', padding: '0.35rem 0.85rem', fontFamily: 'var(--font-mono)', marginBottom: '0.5rem' }}>
              {submittedIncident.isOfflineQueued ? 'LOCAL QUEUE ID' : 'INCIDENT TICKET'}: {submittedIncident.incidentId || 'INC-LOGGED'}
            </span>

            <h2 id="dc-incident-modal-title" style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--dc-text, #1E2725)', marginBottom: '0.35rem' }}>
              {submittedIncident.isOfflineQueued
                ? 'Incident Saved to Offline Queue'
                : t('incidents.loggedSuccess', 'Incident Submitted to DisasterChain Backend')}
            </h2>

            <p style={{ color: 'var(--dc-text-secondary, #65706B)', fontSize: '0.88rem', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              {submittedIncident.isOfflineQueued
                ? 'Your device is offline or the backend is unreachable. This report is saved locally and will automatically sync when connectivity returns.'
                : 'Accepted by DisasterChain backend and marked as Community Report (Unverified) pending moderator/responder verification.'}
            </p>

            <div
              style={{
                background: 'var(--dc-surface, #F8F5EE)',
                border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))',
                borderRadius: 'var(--radius-md)',
                padding: '1.15rem',
                textAlign: 'left',
                marginBottom: '1.25rem',
                fontSize: '0.86rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.55rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('common.title', 'Headline')}:</span>
                <strong style={{ color: 'var(--dc-text, #1E2725)' }}>{submittedIncident.title}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('common.category', 'Hazard Category')}:</span>
                <span style={{ color: 'var(--dc-forest, #263F35)', fontWeight: 700 }}>{submittedIncident.type}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>{t('common.severity', 'Severity Level')}:</span>
                <span className={`badge badge-${submittedIncident.severity?.toLowerCase()}`}>{submittedIncident.severity}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>{t('common.location', 'Location')}:</span>
                <span style={{ color: 'var(--text-primary)' }}>{submittedIncident.location}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.5rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>{t('common.status', 'Initial Status')}:</span>
                <span className="badge badge-warning">{submittedIncident.status || 'Pending Review'}</span>
              </div>
            </div>

            <button onClick={handleResetAndClose} className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>
              {t('common.done', 'Done & Return')}
            </button>
          </div>
        ) : (
          /* Form Screen */
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="warning" size={22} color="#f59e0b" />
                </div>
                <div>
                  <h2 id="dc-incident-modal-title" style={{ fontSize: '1.3rem', fontWeight: 800 }}>{t('incidents.reportIncident', 'Report Hazard / Incident')}</h2>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('incidents.reportSubtitle', 'Submitted as Community Report pending verification')}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="btn btn-ghost"
                aria-label="Close incident form"
                style={{ padding: '0.4rem', color: 'var(--text-muted)' }}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            {errorMessage && (
              <div
                style={{
                  background: 'rgba(255, 51, 75, 0.15)',
                  border: '1px solid rgba(255, 51, 75, 0.4)',
                  color: '#DC2626',
                  padding: '0.75rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                }}
              >
                ⚠️ {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">{t('incidents.incidentTitle', 'Incident Headline')} *</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder={t('incidents.headlinePlaceholder', 'e.g. Blocked fire exit behind Chemistry Lab Wing B')}
                />
              </div>

              <div className="grid-cols-2">
                <div className="form-group">
                  <label className="form-label">{t('common.category', 'Hazard Category')} *</label>
                  <select
                    className="form-select"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="Blocked emergency exit">{t('incidents.blockedExit', 'Blocked Emergency Exit')}</option>
                    <option value="Fire hazard">{t('incidents.fireHazard', 'Fire Hazard')}</option>
                    <option value="Flooding">{t('incidents.flooding', 'Flooding / Water Inundation')}</option>
                    <option value="Damaged building">{t('incidents.damagedBuilding', 'Structural Damage / Cracks')}</option>
                    <option value="Damaged electrical equipment">{t('incidents.damagedElectrical', 'Damaged Electrical Wiring')}</option>
                    <option value="Fallen tree">{t('incidents.fallenTree', 'Fallen Tree / Roadblock')}</option>
                    <option value="Unsafe construction area">{t('incidents.unsafeConstruction', 'Unsafe Construction Zone')}</option>
                    <option value="Earthquake Damage">{t('incidents.earthquakeDamage', 'Earthquake Damage')}</option>
                    <option value="Gas Leak">{t('incidents.gasLeak', 'Gas Leak / Chemical Fumes')}</option>
                    <option value="Other">{t('incidents.otherHazard', 'Other Hazard')}</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">{t('common.severity', 'Severity Level')} *</label>
                  <select
                    className="form-select"
                    value={formData.severity}
                    onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
                  >
                    <option value="Low">Low ({t('common.low', 'Low')})</option>
                    <option value="Medium">Medium ({t('common.medium', 'Medium')})</option>
                    <option value="High">High ({t('common.high', 'High')})</option>
                    <option value="Critical">Critical ({t('common.critical', 'Critical')})</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t('common.description', 'Detailed Description')} *</label>
                <textarea
                  required
                  rows={3}
                  className="form-textarea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={t('incidents.descPlaceholder', 'Describe the hazard conditions, any danger to people nearby, and specifics...')}
                />
              </div>

              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label className="form-label" style={{ margin: 0 }}>{t('common.location', 'Exact Location / Sector')} *</label>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={detectingGps}
                    className="btn btn-outline btn-sm"
                    style={{
                      fontSize: '0.74rem',
                      padding: '0.25rem 0.65rem',
                      borderColor: gpsStatus === 'detected' ? '#0F766E' : '#CBD5E1',
                      color: gpsStatus === 'detected' ? '#0F766E' : '#0F2942',
                    }}
                  >
                    <Icon name="map-pin" size={13} color={gpsStatus === 'detected' ? '#0F766E' : '#0F2942'} />
                    <span>{detectingGps ? t('emergency.detectingGps', 'Detecting GPS...') : gpsStatus === 'detected' ? `GPS Locked \u2713` : t('emergency.detectGps', 'Auto-Detect GPS')}</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder={t('incidents.locationPlaceholder', 'e.g. Science Block Wing B, 2nd Floor Emergency Stairwell')}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('incidents.photoUrl', 'Photo Evidence URL (Optional)')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  placeholder="https://example.com/hazard-photo.jpg"
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="button" onClick={handleResetAndClose} className="btn btn-secondary" style={{ flex: 1 }}>
                  {t('common.cancel', 'Cancel')}
                </button>
                <button type="submit" disabled={loading} className="btn btn-primary" style={{ flex: 2 }}>
                  <Icon name="warning" size={17} />
                  <span>{loading ? t('common.loading', 'Submitting Hazard Report...') : t('incidents.submitReport', 'Submit Incident Report')}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default IncidentModal;
