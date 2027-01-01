function createError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function createUrl(value) {
  try {
    return new URL(value);
  } catch {
    throw createError(502, 'External API URL is missing or invalid');
  }
}

async function fetchJson(url, headers = {}) {
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(5000)
    });

    if (response.status === 404) {
      throw createError(404, 'External data not found');
    }

    if (!response.ok) {
      throw createError(502, 'External API returned an error');
    }

    return await response.json();
  } catch (error) {
    if (error.status) {
      throw error;
    }

    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw createError(504, 'External API timed out');
    }

    throw createError(502, 'Could not read external API response');
  }
}

async function cached(cache, key, load) {
  const entry = cache.get(key);

  if (entry && Date.now() - entry.time < 600000) {
    console.log('Cache hit:', key);
    return entry.data;
  }

  cache.delete(key);
  console.log('External API request:', key);

  const data = await load();
  cache.set(key, { time: Date.now(), data });

  return data;
}

module.exports = { createError, createUrl, fetchJson, cached };
