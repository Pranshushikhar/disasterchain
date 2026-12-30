import React, { useEffect } from 'react';
import { useTranslation } from '../i18n/i18n';
import Icon from './Icons';

const ResourceJourneyModal = ({ isOpen = true, onClose, resourceData, item }) => {
  const { t } = useTranslation();
  const targetData = resourceData || item;

  useEffect(() => {
    if ((isOpen !== undefined && !isOpen) || !targetData) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, targetData, onClose]);

  if ((isOpen !== undefined && !isOpen) || !targetData) return null;

  const steps = [
    { title: '1. Donated & Registered', desc: `Donated by ${targetData.donor || 'Relief Donor'}`, date: 'Stage 1', status: 'completed' },
    {
      title: '2. Prototype Ledger Recording (SHA-256)',
      desc: `Ledger Ref: ${targetData.blockchainTransactionId || 'Pending ledger sync'}`,
      date: 'Stage 2',
      status: targetData.blockchainTransactionId ? 'completed' : 'active',
    },
    { title: '3. Received at Central Warehouse', desc: 'Inspection & inventory intake at Logistics Hub', date: 'Stage 3', status: 'completed' },
    { title: '4. Dispatched to Shelter / Relief Zone', desc: `In-transit to ${targetData.destination || 'Campus Shelter'}`, date: 'Stage 4', status: targetData.status === 'In Transit' || targetData.status === 'Delivered' || targetData.status === 'Fully Distributed' ? 'completed' : 'active' },
    { title: '5. Distributed to Beneficiaries', desc: `Verified handover of ${targetData.quantity || 'Unrecorded'} ${targetData.unit || 'units'}`, date: 'Stage 5', status: targetData.status === 'Fully Distributed' || targetData.status === 'Distributed' ? 'completed' : 'pending' },
  ];

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={targetData.resourceName || 'Resource Journey'}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '640px',
          background: 'var(--dc-elevated, #FFFDF8)',
          border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div>
            <span className="badge badge-blockchain" style={{ marginBottom: '0.4rem' }}>
              ⛓️ {t('resources.resourceJourney', 'RESOURCE JOURNEY TRACKER')}
            </span>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--dc-forest, #263F35)' }}>
              {targetData.resourceName || 'Relief Supplies'}
            </h2>
            <div style={{ fontSize: '0.85rem', color: 'var(--dc-text-secondary, #65706B)' }}>
              Tracking ID: <strong style={{ fontFamily: 'var(--font-mono)' }}>{targetData.donationId || targetData.distributionId || 'Pending ID'}</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost"
            aria-label="Close journey modal"
            style={{ padding: '0.4rem', color: 'var(--dc-text-secondary, #65706B)' }}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* Journey Timeline */}
        <div style={{ position: 'relative', paddingLeft: '1.75rem', marginTop: '1.5rem', marginBottom: '1.5rem' }}>
          {/* Vertical Track Line */}
          <div
            style={{
              position: 'absolute',
              left: '7px',
              top: '12px',
              bottom: '12px',
              width: '2px',
              background: 'linear-gradient(to bottom, var(--dc-safe, #4F8060), var(--dc-earth-green, #496B5A), rgba(30,39,37,0.18))',
            }}
          />

          {steps.map((step, idx) => {
            const isCompleted = step.status === 'completed';
            const isActive = step.status === 'active';

            return (
              <div key={idx} style={{ marginBottom: '1.25rem', position: 'relative' }}>
                <div
                  style={{
                    position: 'absolute',
                    left: '-1.75rem',
                    top: '3px',
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: isCompleted ? 'var(--dc-safe, #4F8060)' : isActive ? 'var(--dc-earth-green, #496B5A)' : '#B8BEB9',
                    border: '3px solid var(--dc-elevated, #FFFDF8)',
                  }}
                />

                <div
                  style={{
                    background: 'var(--dc-surface-2, #EFE9DC)',
                    border: `1px solid ${isActive ? 'var(--border-strong, rgba(73, 107, 90, 0.35))' : 'var(--border-subtle, rgba(30, 39, 37, 0.08))'}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '0.85rem 1.1rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                    <strong style={{ fontSize: '0.92rem', color: isCompleted ? 'var(--dc-forest, #263F35)' : isActive ? 'var(--dc-earth-green, #496B5A)' : 'var(--dc-text-secondary, #65706B)' }}>
                      {step.title}
                    </strong>
                    <span style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)' }}>{step.date}</span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--dc-text, #1E2725)' }}>
                    {step.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cryptographic Verification Proof */}
        <div
          style={{
            background: 'var(--dc-surface, #F8F5EE)',
            border: '1px solid var(--border-medium, rgba(30, 39, 37, 0.14))',
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem 1rem',
            fontSize: '0.82rem',
            color: 'var(--dc-text-secondary, #65706B)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <span style={{ color: 'var(--dc-forest, #263F35)', fontWeight: 700 }}>⛓️ {t('transparency.proof', 'Prototype Ledger Verification Reference (SHA-256 DB Log):')}</span>
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--dc-text, #1E2725)', wordBreak: 'break-all' }}>
            {targetData.blockchainTransactionId || 'Not yet linked to prototype SHA-256 ledger'}
          </div>
        </div>

        <button onClick={onClose} className="btn btn-primary" style={{ width: '100%', marginTop: '1.25rem' }}>
          {t('common.close', 'Close Journey View')}
        </button>
      </div>
    </div>
  );
};

export default ResourceJourneyModal;
