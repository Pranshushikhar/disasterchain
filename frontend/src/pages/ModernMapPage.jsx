import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { X, Home, Navigation, MapPin, RefreshCw } from 'lucide-react';
import { fetchAffectedAreas, fetchIncidents, fetchShelters } from '../services/api';
import { useDCLocation } from '../context/LocationContext';
import { useTranslation } from '../i18n/i18n';

const createCustomMarker = (type, color) =>
  L.divIcon({
    className: `dc-map-pin ${type}`,
    html: `<div style="width:20px;height:20px;background-color:${color};border:2.5px solid #FFFFFF;border-radius:50%;box-shadow:0 2px 8px rgba(15,23,42,0.3);"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });

const icons = {
  hazard: createCustomMarker('hazard', '#DC2626'),
  incident: createCustomMarker('incident', '#B45309'),
  shelter: createCustomMarker('shelter', '#0F766E'),
  user: createCustomMarker('user', '#0F2942'),
};

function ChangeView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] != null && center[1] != null) {
      map.setView(center, zoom);
    }
  }, [center, zoom, map]);
  return null;
}

/**
 * Interactive GIS Map viewing only genuine backend Affected Areas, Incidents, and Shelters.
 */
export default function ModernMapPage() {
  const { t } = useTranslation();
  const { coords, locationName, openCitySelector } = useDCLocation();
  const [filter, setFilter] = useState('ALL');
  const [center, setCenter] = useState(() => [coords.lat, coords.lon]);
  const [selectedEntity, setSelectedEntity] = useState(null);

  const [hazards, setHazards] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (coords && coords.lat != null && coords.lon != null) {
      setCenter([coords.lat, coords.lon]);
    }
  }, [coords]);

  const formatUpdated = (val) => {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [aRes, iRes, sRes] = await Promise.allSettled([
        fetchAffectedAreas(),
        fetchIncidents(),
        fetchShelters(),
      ]);

      if (aRes.status === 'fulfilled' && Array.isArray(aRes.value)) {
        setHazards(
          aRes.value
            .map((a, idx) => {
              const lat = Number(a.latitude ?? a.coordinates?.[1]);
              const lon = Number(a.longitude ?? a.coordinates?.[0]);
              if (isNaN(lat) || isNaN(lon)) return null;
              return {
                id: a._id || `area-${idx}`,
                type: 'hazard',
                title: a.name || a.areaName || 'Hazard Zone',
                severity: a.severity || 'Moderate',
                location: a.location || a.district || a.name,
                source: a.source || 'Authority Zone Record',
                updatedAt: a.updatedAt || a.createdAt || null,
                coords: [lat, lon],
                description: a.description || 'Affected hazard zone recorded by disaster authorities.',
              };
            })
            .filter(Boolean)
        );
      } else {
        setHazards([]);
      }

      if (iRes.status === 'fulfilled' && Array.isArray(iRes.value)) {
        setIncidents(
          iRes.value
            .map((inc, idx) => {
              const lat = Number(inc.latitude ?? inc.location?.coordinates?.[1]);
              const lon = Number(inc.longitude ?? inc.location?.coordinates?.[0]);
              if (isNaN(lat) || isNaN(lon)) return null;
              return {
                id: inc._id || `inc-${idx}`,
                type: 'incident',
                title: inc.title || 'Reported Incident',
                severity: inc.severity || 'Moderate',
                status: inc.verificationStatus || inc.status || 'Submitted',
                source: inc.verificationStatus === 'Officially Verified' ? 'Verified Incident Record' : 'Community Report (Unverified)',
                updatedAt: inc.updatedAt || inc.createdAt || null,
                location: typeof inc.location === 'string' ? inc.location : inc.location?.address || 'Sector',
                coords: [lat, lon],
                description: inc.description || 'Incident report filed via DisasterChain.',
              };
            })
            .filter(Boolean)
        );
      } else {
        setIncidents([]);
      }

      if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) {
        setShelters(
          sRes.value
            .map((sh, idx) => {
              const lat = Number(sh.latitude ?? sh.coordinates?.[1]);
              const lon = Number(sh.longitude ?? sh.coordinates?.[0]);
              if (isNaN(lat) || isNaN(lon)) return null;
              return {
                id: sh._id || `sh-${idx}`,
                type: 'shelter',
                title: sh.name,
                status: sh.status || 'Reported',
                source: 'Shelter Directory',
                updatedAt: sh.updatedAt || sh.createdAt || null,
                capacity:
                  sh.capacity != null && Number(sh.capacity) > 0
                    ? `${Math.max(0, Number(sh.capacity) - (Number(sh.occupancy) || 0))} / ${sh.capacity} open`
                    : 'Capacity unreported',
                location: sh.address,
                coords: [lat, lon],
                description: Array.isArray(sh.facilities) ? sh.facilities.join(', ') : 'Emergency shelter facility',
                phone: sh.phone,
              };
            })
            .filter(Boolean)
        );
      } else {
        setShelters([]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const visibleEntities = [
    ...(filter === 'ALL' || filter === 'HAZARDS' ? hazards : []),
    ...(filter === 'ALL' || filter === 'INCIDENTS' ? incidents : []),
    ...(filter === 'ALL' || filter === 'SHELTERS' ? shelters : []),
  ];

  return (
    <div className="dc-page-shell" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="dc-section-header-card">
        <div>
          <h1 className="dc-section-title">{t('map.title', 'Interactive Hazard & Shelter Map')}</h1>
          <p className="dc-section-subtitle-text">
            Showing live OpenStreetMap layers with {hazards.length} hazard zones, {incidents.length} incidents, and {shelters.length} shelters from backend.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={openCitySelector} className="btn btn-outline btn-sm">
            <MapPin size={14} />
            <span>{locationName || 'Change Location'}</span>
          </button>
          <button type="button" onClick={loadData} className="btn btn-primary btn-sm">
            <RefreshCw size={14} />
            <span>{loading ? 'Loading...' : 'Refresh Layers'}</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="dc-tabs-bar">
        {[
          { id: 'ALL', label: `All Markers (${hazards.length + incidents.length + shelters.length})` },
          { id: 'SHELTERS', label: `Shelters (${shelters.length})` },
          { id: 'INCIDENTS', label: `Incidents (${incidents.length})` },
          { id: 'HAZARDS', label: `Hazard Zones (${hazards.length})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`dc-tab-pill ${filter === f.id ? 'active' : ''}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Map Viewport (Responsive height so mobile screens still allow scrolling & quick exit) */}
      <div className="dc-panel-card" style={{ position: 'relative', height: 'clamp(320px, 58vh, 520px)', overflow: 'hidden' }}>
        <MapContainer center={center} zoom={12} style={{ width: '100%', height: '100%' }}>
          <ChangeView center={center} zoom={12} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={[coords.lat, coords.lon]} icon={icons.user}>
            <Popup>
              <strong>Your Active Location</strong>
              <div style={{ fontSize: '0.8rem', color: '#475569' }}>{locationName}</div>
            </Popup>
          </Marker>

          {visibleEntities.map((item) => (
            <Marker
              key={item.id}
              position={item.coords}
              icon={icons[item.type] || icons.incident}
              eventHandlers={{
                click: () => setSelectedEntity(item),
              }}
            >
              <Popup>
                <strong>{item.title}</strong>
                <div style={{ fontSize: '0.8rem', color: '#475569' }}>{item.location}</div>
                {item.capacity && (
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#0F766E', marginTop: '4px' }}>
                    {item.capacity}
                  </div>
                )}
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {selectedEntity && (
          <div
            style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              right: '16px',
              maxWidth: '420px',
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '12px',
              padding: '16px',
              boxShadow: 'var(--shadow-lg)',
              zIndex: 900,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
              <span className={`badge ${selectedEntity.type === 'shelter' ? 'badge-success' : selectedEntity.type === 'hazard' ? 'badge-critical' : 'badge-warning'}`}>
                {selectedEntity.type.toUpperCase()}
              </span>
              <button type="button" onClick={() => setSelectedEntity(null)} className="btn btn-ghost btn-sm" aria-label="Close details" style={{ padding: '4px' }}>
                <X size={16} />
              </button>
            </div>
            <h3 style={{ margin: '0 0 4px', fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>{selectedEntity.title}</h3>
            <p style={{ margin: '0 0 6px', fontSize: '0.82rem', color: '#475569' }}>{selectedEntity.description}</p>
            <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '10px' }}>
              Source: {selectedEntity.source || 'Backend Data'}
              {formatUpdated(selectedEntity.updatedAt) ? ` · Updated ${formatUpdated(selectedEntity.updatedAt)}` : ''}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedEntity.coords[0]},${selectedEntity.coords[1]}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                <Navigation size={13} />
                <span>Directions</span>
              </a>
              {selectedEntity.phone && (
                <a href={`tel:${selectedEntity.phone}`} className="btn btn-outline btn-sm">
                  <Home size={13} />
                  <span>{selectedEntity.phone}</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
