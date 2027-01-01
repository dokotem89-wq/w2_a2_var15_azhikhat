const reports = require('../services/reports.service');
const weather = require('../services/open-meteo.client');
const nutrition = require('../services/open-food-facts.client');

async function salesPage(req, res) {
  const query = {
    from: req.query.from === '' ? undefined : req.query.from,
    to: req.query.to === '' ? undefined : req.query.to
  };

  const filters = {
    from: typeof query.from === 'string' ? query.from : '',
    to: typeof query.to === 'string' ? query.to : ''
  };

  let rows = [];
  let error = '';
  let status = 200;

  try {
    rows = await reports.sales(query);
  } catch (err) {
    if (err.status !== 400) {
      throw err;
    }

    error = err.message;
    status = 400;
  }

  const totalQuantity = rows.reduce((sum, item) => sum + item.quantitySold, 0);
  const totalRevenue = rows.reduce((sum, item) => sum + item.revenue, 0);

  res.status(status).render('sales', {
    title: 'Sales Report',
    filters,
    rows,
    totalQuantity,
    totalRevenue,
    error
  });
}

async function lookupPage(req, res, view, title, lookup, defaultValue) {
  const value = req.query.q;
  let result = null;
  let error = '';
  let status = 200;

  if (value !== undefined) {
    try {
      result = await lookup(value);
    } catch (err) {
      if (![400, 404, 502, 504].includes(err.status)) {
        throw err;
      }

      error = err.message;
      status = err.status;
    }
  }

  res.status(status).render(view, {
    title,
    q: typeof value === 'string' ? value : defaultValue,
    result,
    error
  });
}

async function weatherPage(req, res) {
  return lookupPage(req, res, 'weather', 'Delivery Weather', weather.getWeather, process.env.DEFAULT_CITY || 'Astana');
}

async function nutritionPage(req, res) {
  return lookupPage(req, res, 'nutrition', 'Nutrition Lookup', nutrition.getNutrition, '');
}

module.exports = { salesPage, weatherPage, nutritionPage };
