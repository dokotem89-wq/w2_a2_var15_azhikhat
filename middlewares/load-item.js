const service = require('../services/menu-items.service');

async function loadItem(req, res, next) {
  const item = await service.getById(req.params.id);

  if (!item) {
    const error = new Error('Menu item not found');
    error.status = 404;
    throw error;
  }

  req.item = item;
  res.locals.item = item;

  next();
}

module.exports = loadItem;