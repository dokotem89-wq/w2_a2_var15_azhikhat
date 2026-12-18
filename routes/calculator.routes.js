const express = require('express');
const router = express.Router();

const controller = require('../controllers/calculator.controller');

router.get('/', controller.showCalculator);
router.post('/', controller.calculatePage);

module.exports = router;