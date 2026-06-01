export async function fetchFlights(bounds) {
  const latDiff = bounds.lamax - bounds.lamin;
  const lonDiff = Math.abs(bounds.lomax - bounds.lomin);
  const maxDim = Math.max(latDiff, lonDiff);

  // Build a grid of center points covering the visible area
  // Each tile covers ~8 degrees
  const tileSize = 8;
  let centerPoints = [];

  const latSteps = Math.ceil(latDiff / tileSize);
  const lonSteps = Math.ceil(lonDiff / tileSize);

  for (let i = 0; i < latSteps; i++) {
    for (let j = 0; j < lonSteps; j++) {
      const lat = bounds.lamin + (i + 0.5) * (latDiff / latSteps);
      const lon = bounds.lomin + (j + 0.5) * (lonDiff / lonSteps);
      centerPoints.push({ lat, lon });
    }
  }

  // If only one tile needed, just use map center
  if (centerPoints.length === 0) {
    centerPoints.push({
      lat: (bounds.lamin + bounds.lamax) / 2,
      lon: (bounds.lomin + bounds.lomax) / 2
    });
  }
  
  const validPoints = centerPoints.filter(p => 
    p.lat >= -90 && p.lat <= 90 && 
    p.lon >= -180 && p.lon <= 180
  );
  // replace centerPoints with validPoints
  centerPoints.length = 0;
  centerPoints.push(...validPoints);
  
  // Cap to maximum 6 tiles using slice
  centerPoints = centerPoints.slice(0, 6);

  const radius = Math.min(Math.round(tileSize * 60), 450);

  // Fetch all tiles in parallel
  const results = await Promise.allSettled(
    centerPoints.map(({ lat, lon }) =>
      fetch(`https://skytraceapp.skytracewebapp.workers.dev/v2/lat/${lat}/lon/${lon}/dist/${radius}`)
        .then(r => r.json())
        .then(data => data.ac || [])
        .catch(() => [])
    )
  );

  // Merge and deduplicate by hex/icao24
  const seen = new Set();
  const merged = [];

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const ac of result.value) {
      if (!ac.hex || seen.has(ac.hex)) continue;
      seen.add(ac.hex);

      const latitude = ac.lat;
      const longitude = ac.lon;
      if (!isFinite(latitude) || !isFinite(longitude)) continue;

      const onGround = ac.alt_baro === 'ground';
      const altitude = typeof ac.alt_baro === 'number' ? Math.round(ac.alt_baro) : 0;
      const velocity = ac.gs ? Math.round(ac.gs) : 0;
      const heading = ac.track || 0;
      const callsign = (ac.flight && ac.flight.trim() !== '') ? ac.flight.trim() : 'N/A';

      merged.push({
        icao24: ac.hex,
        callsign,
        originCountry: ac.r || 'Unknown',
        longitude,
        latitude,
        altitude,
        velocity,
        heading,
        onGround,
        aircraftType: ac.t || null,
        category: ac.category || null,
        depAirport: ac.dep_icao || null,
        arrAirport: ac.arr_icao || null
      });
    }
  }

  return merged;
}
