const { createError, createUrl, fetchJson, cached } = require('./external-http');

const cache = new Map();

function validateCity(value) {
  if (typeof value !== 'string') {
    throw createError(400, 'A city name is required');
  }

  const city = value.trim();

  if (!/^[\p{L}\p{M}\d .,'-]{2,80}$/u.test(city) || !/\p{L}/u.test(city)) {
    throw createError(400, 'Invalid city name');
  }

  return city;
}

function addApiKey(url) {
  if (process.env.OPEN_METEO_API_KEY) {
    url.searchParams.set('apikey', process.env.OPEN_METEO_API_KEY);
  }
}

async function getWeather(value) {
  const city = validateCity(value);
  const key = 'weather:' + city.toLowerCase();

  return cached(cache, key, async () => {
    const geocoding = createUrl(process.env.OPEN_METEO_GEOCODING_URL);
    geocoding.searchParams.set('name', city);
    geocoding.searchParams.set('count', '1');
    geocoding.searchParams.set('language', 'en');
    addApiKey(geocoding);

    const places = await fetchJson(geocoding);

    if (!places || typeof places !== 'object' || places.error ||
        (places.results !== undefined && !Array.isArray(places.results))) {
      throw createError(502, 'Invalid geocoding response');
    }

    if (!places.results || places.results.length === 0) {
      throw createError(404, 'City not found');
    }

    const place = places.results[0];

    if (!place || typeof place.name !== 'string' ||
        !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
      throw createError(502, 'Invalid location data');
    }

    const url = createUrl(process.env.OPEN_METEO_URL);
    url.searchParams.set('latitude', place.latitude);
    url.searchParams.set('longitude', place.longitude);
    url.searchParams.set('current', 'temperature_2m,rain,showers,snowfall,weather_code');
    url.searchParams.set('timezone', 'auto');
    addApiKey(url);

    const data = await fetchJson(url);
    const current = data && data.current;

    if (!current || ![current.temperature_2m, current.rain, current.showers,
      current.snowfall, current.weather_code].every(Number.isFinite)) {
      throw createError(502, 'Invalid weather response');
    }

    const wetCodes = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 97, 99];
    const badWeather = current.rain > 0 || current.showers > 0 ||
      current.snowfall > 0 || wetCodes.includes(current.weather_code);

    return {
      city: place.name,
      country: place.country || null,
      temperatureC: Math.round(current.temperature_2m * 10) / 10,
      rainMm: current.rain,
      showersMm: current.showers,
      snowfallCm: current.snowfall,
      weatherCode: current.weather_code,
      badWeather,
      deliverySurcharge: badWeather ? 500 : 0
    };
  });
}

module.exports = { validateCity, getWeather };
