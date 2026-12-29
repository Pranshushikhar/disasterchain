import React, { useState } from 'react';
import { useTranslation } from '../i18n/i18n';
import Icon from './Icons';

const BlockchainReceiptModal = ({ isOpen = true, onClose, record, item }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const targetRecord = record || item;

  if ((isOpen !== undefined && !isOpen) || !targetRecord) return null;

  const handleCopyHash = () => {
    const hash = targetRecord.blockHash;
    if (!hash) return;
    navigator.clipboard?.writeText(hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="dc-bc-receipt-title">
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: '#EEF2FF',
                border: '1px solid #C7D2FE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="blockchain" size={20} color="#0F2942" />
            </div>
            <div>
              <h2 id="dc-bc-receipt-title" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A' }}>{t('transparency.proof', 'Prototype Audit Ledger Record')}</h2>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {t('transparency.ledgerSubtitle', 'SHA-256 Tamper-Evident Backend Record (Prototype)')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost"
            aria-label="Close receipt modal"
            style={{ padding: '0.4rem', color: 'var(--text-muted)' }}
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {/* Honest Verification & Prototype Boundary Banner */}
        <div
          style={{
            background: targetRecord.blockHash ? '#F0FDFA' : '#FFFBEB',
            border: `1px solid ${targetRecord.blockHash ? '#99F6E4' : '#FDE68A'}`,
            borderRadius: 'var(--radius-md)',
            padding: '0.85rem 1.15rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
            marginBottom: '1rem',
          }}
        >
          <div style={{ color: targetRecord.blockHash ? '#0F766E' : '#B45309', marginTop: '2px' }}>
            <Icon name="shield-check" size={22} color={targetRecord.blockHash ? '#0F766E' : '#B45309'} />
          </div>
          <div style={{ fontSize: '0.8rem', lineHeight: 1.45, color: '#1E293B' }}>
            <div style={{ color: targetRecord.blockHash ? '#0F766E' : '#92400E', fontWeight: 700, fontSize: '0.88rem', marginBottom: '2px' }}>
              {targetRecord.blockHash
                ? t('transparency.verifiedImmutable', 'SHA-256 Ledger Integrity Recorded (MongoDB Prototype)')
                : 'Missing Cryptographic Hash Record'}
            </div>
            <div>
              <strong>Verified:</strong> Payload SHA-256 digest & previous-block link stored in DisasterChain database.<br />
              <strong>Prototype Scope:</strong> Not broadcast to Ethereum/Polygon mainnet (`DisasterLedger.sol` is a prototype reference contract).
            </div>
          </div>
        </div>

        {/* Block Data Box */}
        <div
          style={{
            background: 'var(--dc-surface-2, #F8FAFC)',
            border: '1px solid var(--border-medium, #CBD5E1)',
            borderRadius: 'var(--radius-lg)',
            padding: '1.25rem',
            fontSize: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem',
            fontFamily: 'var(--font-mono)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase' }}>{t('blockchain.transactionId', 'LEDGER RECORD ID')}</div>
              <div style={{ color: '#0F2942', fontWeight: 700, fontSize: '0.95rem' }}>{targetRecord.transactionId || 'Unrecorded'}</div>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', textAlign: 'right' }}>{t('blockchain.blockNumber', 'SEQUENCE #')}</div>
              <div style={{ color: '#0F766E', fontWeight: 700, textAlign: 'right' }}>#{targetRecord.blockNumber || 'N/A'}</div>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase' }}>{t('blockchain.blockHash', 'RECORD HASH (SHA-256)')}</span>
              {targetRecord.blockHash && (
                <button
                  type="button"
                  onClick={handleCopyHash}
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', color: copied ? '#0F766E' : '#0F2942' }}
                >
                  <Icon name={copied ? 'check' : 'copy'} size={13} />
                  <span>{copied ? t('common.copied', 'Copied!') : t('transparency.copyHash', 'Copy Hash')}</span>
                </button>
              )}
            </div>
            <div style={{ color: '#0F2942', wordBreak: 'break-all', fontSize: '0.78rem', background: '#FFFFFF', padding: '0.5rem 0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid #CBD5E1' }}>
              {targetRecord.blockHash || 'Not generated'}
            </div>
          </div>

          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginBottom: '0.2rem', textTransform: 'uppercase' }}>{t('blockchain.prevBlockHash', 'PREVIOUS HASH LINK')}</div>
            <div style={{ color: 'var(--text-secondary)', wordBreak: 'break-all', fontSize: '0.74rem' }}>
              {targetRecord.previousBlockHash || 'Genesis / Unavailable'}
            </div>
          </div>

          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginBottom: '0.2rem', textTransform: 'uppercase' }}>{t('blockchain.digitalSignature', 'SERVER VERIFICATION TAG')}</div>
            <div style={{ color: '#0F766E', wordBreak: 'break-all', fontSize: '0.74rem' }}>
              {targetRecord.signature || 'Not signed'}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: '#475569', fontFamily: 'var(--font-main)' }}>
            <span>Public Blockchain Network: <strong>None (Backend Prototype DB)</strong></span>
            <span>{targetRecord.timestamp ? `Recorded: ${new Date(targetRecord.timestamp).toLocaleString()}` : ''}</span>
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-main)' }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>{t('common.resource', 'Resource')}: </span>
              <strong>{targetRecord.quantity} {targetRecord.unit || 'units'} &bull; {targetRecord.resourceName}</strong>
            </div>
            <div>
              <span className="badge badge-success">{targetRecord.status || t('blockchain.verifiedLedger', 'Verified on Blockchain')}</span>
            </div>
          </div>
        </div>

        {/* Prototype Disclaimer */}
        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '1rem', lineHeight: 1.5, textAlign: 'center' }}>
          {t('transparency.prototypeNotice', 'ℹ️ Prototype Note: This transaction provides a transparent, tamper-resistant verification reference for disaster supply allocations without involving cryptocurrency trading.')}
        </div>

        <button onClick={onClose} className="btn btn-primary" style={{ width: '100%', marginTop: '1.25rem' }}>
          {t('common.close', 'Close Audit Proof')}
        </button>
      </div>
    </div>
  );
};

export default BlockchainReceiptModal;
