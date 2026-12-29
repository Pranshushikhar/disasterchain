import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  LifeBuoy,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from '../i18n/i18n';

const TOUR_STORAGE_KEY = 'disasterchain_tour_completed';

// Concise optional 3-step product orientation (never blocks emergency workflows)
export const TOUR_STEPS = [
  {
    id: 'emergency',
    badge: 'STEP 1 OF 3',
    icon: LifeBuoy,
    title: 'Emergency SOS & Incident Reporting',
    description:
      'Use the persistent Emergency SOS button in the navigation bar or Home dashboard to transmit your request or open Emergency Help to report local hazards and view official helplines.',
  },
  {
    id: 'shelters',
    badge: 'STEP 2 OF 3',
    icon: Building2,
    title: 'Shelters, Resources & Safety Guides',
    description:
      'Locate nearby shelters with real-time capacity counts, browse hospitals and emergency services, and review offline-ready disaster safety checklists under Safety Guides.',
  },
  {
    id: 'transparency',
    badge: 'STEP 3 OF 3',
    icon: ShieldCheck,
    title: 'Relief Transparency & Weather Intelligence',
    description:
      'Track in-kind relief donations and shipments through the prototype SHA-256 verification ledger, and check local weather advisories anytime from the header or tools menu.',
  },
];

export default function OnboardingTour({ isActive, onComplete, onDismiss }) {
  const { t } = useTranslation();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (isActive) {
      setStepIndex(0);
    }
  }, [isActive]);

  useEffect(() => {
    if (!isActive) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        handleFinish();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isActive]);

  const handleFinish = () => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    } catch (e) {}
    if (onComplete) onComplete();
  };

  if (!isActive) return null;

  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const StepIcon = step.icon;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div
      className="dc-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dc-tour-title"
      onClick={handleFinish}
    >
      <div
        className="modal-content"
        style={{ maxWidth: '460px', padding: '24px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: '#0F2942',
              background: '#F1F5F9',
              padding: '4px 10px',
              borderRadius: '999px',
              border: '1px solid #E2E8F0',
            }}
          >
            {step.badge}
          </span>

          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(TOUR_STORAGE_KEY, 'true');
              } catch (e) {}
              if (onDismiss) onDismiss();
            }}
            className="dc-modal-close-btn"
            aria-label={t('common.close', 'Close orientation')}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: '#EFF6FF',
              color: '#0F2942',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <StepIcon size={20} />
          </div>
          <h2 id="dc-tour-title" style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700, color: '#0F172A' }}>
            {step.title}
          </h2>
        </div>

        <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.55, margin: '0 0 20px 0' }}>
          {step.description}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingTop: '14px', borderTop: '1px solid #E2E8F0' }}>
          <button
            type="button"
            onClick={handleFinish}
            className="btn btn-ghost btn-sm"
          >
            {t('common.skip', 'Close Guide')}
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="btn btn-outline btn-sm"
              >
                <ArrowLeft size={14} />
                <span>{t('common.back', 'Back')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) handleFinish();
                else setStepIndex((i) => i + 1);
              }}
              className="btn btn-primary btn-sm"
            >
              <span>{isLast ? t('common.done', 'Done') : t('common.next', 'Next')}</span>
              {isLast ? <CheckCircle2 size={14} /> : <ArrowRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
