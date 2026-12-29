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

const createPinIcon = (color, size = 20) =>
  L.divIcon({
    className: 'dc-clean-leaflet-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

const userPinIcon = createPinIcon('#0F2942', 18);
const shelterPinIcon = createPinIcon('#0F766E', 18);
const incidentPinIcon = createPinIcon('#DC2626', 16);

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
          background: '#F8FAFC',
        }}
      >
        Location coordinates not yet selected.
      </div>
    );
  }

  return (
    <div className="dc-map-preview-leaflet-box" style={{ height: '270px' }}>
      <MapContainer
        center={[coords.lat, coords.lon]}
        zoom={12}
        scrollWheelZoom={false}
        className="dc-clean-map-canvas"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={18}
        />
        <MapRecenter center={[coords.lat, coords.lon]} />

        <Marker position={[coords.lat, coords.lon]} icon={userPinIcon}>
          <Popup>
            <strong>Selected Location</strong>
            <div style={{ fontSize: '0.8rem', color: '#475569' }}>{locationName}</div>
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
            <Marker key={s._id || `s-${idx}`} position={[sLat, sLon]} icon={shelterPinIcon}>
              <Popup>
                <strong>{s.name}</strong>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>{s.address}</div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F766E', marginTop: '4px' }}>
                  {hasCap
                    ? `Available: ${Math.max(0, cap - occ)} / ${cap} beds`
                    : 'Capacity unreported by operator'}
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
            <Marker key={inc._id || `inc-${idx}`} position={[iLat, iLon]} icon={incidentPinIcon}>
              <Popup>
                <strong>{inc.title}</strong>
                <div style={{ fontSize: '0.76rem', color: isVerified ? '#0F766E' : '#B45309', fontWeight: 600 }}>
                  {isVerified ? 'Verified' : 'Community Report (Unverified)'} · {inc.severity || 'Reported'}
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
