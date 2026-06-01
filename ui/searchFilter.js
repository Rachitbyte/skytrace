import { searchAirlineByName } from '../api/airline.js';
import { getAircraftType } from '../api/aircraftTypes.js';
export function initSearchFilter(onFilterChange) {
    const searchInput = document.getElementById('search-input');
    const filterGround = document.getElementById('filter-ground');
    const clearBtn = document.getElementById('clear-search');

    let debounceTimer;

    function emitChange() {
        onFilterChange({
            query: searchInput.value.trim(),
            groundFilter: filterGround.value
        });
    }

    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(emitChange, 300);
    });

    filterGround.addEventListener('change', emitChange);

    clearBtn.addEventListener('click', resetFilters);
}

export function resetFilters() {
    const searchInput = document.getElementById('search-input');
    const filterGround = document.getElementById('filter-ground');
    
    if (searchInput.value !== '' || filterGround.value !== 'all') {
        searchInput.value = '';
        filterGround.value = 'all';
        // Dispatch input event to trigger the debounce and emit change
        searchInput.dispatchEvent(new Event('input'));
    }
}

export function applyFilters(aircraftArray, { query, groundFilter }) {
  // Pre-compute airline prefix matches for this query
  const airlinePrefixes = query ? searchAirlineByName(query) : [];

  return aircraftArray.filter(ac => {
    // Ground filter
    if (groundFilter === 'air' && ac.onGround) return false;
    if (groundFilter === 'ground' && !ac.onGround) return false;

    if (!query) return true;

    const q = query.toLowerCase();

    // Match callsign directly
    if (ac.callsign && ac.callsign.toLowerCase().includes(q)) return true;

    // Match airline name via prefix lookup
    if (ac.callsign && ac.callsign !== 'N/A') {
      const prefix = ac.callsign.slice(0, 3).toUpperCase();
      if (airlinePrefixes.includes(prefix)) return true;
    }

    // Match registration
    if (ac.originCountry && ac.originCountry.toLowerCase().includes(q)) return true;

    // Match aircraft type
    if (ac.aircraftType) {
      const fullType = getAircraftType(ac.aircraftType).toLowerCase();
      if (fullType.includes(q)) return true;
      if (ac.aircraftType.toLowerCase().includes(q)) return true;
    }

    return false;
  });
}
