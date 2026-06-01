const weatherCache = new Map(); // "lat,lon" → {celsius, fahrenheit, description, icon}

export async function getAirportWeather(lat, lon) {
  if (!lat || !lon) return null;
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (weatherCache.has(key)) return weatherCache.get(key);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weathercode&wind_speed_unit=kn&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const celsius = data.current?.temperature_2m;
    const code = data.current?.weathercode;
    if (celsius === undefined || celsius === null) return null;

    const fahrenheit = Math.round(celsius * 9/5 + 32);
    const description = getWeatherDescription(code);
    const icon = getWeatherIcon(code);

    const result = { celsius: Math.round(celsius * 10) / 10, fahrenheit, description, icon };
    weatherCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

function getWeatherDescription(code) {
  if (code === undefined || code === null) return 'Unknown';
  if (code === 0) return 'Clear Sky';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 49) return 'Foggy';
  if (code <= 59) return 'Drizzle';
  if (code <= 69) return 'Rain';
  if (code <= 79) return 'Snow';
  if (code <= 82) return 'Rain Showers';
  if (code <= 84) return 'Snow Showers';
  if (code <= 99) return 'Thunderstorm';
  return 'Unknown';
}

function getWeatherIcon(code) {
  if (code === undefined || code === null) return '🌡️';
  if (code === 0) return '☀️';
  if (code <= 2) return '⛅';
  if (code === 3) return '☁️';
  if (code <= 49) return '🌫️';
  if (code <= 59) return '🌦️';
  if (code <= 69) return '🌧️';
  if (code <= 79) return '❄️';
  if (code <= 82) return '🌧️';
  if (code <= 84) return '🌨️';
  if (code <= 99) return '⛈️';
  return '🌡️';
}
