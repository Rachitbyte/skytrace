import { getAircraftType } from '../api/aircraftTypes.js';
import { lookupRoute } from '../api/airports.js';
import { drawRouteLine, clearRouteLine } from '../map/mapSetup.js';
import { getAirportWeather } from '../api/weather.js';
import { getAirlineLogoUrl, getAirlineInfo } from '../api/airline.js';
import { getAircraftPhoto } from '../api/aircraftPhoto.js';

function getAltitudeColor(altitude, onGround) {
    if (onGround || altitude === 0) return '#888888';
    if (altitude <= 10000) return '#00ff88';
    if (altitude <= 25000) return '#ffdd00';
    if (altitude <= 40000) return '#00d4ff';
    return '#ff6b6b';
}

function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export async function showFlightPanel(aircraft) {
    clearRouteLine();
    
    const panel = document.getElementById('flight-panel');
    
    const color = getAltitudeColor(aircraft.altitude, aircraft.onGround);
    const altitudeStr = aircraft.altitude.toLocaleString() + ' ft';
    
    const badgeBg = hexToRgba(color, 0.15);
    const badgeBorder = hexToRgba(color, 0.2);
    
    const airlineInfo = getAirlineInfo(aircraft.callsign);
    const logoUrl = getAirlineLogoUrl(aircraft.callsign);
    const airlineNameHtml = airlineInfo 
      ? `<span class="airline-name">${airlineInfo.name}</span>`
      : `<span class="airline-name" style="opacity: 0.5;">${aircraft.originCountry || ''}</span>`;
    
    panel.innerHTML = `
        <div id="panel-header">
            <button id="close-panel">✕</button>
            <button id="share-flight" title="Share Flight">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="18" cy="5" r="3"></circle>
                    <circle cx="6" cy="12" r="3"></circle>
                    <circle cx="18" cy="19" r="3"></circle>
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
            </button>
            <div class="airline-header">
                ${logoUrl ? `<img class="airline-logo" src="${logoUrl}" onerror="this.style.display='none';this.nextElementSibling.style.opacity='1'" alt="${airlineInfo?.name || ''} logo">` : ''}
                ${airlineNameHtml}
            </div>
            <div class="panel-callsign">
                <span class="panel-callsign-dot" style="background-color: ${color};"></span>
                ${aircraft.callsign}
            </div>
            <div style="display: flex; gap: 8px; align-items: center; margin-top: 10px;">
                <div class="panel-altitude-badge" style="margin-top: 0; background: ${badgeBg}; color: ${color}; border-color: ${badgeBorder};">
                    ${aircraft.onGround ? 'ON GROUND' : altitudeStr}
                </div>
                <div id="flight-type-container" style="margin-top: 0;"></div>
            </div>
        </div>
        <div id="panel-content">
            <div class="panel-field from-field">
                <div class="panel-field-label from-label"><span>🛫</span> FROM</div>
                <span class="panel-field-value loading-text" id="route-from">Loading...</span>
            </div>
            <div class="panel-field to-field">
                <div class="panel-field-label to-label"><span>🛬</span> TO</div>
                <span class="panel-field-value loading-text" id="route-to">Loading...</span>
            </div>
            
            <div class="panel-divider"></div>
            
            <div class="panel-field">
                <span class="panel-field-label">Aircraft</span>
                <span class="panel-field-value">${getAircraftType(aircraft.aircraftType)}</span>
            </div>
            <div class="panel-field">
                <span class="panel-field-label">Altitude</span>
                <span class="panel-field-value">${altitudeStr}</span>
            </div>
            <div class="panel-field">
                <span class="panel-field-label">Speed</span>
                <span class="panel-field-value">${aircraft.velocity} kts</span>
            </div>
            <div class="panel-field">
                <span class="panel-field-label">Heading</span>
                <span class="panel-field-value">${Math.round(aircraft.heading)}&deg;</span>
            </div>
            <div id="weather-container"></div>
        </div>
        <div id="scroll-hint">
          <div class="scroll-arrow">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </div>
        </div>
    `;
    
    panel.classList.add('visible');

    const content = document.getElementById('panel-content');
    const hint = document.getElementById('scroll-hint');
    
    // Reset scroll to top on each open
    content.scrollTop = 0;
    if (hint) hint.style.opacity = '1';

    // Hide arrow when scrolled to bottom
    const onScroll = () => {
      if (!hint) return;
      const atBottom = content.scrollHeight - content.scrollTop - content.clientHeight < 20;
      hint.style.opacity = atBottom ? '0' : '1';
    };
    content.removeEventListener('scroll', onScroll);
    content.addEventListener('scroll', onScroll);

    // Re-bind close event
    document.getElementById('close-panel').addEventListener('click', () => {
        hideFlightPanel();
        clearRouteLine();
    });

    document.getElementById('share-flight').addEventListener('click', () => {
      const url = `${window.location.origin}${window.location.pathname}?flight=${aircraft.callsign}&lat=${aircraft.latitude}&lon=${aircraft.longitude}&zoom=8`;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(() => {
          showCopyToast();
        }).catch(() => fallbackCopy(url));
      } else {
        fallbackCopy(url);
      }
    });

    const route = await lookupRoute(aircraft.callsign);
    
    const photo = await getAircraftPhoto(aircraft.icao24);
    if (photo) {
        const contentDiv = document.getElementById('panel-content');
        const photoHtml = `
            <div class="aircraft-photo-wrap">
                <img class="aircraft-photo" src="${photo.url}" alt="aircraft photo" onerror="this.parentElement.style.display='none'">
                <div class="photo-credit">📷 ${photo.photographer}</div>
            </div>
        `;
        contentDiv.insertAdjacentHTML('afterbegin', photoHtml);
    }
    
    const fromEl = document.getElementById('route-from');
    const toEl = document.getElementById('route-to');
    const typeContainer = document.getElementById('flight-type-container');
    
    if (fromEl && toEl) {
        fromEl.classList.remove('loading-text');
        fromEl.textContent = (route && route.from) ? route.from.label : 'Unknown';
        
        toEl.classList.remove('loading-text');
        toEl.textContent = (route && route.to) ? route.to.label : 'Unknown';

        if (route && route.flightType) {
            typeContainer.innerHTML = route.flightType === 'domestic'
                ? `<div class="flight-type-badge domestic">✈ DOMESTIC</div>`
                : `<div class="flight-type-badge international">✈ INTERNATIONAL</div>`;
        }
        
        if (route?.from?.lat && route?.from?.lon) {
            drawRouteLine(
                route.from.lat, route.from.lon,
                aircraft.latitude, aircraft.longitude,
                route.to?.lat || null, route.to?.lon || null,
                route.from.label, route.to?.label || null
            );
        }

        const weatherContainer = document.getElementById('weather-container');
        if (weatherContainer && route.to?.lat && route.to?.lon) {
            weatherContainer.innerHTML = '<div class="loading-text" style="margin-top: 15px;">Loading weather...</div>';
            const weather = await getAirportWeather(route.to.lat, route.to.lon);
            if (weather) {
                weatherContainer.innerHTML = `
                    <div class="panel-divider"></div>
                    <div class="weather-section">
                        <div class="weather-label">DEST. WEATHER</div>
                        <div class="weather-row">
                            <span class="weather-icon">${weather.icon}</span>
                            <span class="weather-temp">${weather.celsius}&deg;C / ${weather.fahrenheit}&deg;F</span>
                            <span class="weather-desc">${weather.description}</span>
                        </div>
                    </div>
                `;
            } else {
                weatherContainer.innerHTML = '';
            }
        }
    }
}

export function hideFlightPanel() {
    const panel = document.getElementById('flight-panel');
    panel.classList.remove('visible');
    clearRouteLine();
}

// Initial binding in case user clicks before a panel is loaded
document.addEventListener('DOMContentLoaded', () => {
    // If flight-panel is empty, close button might not exist, but we can safely ignore
    const closeBtn = document.getElementById('close-panel');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            hideFlightPanel();
            clearRouteLine();
        });
    }
});

function fallbackCopy(text) {
  const el = document.createElement('textarea');
  el.value = text;
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
  showCopyToast();
}

function showCopyToast() {
  const toast = document.getElementById('copy-toast');
  if (!toast) return;
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2000);
}
