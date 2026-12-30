import React, { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchShelters } from '../services/api';
import ShelterDetailModal from '../components/ShelterDetailModal';
import SourceBadge from '../components/SourceBadge';
import Icon from '../components/Icons';
import { useTranslation } from '../i18n/i18n';

const SheltersPage = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const incidentTitle = searchParams.get('incident') || location.state?.incidentTitle;
  const incidentLat = parseFloat(searchParams.get('lat') || location.state?.latitude);
  const incidentLon = parseFloat(searchParams.get('lon') || location.state?.longitude);
  const hasIncidentContext = Boolean(incidentTitle || (!isNaN(incidentLat) && !isNaN(incidentLon)));

  const [shelters, setShelters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterFacility, setFilterFacility] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedShelter, setSelectedShelter] = useState(null);

  const loadShelters = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchShelters();
      setShelters(data || []);
    } catch (err) {
      console.error('Error fetching shelters:', err);
      setError('Unable to load shelter directory from backend server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShelters();
  }, []);

  // Filter and search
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
        const matchesName = s.name?.toLowerCase().includes(q);
        const matchesAddress = s.address?.toLowerCase().includes(q);
        const matchesFacilities = s.facilities?.some((f) => f.toLowerCase().includes(q));
        if (!matchesName && !matchesAddress && !matchesFacilities) return false;
      }

      return true;
    });
  }, [shelters, filterFacility, filterStatus, searchQuery]);

  // Derived real metrics
  const totalCapacity = useMemo(() => shelters.reduce((acc, s) => acc + (Number(s.capacity) || 0), 0), [shelters]);
  const totalOccupancy = useMemo(() => shelters.reduce((acc, s) => acc + (Number(s.occupancy) || 0), 0), [shelters]);
  const totalAvailableBeds = Math.max(0, totalCapacity - totalOccupancy);
  const openSheltersCount = useMemo(() => shelters.filter((s) => s.status === 'Open' && s.capacity - s.occupancy > 0).length, [shelters]);
  const avgOccupancyRate = totalCapacity > 0 ? Math.round((totalOccupancy / totalCapacity) * 100) : 0;

  // Recommended shelter ONLY if actual active incident context exists
  const recommendedShelter = useMemo(() => {
    if (!hasIncidentContext) return null;

    const openList = shelters.filter((s) => s.status === 'Open' && s.capacity - s.occupancy > 0);
    if (openList.length === 0) return null;

    if (!isNaN(incidentLat) && !isNaN(incidentLon)) {
      // Sort by proximity and available capacity
      return [...openList].sort((a, b) => {
        const dLatA = Math.abs(a.latitude - incidentLat);
        const dLonA = Math.abs(a.longitude - incidentLon);
        const distA = Math.sqrt(dLatA * dLatA + dLonA * dLonA);

        const dLatB = Math.abs(b.latitude - incidentLat);
        const dLonB = Math.abs(b.longitude - incidentLon);
        const distB = Math.sqrt(dLatB * dLatB + dLonB * dLonB);

        return distA - distB;
      })[0];
    }

    return [...openList].sort((a, b) => (b.capacity - b.occupancy) - (a.capacity - a.occupancy))[0];
  }, [shelters, hasIncidentContext, incidentLat, incidentLon]);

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
          border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))',
          borderRadius: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
            <span className="badge badge-info" style={{ background: 'rgba(73, 107, 90, 0.12)', color: 'var(--dc-forest, #263F35)', borderColor: 'rgba(73, 107, 90, 0.25)' }}>{t('nav.reliefShelters').toUpperCase()}</span>
            <SourceBadge
              source="Registered Civil Defense Registry (Operator Maintained)"
              confidence="High"
              updatedAt="Operator Updated"
              isOfficial={false}
              compact={true}
            />
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.75rem', fontWeight: 800, color: 'var(--dc-text, #1E2725)', marginBottom: '0.25rem' }}>
            {t('shelters.shelterTitle')}
          </h1>
          <p style={{ color: 'var(--dc-text-secondary, #65706B)', fontSize: '0.85rem' }}>
            {t('shelters.shelterSubtitle')}
          </p>
        </div>

        <button
          onClick={loadShelters}
          className="btn btn-secondary btn-sm"
          title="Refresh live shelter metrics"
        >
          <Icon name="refresh-cw" size={14} />
          <span>{t('common.refresh')}</span>
        </button>
      </div>

      {/* Telemetry KPI Metrics */}
      <div className="grid-cols-4">
        <div className="telemetry-widget" style={{ background: 'var(--dc-surface, #F8F5EE)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))', borderRadius: '12px' }}>
          <span className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.availableBeds').toUpperCase()}</span>
          <div className="telemetry-num" style={{ color: 'var(--dc-forest, #263F35)' }}>{loading ? '—' : totalAvailableBeds.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('common.open')}</div>
        </div>

        <div className="telemetry-widget" style={{ background: 'var(--dc-surface, #F8F5EE)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))', borderRadius: '12px' }}>
          <span className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.totalCapacity').toUpperCase()}</span>
          <div className="telemetry-num" style={{ color: '#4F8060' }}>{loading ? '—' : totalCapacity.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.totalCapacity')}</div>
        </div>

        <div className="telemetry-widget" style={{ background: 'var(--dc-surface, #F8F5EE)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))', borderRadius: '12px' }}>
          <span className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.availableSafeHavens').toUpperCase()}</span>
          <div className="telemetry-num" style={{ color: '#C38A35' }}>{loading ? '—' : `${openSheltersCount} / ${shelters.length}`}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('common.active')}</div>
        </div>

        <div className="telemetry-widget" style={{ background: 'var(--dc-surface, #F8F5EE)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))', borderRadius: '12px' }}>
          <span className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.capacityRate').toUpperCase()}</span>
          <div className="telemetry-num" style={{ color: avgOccupancyRate > 80 ? '#C94B4B' : 'var(--dc-text, #1E2725)' }}>{loading ? '—' : `${avgOccupancyRate}%`}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.occupancy')}</div>
        </div>
      </div>

      {/* Recommended Shelter Spotlight Card */}
      {hasIncidentContext && recommendedShelter && (
        <div
          className="spatial-panel"
          style={{
            border: '1px solid var(--dc-earth-green, #496B5A)',
            background: 'var(--dc-surface-2, #E7DECD)',
            boxShadow: '0 4px 16px rgba(73, 107, 90, 0.12)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <span className="badge badge-success" style={{ fontSize: '0.68rem', fontWeight: 800, background: 'rgba(79, 128, 96, 0.15)', color: '#4F8060', border: '1px solid rgba(79, 128, 96, 0.3)' }}>
                ⭐ {t('shelters.optimalSafeHaven')}
              </span>
              <span className="micro-label" style={{ color: 'var(--dc-forest, #263F35)' }}>
                {incidentTitle ? `CONTEXT: ${incidentTitle.toUpperCase()}` : t('shelters.optimalSafeHaven')}
              </span>
            </div>
            <div style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--dc-text, #1E2725)', fontFamily: 'var(--font-display)' }}>
              {recommendedShelter.name}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--dc-text-secondary, #65706B)' }}>
              📍 {recommendedShelter.address} • {t('common.contact')}: {recommendedShelter.phone}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.5rem', color: 'var(--dc-forest, #263F35)' }}>
                {recommendedShelter.capacity - recommendedShelter.occupancy} {t('shelters.openBedsAvailable')}
              </div>
              <div className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>
                {t('shelters.totalCapacity')}: {recommendedShelter.capacity}
              </div>
            </div>

            <button
              onClick={() => setSelectedShelter(recommendedShelter)}
              className="btn btn-primary btn-sm"
            >
              {t('shelters.inspectFacility')} →
            </button>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div
        className="spatial-panel dc-filter-toolbar"
        style={{
          padding: '1rem 1.5rem',
          background: 'var(--dc-surface, #F8F5EE)',
          border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))',
          borderRadius: '12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <input
          type="text"
          aria-label={t('shelters.searchShelters', 'Search shelters')}
          className="form-input"
          style={{ flex: '1 1 260px', maxWidth: '360px', padding: '0.5rem 0.85rem', fontSize: '0.84rem', background: 'var(--dc-elevated, #FFFDF8)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.25))', color: 'var(--dc-text, #1E2725)', borderRadius: '8px' }}
          placeholder={t('shelters.searchShelters')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <select
            aria-label={t('shelters.allStatuses', 'Filter shelters by status')}
            className="form-select"
            style={{ width: 'auto', minWidth: '150px', padding: '0.5rem 0.85rem', fontSize: '0.84rem', background: 'var(--dc-elevated, #FFFDF8)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.25))', color: 'var(--dc-text, #1E2725)', borderRadius: '8px' }}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">{t('shelters.allStatuses')}</option>
            <option value="Available">{t('common.open')}</option>
            <option value="Full">{t('shelters.fullShelterNotice')}</option>
            <option value="Standby">{t('common.pending')}</option>
          </select>

          <select
            aria-label={t('shelters.filterFacility', 'Filter shelters by facility')}
            className="form-select"
            style={{ width: 'auto', minWidth: '150px', padding: '0.5rem 0.85rem', fontSize: '0.84rem', background: 'var(--dc-elevated, #FFFDF8)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.25))', color: 'var(--dc-text, #1E2725)', borderRadius: '8px' }}
            value={filterFacility}
            onChange={(e) => setFilterFacility(e.target.value)}
          >
            <option value="ALL">{t('shelters.facilities')}</option>
            <option value="Medical">{t('shelters.medicalFacility')}</option>
            <option value="Food">{t('shelters.foodSupply')}</option>
            <option value="Power">{t('shelters.powerBackup')}</option>
          </select>
        </div>
      </div>

      {/* Loading / Error / Empty States */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: 'var(--dc-elevated, #FFFDF8)', border: '1px solid var(--border-subtle, rgba(30, 39, 37, 0.1))', borderRadius: '12px', color: 'var(--dc-text-secondary, #65706B)', fontFamily: 'var(--font-mono)' }}>
          <div className="live-beacon-pulse" style={{ width: 16, height: 16, borderRadius: '50%', margin: '0 auto 0.85rem', background: 'var(--dc-earth-green, #496B5A)' }} />
          <span style={{ color: 'var(--dc-forest, #263F35)', fontSize: '0.82rem', letterSpacing: '0.08em', fontWeight: 700 }}>SYNCING SHELTER REGISTRY...</span>
        </div>
      )}

      {error && !loading && (
        <div style={{ padding: '1rem', background: 'rgba(201, 75, 75, 0.1)', border: '1px solid #C94B4B', borderRadius: '10px', color: '#C94B4B', textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
          {error}
        </div>
      )}

      {!loading && !error && filteredShelters.length === 0 && (
        <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--dc-text-secondary, #65706B)', background: 'var(--dc-surface, #F8F5EE)', border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))', borderRadius: '12px' }}>
          <div style={{ fontSize: '1.75rem', marginBottom: '0.5rem', color: 'var(--dc-forest, #263F35)' }}>🛡️</div>
          <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--dc-text, #1E2725)', fontFamily: 'var(--font-display)', letterSpacing: '0.04em' }}>NO ACTIVE INCIDENTS OR SHELTERS IN SECTOR</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--dc-text-secondary, #65706B)', marginTop: '0.35rem' }}>Network is currently clear in this area. Adjust filters or search radius.</div>
        </div>
      )}

      {/* Spatial Shelter Facility Cards Grid */}
      <div className="responsive-card-grid">
        {filteredShelters.map((sh) => {
          const occ = Number(sh.occupancy) || 0;
          const rawCap = sh.capacity;
          const capNum = Number(rawCap);
          const hasCapacity = rawCap != null && Number.isFinite(capNum) && capNum > 0;
          const avail = hasCapacity ? Math.max(0, capNum - occ) : null;
          const percent = hasCapacity ? Math.min(100, Math.round((occ / capNum) * 100)) : 0;

          // SVG Ring calculation
          const radius = 26;
          const circumference = 2 * Math.PI * radius;
          const strokeDashoffset = circumference - (percent / 100) * circumference;

          return (
            <div
              key={sh._id}
              className="spatial-panel spatial-panel-hoverable"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '1.35rem',
                background: 'var(--dc-elevated, #FFFDF8)',
                border: '1px solid var(--border-medium, rgba(73, 107, 90, 0.2))',
                borderRadius: '12px',
                boxShadow: '0 2px 10px rgba(38, 63, 53, 0.04)',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                  <span
                    className="badge"
                    style={{
                      background: sh.status === 'Open' ? 'rgba(79, 128, 96, 0.15)' : 'rgba(201, 75, 75, 0.15)',
                      color: sh.status === 'Open' ? '#4F8060' : '#C94B4B',
                      border: `1px solid ${sh.status === 'Open' ? 'rgba(79, 128, 96, 0.3)' : 'rgba(201, 75, 75, 0.3)'}`,
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.64rem',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {sh.status === 'Open' ? '● OPEN & ACTIVE' : '● FULL CAPACITY'}
                  </span>

                  {/* SVG Radial Occupancy Gauge */}
                  <div className="occupancy-ring-wrap" style={{ width: 62, height: 62 }}>
                    <svg width="62" height="62" style={{ transform: 'rotate(-90deg)' }}>
                      <circle
                        cx="31"
                        cy="31"
                        r={radius}
                        stroke="rgba(73, 107, 90, 0.12)"
                        strokeWidth="5"
                        fill="transparent"
                      />
                      <circle
                        cx="31"
                        cy="31"
                        r={radius}
                        stroke={percent > 85 ? '#C94B4B' : percent > 50 ? '#C38A35' : '#4F8060'}
                        strokeWidth="5"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="round"
                        fill="transparent"
                        style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                      />
                    </svg>
                    <div className="occupancy-ring-text" style={{ color: 'var(--dc-text, #1E2725)', fontFamily: 'var(--font-mono)' }}>
                      {hasCapacity ? `${percent}%` : '—'}
                    </div>
                  </div>
                </div>

                <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--dc-text, #1E2725)', marginBottom: '0.35rem', fontFamily: 'var(--font-display)' }}>
                  {sh.name}
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--dc-text-secondary, #65706B)', marginBottom: '0.85rem' }}>
                  📍 {sh.address}
                </div>

                {/* Capacity Counter */}
                <div
                  style={{
                    background: 'var(--dc-surface, #F8F5EE)',
                    border: '1px solid var(--border-subtle, rgba(73, 107, 90, 0.12))',
                    borderRadius: '8px',
                    padding: '0.65rem 0.85rem',
                    marginBottom: '0.85rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.availableBeds', 'AVAILABLE BEDS')}</div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', color: avail === null ? 'var(--dc-text-secondary, #65706B)' : avail > 0 ? 'var(--dc-forest, #263F35)' : '#C94B4B' }}>
                      {avail !== null ? `${avail} BEDS` : 'Unreported'}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="micro-label" style={{ color: 'var(--dc-text-secondary, #65706B)' }}>{t('shelters.occupancy', 'OCCUPANCY')}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: 'var(--dc-text, #1E2725)' }}>
                      {hasCapacity ? `${occ} / ${capNum}` : '—'}
                    </div>
                  </div>
                </div>

                {/* Amenities */}
                {sh.facilities && sh.facilities.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '1rem' }}>
                    {sh.facilities.map((fac, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: '0.7rem',
                          fontFamily: 'var(--font-mono)',
                          padding: '2px 7px',
                          background: 'var(--dc-surface-2, #E7DECD)',
                          border: '1px solid var(--border-subtle, rgba(73, 107, 90, 0.12))',
                          borderRadius: '6px',
                          color: 'var(--dc-forest, #263F35)',
                        }}
                      >
                        ✓ {fac}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem', borderTop: '1px solid var(--border-subtle, rgba(73, 107, 90, 0.12))', paddingTop: '0.85rem' }}>
                <a
                  href={sh.directionsUrl || (sh.latitude && sh.longitude ? `https://www.google.com/maps/dir/?api=1&destination=${sh.latitude},${sh.longitude}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sh.address || sh.name)}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.75rem', textDecoration: 'none' }}
                >
                  🗺️ Directions
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedShelter(sh)}
                  className="btn btn-primary btn-sm"
                  style={{ fontSize: '0.75rem' }}
                >
                  View Details
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Shelter Detail Modal Drawer */}
      {selectedShelter && (
        <ShelterDetailModal
          isOpen={Boolean(selectedShelter)}
          shelter={selectedShelter}
          onClose={() => setSelectedShelter(null)}
        />
      )}
    </div>
  );
};

export default SheltersPage;
