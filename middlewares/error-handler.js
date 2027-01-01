const service = require('../services/menu-items.service');

function isApiRequest(req) {
  return req.originalUrl.startsWith('/api/');
}

function mapDatabaseError(err, req) {
  if (err.code === '23505') {
    if (err.constraint === 'menu_items_name_unique') {
      return {
        status: 409,
        message: 'Menu item with this name already exists',
        details: { name: 'A menu item with this name already exists. Choose a different name.' }
      };
    }

    return { status: 409, message: 'This record already exists' };
  }

  if (['23503', '23001'].includes(err.code)) {
    if (req.method === 'DELETE' || req.path.endsWith('/delete')) {
      return { status: 409, message: 'Cannot delete this item because it is used in an order' };
    }

    return { status: 400, message: 'Referenced record not found' };
  }

  if (err.code === '23514') {
    return { status: 400, message: 'Data does not satisfy database rules' };
  }

  if (err.code === '22P02') {
    return { status: 400, message: 'Invalid ID or input value' };
  }

  if (['22001', '22003', '23502'].includes(err.code)) {
    return { status: 400, message: 'Invalid or missing data' };
  }

  return null;
}

function renderMenuItemFormError(err, req, res, status) {
  const isUpdate = req.method === 'POST' && /^\/menu-items\/[^/]+$/.test(req.path);
  const existingItem = req.item || {};
  const item = { ...existingItem, ...(req.body || {}) };
  const id = existingItem.id || req.params.id;

  return res.status(status).render('menu-items/form', {
    title: isUpdate ? 'Edit Menu Item' : 'New Menu Item',
    item,
    errors: err.details || { _form: err.message },
    isEdit: isUpdate,
    action: isUpdate ? '/menu-items/' + id : '/menu-items',
    categories: service.categories
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const dbError = mapDatabaseError(err, req);

  if (dbError) {
    console.error(err.message);
    err = dbError;
  }

  const names = {
    400: 'BadRequest',
    404: 'NotFound',
    409: 'Conflict',
    500: 'InternalServerError',
    502: 'BadGateway',
    504: 'GatewayTimeout'
  };

  const requestedStatus = Number(err.status || err.statusCode || 500);
  const status = Object.hasOwn(names, requestedStatus) ? requestedStatus : 500;
  const message = status === 500
    ? 'An unexpected error occurred. Please try again later.'
    : (err.message || 'Request failed');

  if (status === 500) {
    console.error(err.stack || err);
  }

  if (isApiRequest(req)) {
    return res.status(status).json({
      error: names[status],
      message,
      details: status === 500 ? undefined : err.details
    });
  }

  const isMenuItemSubmission = req.method === 'POST' &&
    (req.path === '/menu-items' || /^\/menu-items\/[^/]+$/.test(req.path));

  if (isMenuItemSubmission && (status === 400 || status === 409)) {
    return renderMenuItemFormError({ ...err, message }, req, res, status);
  }

  return res.status(status).render('error', {
    title: status === 500 ? 'Server Error' : 'Error',
    status,
    message,
    details: status === 500 ? null : (err.details || null)
  });
}

module.exports = errorHandler;
