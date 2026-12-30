import React, { useEffect } from 'react';
import { useTranslation } from '../i18n/i18n';
import Icon from './Icons';

const ResourceDetailModal = ({ isOpen = true, onClose, resource, item }) => {
  const { t } = useTranslation();
  const targetResource = resource || item;

  useEffect(() => {
    if ((isOpen !== undefined && !isOpen) || !targetResource) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, targetResource, onClose]);

  if ((isOpen !== undefined && !isOpen) || !targetResource) return null;

  const rawLat = targetResource.latitude ?? targetResource.coordinates?.latitude;
  const rawLng = targetResource.longitude ?? targetResource.coordinates?.longitude;
  const latNum = Number(rawLat);
  const lngNum = Number(rawLng);
  const hasCoords = rawLat != null && rawLng != null && Number.isFinite(latNum) && Number.isFinite(lngNum);
  const googleMapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${latNum},${lngNum}`
    : null;

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={targetResource.name}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '600px',
          padding: '1.75rem',
          background: 'var(--dc-elevated, #FFFDF8)',
          border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.35rem' }}>
              <span className="badge badge-info" style={{ fontSize: '0.74rem' }}>
                {targetResource.type}
              </span>
              <span
                className="badge"
                style={{
                  background:
                    targetResource.status === 'Operational' || targetResource.status === 'Available'
                      ? 'rgba(79, 128, 96, 0.15)'
                      : targetResource.status === 'Limited'
                      ? 'rgba(195, 138, 53, 0.15)'
                      : 'rgba(201, 75, 75, 0.15)',
                  color:
                    targetResource.status === 'Operational' || targetResource.status === 'Available'
                      ? 'var(--dc-safe, #4F8060)'
                      : targetResource.status === 'Limited'
                      ? 'var(--dc-warning, #C38A35)'
                      : 'var(--dc-emergency, #C94B4B)',
                  border: '1px solid currentColor',
                  fontSize: '0.74rem',
                }}
              >
                {targetResource.status || 'Operational'}
              </span>
            </div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--dc-forest, #263F35)', lineHeight: 1.25 }}>
              {targetResource.name}
            </h2>
          </div>

          <button onClick={onClose} className="btn btn-ghost" aria-label="Close resource modal" style={{ padding: '0.4rem', color: 'var(--dc-text-secondary, #65706B)' }}>
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* Description Box */}
        <div
          style={{
            background: 'var(--dc-surface-2, #EFE9DC)',
            border: '1px solid var(--border-subtle, rgba(30, 39, 37, 0.08))',
            borderRadius: 'var(--radius-md)',
            padding: '1.15rem',
            lineHeight: 1.6,
            fontSize: '0.9rem',
            color: 'var(--dc-text, #1E2725)',
            marginBottom: '1.25rem',
          }}
        >
          {targetResource.description}
        </div>

        {/* Location & Navigation */}
        <div
          style={{
            background: 'var(--dc-surface, #F8F5EE)',
            border: '1px solid var(--border-subtle, rgba(30, 39, 37, 0.1))',
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem 1.15rem',
            marginBottom: '1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.86rem', color: 'var(--dc-text, #1E2725)', fontWeight: 600 }}>
              {targetResource.address || 'Address not reported'}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--dc-text-secondary, #65706B)', fontFamily: 'var(--font-mono)', marginTop: '0.15rem' }}>
              {hasCoords ? `GPS: ${latNum.toFixed(4)}, ${lngNum.toFixed(4)}` : 'Coordinates unavailable from directory'}
            </div>
          </div>

          {googleMapsUrl && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '0.78rem' }}
            >
              <Icon name="compass" size={13} color="var(--dc-forest, #263F35)" />
              <span>{t('shelters.getDirections', 'Navigate')}</span>
            </a>
          )}
        </div>

        {/* Contact Hotline & Action */}
        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '1.15rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              {t('emergency.hotlines', 'DIRECT EMERGENCY LINE')}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#38bdf8' }}>
              {targetResource.phone}
            </div>
          </div>

          <a
            href={`tel:${targetResource.phone}`}
            className="btn btn-primary"
            style={{ padding: '0.6rem 1.25rem' }}
          >
            <Icon name="phone" size={15} />
            <span>{t('shelters.contactPhone', 'Call Facility Now')}</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default ResourceDetailModal;
