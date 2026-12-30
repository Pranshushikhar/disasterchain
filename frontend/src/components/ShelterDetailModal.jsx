import React, { useEffect } from 'react';
import { useTranslation } from '../i18n/i18n';
import Icon from './Icons';

const ShelterDetailModal = ({ isOpen = true, onClose, shelter, item }) => {
  const { t } = useTranslation();
  const targetShelter = shelter || item;

  useEffect(() => {
    if ((isOpen !== undefined && !isOpen) || !targetShelter) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, targetShelter, onClose]);

  if ((isOpen !== undefined && !isOpen) || !targetShelter) return null;

  const rawCap = targetShelter.capacity;
  const capacityNum = Number(rawCap);
  const hasCapacity = rawCap != null && Number.isFinite(capacityNum) && capacityNum > 0;
  const occupancy = Number(targetShelter.occupancy) || 0;
  const percent = hasCapacity ? Math.min(100, Math.round((occupancy / capacityNum) * 100)) : null;
  const isFull = targetShelter.status === 'Full' || (percent !== null && percent >= 100);
  const isClosed = targetShelter.status === 'Temporarily Closed';
  const availableBeds = hasCapacity ? Math.max(0, capacityNum - occupancy) : null;

  const rawLat = targetShelter.latitude ?? targetShelter.coordinates?.latitude;
  const rawLng = targetShelter.longitude ?? targetShelter.coordinates?.longitude;
  const latNum = Number(rawLat);
  const lngNum = Number(rawLng);
  const hasCoords = rawLat != null && rawLng != null && Number.isFinite(latNum) && Number.isFinite(lngNum);

  const googleMapsUrl =
    targetShelter.directionsUrl ||
    (hasCoords ? `https://www.google.com/maps/dir/?api=1&destination=${latNum},${lngNum}` : null);
  const osmUrl = hasCoords
    ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=%3B${latNum}%2C${lngNum}`
    : null;

  const updatedRaw = targetShelter.updatedAt || targetShelter.createdAt;
  const updatedStr =
    updatedRaw && !isNaN(new Date(updatedRaw).getTime())
      ? new Date(updatedRaw).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
      : null;

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={targetShelter.name}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '640px',
          padding: '1.75rem',
          background: 'var(--dc-elevated, #FFFDF8)',
          border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
              <span
                className={`badge ${
                  isClosed
                    ? 'badge-neutral'
                    : isFull
                    ? 'badge-critical'
                    : 'badge-success'
                }`}
                style={{ fontSize: '0.72rem' }}
              >
                {isClosed ? t('shelters.closed', 'TEMPORARILY CLOSED') : isFull ? t('shelters.full', 'CAPACITY FULL') : t('shelters.open', 'OPEN & AVAILABLE')}
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)' }}>
                Source: {targetShelter.source || 'Shelter Registry'}{updatedStr ? ` · Updated ${updatedStr}` : ''}
              </span>
            </div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--dc-forest, #263F35)', lineHeight: 1.25 }}>
              {targetShelter.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost"
            style={{ padding: '0.4rem', color: 'var(--dc-text-secondary, #65706B)' }}
            aria-label="Close dialog"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* Location & GPS Badge */}
        <div
          style={{
            background: 'var(--dc-surface-2, #EFE9DC)',
            border: '1px solid var(--border-subtle, rgba(30, 39, 37, 0.08))',
            borderRadius: 'var(--radius-md)',
            padding: '0.9rem 1.15rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', flex: 1, minWidth: '220px' }}>
            <Icon name="map-pin" size={17} color="var(--dc-forest, #263F35)" style={{ marginTop: '2px', flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '0.88rem', color: 'var(--dc-text, #1E2725)', fontWeight: 600 }}>
                {targetShelter.address || 'Address not reported'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)', fontFamily: 'var(--font-mono)', marginTop: '0.15rem' }}>
                {hasCoords ? `Coordinates: ${latNum.toFixed(4)}, ${lngNum.toFixed(4)}` : 'GPS coordinates unavailable from registry'}
              </div>
            </div>
          </div>

          {(googleMapsUrl || osmUrl) && (
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.78rem', padding: '0.4rem 0.75rem' }}
                >
                  <Icon name="compass" size={14} color="var(--dc-forest, #263F35)" />
                  <span>{t('common.googleMaps', 'Google Maps')}</span>
                </a>
              )}
              {osmUrl && (
                <a
                  href={osmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: '0.78rem', padding: '0.4rem 0.75rem' }}
                >
                  <Icon name="map" size={14} />
                  <span>OSM</span>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Occupancy Progress & Bed Gauge */}
        <div
          style={{
            background: 'var(--dc-surface, #F8F5EE)',
            border: '1px solid var(--border-subtle, rgba(30, 39, 37, 0.1))',
            borderRadius: 'var(--radius-md)',
            padding: '1.15rem',
            marginBottom: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--dc-text-secondary, #65706B)' }}>
              {t('shelters.capacity', 'Live Capacity Load')}
            </span>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: percent === null ? 'var(--dc-text-secondary, #65706B)' : isFull ? 'var(--dc-emergency, #C94B4B)' : 'var(--dc-safe, #4F8060)' }}>
              {percent !== null ? `${percent}% ${t('shelters.capacityRate', 'Full')}` : 'Capacity Unreported'}
            </span>
          </div>

          <div style={{ width: '100%', height: '8px', background: 'rgba(30, 39, 37, 0.1)', borderRadius: '4px', overflow: 'hidden', marginBottom: '0.85rem' }}>
            <div
              style={{
                width: `${percent ?? 0}%`,
                height: '100%',
                background: isFull ? 'var(--dc-emergency, #C94B4B)' : 'var(--dc-safe, #4F8060)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', textAlign: 'center' }}>
            <div style={{ background: 'var(--dc-elevated, #FFFDF8)', padding: '0.5rem', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.capacity', 'TOTAL BEDS')}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--dc-text, #1E2725)' }}>{hasCapacity ? capacityNum : '—'}</div>
            </div>
            <div style={{ background: 'var(--dc-elevated, #FFFDF8)', padding: '0.5rem', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.occupancy', 'OCCUPIED')}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--dc-text, #1E2725)' }}>{hasCapacity ? occupancy : '—'}</div>
            </div>
            <div style={{ background: 'var(--dc-elevated, #FFFDF8)', padding: '0.5rem', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.availableBeds', 'VACANT / OPEN')}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: availableBeds === null ? 'var(--dc-text-secondary)' : isFull ? 'var(--dc-emergency, #C94B4B)' : 'var(--dc-safe, #4F8060)' }}>
                {availableBeds !== null ? availableBeds : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Facilities & Amenities Checklist */}
        <div style={{ marginBottom: '1.25rem' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--dc-text-secondary, #65706B)', textTransform: 'uppercase', marginBottom: '0.6rem', fontWeight: 700, letterSpacing: '0.05em' }}>
            {t('shelters.facilities', 'Verified Emergency Amenities & Facilities')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '0.5rem' }}>
            {targetShelter.facilities && targetShelter.facilities.length > 0 ? (
              targetShelter.facilities.map((facility, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--dc-surface-2, #EFE9DC)',
                    border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.55rem 0.75rem',
                    fontSize: '0.82rem',
                    color: 'var(--dc-forest, #263F35)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <span style={{ color: 'var(--dc-safe, #4F8060)', fontWeight: 800 }}>✓</span>
                  <span>{facility}</span>
                </div>
              ))
            ) : (
              <div style={{ color: 'var(--dc-text-secondary, #65706B)', fontSize: '0.82rem' }}>
                {t('shelters.standardFacilities', 'Standard emergency bedding, food, and water provided.')}
              </div>
            )}
          </div>
        </div>

        {/* Shelter Safe Zone Guidelines */}
        <div
          style={{
            background: 'rgba(93, 137, 144, 0.1)',
            border: '1px solid rgba(93, 137, 144, 0.28)',
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem 1rem',
            fontSize: '0.8rem',
            color: 'var(--dc-text, #1E2725)',
            marginBottom: '1.25rem',
            lineHeight: 1.5,
          }}
        >
          <strong style={{ color: 'var(--dc-forest, #263F35)' }}>{t('guides.immediateActions', 'Check-In & Safety Instructions:')}</strong>
          <ul style={{ paddingLeft: '1.15rem', marginTop: '0.35rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <li>{t('shelters.instruction1', 'Present Student ID or Government Identification at front desk security.')}</li>
            <li>{t('shelters.instruction2', 'Medical triage station available at Entrance Hall B.')}</li>
            <li>{t('shelters.instruction3', 'Children, elderly, and injured individuals receive priority bed placement.')}</li>
          </ul>
        </div>

        {/* Contact & Actions Footer */}
        <div
          style={{
            borderTop: '1px solid var(--border-subtle, rgba(30, 39, 37, 0.1))',
            paddingTop: '1.15rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--dc-text-secondary, #65706B)', textTransform: 'uppercase' }}>
              {t('shelters.contactPhone', 'DIRECT SHELTER HOTLINE')}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--dc-forest, #263F35)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Icon name="phone" size={16} color="var(--dc-earth-green, #496B5A)" />
              <span>{targetShelter.phone || '112'}</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <a
              href={`tel:${targetShelter.phone || '112'}`}
              className="btn btn-primary"
              style={{ padding: '0.6rem 1.15rem' }}
            >
              <Icon name="phone" size={15} />
              <span>{t('shelters.contactPhone', 'Call Shelter')}</span>
            </a>

            {googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
                style={{ padding: '0.6rem 1.15rem' }}
              >
                <Icon name="compass" size={15} />
                <span>{t('shelters.getDirections', 'Get Directions')}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShelterDetailModal;
