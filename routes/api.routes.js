const express = require('express');
const router = express.Router();

const menuItemsController = require('../controllers/menu-items.controller');
const calculatorController = require('../controllers/calculator.controller');
const reportsController = require('../controllers/reports.controller');
const externalController = require('../controllers/external.controller');
const { validate, menuItemSchema, menuItemPutSchema, orderItemSchema } = require('../middlewares/validate');

router.get('/menu-items', menuItemsController.listApi);
router.post('/menu-items', validate(menuItemSchema), menuItemsController.createApi);
router.get('/menu-items/:id/order-items', menuItemsController.listOrderItemsApi);
router.post('/menu-items/:id/order-items', validate(orderItemSchema), menuItemsController.createOrderItemApi);
router.get('/menu-items/:id', menuItemsController.showApi);
router.put('/menu-items/:id', validate(menuItemPutSchema), menuItemsController.updateApi);
router.delete('/menu-items/:id', menuItemsController.removeApi);
router.get('/reports/sales', reportsController.sales);
router.get('/external/weather', externalController.getWeather);
router.get('/external/nutrition', externalController.getNutrition);
router.get('/calculate', calculatorController.apiCalculate);

module.exports = router;
