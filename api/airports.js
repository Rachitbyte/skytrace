const airportDB = new Map(); // ICAO → {name, city, country, lat, lon, iata}
let dbReady = false;
let dbPromise = null;

const onReadyCallbacks = [];
export function onAirportsReady(cb) { onReadyCallbacks.push(cb); }

export function initAirports() {
  if (dbReady) return Promise.resolve();
  if (dbPromise) return dbPromise;
  
  dbPromise = (async () => {
    try {
      // 1. Fetch countries mapping to resolve ISO codes to full country names
      const countriesRes = await fetch('https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/countries.csv');
      const countriesText = await countriesRes.text();
      const countryLines = countriesText.split('\n').slice(1);
      
      const countryMap = new Map();
      for (const line of countryLines) {
        const cols = parseCSVLine(line);
        if (!cols || cols.length < 3) continue;
        const code = cols[1]?.trim();
        const name = cols[2]?.trim();
        if (code && name) countryMap.set(code, name);
      }

      // 2. Fetch airports
      const res = await fetch('https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv');
      const text = await res.text();
      const lines = text.split('\n').slice(1); // skip header
      for (const line of lines) {
        // CSV parse handling quoted fields
        const cols = parseCSVLine(line);
        if (!cols || cols.length < 14) continue;
        const icao = cols[1]?.trim();
        const type = cols[2]?.trim();
        const name = cols[3]?.trim();
        const lat = parseFloat(cols[4]);
        const lon = parseFloat(cols[5]);
        
        const isoCountry = cols[8]?.trim();
        const country = countryMap.get(isoCountry) || isoCountry;
        
        const city = cols[10]?.trim();
        const iata = cols[13]?.trim();
        
        if (!icao || icao.length < 2) continue;
        airportDB.set(icao.toUpperCase(), { name, city, country, lat, lon, iata });
      }
      dbReady = true;
      onReadyCallbacks.forEach(cb => cb());
    } catch(e) {
      console.warn('Airport DB load failed:', e);
    }
  })();
  return dbPromise;
}

function parseCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { result.push(cur); cur = ''; }
    else { cur += ch; }
  }
  result.push(cur);
  return result;
}

export function getAirportInfo(icao) {
  if (!icao) return null;
  return airportDB.get(icao.toUpperCase()) || null;
}

// Keep lookupRoute using adsbdb for route, but enrich with OurAirports data
const routeCache = new Map();

export async function lookupRoute(callsign) {
  if (!callsign || callsign === 'N/A') return null;
  if (routeCache.has(callsign)) return routeCache.get(callsign);
  
  // Wait for airport DB if not ready yet (usually instant after first load)
  if (!dbReady && dbPromise) await dbPromise;

  try {
    const res = await fetch(`https://api.adsbdb.com/v0/callsign/${callsign.trim()}`);
    if (!res.ok) { routeCache.set(callsign, null); return null; }
    const data = await res.json();
    const route = data?.response?.flightroute;
    if (!route) { routeCache.set(callsign, null); return null; }

    // Get ICAO codes from adsbdb
    const depIcao = route.origin?.icao_code;
    const arrIcao = route.destination?.icao_code;

    // Enrich with OurAirports data
    const depInfo = depIcao ? getAirportInfo(depIcao) : null;
    const arrInfo = arrIcao ? getAirportInfo(arrIcao) : null;

    const buildLabel = (adsbAirport, ourInfo) => {
      if (!adsbAirport) return null;
      const name = ourInfo?.name || adsbAirport.name || adsbAirport.icao_code;
      const city = ourInfo?.city || adsbAirport.municipality || '';
      const country = ourInfo?.country || '';
      const icao = adsbAirport.icao_code;
      
      const parts = [name, city, country].filter(p => p && p.trim().length > 0);
      return `${parts.join(', ')} (${icao})`;
    };
    
    const buildShortLabel = (adsbAirport, ourInfo) => {
      if (!adsbAirport) return null;
      const name = ourInfo?.name || adsbAirport.name || adsbAirport.icao_code;
      const icao = adsbAirport.icao_code;
      return `${name} (${icao})`;
    };

    const result = {
      from: route.origin ? {
        label: buildLabel(route.origin, depInfo),
        shortLabel: buildShortLabel(route.origin, depInfo),
        country: depInfo?.country || null,
        lat: depInfo?.lat || route.origin.latitude,
        lon: depInfo?.lon || route.origin.longitude
      } : null,
      to: route.destination ? {
        label: buildLabel(route.destination, arrInfo),
        shortLabel: buildShortLabel(route.destination, arrInfo),
        country: arrInfo?.country || null,
        lat: arrInfo?.lat || route.destination.latitude,
        lon: arrInfo?.lon || route.destination.longitude
      } : null
    };

    if (result.from?.country && result.to?.country) {
      result.flightType = result.from.country === result.to.country ? 'domestic' : 'international';
    } else {
      result.flightType = null;
    }

    routeCache.set(callsign, result);
    return result;
  } catch {
    routeCache.set(callsign, null);
    return null;
  }
}
