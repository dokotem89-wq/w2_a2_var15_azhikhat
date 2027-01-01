const service = require('../services/menu-items.service');
const weather = require('../services/open-meteo.client');
const nutrition = require('../services/open-food-facts.client');
const { createError } = require('../services/external-http');

function getListFilters(req) {
  const rawSort = req.query.sort;
  const rawOrder = req.query.order;

  const sort = rawSort === undefined ? 'name' : rawSort;
  const order = rawOrder === undefined ? 'asc' : rawOrder;

  const allowedSort = ['price', 'name', 'weightG'];
  const allowedOrder = ['asc', 'desc'];

  if (rawSort !== undefined && typeof rawSort !== 'string') {
    const error = new Error('Invalid sort value');
    error.status = 400;
    throw error;
  }
  if (rawOrder !== undefined && typeof rawOrder !== 'string') {
    const error = new Error('Invalid order value');
    error.status = 400;
    throw error;
  }
  if (req.query.q !== undefined && typeof req.query.q !== 'string') {
    const error = new Error('Invalid search query');
    error.status = 400;
    throw error;
  }
  if (req.query.category !== undefined &&
      (typeof req.query.category !== 'string' ||
       (req.query.category !== '' && !service.categories.includes(req.query.category)))) {
    const error = new Error('Invalid category value');
    error.status = 400;
    throw error;
  }

  if (!allowedSort.includes(sort)) {
    const error = new Error('Invalid sort value');
    error.status = 400;
    throw error;
  }

  if (!allowedOrder.includes(order)) {
    const error = new Error('Invalid order value');
    error.status = 400;
    throw error;
  }

  return {
    q: typeof req.query.q === 'string' ? req.query.q : '',
    category: typeof req.query.category === 'string' ? req.query.category : '',
    sort,
    order
  };
}

async function list(req, res) {
  const filters = getListFilters(req);
  const items = await service.list(filters);

  res.render('menu-items/list', {
    title: 'Menu Items',
    items,
    filters,
    categories: service.categories,
    msg: req.query.msg || ''
  });
}

function newForm(req, res) {
  res.render('menu-items/form', {
    title: 'New Menu Item',
    item: {},
    errors: {},
    isEdit: false,
    action: '/menu-items',
    categories: service.categories
  });
}

async function create(req, res) {
  const item = await service.create(req.validated);
  res.redirect(303, `/menu-items/${item.id}?msg=created`);
}

function show(req, res) {
  res.render('menu-items/show', {
    title: req.item.name,
    item: req.item,
    msg: req.query.msg || ''
  });
}

function editForm(req, res) {
  res.render('menu-items/form', {
    title: 'Edit Menu Item',
    item: req.item,
    errors: {},
    isEdit: true,
    action: `/menu-items/${req.item.id}`,
    categories: service.categories
  });
}

async function update(req, res) {
  const item = await service.update(req.item.id, req.validated);
  res.redirect(303, `/menu-items/${item.id}?msg=updated`);
}

async function remove(req, res) {
  await service.remove(req.item.id);
  res.redirect(303, '/menu-items?msg=deleted');
}

function getPositiveInteger(value, name, fallback) {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    const error = new Error('Invalid ' + name);
    error.status = 400;
    throw error;
  }

  return Number(value);
}

async function listApi(req, res) {
  const filters = getListFilters(req);
  const page = getPositiveInteger(req.query.page, 'page', 1);
  const limit = getPositiveInteger(req.query.limit, 'limit', 10);

  if (limit > 50 || !Number.isSafeInteger((page - 1) * limit)) {
    const error = new Error('Invalid page or limit');
    error.status = 400;
    throw error;
  }

  res.json(await service.listPage(filters, page, limit));
}

async function showApi(req, res) {
  const item = await service.getDetails(req.params.id);

  if (req.query.include === undefined) {
    return res.json(item);
  }

  if (req.query.include !== 'external') {
    throw createError(400, 'Invalid include value');
  }

  const city = weather.validateCity(req.query.city ?? process.env.DEFAULT_CITY ?? 'Astana');
  let barcode;

  if (req.query.barcode !== undefined) {
    if (item.category !== 'drink') {
      throw createError(400, 'Nutrition lookup is available for drinks only');
    }

    barcode = nutrition.validateBarcode(req.query.barcode);
  }

  item.external = { weather: await weather.getWeather(city) };

  if (barcode) {
    item.external.nutrition = await nutrition.getNutrition(barcode);
  }

  res.json(item);
}

async function createApi(req, res) {
  const item = await service.create(req.validated);
  res.location('/api/menu-items/' + item.id).status(201).json(item);
}

async function updateApi(req, res) {
  res.json(await service.update(req.params.id, req.validated));
}

async function removeApi(req, res) {
  await service.remove(req.params.id);
  res.status(204).end();
}

async function listOrderItemsApi(req, res) {
  res.json(await service.listOrderItems(req.params.id));
}

async function createOrderItemApi(req, res) {
  const item = await service.createOrderItem(req.params.id, req.validated);
  res.status(201).json(item);
}

module.exports = {
  list, newForm, create, show, editForm, update, remove,
  listApi, showApi, createApi, updateApi, removeApi,
  listOrderItemsApi, createOrderItemApi
};
