# SkyTrace — Live Flight Tracker

![SkyTrace Banner](https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&q=80&w=1200)

**SkyTrace** is a beautiful, high-performance, real-time flight tracking web application. It tracks tens of thousands of active aircraft worldwide, rendering them on a custom interactive map with live data including altitude, speed, route information, aircraft photos, and weather conditions at origin and destination airports.

- **Live Demo**: [https://rachitbyte.github.io/skytrace](https://rachitbyte.github.io/skytrace)
- **GitHub Repository**: [https://github.com/Rachitbyte/skytrace](https://github.com/Rachitbyte/skytrace)

---

## Features

- **Real-Time Global Tracking**: Polls active flight data globally every 30 seconds.
- **Smart Map Visualization**: 
  - Custom SVG aircraft icons that reflect the actual aircraft size (Heavy, Medium, Light, Helicopter).
  - Dynamic color-coding based on aircraft altitude (Ground, <10k ft, <25k ft, <40k ft, >40k ft).
  - Toggle between sleek Dark Map and Light Map themes.
  - Live Day/Night terminator shade overlay visualizing the sun's position.
- **Deep Flight Insights**:
  - Detailed side-panel providing live altitude, ground speed, and heading.
  - Complete route plotting (Departure to Arrival) mapped with beautiful cosmic gradient lines.
  - Automatically identifies whether a flight is **Domestic** or **International**.
- **Rich Media Integration**:
  - High-quality aircraft photography fetched instantly via Planespotters.net.
  - Real-time airline logo resolution utilizing AviationStack's CDN.
- **Live Weather Integration**: Real-time weather conditions (Temperature, Sky conditions) fetched for both departure and arrival airports.
- **Search & Filtering**: 
  - Search any flight by Callsign or Airline name.
  - Filter map to show only aircraft "In Air" or "On Ground".
- **Shareable Links**: Easily share a specific flight using the `?flight=` URL parameter, automatically opening the flight panel and zooming into the aircraft for anyone who clicks the link.
- **Audio Feedback**: Satisfying sonar ping sound effects trigger organically as aircraft counts update on your screen.

---

## Tech Stack

SkyTrace is built on a clean, modern, zero-build-step vanilla stack optimized for speed:

- **Frontend core**: Vanilla HTML5, CSS3, and ES6 JavaScript Modules.
- **Styling**: Pure CSS with CSS Variables, Flexbox, glassmorphic backdrop-filters, and media queries for mobile-responsiveness.
- **Map Engine**: [Leaflet.js](https://leafletjs.com/) for tile rendering and marker management.
- **Backend/API Proxy**: Cloudflare Workers for fast, CORS-enabled API routing, with a fallback Python `http.server` for local development.

---

## How to Run Locally

If you want to run SkyTrace locally, you need a local web server to handle ES Modules and a proxy to handle CORS requests to the flight data API.

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Rachitbyte/skytrace.git
   cd skytrace
   ```

2. **Start the local API Proxy** (Requires Python 3):
   This proxy resolves CORS issues by piping requests to the ADSB endpoint.
   ```bash
   python proxy.py
   ```

3. **Start the Web Server**:
   In a new terminal window, serve the static files:
   ```bash
   python -m http.server 8000
   ```

4. **Update the API Endpoint**:
   Temporarily edit `api/opensky.js` to point to your local proxy instead of the Cloudflare Worker:
   ```javascript
   // Change from:
   fetch(`https://skytraceapp.skytracewebapp.workers.dev/v2/lat/${lat}/lon/${lon}/dist/${radius}`)
   // Change to:
   fetch(`http://localhost:8787/v2/lat/${lat}/lon/${lon}/dist/${radius}`)
   ```

5. **Open your browser**:
   Navigate to `http://localhost:8000` to view the app.

---

## Cloudflare Worker Setup

For production deployment, a Cloudflare Worker is used as a proxy to handle CORS for the ADSB API.

1. Create a new Cloudflare Worker.
2. Use the following code for your worker to proxy requests to `api.adsb.lol`:
   ```javascript
   export default {
     async fetch(request, env, ctx) {
       const url = new URL(request.url);
       const targetUrl = 'https://api.adsb.lol' + url.pathname + url.search;
       
       const response = await fetch(targetUrl, {
         headers: {
           'User-Agent': 'SkyTrace/1.0',
           'Accept': 'application/json'
         }
       });
       
       const newResponse = new Response(response.body, response);
       newResponse.headers.set('Access-Control-Allow-Origin', '*');
       return newResponse;
     }
   };
   ```
3. Deploy the worker and replace the URL in `api/opensky.js` with your new worker URL.

---

## Data Sources & Credits

SkyTrace aggregates data from multiple free and open-source APIs to provide a rich tracking experience:

- **Flight Data**: Live telemetry provided by [adsb.lol](https://adsb.lol/)
- **Route Data**: Flight origins and destinations via [adsbdb.com](https://adsbdb.com/)
- **Airport Data**: Global airport locations and codes from [OurAirports](https://ourairports.com/) (Public Domain / CC0)
- **Live Weather**: Weather forecasts via [Open-Meteo](https://open-meteo.com/)
- **Aircraft Photos**: Crowdsourced photography via [Planespotters.net](https://www.planespotters.net/) API
- **Airline Logos**: Airline IATA mapping to logos served via [AviationStack / avs.io](https://pics.avs.io/)
- **Map Tiles**: [OpenStreetMap](https://www.openstreetmap.org/) contributors and [CARTO](https://carto.com/attributions)

---

## Disclaimer

✈ **SkyTrace is for informational purposes only.** Flight data may be delayed, incomplete, or inaccurate. This application is **not** for navigation, air traffic control, or any safety-critical use. Aircraft positions rendered on the map are approximate.

---

**Author**: Rachit Sikka / Rachitbyte
