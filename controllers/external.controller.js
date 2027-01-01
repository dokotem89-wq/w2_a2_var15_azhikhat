const weather = require('../services/open-meteo.client');
const nutrition = require('../services/open-food-facts.client');

async function getWeather(req, res) {
  res.json(await weather.getWeather(req.query.q));
}

async function getNutrition(req, res) {
  res.json(await nutrition.getNutrition(req.query.q ?? req.query.barcode));
}

module.exports = { getWeather, getNutrition };
