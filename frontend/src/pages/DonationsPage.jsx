import React, { useState, useEffect, useMemo } from 'react';
import { fetchDonations, createDonation } from '../services/api';
import BlockchainReceiptModal from '../components/BlockchainReceiptModal';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icons';
import { useTranslation } from '../i18n/i18n';

const DonationsPage = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // New In-Kind Donation Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    donor: user?.name || '',
    type: 'Medical Supplies',
    resourceName: '',
    quantity: 100,
    unit: 'kits',
    destination: 'Central Relief Shelter Depot',
  });

  const loadDonations = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDonations();
      setDonations(data || []);
    } catch (err) {
      console.error('Error fetching donations:', err);
      setError('Unable to load relief donations registry from backend server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDonations();
  }, []);

  const handleDonationSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.donor.trim()) return setFormError('Please provide donor or organization name.');
    if (!formData.resourceName.trim()) return setFormError('Please describe the relief cargo/supplies.');
    if (Number(formData.quantity) <= 0) return setFormError('Quantity must be greater than 0.');
    if (!formData.destination.trim()) return setFormError('Please specify destination shelter or center.');

    setSubmitting(true);

    try {
      const payload = {
        donor: formData.donor.trim(),
        type: formData.type,
        resourceName: formData.resourceName.trim(),
        quantity: Number(formData.quantity),
        unit: formData.unit.trim() || 'units',
        destination: formData.destination.trim(),
      };

      const res = await createDonation(payload);
      const newDon = res.data || res;

      setDonations((prev) => [newDon, ...prev]);
      setIsFormOpen(false);

      if (res.blockchain) {
        setSelectedReceipt(res.blockchain);
      }

      setFormData({
        donor: user?.name || '',
        type: 'Medical Supplies',
        resourceName: '',
        quantity: 100,
        unit: 'kits',
        destination: 'Central Relief Shelter Depot',
      });
    } catch (err) {
      console.error('Error logging relief donation:', err);
      setFormError(err.response?.data?.message || err.message || 'Failed to submit in-kind relief donation.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredDonations = useMemo(() => {
    return donations.filter((don) => {
      if (filterType !== 'ALL' && don.type?.toLowerCase() !== filterType.toLowerCase()) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchDonor = don.donor?.toLowerCase().includes(q);
        const matchItem = don.resourceName?.toLowerCase().includes(q);
        const matchDest = don.destination?.toLowerCase().includes(q);
        const matchTxn = don.blockchainTransactionId?.toLowerCase().includes(q);
        if (!matchDonor && !matchItem && !matchDest && !matchTxn) return false;
      }

      return true;
    });
  }, [donations, filterType, searchQuery]);

  const totalQuantity = useMemo(() => donations.reduce((acc, d) => acc + (Number(d.quantity) || 0), 0), [donations]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      {/* Top Header */}
      <div
        className="spatial-panel"
        style={{
          padding: '1.5rem 2rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          background: 'var(--dc-surface, #F8F5EE)',
          border: '1px solid var(--dc-border, #DCD3C3)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
            <span className="badge badge-success">{t('donations.donationsTitle')}</span>
            <span className="micro-label" style={{ color: 'var(--dc-forest, #496B5A)' }}>
              {t('donations.makeDonation')}
            </span>
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.75rem', fontWeight: 800, color: 'var(--dc-text, #1E2725)', marginBottom: '0.25rem' }}>
            {t('donations.donationsTitle')}
          </h1>
          <p style={{ color: 'var(--dc-text-subtle, #65706B)', fontSize: '0.85rem' }}>
            {t('donations.donationsSubtitle')}
          </p>
        </div>

        <button
          onClick={() => setIsFormOpen(true)}
          className="btn btn-primary"
        >
          <Icon name="plus" size={16} />
          <span>{t('donations.makeDonation')}</span>
        </button>
      </div>

      {/* Telemetry KPI Metrics */}
      <div className="grid-cols-4">
        <div className="telemetry-widget">
          <span className="micro-label">{t('donations.recentContributions')}</span>
          <div className="telemetry-num mint">{totalQuantity.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('donations.recentContributions')}</div>
        </div>

        <div className="telemetry-widget">
          <span className="micro-label">{t('resources.resourcesTitle')}</span>
          <div className="telemetry-num cyan">{donations.length}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('dashboard.operationalAssets')}</div>
        </div>

        <div className="telemetry-widget">
          <span className="micro-label">{t('transparency.totalBlocks')}</span>
          <div className="telemetry-num violet">{donations.length}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('transparency.verifiedIntegrity')}</div>
        </div>

        <div className="telemetry-widget">
          <span className="micro-label">{t('transparency.verifiedIntegrity')}</span>
          <div className="telemetry-num amber">100%</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('transparency.verifiedIntegrity')}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="spatial-panel dc-filter-toolbar"
        style={{
          padding: '1rem 1.5rem',
          background: 'var(--dc-surface, #F8F5EE)',
          border: '1px solid var(--dc-border, #DCD3C3)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <input
          type="text"
          aria-label={t('common.search', 'Search donations')}
          className="form-input"
          style={{ flex: '1 1 260px', maxWidth: '340px', padding: '0.5rem 0.85rem', fontSize: '0.84rem', background: 'var(--dc-elevated, #FFFDF8)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.25))' }}
          placeholder={t('common.search')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <select
          aria-label={t('common.filter', 'Filter donations by category')}
          className="form-select"
          style={{ width: 'auto', minWidth: '170px', padding: '0.5rem 0.85rem', fontSize: '0.84rem', background: 'var(--dc-elevated, #FFFDF8)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.25))' }}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="Medical Supplies">{t('offline.ambulance')}</option>
          <option value="Food & Water">{t('resources.resourcesTitle')}</option>
          <option value="Emergency Power">{t('offline.batteryPower')}</option>
          <option value="Blankets & Shelter">{t('shelters.sheltersTitle')}</option>
          <option value="Rescue Equipment">{t('offline.fireBrigade')}</option>
        </select>
      </div>

      {/* Loading / Error / Empty States */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '3.5rem 0', color: 'var(--dc-text-secondary, #65706B)' }}>
          <div className="live-beacon-pulse" style={{ width: 16, height: 16, borderRadius: '50%', margin: '0 auto 0.85rem', background: 'var(--dc-earth-green, #496B5A)' }} />
          <span>{t('common.syncing')}</span>
        </div>
      )}

      {error && !loading && (
        <div style={{ padding: '1rem', background: 'rgba(201, 75, 75, 0.08)', border: '1px solid rgba(201, 75, 75, 0.3)', borderRadius: 'var(--radius-sm)', color: 'var(--dc-emergency, #C94B4B)', textAlign: 'center', fontWeight: 600 }}>
          {error}
        </div>
      )}

      {!loading && !error && filteredDonations.length === 0 && (
        <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--dc-text-subtle, #65706B)' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🎁</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--dc-text, #1E2725)' }}>{t('donations.donationsTitle')}</div>
        </div>
      )}

      {/* In-Kind Donations Spatial Cards Grid */}
      <div className="responsive-card-grid">
        {filteredDonations.map((don) => (
          <div
            key={don._id}
            className="spatial-panel spatial-panel-hoverable"
            style={{
              padding: '1.35rem',
              background: 'var(--dc-elevated, #FFFDF8)',
              border: '1px solid var(--dc-border, #DCD3C3)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span className="badge badge-success">
                  {don.type?.toUpperCase() || t('donations.donationsTitle')}
                </span>
                <span className="micro-label" style={{ color: 'var(--dc-forest, #496B5A)' }}>
                  {don.status || t('common.verified')}
                </span>
              </div>

              <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--dc-text, #1E2725)', marginBottom: '0.35rem' }}>
                {don.resourceName}
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', marginBottom: '0.75rem' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.5rem', color: 'var(--dc-forest, #496B5A)' }}>
                  {don.quantity}
                </span>
                <span style={{ color: 'var(--dc-text-subtle, #65706B)', fontSize: '0.85rem' }}>
                  {don.unit || 'units'}
                </span>
              </div>

              <div
                style={{
                  background: 'var(--dc-surface, #F8F5EE)',
                  border: '1px solid var(--dc-border, #DCD3C3)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.65rem 0.85rem',
                  marginBottom: '1rem',
                  fontSize: '0.78rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem',
                }}
              >
                <div>👤 {t('donations.donorName')}: <strong style={{ color: 'var(--dc-text, #1E2725)' }}>{don.donor}</strong></div>
                <div>📍 {t('resources.destinationFacility')}: <strong style={{ color: 'var(--dc-forest, #496B5A)' }}>{don.destination}</strong></div>
                {don.blockchainTransactionId && (
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--dc-water, #5D8990)' }}>
                    🔒 {t('donations.txHash')}: {don.blockchainTransactionId}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedReceipt({
                transactionId: don.blockchainTransactionId || `TXN-${don._id}`,
                entityType: 'Donation',
                donorOrSource: don.donor,
                destination: don.destination,
                resourceName: don.resourceName,
                quantity: don.quantity,
                unit: don.unit || 'units',
                status: don.status || 'Verified on Ledger',
                timestamp: don.createdAt,
              })}
              className="btn btn-secondary btn-sm"
              style={{ width: '100%' }}
            >
              🔒 {t('donations.viewReceipt')}
            </button>
          </div>
        ))}
      </div>

      {/* Register Donation Modal */}
      {isFormOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1100,
            background: 'rgba(30, 39, 37, 0.4)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <div
            className="spatial-panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              background: 'var(--dc-elevated, #FFFDF8)',
              border: '1px solid var(--dc-border, #DCD3C3)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.12)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <span className="micro-label" style={{ color: 'var(--dc-forest, #496B5A)' }}>{t('resources.stage1')}</span>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--dc-text, #1E2725)' }}>{t('donations.makeDonation')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Close donation form"
                style={{ background: 'none', border: 'none', color: 'var(--dc-text-subtle, #65706B)', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {formError && (
              <div style={{ padding: '0.65rem 1rem', background: 'rgba(201, 75, 75, 0.08)', border: '1px solid rgba(201, 75, 75, 0.3)', borderRadius: 'var(--radius-xs)', color: 'var(--dc-emergency, #C94B4B)', fontSize: '0.82rem', marginBottom: '1rem', fontWeight: 600 }}>
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleDonationSubmit}>
              <div className="form-group">
                <label htmlFor="dc-don-donor" className="form-label">{t('donations.donorName')}</label>
                <input
                  id="dc-don-donor"
                  type="text"
                  required
                  className="form-input"
                  value={formData.donor}
                  onChange={(e) => setFormData({ ...formData, donor: e.target.value })}
                  placeholder="e.g. Red Cross India or Priya Nair"
                />
              </div>

              <div className="form-group">
                <label htmlFor="dc-don-type" className="form-label">{t('resources.itemCategory')}</label>
                <select
                  id="dc-don-type"
                  className="form-select"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                >
                  <option value="Medical Supplies">{t('offline.ambulance')}</option>
                  <option value="Food & Water">{t('resources.resourcesTitle')}</option>
                  <option value="Emergency Power">{t('offline.batteryPower')}</option>
                  <option value="Blankets & Shelter">{t('shelters.sheltersTitle')}</option>
                  <option value="Rescue Equipment">{t('offline.fireBrigade')}</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="dc-don-resource" className="form-label">{t('incidents.incidentDescription')}</label>
                <input
                  id="dc-don-resource"
                  type="text"
                  required
                  className="form-input"
                  value={formData.resourceName}
                  onChange={(e) => setFormData({ ...formData, resourceName: e.target.value })}
                  placeholder="e.g. 500 First Aid Trauma Packs with Antiseptics"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="form-group">
                  <label htmlFor="dc-don-qty" className="form-label">{t('resources.quantity')}</label>
                  <input
                    id="dc-don-qty"
                    type="number"
                    min="1"
                    required
                    className="form-input"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="dc-don-unit" className="form-label">{t('resources.unit')}</label>
                  <input
                    id="dc-don-unit"
                    type="text"
                    required
                    className="form-input"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="kits, boxes, pallets"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="dc-don-dest" className="form-label">{t('resources.destinationFacility')}</label>
                <input
                  id="dc-don-dest"
                  type="text"
                  required
                  className="form-input"
                  value={formData.destination}
                  onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                  placeholder="e.g. Central University Indoor Stadium"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="btn btn-secondary"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary"
                >
                  {submitting ? t('common.syncing') : t('donations.confirmDonation')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Blockchain Receipt Modal */}
      {selectedReceipt && (
        <BlockchainReceiptModal
          isOpen={Boolean(selectedReceipt)}
          record={selectedReceipt}
          item={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
};

export default DonationsPage;
