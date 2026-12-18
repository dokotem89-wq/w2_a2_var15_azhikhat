const service = require('../services/menu-items.service');

function isApiRequest(req) {
  return req.originalUrl.startsWith('/api/');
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
    action: isUpdate ? `/menu-items/${id}` : '/menu-items',
    categories: service.categories
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const requestedStatus = Number(err.status || err.statusCode || 500);
  const status = [400, 404, 409].includes(requestedStatus) ? requestedStatus : 500;
  const message = status === 500
    ? 'An unexpected error occurred. Please try again later.'
    : (err.message || 'Request failed');

  if (status === 500) {
    console.error(err.stack || err);
  }

  if (isApiRequest(req)) {
    if (status === 404) {
      return res.status(404).json({ error: 'NotFound', message });
    }
    return res.status(status).json({
      error: status === 400 ? 'BadRequest' : status === 409 ? 'Conflict' : 'InternalServerError',
      message,
      details: status === 500 ? undefined : (err.details || undefined)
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
