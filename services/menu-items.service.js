const repository = require('../models/menu-items.repository');

const categories = ['main', 'soup', 'salad', 'drink', 'dessert'];

function notFound() {
  const error = new Error('Menu item not found');
  error.status = 404;
  return error;
}

async function list(filters) {
  return repository.findAll(filters);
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

module.exports = { categories, list, getById, create, update, remove };
