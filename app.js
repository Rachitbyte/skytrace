import { initMap, getMapBounds, plotAircraft, onMapMove, setMapView } from './map/mapSetup.js';
import { fetchFlights } from './api/opensky.js';
import { initAirports, onAirportsReady } from './api/airports.js';
import { updateStats } from './ui/stats.js';
import { initSearchFilter, applyFilters } from './ui/searchFilter.js';
import { showFlightPanel } from './ui/flightPanel.js';

let fetchInterval;
const REFRESH_RATE = 30000; // 30 seconds

let rawAircraftData = [];
let currentFilters = { query: '', groundFilter: 'all' };
let autoOpened = false;

async function loadFlights() {
    const loader = document.getElementById('loader');

    try {
        const bounds = getMapBounds();
        const flights = await fetchFlights(bounds);
        rawAircraftData = flights;
        
        const filteredFlights = applyFilters(rawAircraftData, currentFilters);
        
        requestAnimationFrame(() => {
            plotAircraft(filteredFlights);
            updateStats(filteredFlights.length);
        });

        if (!autoOpened) {
            const params = new URLSearchParams(window.location.search);
            const sharedFlight = params.get('flight');
            if (sharedFlight) {
                const target = rawAircraftData.find(a => a.callsign === sharedFlight);
                if (target) {
                    showFlightPanel(target);
                }
            }
            autoOpened = true;
        }
    } catch (error) {
        console.error('Error fetching flights:', error);
        showErrorToast('Failed to fetch flight data. Retrying...');
    } finally {
        if (window.__hideLoader) {
            window.__hideLoader();
        } else {
            document.getElementById('loader')?.classList.add('hidden');
        }
    }
}

function showErrorToast(message) {
    const toast = document.getElementById('error-toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    
    // Auto-hide after 4 seconds
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 4000);
}

function startInterval() {
    if (fetchInterval) clearInterval(fetchInterval);
    fetchInterval = setInterval(loadFlights, REFRESH_RATE);
}
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function initApp() {
    const params = new URLSearchParams(window.location.search);
    const sharedFlight = params.get('flight');
    const sharedLat = parseFloat(params.get('lat'));
    const sharedLon = parseFloat(params.get('lon'));
    const sharedZoom = parseInt(params.get('zoom')) || 8;
    
    if (!isNaN(sharedLat) && !isNaN(sharedLon)) {
        initMap(sharedLat, sharedLon, sharedZoom);
        if (sharedFlight) {
            const searchInput = document.getElementById('search-input');
            searchInput.value = sharedFlight;
            searchInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
    } else {
        initMap();
    }
    
    initSearchFilter((newFilters) => {
        currentFilters = newFilters;
        if (rawAircraftData.length > 0) {
            const filteredFlights = applyFilters(rawAircraftData, currentFilters);
            requestAnimationFrame(() => {
                plotAircraft(filteredFlights);
                updateStats(filteredFlights.length);
            });
        }
    });

    initAirports();

    const dbLoader = document.getElementById('db-loader');
    const dbLoaderText = document.getElementById('db-loader-text');

    onAirportsReady(() => {
        if (dbLoaderText) dbLoaderText.textContent = 'Airport database ready ✓';
        if (document.querySelector('.db-loader-dot')) {
            document.querySelector('.db-loader-dot').style.background = '#00ff88';
            document.querySelector('.db-loader-dot').style.boxShadow = '0 0 6px #00ff88';
            document.querySelector('.db-loader-dot').style.animation = 'none';
        }
        setTimeout(() => {
            if (dbLoader) dbLoader.classList.add('hidden');
        }, 2000);
    });

    // Show loader on initial load (it is visible by default in HTML/CSS)
    
    // Initial fetch
    loadFlights();
    startInterval();

    // Re-fetch on map move
    onMapMove(debounce(() => {
        if (fetchInterval) clearInterval(fetchInterval);
        loadFlights();
        startInterval();
    }, 1000));
}

// Ensure Leaflet is loaded before initializing
document.addEventListener('DOMContentLoaded', initApp);
