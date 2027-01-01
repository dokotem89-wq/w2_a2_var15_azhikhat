const pool = require('../db/pool');

const columns = 'id, name, category, price::double precision AS price, weight_g AS "weightG", is_vegetarian AS "isVegetarian", available, created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"';

const sortColumns = {
  name: 'lower(name)',
  price: 'price',
  weightG: 'weight_g'
};

function itemValues(item) {
  return [item.name, item.category, item.price, item.weightG,
    item.isVegetarian, item.available];
}

async function findAll(filters = {}) {
  const q = (filters.q || '').trim().replace(/[\\%_]/g, '\\$&');
  const category = (filters.category || '').trim();
  const sort = Object.hasOwn(sortColumns, filters.sort) ? sortColumns[filters.sort] : sortColumns.name;
  const order = filters.order === 'desc' ? 'DESC' : 'ASC';

  const result = await pool.query(
    `SELECT ${columns}
     FROM menu_items
     WHERE (name ILIKE $1 OR category ILIKE $1)
       AND ($2 = '' OR category = $2)
     ORDER BY ${sort} ${order}, id ASC`,
    ['%' + q + '%', category]
  );

  return result.rows;
}

async function findById(id) {
  const result = await pool.query(
    `SELECT ${columns} FROM menu_items WHERE id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

async function create(item) {
  const result = await pool.query(
    `INSERT INTO menu_items (name, category, price, weight_g, is_vegetarian, available)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${columns}`,
    itemValues(item)
  );

  return result.rows[0];
}

async function update(id, item) {
  const result = await pool.query(
    `UPDATE menu_items
     SET name = $1, category = $2, price = $3, weight_g = $4,
         is_vegetarian = $5, available = $6, updated_at = now()
     WHERE id = $7
     RETURNING ${columns}`,
    [...itemValues(item), id]
  );

  return result.rows[0] || null;
}

async function remove(id) {
  const result = await pool.query('DELETE FROM menu_items WHERE id = $1', [id]);
  return result.rowCount > 0;
}

module.exports = { findAll, findById, create, update, remove };
