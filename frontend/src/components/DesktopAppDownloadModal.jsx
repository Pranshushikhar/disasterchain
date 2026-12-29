import React, { useEffect } from 'react';
import { NATIVE_APP_CONFIG } from '../config/nativeApp';
import Icon from './Icons';
import QRCodeDownload from './QRCodeDownload';
import { useTranslation } from '../i18n/i18n';

/**
 * DesktopAppDownloadModal
 * Restrained modal for desktop users to discover the native Android app,
 * inspect emergency capabilities, scan the genuine QR code with their phone,
 * or directly download the APK.
 */
export default function DesktopAppDownloadModal({ isOpen, onClose }) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownload = () => {
    window.open(NATIVE_APP_CONFIG.apkUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="dc-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dc-desktop-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 41, 66, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dc-modal-dialog"
        style={{
          background: '#FFFFFF',
          border: '1px solid #CBD5E1',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '680px',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #E2E8F0',
            background: '#F8FAFC',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: '#EEF2FF',
                border: '1px solid #C7D2FE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="shield-check" size={18} color="#0F2942" />
            </div>
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: '0.68rem',
                  letterSpacing: '0.06em',
                  color: '#0F766E',
                  fontWeight: 700,
                }}
              >
                {t('desktopApp.nativeDistribution', 'DISASTERCHAIN · MOBILE COMPANION')}
              </div>
              <h2
                id="dc-desktop-modal-title"
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: '#0F172A',
                  margin: 0,
                }}
              >
                {t('desktopApp.androidTitle', 'DisasterChain Android Application')}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('desktopApp.closeModal', 'Close modal')}
            style={{
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '6px',
              color: '#334155',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div
          style={{
            padding: '1.5rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.5rem',
            alignItems: 'center',
          }}
        >
          {/* Left Column: Purpose, Capabilities, Download CTA */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <span
                style={{
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: '0.68rem',
                  color: '#475569',
                  letterSpacing: '0.05em',
                  fontWeight: 700,
                }}
              >
                OFFLINE & FIELD COMPANION
              </span>
              <p
                style={{
                  fontSize: '0.88rem',
                  color: '#334155',
                  lineHeight: 1.5,
                  margin: '0.35rem 0 0 0',
                }}
              >
                {t('desktopApp.androidDesc', 'Install the Android companion package for device GPS capture, cached safety guides, and local SOS request drafting.')}
              </p>
            </div>

            {/* Native Capabilities Pills */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: '0.66rem',
                  color: '#475569',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  fontWeight: 700,
                }}
              >
                Included Emergency Modules:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {NATIVE_APP_CONFIG.capabilities.map((cap) => (
                  <span
                    key={cap.id}
                    style={{
                      fontFamily: 'var(--font-mono, monospace)',
                      fontSize: '0.68rem',
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      color: '#0F2942',
                      padding: '3px 7px',
                      borderRadius: '4px',
                    }}
                  >
                    {cap.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Action Bar */}
            <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={handleDownload}
                id="desktop-modal-download-apk-btn"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Icon name="download" size={16} color="#FFFFFF" />
                <span>{t('desktopApp.downloadApk', 'DOWNLOAD APK PACKAGE')}</span>
              </button>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: '0.68rem',
                  color: '#64748B',
                }}
              >
                <span>Android 8.0+ · v{NATIVE_APP_CONFIG.version}</span>
                <span>Preview Build</span>
              </div>
            </div>
          </div>

          {/* Right Column: Genuine QR Code */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <QRCodeDownload size={160} showLabel={true} />
          </div>
        </div>

        {/* Footer Note */}
        <div
          style={{
            padding: '0.75rem 1.5rem',
            background: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '0.72rem',
            color: '#475569',
          }}
        >
          <span>Package: {NATIVE_APP_CONFIG.packageName}</span>
          <span>Capacitor Android Wrapper</span>
        </div>
      </div>
    </div>
  );
}
