const express = require('express');
const router = express.Router();
const pages = require('../controllers/pages.controller');

router.get('/', (req, res) => {
  res.render('home', { title: 'Home' });
});

router.get('/about', (req, res) => {
  res.render('about', { title: 'About' });
});

router.get('/reports/sales', pages.salesPage);
router.get('/weather', pages.weatherPage);
router.get('/nutrition', pages.nutritionPage);

module.exports = router;
