const crypto = require('crypto');
const repository = require('../models/menu-items.repository');

const categories = ['main', 'soup', 'salad', 'drink', 'dessert'];

function createError(status, message, details) {
  const error = new Error(message);
  error.status = status;

  if (details) {
    error.details = details;
  }

  return error;
}

async function list(filters) {
  const items = await repository.findAll();
  const q = String(filters.q || '').trim().toLowerCase();
  const category = String(filters.category || '').trim();
  const sort = filters.sort || 'name';
  const order = filters.order || 'asc';

  const result = items.filter((item) => {
    const matchesQuery =
      q === '' ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);

    const matchesCategory = category === '' || item.category === category;

    return matchesQuery && matchesCategory;
  });

  result.sort((a, b) => {
    let left = a[sort];
    let right = b[sort];

    if (sort === 'name') {
      left = String(left).toLowerCase();
      right = String(right).toLowerCase();
    }

    if (left < right) {
      return order === 'asc' ? -1 : 1;
    }

    if (left > right) {
      return order === 'asc' ? 1 : -1;
    }

    return 0;
  });

  return result;
}

async function getById(id) {
  return repository.findById(id);
}

async function ensureUniqueName(name, currentId) {
  const items = await repository.findAll();
  const normalized = name.trim().toLowerCase();

  const duplicate = items.find((item) => {
    return item.name.trim().toLowerCase() === normalized && item.id !== currentId;
  });

  if (duplicate) {
    throw createError(409, 'Menu item with this name already exists', {
      name: 'A menu item with this name already exists. Choose a different name.'
    });
  }
}

async function create(data) {
  await ensureUniqueName(data.name);

  const now = new Date().toISOString();

  const item = {
    id: crypto.randomUUID(),
    name: data.name,
    category: data.category,
    price: data.price,
    weightG: data.weightG,
    isVegetarian: Boolean(data.isVegetarian),
    available: Boolean(data.available),
    createdAt: now,
    updatedAt: now
  };

  return repository.create(item);
}

async function update(id, data) {
  const existing = await repository.findById(id);

  if (!existing) {
    throw createError(404, 'Menu item not found');
  }

  await ensureUniqueName(data.name, id);

  const updated = {
    ...existing,
    name: data.name,
    category: data.category,
    price: data.price,
    weightG: data.weightG,
    isVegetarian: Boolean(data.isVegetarian),
    available: Boolean(data.available),
    updatedAt: new Date().toISOString()
  };

  return repository.update(id, updated);
}

async function remove(id) {
  const existing = await repository.findById(id);

  if (!existing) {
    throw createError(404, 'Menu item not found');
  }

  await repository.remove(id);
  return existing;
}

module.exports = {
  categories,
  list,
  getById,
  create,
  update,
  remove
};