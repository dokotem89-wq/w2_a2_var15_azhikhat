const test = require('node:test');
const assert = require('node:assert/strict');
const weather = require('../services/open-meteo.client');
const nutrition = require('../services/open-food-facts.client');
const calculator = require('../controllers/calculator.controller');

process.env.OPEN_METEO_GEOCODING_URL = 'https://example.test/geocode';
process.env.OPEN_METEO_URL = 'https://example.test/forecast';
process.env.OPEN_FOOD_FACTS_URL = 'https://example.test/product';

function json(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

function weatherResponse(url) {
  if (url.pathname === '/geocode') {
    return json({ results: [{ name: 'Test City', country: 'Kazakhstan', latitude: 51, longitude: 71 }] });
  }

  return json({
    current: { temperature_2m: -3.24, rain: 0, showers: 0, snowfall: 1.2, weather_code: 73 }
  });
}

test('weather surcharge and cache', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(options.signal);
    return weatherResponse(url);
  });

  const first = await weather.getWeather('Test City');
  assert.equal(first.temperatureC, -3.2);
  assert.equal(first.deliverySurcharge, 500);
  assert.equal(first.badWeather, true);
  assert.equal(fetchMock.mock.callCount(), 2);

  assert.deepEqual(await weather.getWeather('test city'), first);
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('nutrition is cleaned and cached', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => json({
    status: 1,
    product: {
      code: '1234567890123',
      product_name: 'Test drink',
      nutriments: { sugars_100g: 10.2, 'energy-kcal_100g': 41 }
    }
  }));

  const result = await nutrition.getNutrition('1234567890123');
  assert.equal(result.sugarsGPer250gOrMl, 25.5);
  assert.equal(result.proteinG100gOrMl, null);
  assert.ok(Object.keys(result).length <= 10);

  await nutrition.getNutrition('1234567890123');
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('invalid inputs do not call the API', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => json({}));
  await assert.rejects(weather.getWeather('123'), { status: 400 });
  await assert.rejects(nutrition.getNutrition('bad'), { status: 400 });
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('missing city and product return 404', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    url.pathname === '/geocode' ? json({ results: [] }) : json({ status: 0 }));
  await assert.rejects(weather.getWeather('Missing City'), { status: 404 });
  await assert.rejects(nutrition.getNutrition('0000000000000'), { status: 404 });
});

test('upstream errors and bad JSON return 502', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.pathname === '/geocode') return json({}, 503);

    return { ok: true, status: 200, json: async () => { throw new SyntaxError('Invalid JSON'); } };
  });
  await assert.rejects(weather.getWeather('Failed City'), { status: 502 });
  await assert.rejects(nutrition.getNutrition('1111111111111'), { status: 502 });
});

test('timeout returns 504', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    const error = new Error('Timeout');
    error.name = 'TimeoutError';
    throw error;
  });
  await assert.rejects(weather.getWeather('Slow City'), { status: 504 });
});

test('calculator adds the weather surcharge to its total', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => weatherResponse(url));
  const res = { json(data) { this.body = data; } };

  await calculator.apiCalculate({
    query: { subtotal: '5000', distanceKm: '4', city: 'Calculator City' }
  }, res);

  assert.equal(res.body.weatherSurcharge, 500);
  assert.equal(res.body.deliveryFee, 1150);
  assert.equal(res.body.total, 6150);
});
