import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';

function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] != null && center[1] != null) {
      map.setView(center, map.getZoom());
    }
  }, [center, map]);
  return null;
}

const createUserPinIcon = () =>
  L.divIcon({
    className: 'dc-map-pin-user-wrap',
    html: `<div class="dc-map-user-pin" title="Your Active Location">
      <div class="dc-user-pulse"></div>
      <div class="dc-user-dot"></div>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

const createShelterPinIcon = () =>
  L.divIcon({
    className: 'dc-map-pin-shelter-wrap',
    html: `<div class="dc-map-shelter-pin" title="Verified Relief Shelter">
      <span style="font-size:12px; line-height:1;">🏠</span>
    </div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

const createIncidentPinIcon = () =>
  L.divIcon({
    className: 'dc-clean-leaflet-pin',
    html: `<div style="width:16px;height:16px;border-radius:50%;background:#C94B4B;border:2.5px solid #FFFDF8;box-shadow:0 2px 6px rgba(30,39,37,0.35);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

const userPinIcon = createUserPinIcon();
const shelterPinIcon = createShelterPinIcon();
const incidentPinIcon = createIncidentPinIcon();

const HomeRegionMap = React.memo(function HomeRegionMap({
  coords,
  locationName,
  shelters = [],
  incidents = [],
}) {
  if (!coords || coords.lat == null || coords.lon == null) {
    return (
      <div
        className="dc-map-preview-leaflet-box"
        style={{
          height: '270px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#64748B',
          fontSize: '0.86rem',
          background: 'var(--dc-surface, #F8F5EE)',
        }}
      >
        Location coordinates not yet selected.
      </div>
    );
  }

  return (
    <div className="dc-map-preview-leaflet-box">
      <MapContainer
        center={[coords.lat, coords.lon]}
        zoom={13}
        scrollWheelZoom={false}
        dragging={true}
        touchZoom={true}
        className="dc-clean-map-canvas"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={18}
        />
        <MapRecenter center={[coords.lat, coords.lon]} />

        <Marker position={[coords.lat, coords.lon]} icon={userPinIcon} interactive={false} keyboard={false}>
          <Popup>
            <div className="dc-map-popup-clean">
              <strong>Selected Location</strong>
              <p>{locationName}</p>
            </div>
          </Popup>
        </Marker>

        {shelters.slice(0, 8).map((s, idx) => {
          const sLat = Number(s.latitude);
          const sLon = Number(s.longitude);
          if (s.latitude == null || s.longitude == null || isNaN(sLat) || isNaN(sLon)) return null;
          const cap = Number(s.capacity);
          const occ = Number(s.occupancy) || 0;
          const hasCap = !isNaN(cap) && cap > 0;
          return (
            <Marker key={s._id || `s-${idx}`} position={[sLat, sLon]} icon={shelterPinIcon} title={s.name || 'Relief Shelter'}>
              <Popup>
                <div className="dc-map-popup-clean">
                  <strong>{s.name}</strong>
                  <p>{s.address || 'Emergency Shelter'}</p>
                  <span className="dc-shelter-popup-badge" style={{ color: '#263F35' }}>
                    {hasCap
                      ? `${Math.max(0, cap - occ)} beds available`
                      : 'Capacity unreported'}
                  </span>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {incidents.slice(0, 8).map((inc, idx) => {
          const rawLat = inc.latitude ?? inc.location?.coordinates?.[1];
          const rawLon = inc.longitude ?? inc.location?.coordinates?.[0];
          const iLat = Number(rawLat);
          const iLon = Number(rawLon);
          if (rawLat == null || rawLon == null || isNaN(iLat) || isNaN(iLon)) return null;
          const isVerified =
            inc.verificationStatus === 'Officially Verified' ||
            inc.verificationStatus === 'Community Corroborated' ||
            inc.status === 'Resolved';
          return (
            <Marker key={inc._id || `inc-${idx}`} position={[iLat, iLon]} icon={incidentPinIcon} title={inc.title || 'Field Incident'}>
              <Popup>
                <div className="dc-map-popup-clean">
                  <strong>{inc.title}</strong>
                  <p style={{ color: isVerified ? '#263F35' : '#C38A35', fontWeight: 600 }}>
                    {isVerified ? 'Verified' : 'Community Report (Unverified)'} · {inc.severity || 'Reported'}
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
});

export default HomeRegionMap;
