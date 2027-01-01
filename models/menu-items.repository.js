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

const where = "WHERE (name ILIKE $1 OR category ILIKE $1) AND ($2 = '' OR category = $2)";

function listOptions(filters) {
  const q = (filters.q || '').trim().replace(/[\\%_]/g, '\\$&');
  const category = (filters.category || '').trim();
  const sort = Object.hasOwn(sortColumns, filters.sort) ? sortColumns[filters.sort] : sortColumns.name;
  const order = filters.order === 'desc' ? 'DESC' : 'ASC';

  return { values: ['%' + q + '%', category], sort, order };
}

async function findAll(filters = {}) {
  const { values, sort, order } = listOptions(filters);
  const result = await pool.query(
    `SELECT ${columns} FROM menu_items
     ${where} ORDER BY ${sort} ${order}, id ASC`,
    values
  );

  return result.rows;
}

async function findPage(filters, page, limit) {
  const { values, sort, order } = listOptions(filters);
  const count = await pool.query(
    `SELECT COUNT(*) FROM menu_items ${where}`,
    values
  );
  const result = await pool.query(
    `SELECT ${columns} FROM menu_items
     ${where} ORDER BY ${sort} ${order}, id ASC
     LIMIT $3 OFFSET $4`,
    [...values, limit, (page - 1) * limit]
  );

  return {
    data: result.rows,
    meta: { page, limit, total: Number(count.rows[0].count) }
  };
}

async function findById(id) {
  const result = await pool.query(
    `SELECT ${columns} FROM menu_items WHERE id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

async function findByIdWithOrderItems(id) {
  const result = await pool.query(
    `SELECT m.id, m.name, m.category, m.price::double precision AS price,
            m.weight_g AS "weightG", m.is_vegetarian AS "isVegetarian",
            m.available, m.created_by AS "createdBy",
            m.created_at AS "createdAt", m.updated_at AS "updatedAt",
            COALESCE(
              json_agg(json_build_object(
                'id', oi.id,
                'orderId', oi.order_id,
                'menuItemId', oi.menu_item_id,
                'quantity', oi.quantity,
                'unitPrice', oi.unit_price,
                'status', o.status,
                'createdAt', oi.created_at
              ) ORDER BY oi.created_at, oi.id) FILTER (WHERE oi.id IS NOT NULL),
              '[]'::json
            ) AS "orderItems"
     FROM menu_items m
     LEFT JOIN order_items oi ON oi.menu_item_id = m.id
     LEFT JOIN orders o ON o.id = oi.order_id
     WHERE m.id = $1
     GROUP BY m.id`,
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

module.exports = { findAll, findPage, findById, findByIdWithOrderItems, create, update, remove };
