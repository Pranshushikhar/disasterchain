import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import {
  X,
  Home,
  Navigation,
  Clock,
  MapPin,
} from 'lucide-react';
import { fetchAffectedAreas, fetchIncidents, fetchShelters } from '../services/api';
import { useDCLocation } from '../context/LocationContext';
import { useTranslation } from '../i18n/i18n';

// Minimalist, high-contrast pin icons
const createCustomMarker = (type, color) =>
  L.divIcon({
    className: `dc-map-pin ${type}`,
    html: `<div style="
      width: 22px;
      height: 22px;
      background-color: ${color};
      border: 3px solid #FFFDF8;
      border-radius: 50%;
      box-shadow: 0 4px 12px rgba(30, 39, 37, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="width: 6px; height: 6px; background-color: #FFFDF8; border-radius: 50%;"></div>
    </div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });

const icons = {
  hazard: createCustomMarker('hazard', '#C94B4B'),
  incident: createCustomMarker('incident', '#B86F52'),
  shelter: createCustomMarker('shelter', '#496B5A'),
  user: createCustomMarker('user', '#263F35'),
};

// Map Recenter component
function ChangeView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function ModernMapPage() {
  const { t } = useTranslation();
  const { coords, locationName, openCitySelector } = useDCLocation();
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'HAZARDS' | 'INCIDENTS' | 'SHELTERS'
  const [center, setCenter] = useState(() => [coords.lat, coords.lon]);
  const [selectedEntity, setSelectedEntity] = useState(null);

  useEffect(() => {
    if (coords && coords.lat && coords.lon) {
      setCenter([coords.lat, coords.lon]);
    }
  }, [coords]);

  const [hazards, setHazards] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [shelters, setShelters] = useState([]);

  // Load real backend data (never fabricates hardcoded map markers)
  useEffect(() => {
    const loadData = async () => {
      try {
        const [aRes, iRes, sRes] = await Promise.allSettled([
          fetchAffectedAreas(),
          fetchIncidents(),
          fetchShelters(),
        ]);

        if (aRes.status === 'fulfilled' && Array.isArray(aRes.value)) {
          const mappedHazards = aRes.value
            .map((a, i) => {
              const rawLat = a.coordinates?.lat ?? a.latitude;
              const rawLng = a.coordinates?.lng ?? a.longitude;
              const lat = Number(rawLat);
              const lng = Number(rawLng);
              if (rawLat == null || rawLng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              return {
                id: a._id || `h-${i}`,
                type: 'hazard',
                title: a.areaName || a.name || a.title || 'Hazard Perimeter',
                severity: a.riskLevel || a.severity || 'High',
                category: a.hazardType || 'Hazard',
                location: a.district || a.location || 'Observed Sector',
                coords: [lat, lng],
                source: a.source || 'Authority Hazard Zone',
                description: a.description || 'Active risk perimeter under operational observation.',
                time: a.updatedAt ? new Date(a.updatedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Live',
              };
            })
            .filter(Boolean);
          setHazards(mappedHazards);
        }

        if (iRes.status === 'fulfilled' && Array.isArray(iRes.value)) {
          const mappedIncidents = iRes.value
            .map((inc, i) => {
              const rawLat = inc.location?.coordinates?.[1] ?? inc.latitude;
              const rawLng = inc.location?.coordinates?.[0] ?? inc.longitude;
              const lat = Number(rawLat);
              const lng = Number(rawLng);
              if (rawLat == null || rawLng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              return {
                id: inc._id || `i-${i}`,
                type: 'incident',
                title: inc.title || inc.category || 'Field Incident',
                severity: inc.severity || 'Moderate',
                category: inc.category || inc.type || 'Incident',
                location: (typeof inc.location === 'string' ? inc.location : inc.location?.address) || 'Reported Location',
                coords: [lat, lng],
                source: inc.verificationStatus === 'Officially Verified' ? 'Officially Verified' : 'Community Report',
                description: inc.description || 'Submitted citizen field report.',
                time: inc.createdAt ? new Date(inc.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent',
              };
            })
            .filter(Boolean);
          setIncidents(mappedIncidents);
        }

        if (sRes.status === 'fulfilled' && Array.isArray(sRes.value)) {
          const mappedShelters = sRes.value
            .map((s, i) => {
              const rawLat = s.location?.coordinates?.[1] ?? s.latitude;
              const rawLng = s.location?.coordinates?.[0] ?? s.longitude;
              const lat = Number(rawLat);
              const lng = Number(rawLng);
              if (rawLat == null || rawLng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              const cap = Number(s.capacity);
              const occ = Number(s.currentOccupancy ?? s.occupancy) || 0;
              return {
                id: s._id || `s-${i}`,
                type: 'shelter',
                title: s.name || 'Shelter Facility',
                status: s.status || 'Reported Open',
                capacity: Number.isFinite(cap) && cap > 0 ? `${occ} / ${cap} beds` : 'Capacity unreported',
                location: s.address || 'Public Relief Facility',
                coords: [lat, lng],
                source: s.source || 'Shelter Directory',
                description: s.services?.join(', ') || (Array.isArray(s.facilities) ? s.facilities.join(', ') : 'Emergency relief shelter facility.'),
                phone: s.contactPhone || s.phone || '112',
              };
            })
            .filter(Boolean);
          setShelters(mappedShelters);
        }
      } catch (err) {
        console.error('ModernMap data error:', err);
      }
    };
    loadData();
  }, []);

  // Filter items
  const showHazards = filter === 'ALL' || filter === 'HAZARDS';
  const showIncidents = filter === 'ALL' || filter === 'INCIDENTS';
  const showShelters = filter === 'ALL' || filter === 'SHELTERS';

  return (
    <div className="dc-map-screen-wrapper">
      {/* FLOATING TOP FILTER PILLS */}
      <div className="dc-map-filter-bar">
        <button
          className={`dc-map-pill ${filter === 'ALL' ? 'active' : ''}`}
          onClick={() => setFilter('ALL')}
        >
          {t('map.allLayers', 'All Layers')}
        </button>
        <button
          className={`dc-map-pill red ${filter === 'HAZARDS' ? 'active' : ''}`}
          onClick={() => setFilter('HAZARDS')}
        >
          <span className="dc-pill-dot red" />
          <span>{t('map.layerDisasters', 'Hazards')} ({hazards.length})</span>
        </button>
        <button
          className={`dc-map-pill clay ${filter === 'INCIDENTS' ? 'active' : ''}`}
          onClick={() => setFilter('INCIDENTS')}
        >
          <span className="dc-pill-dot clay" />
          <span>{t('incidents.title', 'Incidents')} ({incidents.length})</span>
        </button>
        <button
          className={`dc-map-pill green ${filter === 'SHELTERS' ? 'active' : ''}`}
          onClick={() => setFilter('SHELTERS')}
        >
          <span className="dc-pill-dot green" />
          <span>{t('map.layerShelters', 'Shelters')} ({shelters.length})</span>
        </button>
      </div>

      {/* FULL BLEED LEAFLET MAP CANVAS */}
      <div className="dc-map-canvas-container">
        <MapContainer
          center={center}
          zoom={12}
          zoomControl={true}
          style={{ width: '100%', height: '100%' }}
        >
          <ChangeView center={center} zoom={12} />
          <TileLayer
            attribution="&copy; <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a>"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* User Location Pin */}
          <Marker position={center} icon={icons.user} interactive={false} keyboard={false}>
            <Popup>
              <strong>{t('map.userLocation', 'Your Approximate Location')}</strong>
            </Popup>
          </Marker>

          {/* Hazards */}
          {showHazards &&
            hazards.map((h) => (
              <Marker
                key={h.id}
                position={h.coords}
                icon={icons.hazard}
                title={h.title || 'Hazard Event'}
                eventHandlers={{
                  click: () => setSelectedEntity(h),
                }}
              />
            ))}

          {/* Incidents */}
          {showIncidents &&
            incidents.map((inc) => (
              <Marker
                key={inc.id}
                position={inc.coords}
                icon={icons.incident}
                title={inc.title || 'Reported Incident'}
                eventHandlers={{
                  click: () => setSelectedEntity(inc),
                }}
              />
            ))}

          {/* Shelters */}
          {showShelters &&
            shelters.map((s) => (
              <Marker
                key={s.id}
                position={s.coords}
                icon={icons.shelter}
                title={s.title || 'Relief Shelter'}
                eventHandlers={{
                  click: () => setSelectedEntity(s),
                }}
              />
            ))}
        </MapContainer>
      </div>

      {/* SLIDING DETAIL SHEET */}
      <AnimatePresence>
        {selectedEntity && (
          <motion.div
            className="dc-map-detail-sheet"
            initial={{ y: 150, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 150, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
          >
            <div className="dc-detail-header">
              <div className="dc-detail-type-tag">
                <span
                  className={`dc-type-dot ${
                    selectedEntity.type === 'hazard'
                      ? 'red'
                      : selectedEntity.type === 'incident'
                      ? 'clay'
                      : 'green'
                  }`}
                />
                <span className="dc-type-text">
                  {selectedEntity.type.toUpperCase()} · {selectedEntity.category || selectedEntity.status}
                </span>
              </div>
              <button
                className="dc-detail-close-btn"
                onClick={() => setSelectedEntity(null)}
                aria-label="Close details"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="dc-detail-title">{selectedEntity.title}</h3>

            <div className="dc-detail-meta-row">
              <span className="dc-meta-item">
                <MapPin size={14} />
                <span>{selectedEntity.location}</span>
              </span>
              {selectedEntity.time && (
                <span className="dc-meta-item">
                  <Clock size={14} />
                  <span>{selectedEntity.time}</span>
                </span>
              )}
              {selectedEntity.capacity && (
                <span className="dc-meta-item">
                  <Home size={14} />
                  <span>{t('shelters.capacity', 'Capacity')}: {selectedEntity.capacity}</span>
                </span>
              )}
            </div>

            <p className="dc-detail-desc">{selectedEntity.description}</p>

            <div className="dc-detail-action-row">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedEntity.coords[0]},${selectedEntity.coords[1]}`}
                target="_blank"
                rel="noopener noreferrer"
                className="dc-btn-primary"
              >
                <Navigation size={15} />
                <span>{t('common.directions', 'Get Directions')}</span>
              </a>
              {selectedEntity.phone && (
                <a
                  href={`tel:${selectedEntity.phone}`}
                  className="dc-btn-secondary"
                >
                  <span>{t('common.call', 'Call')} {selectedEntity.phone}</span>
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
