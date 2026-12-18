const express = require('express');
const router = express.Router();

const controller = require('../controllers/menu-items.controller');
const { validate, menuItemSchema } = require('../middlewares/validate');
const loadItem = require('../middlewares/load-item');

router.get('/', controller.list);
router.get('/new', controller.newForm);
router.post('/', validate(menuItemSchema), controller.create);

// More specific paths must be registered before /:id.
router.get('/:id/edit', loadItem, controller.editForm);
router.post('/:id/delete', loadItem, controller.remove);
router.post('/:id', loadItem, validate(menuItemSchema), controller.update);
router.get('/:id', loadItem, controller.show);

module.exports = router;
