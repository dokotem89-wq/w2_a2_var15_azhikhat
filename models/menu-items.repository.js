const fs = require('fs/promises');
const path = require('path');

const filePath = path.join(__dirname, '..', 'data', 'menu-items.json');

async function readAll() {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function writeAll(items) {
  await fs.writeFile(filePath, JSON.stringify(items, null, 2), 'utf8');
}

async function findAll() {
  return readAll();
}

async function findById(id) {
  const items = await readAll();
  return items.find((item) => item.id === id) || null;
}

async function create(item) {
  const items = await readAll();
  items.push(item);
  await writeAll(items);
  return item;
}

async function update(id, item) {
  const items = await readAll();
  const index = items.findIndex((current) => current.id === id);

  if (index === -1) {
    return null;
  }

  items[index] = item;
  await writeAll(items);
  return item;
}

async function remove(id) {
  const items = await readAll();
  const index = items.findIndex((current) => current.id === id);

  if (index === -1) {
    return false;
  }

  items.splice(index, 1);
  await writeAll(items);
  return true;
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove
};