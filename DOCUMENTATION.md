# SkyTrace — Technical Documentation

This document serves as the complete technical reference for the SkyTrace application, outlining its architecture, data flows, systems, and deployment mechanisms.

## File Structure & Purpose

### Core Files
- **`index.html`**: The main entry point. Contains the DOM skeleton including the map container, search bar, stats bar, flight details panel (bottom sheet), day/night map theme controls, dynamic loader, and the invisible data credits.
- **`style.css`**: The monolithic stylesheet. Utilizes CSS variables for theming, handles responsive media queries (specifically the mobile-friendly bottom sheet and safe-area adjustments), controls custom animations (click ripples, loader spins), and overrides Leaflet defaults.
- **`app.js`**: The primary JavaScript orchestrator. Bootstraps the application, mounts event listeners, handles the 30-second data polling interval, integrates search/filters, and processes URL parameters for shared flights.
- **`proxy.py`**: A fallback Python script running a threaded HTTP server on `localhost:8787` to bypass CORS issues when fetching data from `api.adsb.lol` during local development.

### Map System (`map/`)
- **`mapSetup.js`**: The core map engine. Initializes Leaflet (`L.map`), handles Carto Dark and OSM Light tile layers, generates custom SVG aircraft icons dynamically colored by altitude, plots aircraft markers, calculates and draws the day/night terminator shadow, and handles the flight route line drawing (using solid cosmic gradients and airport icons).

### User Interface (`ui/`)
- **`flightPanel.js`**: Controls the detailed flight information bottom-sheet. Formats and renders data including altitude, speed, route ICAO codes, domestic/international tags, integrates aircraft photography, airline logos, and handles the "Copy Link" functionality.
- **`searchFilter.js`**: Manages the `#search-input` text field and `#filter-ground` dropdown. Emits filtered aircraft arrays back to `app.js` based on callsign matches, airline name matches, and ground status.
- **`stats.js`**: Manages the visible aircraft count on the map. Contains the Web Audio API logic that plays a sonar ping (`assets/sonar sound effect.mp3`) throttled to trigger every 3 seconds when the aircraft count updates.

### API Integration (`api/`)
- **`opensky.js`**: The primary telemetry fetcher. Slices the visible map bounds into an 8x8 degree grid (max 6 tiles) and makes concurrent requests to the ADSB API (via Cloudflare worker). Merges and deduplicates aircraft by `hex` ID.
- **`airports.js`**: Loads and parses public domain CSV files from OurAirports (`countries.csv` and `airports.csv`). Acts as the routing engine by querying `adsbdb.com` to find flight origin/destination, then enriching it with exact lat/lon and city data from the CSVs.
- **`airline.js`**: Contains a hardcoded dictionary (`AIRLINE_MAP`) matching 3-letter callsign prefixes to airline names, IATA codes, and domains. Generates airline logo URLs via AviationStack.
- **`aircraftTypes.js`**: A hardcoded lookup dictionary converting short aircraft type codes (e.g., `B738`, `A320`) into full readable strings (`Boeing 737-800`, `Airbus A320-200`).
- **`aircraftPhoto.js`**: Queries Planespotters.net API using the aircraft's `hex` code to fetch high-resolution photography. Implements caching to avoid rate-limiting.
- **`weather.js`**: Queries Open-Meteo API using exact lat/lon coordinates to fetch current temperature (converted to Celsius/Fahrenheit) and sky conditions, translating WMO codes into readable text and emojis. Implements coordinate-based caching.

---

## Complete Data Flow

1. **Initialization**: `app.js` initializes the map via `mapSetup.js`. In parallel, `airports.js` fetches and parses the global CSV databases into memory.
2. **Telemetry Polling**: Every 30 seconds (or on map movement), `app.js` calls `opensky.js`.
3. **Grid Fetching**: `opensky.js` determines the visible map bounds, splits it into tiles, and sends parallel fetch requests to the Cloudflare Worker proxying `api.adsb.lol`.
4. **Data Normalization**: Raw API JSON is parsed, deduplicated, and mapped into standardized objects containing `icao24`, `callsign`, `latitude`, `longitude`, `altitude`, `velocity`, `heading`, and `category`.
5. **Filtering**: `searchFilter.js` filters the array based on user input.
6. **Plotting**: `mapSetup.js` iterates over the filtered array. Existing markers are updated smoothly; new markers are created with custom SVGs colored by altitude. Unseen markers are removed from the map.
7. **User Interaction**: When a user clicks a marker, `flightPanel.js` is invoked. It simultaneously calls `airports.js` (for routing), `aircraftPhoto.js` (for images), and `weather.js` (for origin/destination forecasts), updating the DOM as promises resolve.

---

## API Endpoints Used

| Service | Purpose | Endpoint | Authentication |
|---------|---------|----------|----------------|
| **adsb.lol** | Live telemetry | `https://api.adsb.lol/v2/lat/{lat}/lon/{lon}/dist/{rad}` | None (Proxied via CF Worker) |
| **adsbdb.com** | Flight routes | `https://api.adsbdb.com/v0/callsign/{callsign}` | None |
| **OurAirports** | Static DB | `https://raw.githubusercontent.com/.../airports.csv` | None |
| **Planespotters** | Aircraft Photos | `https://api.planespotters.net/pub/photos/hex/{hex}` | None |
| **Open-Meteo** | Live Weather | `https://api.open-meteo.com/v1/forecast?latitude={lat}...` | None |
| **AviationStack** | Airline Logos | `https://pics.avs.io/60/60/{iata}.png` | None |

---

## Icon System

Aircraft markers on the map are not static images. They are dynamically generated inline SVGs created inside `mapSetup.js` to ensure crisp scaling and custom coloring.

