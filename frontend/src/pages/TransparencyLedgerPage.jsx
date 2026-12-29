import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  PackageCheck,
  Truck,
  HeartHandshake,
  Search,
  RefreshCw,
  Copy,
  Check,
  Info,
  PlusCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  fetchBlockchainTransactions,
  fetchBlockchainStats,
  verifyBlockchainIntegrity,
  fetchIncidents,
  fetchDonations,
  createDonation,
  fetchDistributions,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import BlockchainReceiptModal from '../components/BlockchainReceiptModal';
import ResourceJourneyModal from '../components/ResourceJourneyModal';
import { useTranslation } from '../i18n/i18n';

/**
 * Unified Relief Transparency Hub (/transparency, /donations, /resource-tracking, /explorer):
 * Consolidates In-Kind Donations, Distribution Supply Journeys, Incident Verification Proofs,
 * and Prototype SHA-256 Audit Ledger Verification.
 */
export default function TransparencyLedgerPage({ initialTab = 'relief' }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();

  const resolveTab = () => {
    const param = new URLSearchParams(location.search).get('tab');
    if (param && ['relief', 'donations', 'distributions', 'verifier'].includes(param)) return param;
    if (location.pathname.startsWith('/donations')) return 'donations';
    if (location.pathname.startsWith('/resource-tracking')) return 'distributions';
    return initialTab || 'relief';
  };

  const [activeTab, setActiveTab] = useState(resolveTab);

  // Operational data states
  const [records, setRecords] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [donations, setDonations] = useState([]);
  const [distributions, setDistributions] = useState([]);
  const [chainStats, setChainStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filters
  const [search, setSearch] = useState('');
  const [filterEntity, setFilterEntity] = useState('ALL');

  // Hash verifier state
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  // Modals & notifications
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [selectedJourney, setSelectedJourney] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // In-Kind Donation Pledge Form (Strictly Non-Monetary Relief Supplies)
  const [showDonationForm, setShowDonationForm] = useState(false);
  const [donationForm, setDonationForm] = useState({
    donor: user?.name || '',
    type: 'Medical Supplies',
    resourceName: '',
    quantity: 50,
    unit: 'kits',
    destination: 'Central University Indoor Stadium Shelter',
  });
  const [submittingDonation, setSubmittingDonation] = useState(false);
  const [donationFeedback, setDonationFeedback] = useState('');

  useEffect(() => {
    setActiveTab(resolveTab());
  }, [location.pathname, location.search]);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [bcRes, incRes, donRes, distRes, statsRes] = await Promise.allSettled([
        fetchBlockchainTransactions(),
        fetchIncidents(),
        fetchDonations(),
        fetchDistributions(),
        fetchBlockchainStats(),
      ]);
      setRecords(bcRes.status === 'fulfilled' && Array.isArray(bcRes.value) ? bcRes.value : []);
      setIncidents(incRes.status === 'fulfilled' && Array.isArray(incRes.value) ? incRes.value : []);
      setDonations(donRes.status === 'fulfilled' && Array.isArray(donRes.value) ? donRes.value : []);
      setDistributions(distRes.status === 'fulfilled' && Array.isArray(distRes.value) ? distRes.value : []);
      setChainStats(statsRes.status === 'fulfilled' ? statsRes.value : null);
      if (bcRes.status === 'rejected' && donRes.status === 'rejected') {
        setError('Unable to load relief transparency records from backend server.');
      }
    } catch (err) {
      setError('Unable to load transparency data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopyId = (id) => {
    if (!id) return;
    navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Kept intact for test suite compatibility & interactive hash verification
  const handleVerifyProof = async (e) => {
    if (e) e.preventDefault();
    if (!verifyInput.trim()) return;
    setVerifying(true);
    setVerifyError('');
    setVerifyResult(null);

    try {
      const res = await verifyBlockchainIntegrity(verifyInput.trim());
      if (res && res.success && res.data) {
        setVerifyResult(res.data);
      } else {
        setVerifyError(res?.message || 'Verification failed: record not found on server.');
      }
    } catch (err) {
      setVerifyError(err.response?.data?.message || 'No matching record found in backend ledger.');
    } finally {
      setVerifying(false);
    }
  };

  const handleCreateDonation = async (e) => {
    e.preventDefault();
    setDonationFeedback('');
    if (!donationForm.donor.trim() || !donationForm.resourceName.trim()) {
      setDonationFeedback('Please enter donor/agency name and supply item details.');
      return;
    }
    setSubmittingDonation(true);
    try {
      const res = await createDonation({
        donor: donationForm.donor.trim(),
        type: donationForm.type,
        resourceName: donationForm.resourceName.trim(),
        quantity: Number(donationForm.quantity) || 1,
        unit: donationForm.unit.trim() || 'units',
        destination: donationForm.destination.trim(),
      });
      const newDon = res.data || res;
      setDonations((prev) => [newDon, ...prev]);
      if (res.blockchain) {
        setRecords((prev) => [res.blockchain, ...prev]);
        setSelectedReceipt(res.blockchain);
      }
      setShowDonationForm(false);
      setDonationForm((prev) => ({ ...prev, resourceName: '', quantity: 50 }));
    } catch (err) {
      setDonationFeedback(err.response?.data?.message || 'Failed to record relief supply donation.');
    } finally {
      setSubmittingDonation(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (filterEntity !== 'ALL' && r.entityType?.toLowerCase() !== filterEntity.toLowerCase()) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return (
          r.transactionId?.toLowerCase().includes(s) ||
          r.resourceName?.toLowerCase().includes(s) ||
          r.donorOrSource?.toLowerCase().includes(s) ||
          r.destination?.toLowerCase().includes(s) ||
          r.blockHash?.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [records, filterEntity, search]);

  const verifiedIncidents = useMemo(
    () =>
      incidents.filter(
        (inc) =>
          inc.verificationStatus === 'Officially Verified' ||
          inc.verificationStatus === 'Community Corroborated' ||
          inc.status === 'Officially Verified' ||
          inc.status === 'Resolved' ||
          Boolean(inc.blockchainTransactionId)
      ),
    [incidents]
  );

  return (
    <div className="dc-page-shell" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Card */}
      <div className="dc-section-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
            <span className="badge badge-info">Prototype SHA-256 Audit Ledger</span>
            <span style={{ fontSize: '0.76rem', color: '#64748B', fontWeight: 600 }}>
              In-Kind Relief Supply Verification (No Money Processing)
            </span>
          </div>
          <h1 className="dc-section-title">{t('transparency.transparencyTitle', 'Relief Transparency & Audit Ledger')}</h1>
          <p className="dc-section-subtitle-text">
            Track in-kind relief donations, distribution stages, verified incident records, and cryptographic SHA-256 block proofs.
          </p>
        </div>

        <button type="button" onClick={loadData} className="btn btn-outline btn-sm">
          <RefreshCw size={14} />
          <span>{t('common.refresh', 'Refresh')}</span>
        </button>
      </div>

      {/* Honest Prototype Notice */}
      <div className="dc-honest-notice">
        <Info size={16} color="#0F2942" style={{ flexShrink: 0, marginTop: '2px' }} />
        <span>
          <strong>Prototype Audit Ledger Disclosure:</strong> What is recorded: relief supply batches, distribution stages, verified incident IDs, and timestamps in MongoDB. What is cryptographically verified: local <code>SHA-256</code> payload hashes and <code>previousBlockHash</code> chain links checked by backend integrity APIs. What remains a prototype: <code>DisasterLedger.sol</code> is a standalone Solidity reference contract and records here are <strong>not</strong> broadcast on Ethereum or any public blockchain network, and no real money payments are processed.
        </span>
      </div>

      {/* 4 Compact Summary Metrics */}
      <div className="dc-kpi-row-4">
        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #0F2942' }} onClick={() => setActiveTab('relief')}>
          <div className="dc-home-kpi-label">
            <span>Ledger Blocks</span>
            <ShieldCheck size={15} color="#0F2942" />
          </div>
          <div className="dc-home-kpi-value">{loading ? '...' : chainStats?.totalBlocks ?? records.length}</div>
          <div className="dc-home-kpi-meta">SHA-256 linked records</div>
        </div>

        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #0F766E' }} onClick={() => setActiveTab('donations')}>
          <div className="dc-home-kpi-label">
            <span>In-Kind Donations</span>
            <HeartHandshake size={15} color="#0F766E" />
          </div>
          <div className="dc-home-kpi-value">{loading ? '...' : donations.length}</div>
          <div className="dc-home-kpi-meta">Logged supply batches</div>
        </div>

        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #0284C7' }} onClick={() => setActiveTab('distributions')}>
          <div className="dc-home-kpi-label">
            <span>Distributions</span>
            <Truck size={15} color="#0284C7" />
          </div>
          <div className="dc-home-kpi-value">{loading ? '...' : distributions.length}</div>
          <div className="dc-home-kpi-meta">Supply journey records</div>
        </div>

        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #15803D' }} onClick={() => setActiveTab('verifier')}>
          <div className="dc-home-kpi-label">
            <span>Verified Incidents</span>
            <PackageCheck size={15} color="#15803D" />
          </div>
          <div className="dc-home-kpi-value">{loading ? '...' : verifiedIncidents.length}</div>
          <div className="dc-home-kpi-meta">
            Integrity: {chainStats?.isChainIntact === false ? 'Mismatch Flagged' : 'Valid'}
          </div>
        </div>
      </div>

      {/* Unified Tabs */}
      <div className="dc-tabs-bar" role="tablist">
        {[
          { id: 'relief', label: `Audit Ledger (${records.length})`, icon: ShieldCheck },
          { id: 'donations', label: `In-Kind Donations (${donations.length})`, icon: HeartHandshake },
          { id: 'distributions', label: `Supply Journeys (${distributions.length})`, icon: Truck },
          { id: 'verifier', label: 'Hash & Incident Verifier', icon: PackageCheck },
        ].map((tab) => {
          const IconComp = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`dc-tab-pill ${activeTab === tab.id ? 'active' : ''}`}
            >
              <IconComp size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {error && <div className="dc-honest-notice">{error}</div>}

      {/* TAB 1: AUDIT LEDGER */}
      {activeTab === 'relief' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '360px' }}>
                <Search size={15} style={{ position: 'absolute', left: '12px', top: '12px', color: '#64748B' }} />
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '36px' }}
                  placeholder="Search Txn ID, block hash, donor, or item..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={filterEntity}
                onChange={(e) => setFilterEntity(e.target.value)}
              >
                <option value="ALL">All Record Types</option>
                <option value="Donation">Donations</option>
                <option value="Distribution">Distributions</option>
                <option value="IncidentVerification">Incident Verifications</option>
              </select>
            </div>
          </div>

          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Block #</th>
                  <th>Transaction ID</th>
                  <th>Type</th>
                  <th>Resource</th>
                  <th>Destination</th>
                  <th>SHA-256 Hash</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>Loading ledger...</td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>No matching ledger records found.</td>
                  </tr>
                ) : (
                  filteredRecords.map((r) => (
                    <tr key={r._id || r.transactionId}>
                      <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>#{r.blockNumber || '—'}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{r.transactionId}</td>
                      <td><span className="badge badge-info">{r.entityType}</span></td>
                      <td><strong>{r.quantity} {r.unit}</strong> · {r.resourceName}</td>
                      <td>{r.destination || 'Central Hub'}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: '#0F766E' }}>
                            {r.blockHash ? `${r.blockHash.slice(0, 14)}...` : '—'}
                          </span>
                          {r.blockHash && (
                            <button
                              type="button"
                              onClick={() => handleCopyId(r.blockHash)}
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '2px 4px' }}
                              title="Copy Hash"
                            >
                              {copiedId === r.blockHash ? <Check size={12} color="#0F766E" /> : <Copy size={12} />}
                            </button>
                          )}
                        </div>
                      </td>
                      <td>
                        <button type="button" onClick={() => setSelectedReceipt(r)} className="btn btn-outline btn-sm">
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: IN-KIND DONATIONS */}
      {activeTab === 'donations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <strong style={{ color: '#0F172A', fontSize: '0.96rem' }}>In-Kind Supply Donations Log</strong>
                <div style={{ fontSize: '0.8rem', color: '#64748B' }}>
                  Physical relief supply logging only — no real-money transactions or payment processing.
                </div>
              </div>
              <button type="button" onClick={() => setShowDonationForm((v) => !v)} className="btn btn-primary btn-sm">
                <PlusCircle size={14} />
                <span>{showDonationForm ? 'Close Form' : 'Log In-Kind Supplies'}</span>
              </button>
            </div>
          </div>

          {showDonationForm && (
            <div className="dc-panel-card">
              <div className="dc-panel-card-body">
                {donationFeedback && (
                  <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#FEF2F2', color: '#B91C1C', marginBottom: '12px', fontSize: '0.84rem' }}>
                    {donationFeedback}
                  </div>
                )}
                <form onSubmit={handleCreateDonation}>
                  <div className="grid-cols-3">
                    <div className="form-group">
                      <label className="form-label">Donor / Organization *</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={donationForm.donor}
                        onChange={(e) => setDonationForm({ ...donationForm, donor: e.target.value })}
                        placeholder="Organization or Donor Name"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Supply Category</label>
                      <select
                        className="form-select"
                        value={donationForm.type}
                        onChange={(e) => setDonationForm({ ...donationForm, type: e.target.value })}
                      >
                        <option value="Medical Supplies">Medical Supplies</option>
                        <option value="Food & Water">Food & Water</option>
                        <option value="Blankets & Shelter">Blankets & Shelter</option>
                        <option value="Emergency Power">Emergency Power</option>
                        <option value="Rescue Equipment">Rescue Equipment</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Item Description *</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={donationForm.resourceName}
                        onChange={(e) => setDonationForm({ ...donationForm, resourceName: e.target.value })}
                        placeholder="e.g. Trauma First Aid Kits"
                      />
                    </div>
                  </div>

                  <div className="grid-cols-3">
                    <div className="form-group">
                      <label className="form-label">Quantity</label>
                      <input
                        type="number"
                        min={1}
                        className="form-input"
                        value={donationForm.quantity}
                        onChange={(e) => setDonationForm({ ...donationForm, quantity: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Unit</label>
                      <input
                        type="text"
                        className="form-input"
                        value={donationForm.unit}
                        onChange={(e) => setDonationForm({ ...donationForm, unit: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Destination Shelter</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={donationForm.destination}
                        onChange={(e) => setDonationForm({ ...donationForm, destination: e.target.value })}
                      />
                    </div>
                  </div>

                  <button type="submit" disabled={submittingDonation} className="btn btn-primary btn-sm">
                    {submittingDonation ? 'Recording...' : 'Record Donation & Generate Proof'}
                  </button>
                </form>
              </div>
            </div>
          )}

          <div className="responsive-card-grid">
            {donations.map((don) => (
              <div key={don._id || don.donationId} className="dc-panel-card">
                <div className="dc-panel-card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span className="badge badge-success">{don.type}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: '#64748B' }}>
                      {don.donationId || 'IN-KIND'}
                    </span>
                  </div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
                    {don.quantity} {don.unit} — {don.resourceName}
                  </h3>
                  <div style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '10px' }}>
                    From: <strong>{don.donor}</strong> → To: <strong>{don.destination}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedJourney({ ...don, resourceName: don.resourceName })}
                    className="btn btn-outline btn-sm"
                    style={{ width: '100%' }}
                  >
                    View Supply Journey
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DISTRIBUTIONS TIMELINE */}
      {activeTab === 'distributions' && (
        <div className="dc-panel-card">
          <div className="dc-panel-card-header">
            <h2 className="dc-panel-card-title">Relief Supply Distribution Shipments ({distributions.length})</h2>
          </div>
          <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {distributions.length === 0 ? (
              <div className="dc-honest-notice">No active supply distribution records available yet.</div>
            ) : (
              distributions.map((dist) => (
                <div
                  key={dist._id || dist.distributionId}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    background: '#F8FAFC',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <strong style={{ fontSize: '0.94rem', color: '#0F172A' }}>
                        {dist.quantity} {dist.unit} · {dist.resourceName}
                      </strong>
                      <span className="badge badge-info">{dist.status}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                      Route: {dist.source || 'Central Depot'} → {dist.destination} · Handler: {dist.responsibleOrganization || 'Relief Team'}
                    </div>
                  </div>

                  <button type="button" onClick={() => setSelectedJourney(dist)} className="btn btn-outline btn-sm">
                    Inspect Timeline
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: HASH VERIFIER & VERIFIED INCIDENT PROOFS */}
      {activeTab === 'verifier' && (
        <div className="grid-cols-2">
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">Verify Record Hash or Transaction ID</h2>
            </div>
            <div className="dc-panel-card-body">
              <form onSubmit={handleVerifyProof} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter Transaction ID (e.g. TXN-...) or SHA-256 Block Hash (0x...)"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                />
                <button type="submit" disabled={verifying} className="btn btn-primary btn-sm">
                  {verifying ? 'Verifying...' : 'Verify Integrity'}
                </button>
              </form>

              {verifyError && (
                <div style={{ marginTop: '14px', padding: '12px', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
                  <XCircle size={16} />
                  <span>{verifyError}</span>
                </div>
              )}

              {verifyResult && (
                <div style={{ marginTop: '14px', padding: '14px', borderRadius: '8px', background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#166534', fontSize: '0.84rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, marginBottom: '6px' }}>
                    <CheckCircle2 size={16} />
                    <span>Hash Verified on DisasterChain Backend Ledger (#{verifyResult.blockNumber})</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', wordBreak: 'break-all' }}>
                    Txn: {verifyResult.transactionId} · Hash: {verifyResult.blockHash}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">Verified Incident Records ({verifiedIncidents.length})</h2>
            </div>
            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {verifiedIncidents.length === 0 ? (
                <div className="dc-honest-notice">No verified incident proofs recorded yet.</div>
              ) : (
                verifiedIncidents.map((inc) => (
                  <div
                    key={inc._id || inc.incidentId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      background: '#F8FAFC',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <strong style={{ fontSize: '0.86rem', color: '#0F172A' }}>{inc.title}</strong>
                      <span className="badge badge-success">{inc.verificationStatus || inc.status}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748B', fontFamily: 'var(--font-mono)' }}>
                      {inc.blockchainTransactionId ? `Proof: ${inc.blockchainTransactionId}` : `Ticket: ${inc.incidentId || inc._id}`}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {selectedReceipt && (
        <BlockchainReceiptModal
          isOpen={Boolean(selectedReceipt)}
          record={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {selectedJourney && (
        <ResourceJourneyModal
          isOpen={Boolean(selectedJourney)}
          resourceData={selectedJourney}
          onClose={() => setSelectedJourney(null)}
        />
      )}
    </div>
  );
}
