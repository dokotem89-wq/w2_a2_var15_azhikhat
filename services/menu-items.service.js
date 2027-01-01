const repository = require('../models/menu-items.repository');
const orderItems = require('../models/order-items.repository');

const categories = ['main', 'soup', 'salad', 'drink', 'dessert'];

function notFound() {
  const error = new Error('Menu item not found');
  error.status = 404;
  return error;
}

async function list(filters) {
  return repository.findAll(filters);
}

async function listPage(filters, page, limit) {
  return repository.findPage(filters, page, limit);
}

async function getDetails(id) {
  const item = await repository.findByIdWithOrderItems(id);

  if (!item) {
    throw notFound();
  }

  return item;
}

async function listOrderItems(id) {
  const item = await getDetails(id);
  return item.orderItems;
}

async function createOrderItem(id, data) {
  if (Boolean(data.orderId) === Boolean(data.customerEmail)) {
    const error = new Error('Provide either orderId or customerEmail');
    error.status = 400;
    throw error;
  }

  return orderItems.create(id, data);
}

async function getById(id) {
  return repository.findById(id);
}

async function create(data) {
  return repository.create(data);
}

async function update(id, data) {
  const item = await repository.update(id, data);

  if (!item) {
    throw notFound();
  }

  return item;
}

async function remove(id) {
  const deleted = await repository.remove(id);

  if (!deleted) {
    throw notFound();
  }
}

module.exports = { categories, list, listPage, getById, getDetails, create, update, remove, listOrderItems, createOrderItem };
