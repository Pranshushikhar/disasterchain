import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  CheckSquare,
  Square,
  WifiOff,
  Wifi,
  PhoneCall,
  GraduationCap,
  ShieldAlert,
  Copy,
  Check,
  MessageSquare,
  Plus,
  Trash2,
  HeartPulse,
  Info,
  ArrowRight,
  Compass,
} from 'lucide-react';
import { fetchPreparednessGuides } from '../services/api';
import {
  EMERGENCY_HOTLINES,
  OFFLINE_SAFETY_GUIDES,
  offlineEmergencyStorage,
} from '../services/offlineEmergencyService';
import offlineSyncService from '../services/offlineSyncService';
import { useTranslation } from '../i18n/i18n';

/**
 * Consolidated Safety Guides Hub (/safety, /guides, /preparedness, /offline):
 * Combines hazard preparedness instructions (Before, During, After),
 * Emergency Kit & Evacuation Checklists, Offline Emergency Plan & SMS Draft Composer,
 * and direct access to Disaster Academy courses & simulations.
 */
export default function ModernSafetyPage({ initialTab = 'guides' }) {
  const { t } = useTranslation();
  const location = useLocation();

  const resolveInitialTab = () => {
    const param = new URLSearchParams(location.search).get('tab');
    if (param && ['guides', 'checklist', 'offline'].includes(param)) return param;
    if (location.pathname.startsWith('/offline')) return 'offline';
    return initialTab || 'guides';
  };

  const [activeTab, setActiveTab] = useState(resolveInitialTab);
  const [backendGuides, setBackendGuides] = useState([]);
  const [loadingGuides, setLoadingGuides] = useState(true);
  const [selectedDisasterId, setSelectedDisasterId] = useState('Earthquake');
  const [phaseTab, setPhaseTab] = useState('during'); // 'before' | 'during' | 'after'

  // Checklists persisted locally
  const [kitChecklist, setKitChecklist] = useState(() => offlineEmergencyStorage.getKitChecklist());
  const [evacChecklist, setEvacChecklist] = useState(() => offlineEmergencyStorage.getEvacChecklist());

  // Offline status, personal contacts & medical consent
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [contacts, setContacts] = useState(() => offlineEmergencyStorage.getContacts());
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [hasMedicalConsent, setHasMedicalConsent] = useState(() => offlineEmergencyStorage.hasMedicalConsent());
  const [medicalInfo, setMedicalInfo] = useState(
    () =>
      offlineEmergencyStorage.getMedicalInfo() || {
        bloodType: 'Unknown',
        allergies: '',
        criticalConditions: '',
      }
  );
  const [smsStatusText, setSmsStatusText] = useState('EMERGENCY: Need assistance at my current location. Battery low.');
  const [smsCopied, setSmsCopied] = useState(false);
  const [syncState, setSyncState] = useState(() => offlineSyncService.getState());
  const [syncNotice, setSyncNotice] = useState('');

  useEffect(() => {
    setActiveTab(resolveInitialTab());
  }, [location.pathname, location.search]);

  useEffect(() => {
    const unsubscribe = offlineSyncService.subscribe((next) => setSyncState(next));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchPreparednessGuides()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setBackendGuides(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingGuides(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Merge backend guides with offline safety cache cleanly so guides remain readable online or offline
  const unifiedGuides = React.useMemo(() => {
    const map = new Map();
    backendGuides.forEach((g) => {
      if (g?.disasterType) {
        map.set(g.disasterType.toLowerCase(), {
          id: g.disasterType,
          name: g.disasterType,
          title: g.title || `${g.disasterType} Safety Protocol`,
          description: g.description || '',
          before: g.before || [],
          during: g.during || [],
          after: g.after || [],
          immediateAction: g.immediateAction || '',
          dos: g.dos || [],
          donts: g.donts || [],
        });
      }
    });
    OFFLINE_SAFETY_GUIDES.forEach((og) => {
      const key = og.disaster.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: og.disaster,
          name: og.disaster,
          title: og.title,
          description: `Offline cached safety guide (${og.lastVerified}).`,
          before: og.safetyPrecautions || [],
          during: og.immediateActions || [],
          after: [og.whenToEvacuate, og.whenToContactServices].filter(Boolean),
          dos: og.safetyPrecautions || [],
          donts: og.thingsToAvoid || [],
        });
      }
    });
    return Array.from(map.values());
  }, [backendGuides]);

  const currentGuide =
    unifiedGuides.find((g) => g.id.toLowerCase() === selectedDisasterId.toLowerCase()) || unifiedGuides[0];

  const toggleKitItem = (id) => {
    const next = kitChecklist.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i));
    setKitChecklist(next);
    offlineEmergencyStorage.saveKitChecklist(next);
  };

  const toggleEvacItem = (id) => {
    const next = evacChecklist.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i));
    setEvacChecklist(next);
    offlineEmergencyStorage.saveEvacChecklist(next);
  };

  const handleAddContact = (e) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;
    const updated = [
      ...contacts,
      { id: `c-${Date.now()}`, name: newContactName.trim(), phone: newContactPhone.trim(), relation: 'Personal' },
    ];
    setContacts(updated);
    offlineEmergencyStorage.saveContacts(updated);
    setNewContactName('');
    setNewContactPhone('');
  };

  const handleRemoveContact = (id) => {
    const updated = contacts.filter((c) => c.id !== id);
    setContacts(updated);
    offlineEmergencyStorage.saveContacts(updated);
  };

  const handleCopySmsDraft = () => {
    navigator.clipboard?.writeText(smsStatusText);
    setSmsCopied(true);
    setTimeout(() => setSmsCopied(false), 2500);
  };

  return (
    <div className="dc-page-shell" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div className="dc-section-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className={`badge ${isOnline ? 'badge-success' : 'badge-warning'}`}>
              {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              <span>{isOnline ? 'Online + Offline Cached' : 'Offline Mode Active'}</span>
            </span>
          </div>
          <h1 className="dc-section-title">{t('nav.safetyGuides', 'Disaster Safety Guides & Preparedness')}</h1>
          <p className="dc-section-subtitle-text">
            Step-by-step instructions before, during, and after disasters, plus checklists and offline emergency plans.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/academy" className="btn btn-outline btn-sm">
            <GraduationCap size={14} />
            <span>Disaster Academy Courses</span>
          </Link>
          <Link to="/academy/simulations" className="btn btn-primary btn-sm">
            <Compass size={14} />
            <span>Practice Simulations</span>
          </Link>
        </div>
      </div>

      {/* Main Hub Tabs */}
      <div className="dc-tabs-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'guides'}
          onClick={() => setActiveTab('guides')}
          className={`dc-tab-pill ${activeTab === 'guides' ? 'active' : ''}`}
        >
          <BookOpen size={15} />
          <span>Preparedness Guides ({unifiedGuides.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'checklist'}
          onClick={() => setActiveTab('checklist')}
          className={`dc-tab-pill ${activeTab === 'checklist' ? 'active' : ''}`}
        >
          <CheckSquare size={15} />
          <span>Emergency Kit & Evacuation Checklist</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'offline'}
          onClick={() => setActiveTab('offline')}
          className={`dc-tab-pill ${activeTab === 'offline' ? 'active' : ''}`}
        >
          <WifiOff size={15} />
          <span>Offline Plan, Contacts & SMS Draft</span>
        </button>
      </div>

      {/* TAB 1: PREPAREDNESS GUIDES */}
      {activeTab === 'guides' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Disaster Selector Chips */}
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {unifiedGuides.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedDisasterId(g.id)}
                  className={`btn btn-sm ${currentGuide?.id === g.id ? 'btn-primary' : 'btn-outline'}`}
                >
                  {g.name}
                </button>
              ))}
            </div>
          </div>

          {loadingGuides && backendGuides.length === 0 ? (
            <div className="dc-panel-card">
              <div className="dc-panel-card-body" style={{ color: '#64748B', fontSize: '0.88rem' }}>
                Loading safety guides...
              </div>
            </div>
          ) : currentGuide ? (
            <div className="dc-panel-card">
              <div className="dc-panel-card-header" style={{ flexWrap: 'wrap' }}>
                <div>
                  <h2 className="dc-panel-card-title" style={{ fontSize: '1.15rem' }}>
                    <ShieldAlert size={18} color="#DC2626" />
                    <span>{currentGuide.title}</span>
                  </h2>
                  {currentGuide.description && (
                    <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#475569' }}>
                      {currentGuide.description}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  {[
                    { id: 'before', label: 'Before' },
                    { id: 'during', label: 'During (Immediate)' },
                    { id: 'after', label: 'After & Recovery' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPhaseTab(p.id)}
                      className={`btn btn-sm ${phaseTab === p.id ? 'btn-primary' : 'btn-outline'}`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {phaseTab === 'during' && currentGuide.immediateAction && (
                  <div
                    style={{
                      padding: '14px 16px',
                      borderRadius: '8px',
                      background: '#FEF2F2',
                      border: '1px solid #FECACA',
                      color: '#7F1D1D',
                      fontSize: '0.9rem',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong style={{ display: 'block', marginBottom: '4px' }}>Immediate Action</strong>
                    {currentGuide.immediateAction}
                  </div>
                )}

                <div>
                  <h3 style={{ fontSize: '0.96rem', fontWeight: 700, color: '#0F172A', margin: '0 0 10px' }}>
                    {phaseTab === 'before'
                      ? 'Preparation Steps (Before)'
                      : phaseTab === 'during'
                      ? 'Safety Steps During the Event'
                      : 'Recovery & Safety After the Event'}
                  </h3>
                  <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px', color: '#334155', fontSize: '0.9rem', lineHeight: 1.5 }}>
                    {(currentGuide[phaseTab] && currentGuide[phaseTab].length > 0
                      ? currentGuide[phaseTab]
                      : ['Monitor local authorities and dial 112 in an immediate emergency.']
                    ).map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>

                {(currentGuide.dos?.length > 0 || currentGuide.donts?.length > 0) && (
                  <div className="grid-cols-2">
                    <div style={{ padding: '14px', borderRadius: '8px', background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                      <strong style={{ color: '#15803D', fontSize: '0.88rem', display: 'block', marginBottom: '8px' }}>
                        Recommended Actions (Do)
                      </strong>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.84rem', color: '#166534', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {currentGuide.dos.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>

                    <div style={{ padding: '14px', borderRadius: '8px', background: '#FEF2F2', border: '1px solid #FECACA' }}>
                      <strong style={{ color: '#B91C1C', fontSize: '0.88rem', display: 'block', marginBottom: '8px' }}>
                        Actions to Avoid (Do Not)
                      </strong>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.84rem', color: '#991B1B', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {currentGuide.donts.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 2: EMERGENCY KIT & EVACUATION CHECKLIST */}
      {activeTab === 'checklist' && (
        <div className="grid-cols-2">
          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">72-Hour Emergency Kit Checklist</h2>
              <span className="badge badge-info">
                {kitChecklist.filter((i) => i.checked).length} / {kitChecklist.length} Packed
              </span>
            </div>
            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {kitChecklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleKitItem(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${item.checked ? '#99F6E4' : '#E2E8F0'}`,
                    background: item.checked ? '#F0FDFA' : '#FFFFFF',
                    textAlign: 'left',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  {item.checked ? (
                    <CheckSquare size={18} color="#0F766E" style={{ flexShrink: 0, marginTop: '1px' }} />
                  ) : (
                    <Square size={18} color="#94A3B8" style={{ flexShrink: 0, marginTop: '1px' }} />
                  )}
                  <span style={{ fontSize: '0.86rem', color: item.checked ? '#0F766E' : '#0F172A', textDecoration: item.checked ? 'line-through' : 'none' }}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="dc-panel-card">
            <div className="dc-panel-card-header">
              <h2 className="dc-panel-card-title">Rapid Evacuation Checklist</h2>
              <span className="badge badge-success">
                {evacChecklist.filter((i) => i.checked).length} / {evacChecklist.length} Ready
              </span>
            </div>
            <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {evacChecklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleEvacItem(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: `1px solid ${item.checked ? '#99F6E4' : '#E2E8F0'}`,
                    background: item.checked ? '#F0FDFA' : '#FFFFFF',
                    textAlign: 'left',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  {item.checked ? (
                    <CheckSquare size={18} color="#0F766E" style={{ flexShrink: 0, marginTop: '1px' }} />
                  ) : (
                    <Square size={18} color="#94A3B8" style={{ flexShrink: 0, marginTop: '1px' }} />
                  )}
                  <span style={{ fontSize: '0.86rem', color: item.checked ? '#0F766E' : '#0F172A', textDecoration: item.checked ? 'line-through' : 'none' }}>
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OFFLINE MODE, PERSONAL PLAN & SMS DRAFT COMPOSER */}
      {activeTab === 'offline' && (
        <div className="grid-cols-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Offline Personal Contacts */}
            <div className="dc-panel-card">
              <div className="dc-panel-card-header">
                <h2 className="dc-panel-card-title">
                  <PhoneCall size={16} color="#0F2942" />
                  <span>Saved Local Emergency Contacts</span>
                </h2>
              </div>
              <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748B' }}>
                  Stored only in your browser local storage so they remain readable even without mobile data.
                </p>

                {contacts.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      background: '#F8FAFC',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.86rem', color: '#0F172A' }}>{c.name}</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748B' }}>{c.phone || 'No number saved'}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="btn btn-outline btn-sm">Dial</a>
                      )}
                      <button type="button" onClick={() => handleRemoveContact(c.id)} className="btn btn-ghost btn-sm" aria-label="Remove contact">
                        <Trash2 size={14} color="#DC2626" />
                      </button>
                    </div>
                  </div>
                ))}

                <form onSubmit={handleAddContact} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                  <input
                    type="text"
                    className="form-input"
                    style={{ flex: '1 1 130px' }}
                    placeholder="Contact name"
                    value={newContactName}
                    onChange={(e) => setNewContactName(e.target.value)}
                  />
                  <input
                    type="tel"
                    className="form-input"
                    style={{ flex: '1 1 130px' }}
                    placeholder="Phone number"
                    value={newContactPhone}
                    onChange={(e) => setNewContactPhone(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={14} />
                    <span>Save</span>
                  </button>
                </form>
              </div>
            </div>

            {/* Medical Card Consent */}
            <div className="dc-panel-card">
              <div className="dc-panel-card-header">
                <h2 className="dc-panel-card-title">
                  <HeartPulse size={16} color="#DC2626" />
                  <span>Local Medical Reference Card</span>
                </h2>
              </div>
              <div className="dc-panel-card-body">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', color: '#334155', marginBottom: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={hasMedicalConsent}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setHasMedicalConsent(val);
                      offlineEmergencyStorage.setMedicalConsent(val);
                    }}
                  />
                  <span>Store basic medical details locally on this device for offline access</span>
                </label>

                {hasMedicalConsent && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Blood Group (e.g. O+)"
                      value={medicalInfo.bloodType || ''}
                      onChange={(e) => {
                        const next = { ...medicalInfo, bloodType: e.target.value };
                        setMedicalInfo(next);
                        offlineEmergencyStorage.saveMedicalInfo(next);
                      }}
                    />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Allergies / Critical Medications"
                      value={medicalInfo.allergies || ''}
                      onChange={(e) => {
                        const next = { ...medicalInfo, allergies: e.target.value };
                        setMedicalInfo(next);
                        offlineEmergencyStorage.saveMedicalInfo(next);
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Queued Offline Sync Panel, SMS Draft Generator & Academy Link */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Queued / Failed Offline Emergency Requests */}
            <div className="dc-panel-card">
              <div className="dc-panel-card-header">
                <h2 className="dc-panel-card-title">
                  <ShieldAlert size={16} color="#B45309" />
                  <span>Offline Request Queue ({syncState.pendingCount || 0})</span>
                </h2>
              </div>
              <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {syncNotice && (
                  <div className="dc-honest-notice" role="status">
                    {syncNotice}
                  </div>
                )}
                {(!syncState.queue || syncState.queue.length === 0) ? (
                  <div style={{ fontSize: '0.82rem', color: '#64748B' }}>
                    No unsent offline SOS or incident drafts pending on this device.
                  </div>
                ) : (
                  syncState.queue.map((item) => (
                    <div
                      key={item.queueId}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: `1px solid ${item.status === 'FAILED' ? '#FECACA' : '#FDE68A'}`,
                        background: item.status === 'FAILED' ? '#FEF2F2' : '#FFFBEB',
                        fontSize: '0.82rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '6px' }}>
                        <strong style={{ color: '#0F172A' }}>
                          {item.type === 'sos' ? 'SOS Draft' : 'Incident Draft'} · {item.queueId}
                        </strong>
                        <span className={`badge ${item.status === 'FAILED' ? 'badge-critical' : 'badge-warning'}`}>
                          {item.status === 'FAILED' ? 'Failed — Needs Attention' : item.status === 'SYNCING' ? 'Submitting...' : 'Saved Locally'}
                        </span>
                      </div>
                      {item.lastError && (
                        <div style={{ color: '#B91C1C', fontSize: '0.76rem', marginBottom: '6px' }}>
                          Error: {item.lastError}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                        <button
                          type="button"
                          disabled={!isOnline || item.status === 'SYNCING'}
                          onClick={async () => {
                            const res = await offlineSyncService.syncSingleItem(item.queueId);
                            setSyncNotice(
                              res.success
                                ? `Confirmed by backend (${res.data?.requestId || res.data?.incidentId || item.queueId}).`
                                : `Sync failed: ${res.message}`
                            );
                          }}
                          className="btn btn-primary btn-sm"
                        >
                          {item.type === 'sos' ? 'Confirm & Send SOS' : 'Retry Upload'}
                        </button>
                        <button
                          type="button"
                          onClick={() => offlineSyncService.removeQueueItem(item.queueId)}
                          className="btn btn-outline btn-sm"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="dc-panel-card">
              <div className="dc-panel-card-header">
                <h2 className="dc-panel-card-title">
                  <MessageSquare size={16} color="#0F2942" />
                  <span>Low-Connectivity SMS Draft Composer</span>
                </h2>
              </div>
              <div className="dc-panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="dc-honest-notice">
                  <Info size={16} color="#0F2942" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>
                    DisasterChain prepares the SMS text below on your device. Opening SMS launches your phone’s native messaging app — DisasterChain does <strong>not</strong> transmit or confirm SMS delivery automatically.
                  </span>
                </div>

                <textarea
                  rows={4}
                  className="form-textarea"
                  value={smsStatusText}
                  onChange={(e) => setSmsStatusText(e.target.value)}
                />

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={handleCopySmsDraft} className="btn btn-outline btn-sm">
                    {smsCopied ? <Check size={14} color="#0F766E" /> : <Copy size={14} />}
                    <span>{smsCopied ? 'Draft Copied' : 'Copy SMS Draft'}</span>
                  </button>
                  <a href={`sms:?body=${encodeURIComponent(smsStatusText)}`} className="btn btn-primary btn-sm">
                    <MessageSquare size={14} />
                    <span>Open Device SMS App</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="dc-panel-card">
              <div className="dc-panel-card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div>
                  <strong style={{ color: '#0F172A', fontSize: '0.94rem' }}>Disaster Academy & Branching Simulations</strong>
                  <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                    Complete structured preparedness lessons and interactive response drills.
                  </p>
                </div>
                <Link to="/academy" className="btn btn-outline btn-sm" style={{ flexShrink: 0 }}>
                  <span>Open Academy</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
