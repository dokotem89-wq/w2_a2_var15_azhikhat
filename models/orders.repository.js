async function create(client, customerEmail) {
  const result = await client.query(
    'INSERT INTO orders (customer_email) VALUES ($1) RETURNING id, status',
    [customerEmail]
  );

  return result.rows[0];
}

async function findForUpdate(client, id) {
  const result = await client.query(
    'SELECT id, status FROM orders WHERE id = $1 FOR UPDATE',
    [id]
  );

  return result.rows[0] || null;
}

async function getTotal(client, id) {
  const result = await client.query(
    'SELECT COALESCE(SUM(quantity * unit_price), 0) AS total FROM order_items WHERE order_id = $1',
    [id]
  );

  return Number(result.rows[0].total);
}

module.exports = { create, findForUpdate, getTotal };
