import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  HeartPulse,
  MapPin,
  PhoneCall,
  Navigation,
  RefreshCw,
  Search,
  Map as MapIcon,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { fetchShelters, fetchResources } from '../services/api';
import ShelterDetailModal from '../components/ShelterDetailModal';
import ResourceDetailModal from '../components/ResourceDetailModal';
import { useTranslation } from '../i18n/i18n';

/**
 * Consolidated Shelters & Essential Resources Directory
 * Merges Shelter Capacity Tracking (/shelters) and Hospitals/Emergency Services (/resources).
 */
const SheltersPage = ({ initialTab = 'shelters' }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);

  const incidentTitle = searchParams.get('incident') || location.state?.incidentTitle;
  const incidentLat = parseFloat(searchParams.get('lat') || location.state?.latitude);
  const incidentLon = parseFloat(searchParams.get('lon') || location.state?.longitude);
  const hasIncidentContext = Boolean(incidentTitle || (!isNaN(incidentLat) && !isNaN(incidentLon)));

  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    urlTab === 'resources' || location.pathname === '/resources' ? 'resources' : initialTab
  );

  useEffect(() => {
    const paramTab = new URLSearchParams(location.search).get('tab');
    if (paramTab === 'resources' || location.pathname === '/resources') {
      setActiveTab('resources');
    } else if (paramTab === 'shelters') {
      setActiveTab('shelters');
    }
  }, [location.search, location.pathname]);

  // Shelters State
  const [shelters, setShelters] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [usingCachedData, setUsingCachedData] = useState(false);

  const formatTimestamp = (d) => {
    if (!d) return null;
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return null;
    return dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  // Filters
  const [filterFacility, setFilterFacility] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterResType, setFilterResType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail Modals
  const [selectedShelter, setSelectedShelter] = useState(null);
  const [selectedResource, setSelectedResource] = useState(null);

  const loadDirectoryData = async () => {
    setLoading(true);
    setError('');
    try {
      const [shelterRes, resourceRes] = await Promise.allSettled([
        fetchShelters(),
        fetchResources(),
      ]);
      const sArr = shelterRes.status === 'fulfilled' && Array.isArray(shelterRes.value) ? shelterRes.value : [];
      const rArr = resourceRes.status === 'fulfilled' && Array.isArray(resourceRes.value) ? resourceRes.value : [];
      setShelters(sArr);
      setResources(rArr);
      setUsingCachedData(Boolean(sArr._isCached || rArr._isCached));
      if (shelterRes.status === 'rejected' && resourceRes.status === 'rejected') {
        setError('Unable to load shelter and essential service records from server.');
      }
    } catch (err) {
      setError('Unable to load directory data from server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectoryData();
  }, []);

  const filteredShelters = useMemo(() => {
    return shelters.filter((s) => {
      if (filterFacility !== 'ALL') {
        const hasFacility = s.facilities?.some((f) =>
          f.toLowerCase().includes(filterFacility.toLowerCase())
        );
        if (!hasFacility) return false;
      }
      if (filterStatus !== 'ALL') {
        if (filterStatus === 'Available') {
          if (s.status !== 'Open' || s.capacity - s.occupancy <= 0) return false;
        } else if (filterStatus === 'Full') {
          if (s.status !== 'Full' && s.occupancy < s.capacity) return false;
        } else if (s.status !== filterStatus) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const mName = s.name?.toLowerCase().includes(q);
        const mAddr = s.address?.toLowerCase().includes(q);
        const mFac = s.facilities?.some((f) => f.toLowerCase().includes(q));
        if (!mName && !mAddr && !mFac) return false;
      }
      return true;
    });
  }, [shelters, filterFacility, filterStatus, searchQuery]);

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (filterResType !== 'ALL' && r.type?.toLowerCase() !== filterResType.toLowerCase()) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const mName = r.name?.toLowerCase().includes(q);
        const mType = r.type?.toLowerCase().includes(q);
        const mAddr = r.address?.toLowerCase().includes(q);
        const mPhone = r.phone?.toLowerCase().includes(q);
        if (!mName && !mType && !mAddr && !mPhone) return false;
      }
      return true;
    });
  }, [resources, filterResType, searchQuery]);

  const totalCapacity = useMemo(() => shelters.reduce((acc, s) => acc + (Number(s.capacity) || 0), 0), [shelters]);
  const totalOccupancy = useMemo(() => shelters.reduce((acc, s) => acc + (Number(s.occupancy) || 0), 0), [shelters]);
  const totalAvailableBeds = Math.max(0, totalCapacity - totalOccupancy);
  const openSheltersCount = useMemo(() => shelters.filter((s) => s.status === 'Open' && s.capacity - s.occupancy > 0).length, [shelters]);

  const recommendedShelter = useMemo(() => {
    if (!hasIncidentContext) return null;
    const openList = shelters.filter((s) => s.status === 'Open' && s.capacity - s.occupancy > 0);
    if (openList.length === 0) return null;
    if (!isNaN(incidentLat) && !isNaN(incidentLon)) {
      return [...openList].sort((a, b) => {
        const distA = Math.hypot((a.latitude || 0) - incidentLat, (a.longitude || 0) - incidentLon);
        const distB = Math.hypot((b.latitude || 0) - incidentLat, (b.longitude || 0) - incidentLon);
        return distA - distB;
      })[0];
    }
    return [...openList].sort((a, b) => (b.capacity - b.occupancy) - (a.capacity - a.occupancy))[0];
  }, [shelters, hasIncidentContext, incidentLat, incidentLon]);

  return (
    <div className="dc-page-shell" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div className="dc-section-header-card">
        <div>
          <h1 className="dc-section-title">{t('nav.sheltersResources', 'Shelters & Emergency Resources')}</h1>
          <p className="dc-section-subtitle-text">
            {t('shelters.shelterSubtitle', 'Verify open relief shelters, available bed capacity, hospitals, fire stations, and civil facilities.')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => navigate('/map')} className="btn btn-outline btn-sm">
            <MapIcon size={14} />
            <span>View on Map</span>
          </button>
          <button type="button" onClick={loadDirectoryData} className="btn btn-primary btn-sm">
            <RefreshCw size={14} />
            <span>{t('common.refresh', 'Refresh')}</span>
          </button>
        </div>
      </div>

      {/* 4 Real Metric Summary Cards */}
      <div className="dc-kpi-row-4">
        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #0F766E' }} onClick={() => setActiveTab('shelters')}>
          <div className="dc-home-kpi-label">
            <span>{t('shelters.availableBeds', 'Available Beds')}</span>
            <Building2 size={15} color="#0F766E" />
          </div>
          <div className="dc-home-kpi-value" style={{ color: '#0F766E' }}>
            {loading ? '...' : totalAvailableBeds.toLocaleString()}
          </div>
          <div className="dc-home-kpi-meta">Across {totalCapacity.toLocaleString()} total beds</div>
        </div>

        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #0F2942' }} onClick={() => setActiveTab('shelters')}>
          <div className="dc-home-kpi-label">
            <span>{t('shelters.openShelters', 'Open Shelters')}</span>
            <CheckCircle2 size={15} color="#0F2942" />
          </div>
          <div className="dc-home-kpi-value">
            {loading ? '...' : `${openSheltersCount} / ${shelters.length}`}
          </div>
          <div className="dc-home-kpi-meta">Operator-maintained capacity</div>
        </div>

        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #DC2626' }} onClick={() => setActiveTab('resources')}>
          <div className="dc-home-kpi-label">
            <span>Hospitals & Services</span>
            <HeartPulse size={15} color="#DC2626" />
          </div>
          <div className="dc-home-kpi-value">
            {loading ? '...' : resources.length}
          </div>
          <div className="dc-home-kpi-meta">Verified medical & rescue contacts</div>
        </div>

        <div className="dc-home-kpi-card" style={{ borderLeft: '4px solid #0284C7' }} onClick={() => setActiveTab('resources')}>
          <div className="dc-home-kpi-label">
            <span>Active Services</span>
            <ShieldCheck size={15} color="#0284C7" />
          </div>
          <div className="dc-home-kpi-value">
            {loading ? '...' : resources.filter((r) => r.status === 'Operational' || r.status === 'Available').length}
          </div>
          <div className="dc-home-kpi-meta">Operational status reported</div>
        </div>
      </div>

      {/* Contextual Recommended Shelter if navigated from incident */}
      {hasIncidentContext && recommendedShelter && (
        <div
          style={{
            padding: '16px 20px',
            borderRadius: '12px',
            background: '#F0FDFA',
            border: '1px solid #99F6E4',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0F766E', textTransform: 'uppercase' }}>
              Nearest Available Shelter {incidentTitle ? `(${incidentTitle})` : ''}
            </div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#0F172A' }}>{recommendedShelter.name}</div>
            <div style={{ fontSize: '0.82rem', color: '#475569' }}>
              {recommendedShelter.address} · {recommendedShelter.capacity - recommendedShelter.occupancy} open beds
            </div>
          </div>
          <button type="button" onClick={() => setSelectedShelter(recommendedShelter)} className="btn btn-primary btn-sm">
            Inspect Facility
          </button>
        </div>
      )}

      {/* Tabs: Shelters vs Essential Services */}
      <div className="dc-tabs-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'shelters'}
          onClick={() => setActiveTab('shelters')}
          className={`dc-tab-pill ${activeTab === 'shelters' ? 'active' : ''}`}
        >
          <Building2 size={15} />
          <span>Emergency Shelters ({shelters.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'resources'}
          onClick={() => setActiveTab('resources')}
          className={`dc-tab-pill ${activeTab === 'resources' ? 'active' : ''}`}
        >
          <HeartPulse size={15} />
          <span>Hospitals & Essential Services ({resources.length})</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="dc-panel-card">
        <div className="dc-panel-card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '12px', color: '#64748B' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '36px' }}
              placeholder={activeTab === 'shelters' ? t('shelters.searchShelters', 'Search shelters by name or area...') : 'Search hospitals, fire stations, phone...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {activeTab === 'shelters' ? (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="Available">Open Beds Available</option>
                <option value="Full">Full Capacity</option>
              </select>

              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={filterFacility}
                onChange={(e) => setFilterFacility(e.target.value)}
              >
                <option value="ALL">All Facilities</option>
                <option value="Medical">Medical Support</option>
                <option value="Food">Food Supply</option>
                <option value="Water">Drinking Water</option>
                <option value="Electricity">Electricity / Power</option>
              </select>
            </div>
          ) : (
            <select
              className="form-select"
              style={{ width: 'auto' }}
              value={filterResType}
              onChange={(e) => setFilterResType(e.target.value)}
            >
              <option value="ALL">All Service Types</option>
              <option value="Hospital">Hospitals & Trauma Centers</option>
              <option value="Fire Station">Fire Stations</option>
              <option value="Police Station">Police Stations</option>
              <option value="Relief Center">Relief Distribution Centers</option>
              <option value="Disaster Management Office">Disaster Management Offices</option>
            </select>
          )}
        </div>
      </div>

      {/* Loading / Error */}
      {loading && (
        <div className="dc-panel-card">
          <div className="dc-panel-card-body" style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
            Loading directory records...
          </div>
        </div>
      )}

      {error && !loading && <div className="dc-honest-notice">{error}</div>}

      {usingCachedData && (
        <div className="dc-honest-notice" role="status" style={{ background: '#FFFBEB', borderColor: '#FDE68A', color: '#92400E' }}>
          <span>Displaying cached offline directory records; live capacity may have changed.</span>
        </div>
      )}

      {/* TAB 1: SHELTERS GRID */}
      {!loading && !error && activeTab === 'shelters' && (
        filteredShelters.length === 0 ? (
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ textAlign: 'center', padding: '36px', color: '#64748B' }}>
              No shelters match your search or filter criteria.
            </div>
          </div>
        ) : (
          <div className="responsive-card-grid">
            {filteredShelters.map((sh) => {
              const hasCapacityData = sh.capacity != null && Number(sh.capacity) > 0;
              const occ = Number(sh.occupancy) || 0;
              const cap = hasCapacityData ? Number(sh.capacity) : null;
              const avail = hasCapacityData ? Math.max(0, cap - occ) : null;
              const pct = hasCapacityData ? Math.min(100, Math.round((occ / cap) * 100)) : null;
              const isOpen = sh.status === 'Open' && (avail == null || avail > 0);
              const updatedStr = formatTimestamp(sh.updatedAt || sh.createdAt);
              const dirUrl =
                sh.directionsUrl ||
                (sh.latitude != null && sh.longitude != null
                  ? `https://www.google.com/maps/dir/?api=1&destination=${sh.latitude},${sh.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sh.address || sh.name)}`);

              return (
                <div key={sh._id} className="dc-panel-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div className="dc-panel-card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                      <span className={`badge ${isOpen ? 'badge-success' : 'badge-critical'}`}>
                        {sh.status || (isOpen ? 'Open' : 'Reported Full')}
                      </span>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
                        {pct != null ? `${pct}% Occupied` : 'Capacity Unreported'}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', fontWeight: 700, color: '#0F172A' }}>
                      {sh.name}
                    </h3>
                    <div style={{ fontSize: '0.82rem', color: '#64748B', display: 'flex', alignItems: 'flex-start', gap: '6px', marginBottom: '12px' }}>
                      <MapPin size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{sh.address || 'Address not reported'}</span>
                    </div>

                    {/* Linear Progress Meter (Only shown accurately when capacity exists) */}
                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px 12px', marginBottom: '12px' }}>
                      {hasCapacityData ? (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, marginBottom: '6px' }}>
                            <span style={{ color: avail > 0 ? '#0F766E' : '#DC2626' }}>{avail} beds available</span>
                            <span style={{ color: '#475569' }}>{occ} / {cap}</span>
                          </div>
                          <div style={{ height: '6px', borderRadius: '999px', background: '#E2E8F0', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                background: pct >= 90 ? '#DC2626' : pct >= 70 ? '#B45309' : '#0F766E',
                              }}
                            />
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '0.8rem', color: '#64748B' }}>
                          Bed capacity data unavailable from facility operator
                        </div>
                      )}
                      <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '6px' }}>
                        Source: Shelter Registry{updatedStr ? ` · Updated ${updatedStr}` : ''}
                      </div>
                    </div>

                    {sh.facilities && sh.facilities.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                        {sh.facilities.slice(0, 5).map((f, i) => (
                          <span
                            key={i}
                            style={{
                              fontSize: '0.72rem',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              background: '#F1F5F9',
                              color: '#334155',
                              border: '1px solid #E2E8F0',
                            }}
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
                      <a href={`tel:${sh.phone || '112'}`} className="btn btn-outline btn-sm" title="Call shelter">
                        <PhoneCall size={13} />
                        <span>Call</span>
                      </a>
                      <a href={dirUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm" title="Open directions">
                        <Navigation size={13} />
                        <span>Route</span>
                      </a>
                      <button type="button" onClick={() => setSelectedShelter(sh)} className="btn btn-primary btn-sm">
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: HOSPITALS & ESSENTIAL SERVICES */}
      {!loading && !error && activeTab === 'resources' && (
        filteredResources.length === 0 ? (
          <div className="dc-panel-card">
            <div className="dc-panel-card-body" style={{ textAlign: 'center', padding: '36px', color: '#64748B' }}>
              No essential emergency facilities match your current filter.
            </div>
          </div>
        ) : (
          <div className="responsive-card-grid">
            {filteredResources.map((res) => {
              const dirUrl =
                res.latitude && res.longitude
                  ? `https://www.google.com/maps/dir/?api=1&destination=${res.latitude},${res.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(res.address || res.name)}`;

              return (
                <div key={res._id} className="dc-panel-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div className="dc-panel-card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
                      <span className="badge badge-info">{res.type}</span>
                      <span className={`badge ${res.status === 'Operational' || res.status === 'Available' ? 'badge-success' : 'badge-warning'}`}>
                        {res.status || 'Operational'}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', fontWeight: 700, color: '#0F172A' }}>
                      {res.name}
                    </h3>
                    <div style={{ fontSize: '0.82rem', color: '#64748B', display: 'flex', alignItems: 'flex-start', gap: '6px', marginBottom: '8px' }}>
                      <MapPin size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{res.address}</span>
                    </div>
                    {res.description && (
                      <p style={{ fontSize: '0.82rem', color: '#475569', margin: '0 0 8px', lineHeight: 1.45 }}>
                        {res.description}
                      </p>
                    )}
                    <div style={{ fontSize: '0.72rem', color: '#64748B', marginBottom: '12px' }}>
                      Source: {res.source || 'Emergency Resource Directory'}
                      {formatTimestamp(res.updatedAt || res.createdAt) ? ` · Updated ${formatTimestamp(res.updatedAt || res.createdAt)}` : ''}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
                      <a href={`tel:${res.phone || '112'}`} className="btn btn-outline btn-sm">
                        <PhoneCall size={13} />
                        <span>Call</span>
                      </a>
                      <a href={dirUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                        <Navigation size={13} />
                        <span>Route</span>
                      </a>
                      <button type="button" onClick={() => setSelectedResource(res)} className="btn btn-primary btn-sm">
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Detail Modals */}
      {selectedShelter && (
        <ShelterDetailModal
          isOpen={Boolean(selectedShelter)}
          shelter={selectedShelter}
          onClose={() => setSelectedShelter(null)}
        />
      )}

      {selectedResource && (
        <ResourceDetailModal
          isOpen={Boolean(selectedResource)}
          resource={selectedResource}
          onClose={() => setSelectedResource(null)}
        />
      )}
    </div>
  );
};

export default SheltersPage;
