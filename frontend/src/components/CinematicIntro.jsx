import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Radio, PhoneCall, Info } from 'lucide-react';
import { useTranslation } from '../i18n/i18n';

/**
 * Lightweight optional platform overview modal (never blocks access on first visit).
 */
export default function CinematicIntro({ onEnter }) {
  const { t } = useTranslation();

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && onEnter) {
        onEnter();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onEnter]);

  return (
    <div
      className="dc-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dc-intro-title"
      onClick={onEnter}
    >
      <div
        className="modal-content"
        style={{ maxWidth: '520px', padding: '28px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#0F2942',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0F766E', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              DisasterChain
            </div>
            <h2 id="dc-intro-title" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#0F172A' }}>
              Respond Faster. Recover Smarter. Track Transparently.
            </h2>
          </div>
        </div>

        <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.55, margin: '0 0 18px 0' }}>
          {t(
            'intro.overviewDesc',
            'DisasterChain unifies emergency SOS coordination, verified relief shelters, offline-capable preparedness guides, weather intelligence, and a prototype relief supply audit ledger.'
          )}
        </p>

        <div className="dc-honest-notice" style={{ marginBottom: '20px' }}>
          <Info size={16} color="#0F2942" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            For immediate police, fire, or medical emergencies, always dial <strong>112</strong> directly in addition to submitting an online SOS request.
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <a href="tel:112" className="btn btn-emergency btn-sm">
              <PhoneCall size={14} />
              <span>Dial 112</span>
            </a>
            <Link to="/safety" onClick={onEnter} className="btn btn-outline btn-sm">
              <Radio size={14} />
              <span>Safety Guides</span>
            </Link>
          </div>

          <button type="button" onClick={onEnter} className="btn btn-primary btn-sm">
            <span>{t('intro.enterDashboard', 'Enter Dashboard')}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
