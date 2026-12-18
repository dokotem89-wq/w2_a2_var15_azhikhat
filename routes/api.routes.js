const express = require('express');
const router = express.Router();

const menuItemsController = require('../controllers/menu-items.controller');
const calculatorController = require('../controllers/calculator.controller');
const loadItem = require('../middlewares/load-item');

// A2 requires read-only JSON endpoints for the main resource.
router.get('/menu-items', menuItemsController.listApi);
router.get('/menu-items/:id', loadItem, menuItemsController.showApi);
router.get('/calculate', calculatorController.apiCalculate);

module.exports = router;
