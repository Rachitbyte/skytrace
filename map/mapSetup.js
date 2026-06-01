import { showFlightPanel } from '../ui/flightPanel.js';
import { getAircraftPhoto } from '../api/aircraftPhoto.js';
import { getAircraftType } from '../api/aircraftTypes.js';

const darkTile = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  maxZoom: 19,
  noWrap: true,
  bounds: [[-90, -180], [90, 180]]
});

const lightTile = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
  noWrap: true,
  bounds: [[-90, -180], [90, 180]]
});

let isDarkMap = true;

let map;
const markers = new Map();
let routeLine = null;

let terminatorLayer = null;
let terminatorVisible = true;

const SVGS = {
  // Heavy/Large commercial (A3, A4, A5) — wide body, large wings
  heavy: (color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="38" height="38">
    <defs><filter id="s"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="rgba(0,0,0,0.9)"/></filter></defs>
    <g filter="url(#s)" fill="${color}">
      <!-- Fuselage -->
      <ellipse cx="50" cy="50" rx="5" ry="42"/>
      <!-- Main wings -->
      <polygon points="50,35 10,65 10,70 50,58 90,70 90,65"/>
      <!-- Tail wings -->
      <polygon points="50,82 28,95 28,98 50,90 72,98 72,95"/>
      <!-- Nose -->
      <ellipse cx="50" cy="10" rx="4" ry="6"/>
    </g>
  </svg>`,

  // Medium commercial (A2) — narrow body
  medium: (color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="32" height="32">
    <defs><filter id="s"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="rgba(0,0,0,0.9)"/></filter></defs>
    <g filter="url(#s)" fill="${color}">
      <!-- Fuselage -->
      <ellipse cx="50" cy="50" rx="4" ry="38"/>
      <!-- Main wings -->
      <polygon points="50,38 15,62 15,67 50,55 85,67 85,62"/>
      <!-- Tail wings -->
      <polygon points="50,80 32,92 32,95 50,87 68,95 68,92"/>
      <!-- Nose -->
      <ellipse cx="50" cy="13" rx="3.5" ry="5"/>
    </g>
  </svg>`,

  // Light GA (A1) — small propeller plane
  light: (color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="24" height="24">
    <defs><filter id="s"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="rgba(0,0,0,0.9)"/></filter></defs>
    <g filter="url(#s)" fill="${color}">
      <!-- Fuselage -->
      <ellipse cx="50" cy="50" rx="4" ry="32"/>
      <!-- Main wings -->
      <polygon points="50,42 8,55 8,60 50,52 92,60 92,55"/>
      <!-- Tail -->
      <polygon points="50,76 36,86 36,89 50,83 64,89 64,86"/>
      <!-- Propeller -->
      <ellipse cx="50" cy="20" rx="12" ry="2.5"/>
    </g>
  </svg>`,

  // Helicopter (A7)
  helicopter: (color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="28" height="28">
    <defs><filter id="s"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="rgba(0,0,0,0.9)"/></filter></defs>
    <g filter="url(#s)" fill="${color}">
      <!-- Main rotor -->
      <ellipse cx="50" cy="38" rx="40" ry="3"/>
      <ellipse cx="50" cy="38" rx="3" ry="40"/>
      <!-- Body -->
      <ellipse cx="50" cy="55" rx="10" ry="16"/>
      <!-- Tail boom -->
      <rect x="48" y="68" width="4" height="22" rx="2"/>
      <!-- Tail rotor -->
      <ellipse cx="50" cy="90" rx="10" ry="2"/>
    </g>
  </svg>`,

  // Default fallback
  default: (color) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="30" height="30">
    <defs><filter id="s"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="rgba(0,0,0,0.9)"/></filter></defs>
    <g filter="url(#s)" fill="${color}">
      <ellipse cx="50" cy="50" rx="4" ry="36"/>
      <polygon points="50,38 12,62 12,67 50,55 88,67 88,62"/>
      <polygon points="50,78 33,90 33,93 50,85 67,93 67,90"/>
    </g>
  </svg>`
};

function getSvgForCategory(category, color) {
  if (!category) return SVGS.default(color);
  const cat = category.toString().toUpperCase();
  if (cat === 'A7') return SVGS.helicopter(color);
  if (cat === 'A1') return SVGS.light(color);
  if (cat === 'A2') return SVGS.medium(color);
  if (['A3', 'A4', 'A5'].includes(cat)) return SVGS.heavy(color);
  return SVGS.default(color);
}

function getSizeForCategory(category) {
  if (!category) return [30, 30];
  const cat = category.toString().toUpperCase();
  if (cat === 'A7') return [28, 28];
  if (cat === 'A1') return [24, 24];
  if (cat === 'A2') return [32, 32];
  if (['A3', 'A4', 'A5'].includes(cat)) return [38, 38];
  return [30, 30];
}

// Pre-build icon cache per category+color combination
const iconCache = new Map();

function getAltitudeColor(aircraft) {
  if (aircraft.onGround || aircraft.altitude === 0) return '#888888';
  if (aircraft.altitude <= 10000) return '#00ff88';
  if (aircraft.altitude <= 25000) return '#ffdd00';
  if (aircraft.altitude <= 40000) return '#00d4ff';
  return '#ff6b6b';
}

function getIconKey(aircraft) {
  const color = getAltitudeColor(aircraft);
  return `${aircraft.category || 'default'}_${color}`;
}

function getAircraftIcon(aircraft) {
  const color = getAltitudeColor(aircraft);
  const cat = aircraft.category || 'default';
  const iconKey = `${cat}_${color}`;

  if (iconCache.has(iconKey)) return iconCache.get(iconKey);

  const svg = getSvgForCategory(aircraft.category, color);
  const size = getSizeForCategory(aircraft.category);
  const icon = L.icon({
    iconUrl: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    iconSize: size,
    iconAnchor: [size[0] / 2, size[1] / 2]
  });
  iconCache.set(iconKey, icon);
  return icon;
}

function getSunPosition(date) {
  const D = date.getTime() / 86400000 - 0.5 + 2440588 - 2451545;
  const g = (357.529 + 0.98560028 * D) * Math.PI / 180;
  const q = 280.459 + 0.98564736 * D;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * Math.PI / 180;
  const e = 23.439 * Math.PI / 180;
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const GMST = (6.697375 + 0.0657098242 * D + date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600) % 24;
  const GHA = ((GMST * 15 - RA * 180 / Math.PI) % 360 + 360) % 360;
  const sunLon = -(GHA > 180 ? GHA - 360 : GHA);
  const sunLat = dec * 180 / Math.PI;
  return { lat: sunLat, lon: sunLon };
}

function drawTerminator() {
  if (terminatorLayer) {
    terminatorLayer.forEach(l => map.removeLayer(l));
    terminatorLayer = null;
  }

  const sun = getSunPosition(new Date());
  const sunLatRad = sun.lat * Math.PI / 180;
  const sunLonRad = sun.lon * Math.PI / 180;

  const termPoints = [];
  for (let lon = -180; lon <= 180; lon += 1) {
    const lonRad = lon * Math.PI / 180;
    const latRad = Math.atan(-Math.cos(lonRad - sunLonRad) / Math.tan(sunLatRad));
    const lat = latRad * 180 / Math.PI;
    if (isFinite(lat)) termPoints.push([lat, lon]);
  }

  const sorted = [...termPoints].sort((a, b) => a[1] - b[1]);

  let nightPolygon;
  if (sun.lat >= 0) {
    nightPolygon = [[-90, -180], ...sorted, [-90, 180]];
  } else {
    nightPolygon = [[90, -180], ...sorted, [90, 180]];
  }

  const shade = L.polygon(nightPolygon, {
    color: 'transparent',
    fillColor: '#000020',
    fillOpacity: 0.35,
    stroke: false,
    interactive: false
  });

  const line = L.polyline(termPoints, {
    color: '#ffcc00',
    weight: 1.5,
    opacity: 0.6,
    interactive: false
  });

  if (terminatorVisible) {
    shade.addTo(map);
    line.addTo(map);
  }

  terminatorLayer = [shade, line];
}

export function initMap(initialLat = 20, initialLon = 0, initialZoom = 3) {
  map = L.map('map', {
    zoomControl: true,
    worldCopyJump: false,
    maxBounds: [[-90, -180], [90, 180]],
    maxBoundsViscosity: 1.0,
    minZoom: 2,
    maxZoom: 19
  }).setView([initialLat, initialLon], initialZoom);

  darkTile.addTo(map);

  drawTerminator();
  setInterval(drawTerminator, 60000);

  document.getElementById('terminator-toggle').addEventListener('click', () => {
    terminatorVisible = !terminatorVisible;
    const btn = document.getElementById('terminator-toggle');
    if (terminatorVisible) {
      btn.classList.add('terminator-on');
      document.querySelector('#terminator-toggle .thumb-icon').textContent = '☀️';
      if (terminatorLayer) terminatorLayer.forEach(l => map.addLayer(l));
    } else {
      btn.classList.remove('terminator-on');
      document.querySelector('#terminator-toggle .thumb-icon').textContent = '🌙';
      if (terminatorLayer) terminatorLayer.forEach(l => map.removeLayer(l));
    }
  });

  // Set initial active state
  document.getElementById('terminator-toggle').classList.add('terminator-on');

  // Map theme toggle
  document.getElementById('map-theme-toggle').addEventListener('click', () => {
    const isNowDark = toggleMapTheme();
    const btn = document.getElementById('map-theme-toggle');
    if (isNowDark) {
      btn.classList.remove('light-mode');
      document.querySelector('#map-theme-toggle .thumb-icon').textContent = '🌑';
    } else {
      btn.classList.add('light-mode');
      document.querySelector('#map-theme-toggle .thumb-icon').textContent = '☀️';
    }
  });
}

export function toggleMapTheme() {
  if (isDarkMap) {
    map.removeLayer(darkTile);
    lightTile.addTo(map);
    isDarkMap = false;
  } else {
    map.removeLayer(lightTile);
    darkTile.addTo(map);
    isDarkMap = true;
  }
  return isDarkMap;
}

export function getMapBounds() {
  const bounds = map.getBounds();
  return {
    lamin: Math.max(bounds.getSouth(), -90),
    lomin: Math.max(bounds.getWest(), -180),
    lamax: Math.min(bounds.getNorth(), 90),
    lomax: Math.min(bounds.getEast(), 180)
  };
}

let hoverCard, hcImg, hcCallsign, hcType;
let hoveredAircraft = null;
let activeRippleAircraft = null;

function updateDynamicElements() {
  if (!map) {
    requestAnimationFrame(updateDynamicElements);
    return;
  }

  // Update Ripple
  const panel = document.getElementById('flight-panel');
  if (activeRippleAircraft && panel && panel.classList.contains('visible')) {
    const ripple = document.getElementById('click-ripple');
    const marker = markers.get(activeRippleAircraft.icao24);
    if (ripple && marker) {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      const mapEl = document.getElementById('map');
      if (mapEl) {
        const rect = mapEl.getBoundingClientRect();
        ripple.style.left = (rect.left + point.x) + 'px';
        ripple.style.top = (rect.top + point.y) + 'px';
      }
    }
  } else if (activeRippleAircraft) {
    const ripple = document.getElementById('click-ripple');
    if (ripple) ripple.classList.remove('animate');
    activeRippleAircraft = null;
  }

  // Update Hover Card
  if (hoveredAircraft && hoverCard && hoverCard.classList.contains('visible')) {
    const marker = markers.get(hoveredAircraft.icao24);
    if (marker) {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      const cardX = point.x + 16;
      const cardY = point.y - 60;
      const safeX = Math.min(cardX, window.innerWidth - 220);
      const safeY = Math.max(cardY, 10);
      hoverCard.style.left = safeX + 'px';
      hoverCard.style.top = safeY + 'px';
    }
  }

  requestAnimationFrame(updateDynamicElements);
}
requestAnimationFrame(updateDynamicElements);

export function plotAircraft(aircraftArray) {
  if (!hoverCard) {
    hoverCard = document.getElementById('hover-card');
    hcImg = document.getElementById('hc-img');
    hcCallsign = document.getElementById('hc-callsign');
    hcType = document.getElementById('hc-type');
  }

  const currentIcaoSet = new Set();

  aircraftArray.forEach(aircraft => {
    currentIcaoSet.add(aircraft.icao24);

    const existing = markers.get(aircraft.icao24);
    if (existing) {
      const pos = existing.getLatLng();
      const samePos = Math.abs(pos.lat - aircraft.latitude) < 0.001 && Math.abs(pos.lng - aircraft.longitude) < 0.001;
      const sameHeading = Math.abs((existing.options.rotationAngle || 0) - aircraft.heading) < 2;
      if (samePos && sameHeading) return; // skip this marker update
    }


    const iconKey = getIconKey(aircraft);

    if (existing) {
      existing.setLatLng([aircraft.latitude, aircraft.longitude]);
      existing.setRotationAngle(aircraft.heading || 0);

      if (existing._iconKey !== iconKey) {
        existing.setIcon(getAircraftIcon(aircraft));
        existing._iconKey = iconKey;
      }

      existing.off('click');
      existing.on('click', (e) => {
        activeRippleAircraft = aircraft;
        const ripple = document.getElementById('click-ripple');
        if (ripple) {
          ripple.classList.remove('animate');
          void ripple.offsetWidth; // force reflow
          ripple.classList.add('animate');
        }
        showFlightPanel(aircraft);
      });

      existing.off('mouseover');
      existing.off('mouseout');
      addHoverLogic(existing, aircraft);
    } else {
      const marker = L.marker([aircraft.latitude, aircraft.longitude], {
        icon: getAircraftIcon(aircraft),
        rotationAngle: aircraft.heading || 0,
        rotationOrigin: 'center center'
      }).addTo(map);

      marker._iconKey = iconKey;

      marker.on('click', (e) => {
        activeRippleAircraft = aircraft;
        const ripple = document.getElementById('click-ripple');
        if (ripple) {
          ripple.classList.remove('animate');
          void ripple.offsetWidth; // force reflow
          ripple.classList.add('animate');
        }
        showFlightPanel(aircraft);
      });
      addHoverLogic(marker, aircraft);
      markers.set(aircraft.icao24, marker);
    }
  });

  for (const [icao24, marker] of markers.entries()) {
    if (!currentIcaoSet.has(icao24)) {
      map.removeLayer(marker);
      markers.delete(icao24);
    }
  }
}

export function drawRouteLine(depLat, depLon, acLat, acLon, arrLat, arrLon, depLabel, arrLabel) {
  clearRouteLine();

  const dep = [depLat, depLon];
  const ac = [acLat, acLon];

  const flownGlow = L.polyline([dep, ac], {
    color: '#ff00ff',
    weight: 6,
    opacity: 0.06
  }).addTo(map);

  const flown = L.polyline([dep, ac], {
    color: '#cc44ff',
    weight: 2,
    opacity: 0.85,
    dashArray: null,
    lineCap: 'round',
    lineJoin: 'round'
  }).addTo(map);

  const depLabelMarker = L.marker(dep, {
    icon: L.divIcon({
      className: '',
      html: `<img src="assets/airport_icon.png" style="width:28px;height:28px;opacity:1;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.6));">`,
      iconSize: [28, 28], iconAnchor: [14, 14]
    })
  }).addTo(map);

  const layers = [flownGlow, flown, depLabelMarker];

  if (arrLat && arrLon) {
    const arr = [arrLat, arrLon];
    const remainGlow = L.polyline([ac, arr], {
      color: '#ff6600',
      weight: 6,
      opacity: 0.04
    }).addTo(map);

    const remain = L.polyline([ac, arr], {
      color: '#ff44aa',
      weight: 1.5,
      opacity: 0.5,
      dashArray: null,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(map);
    const arrLabelMarker = L.marker(arr, {
      icon: L.divIcon({
        className: '',
        html: `<img src="assets/airport_icon.png" style="width:28px;height:28px;opacity:1;filter:drop-shadow(0 4px 8px rgba(0,0,0,0.6));">`,
        iconSize: [28, 28], iconAnchor: [14, 14]
      })
    }).addTo(map);
    layers.push(remainGlow, remain, arrLabelMarker);
  }

  routeLine = layers;
}

export function clearRouteLine() {
  if (routeLine) {
    routeLine.forEach(l => { try { map.removeLayer(l); } catch (e) { } });
    routeLine = null;
  }
}

export function onMapMove(callback) {
  map.on('moveend', callback);
}

export function setMapView(lat, lon, zoom) {
  map.setView([lat, lon], zoom);
}

function addHoverLogic(marker, aircraft) {
  marker.on('mouseover', (e) => {
    hoveredAircraft = aircraft;
    // Set callsign and type immediately
    hcCallsign.textContent = aircraft.callsign !== 'N/A' ? aircraft.callsign : aircraft.icao24;
    hcType.textContent = getAircraftType(aircraft.aircraftType) || '';

    // Reset image
    hcImg.classList.remove('loaded');
    hcImg.src = '';
    hoverCard.classList.add('visible');

    // Fetch photo async
    getAircraftPhoto(aircraft.icao24).then(photo => {
      if (photo?.url) {
        hcImg.onload = () => hcImg.classList.add('loaded');
        hcImg.onerror = () => { };
        hcImg.src = photo.url;
      }
    });
  });

  marker.on('mouseout', () => {
    hoveredAircraft = null;
    hoverCard.classList.remove('visible');
  });
}