**Categories:**
- **Heavy (A3, A4, A5)**: Renders a large, wide-body SVG with a 38px footprint.
- **Medium (A2)**: Renders a standard narrow-body SVG with a 32px footprint.
- **Light (A1)**: Renders a small propeller plane SVG with a 24px footprint.
- **Helicopter (A7)**: Renders a rotorcraft SVG with a 28px footprint.

**Altitude Color Coding:**
- `Ground`: `#888888` (Grey)
- `0 - 10,000 ft`: `#00ff88` (Neon Green)
- `10,000 - 25,000 ft`: `#ffdd00` (Yellow)
- `25,000 - 40,000 ft`: `#00d4ff` (Cyan)
- `> 40,000 ft`: `#ff6b6b` (Red)

---

## Search and Filter System

Located in `ui/searchFilter.js`. 
- **Text Search**: Validates the input against the aircraft `callsign`. It also leverages `airline.js` to cross-reference plain text searches (e.g., "Emirates") against the known `AIRLINE_MAP`, returning the corresponding callsign prefix (`UAE`) to match against active flights.
- **Status Filter**: Filters the array based on the `onGround` boolean parameter returned by the telemetry.

---

## Flight Panel Data Pipeline

When an aircraft is clicked, a highly asynchronous data pipeline fires in `ui/flightPanel.js`:
1. The base UI is immediately populated with known telemetry (Altitude, Speed, Heading, Type).
2. A request goes to `getAircraftPhoto()`. If found, the image loads into the top banner.
3. A request goes to `lookupRoute()`. This hits `adsbdb.com`. 
4. If a route is found, it cross-references the origin/destination ICAOs against the local OurAirports map to get exact coordinates and city strings.
5. If country data exists for both origin and destination, the app flags the flight as **Domestic** or **International**.
6. The exact coordinates of the origin and destination are passed to `getAirportWeather()` which fetches current Open-Meteo data.
7. `mapSetup.js` draws the `drawRouteLine()` using the origin/destination coordinates, placing `airport_icon.png` at the endpoints.

---

## Performance Optimizations

- **Tile-Based Fetching**: Instead of requesting data for the entire viewport simultaneously (which could crash the API or timeout on zoomed-out views), `opensky.js` divides the bounding box into maximum 8x8 degree tiles and fetches a maximum of 6 tiles in parallel.
- **Aggressive Caching**: 
  - `iconCache` (MapSetup): SVGs are cached based on their category+color combination to prevent regenerating DOM strings thousands of times per second.
  - `routeCache` (Airports): Flight routes are cached by callsign.
  - `photoCache` (AircraftPhoto): Photo URLs are cached by hex code.
  - `weatherCache` (Weather): Weather payloads are cached by rounded coordinates.
- **DOM Rendering**: Leaflet handles marker culling. The app uses `requestAnimationFrame` to ensure DOM updates and marker iterations do not block the main thread.
- **Diffing Updates**: Markers only update their DOM nodes if their position or heading actually changes (`samePos` and `sameHeading` checks).

---

## CSS Variables

The app utilizes a robust set of CSS variables defined in `:root` inside `style.css` for instant theme management.
```css
:root {
  --bg-dark: #080b14;
  --bg-panel: rgba(12, 16, 28, 0.75);
  --border: rgba(255, 255, 255, 0.08);
  --text-primary: #ffffff;
  --text-secondary: rgba(255, 255, 255, 0.6);
  --text-label: rgba(255, 255, 255, 0.4);
  --accent: #00d4ff;
  --accent-glow: rgba(0, 212, 255, 0.3);
  --success: #00ff88;
}
```

---

## Deployment Architecture

SkyTrace is designed to be hosted cheaply and effectively using edge networks.

- **Frontend Hosting (GitHub Pages)**: All HTML, CSS, JavaScript, and static assets are served directly from a GitHub repository via GitHub pages. Because there is no build step (no Webpack, Vite, or npm dependencies), the repository state *is* the production state.
- **API Proxy (Cloudflare Workers)**: Browsers enforce CORS (Cross-Origin Resource Sharing). Because `api.adsb.lol` does not provide an `Access-Control-Allow-Origin: *` header, browsers block frontend requests. 
  - To solve this without spinning up a traditional server, a serverless **Cloudflare Worker** deployed at `skytraceapp.skytracewebapp.workers.dev` intercepts the frontend request, forwards it to `api.adsb.lol`, takes the response, injects the `Access-Control-Allow-Origin: *` header, and returns it to the client. 

---

## Known Limitations

- **Rate Limiting**: Heavy usage might trigger rate limits on third-party APIs (Planespotters.net, adsbdb.com).
- **Incomplete Flight Routes**: `adsbdb.com` relies on crowdsourced databases; many regional or private flights will not return origin/destination data.
- **Aircraft Categories**: If the telemetry provider fails to pass an aircraft category (`A1` to `A7`), the system falls back to a generic commercial jet icon, which may be inaccurate for light aircraft.
- **Mobile Clutter**: In highly dense areas (like Europe or US East Coast), tap-targets on mobile can become densely packed, making selecting specific aircraft difficult.

---

## Future Improvements

- **WebSockets / ADSB Exchange Firehose**: Move away from polling every 30 seconds to a live WebSocket stream for instantaneous 1hz location updates.
- **Clustering**: Implement Leaflet.markercluster to group aircraft at high zoom levels, drastically improving performance when viewing the whole globe.
- **3D Visualization**: Integrate the included (but currently unused) `Three.js` library to render a 3D globe or 3D aircraft models in the flight panel.
- **Historical Data / Playback**: Allow users to rewind time and view flight traffic from past dates.
- **Extended Airline Database**: Expand the hardcoded 70-airline dictionary to a more robust, dynamically fetched database.
