const { createError, createUrl, fetchJson, cached } = require('./external-http');

const cache = new Map();

function validateBarcode(value) {
  if (typeof value !== 'string' || !/^\d{8,14}$/.test(value.trim())) {
    throw createError(400, 'Barcode must contain 8 to 14 digits');
  }

  return value.trim();
}

function nutrient(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value * 100) / 100
    : null;
}

async function getNutrition(value) {
  const barcode = validateBarcode(value);

  return cached(cache, 'nutrition:' + barcode, async () => {
    const url = createUrl(process.env.OPEN_FOOD_FACTS_URL);
    url.pathname = url.pathname.replace(/\/$/, '') + '/' + barcode + '.json';
    url.searchParams.set('fields', 'code,product_name,brands,nutriments');

    const data = await fetchJson(url, {
      'User-Agent': process.env.OPEN_FOOD_FACTS_USER_AGENT || 'RestaurantA3/1.0 (https://github.com/dokotem89-wq/w2_a2_var15_azhikhat)'
    });

    if (data && data.status === 0) {
      throw createError(404, 'Product not found');
    }

    if (!data || data.status !== 1 || !data.product || typeof data.product !== 'object') {
      throw createError(502, 'Invalid nutrition response');
    }

    const product = data.product;
    const n = product.nutriments || {};
    const sugars = nutrient(n.sugars_100g);

    return {
      barcode: product.code || barcode,
      productName: product.product_name || null,
      brands: product.brands || null,
      energyKcal100gOrMl: nutrient(n['energy-kcal_100g']),
      sugarsG100gOrMl: sugars,
      fatG100gOrMl: nutrient(n.fat_100g),
      proteinG100gOrMl: nutrient(n.proteins_100g),
      saltG100gOrMl: nutrient(n.salt_100g),
      sugarsGPer250gOrMl: sugars === null ? null : Math.round(sugars * 250) / 100
    };
  });
}

module.exports = { validateBarcode, getNutrition };
