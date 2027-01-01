const pool = require('../db/pool');
const orders = require('./orders.repository');

function createError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function create(menuItemId, data) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      'SELECT id, price, available FROM menu_items WHERE id = $1 FOR SHARE',
      [menuItemId]
    );

    const menuItem = result.rows[0];

    if (!menuItem) {
      throw createError(404, 'Menu item not found');
    }

    if (!menuItem.available) {
      throw createError(409, 'Menu item is not available');
    }

    let order;

    if (data.orderId) {
      order = await orders.findForUpdate(client, data.orderId);

      if (!order) {
        throw createError(400, 'Order not found');
      }

      if (order.status !== 'new') {
        throw createError(409, 'Only new orders can be changed');
      }
    } else {
      order = await orders.create(client, data.customerEmail);
    }

    const inserted = await client.query(
      `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price)
       VALUES ($1, $2, $3, $4)
       RETURNING id, order_id AS "orderId", menu_item_id AS "menuItemId",
         quantity, unit_price::double precision AS "unitPrice", created_at AS "createdAt"`,
      [order.id, menuItemId, data.quantity, menuItem.price]
    );

    const orderTotal = await orders.getTotal(client, order.id);

    await client.query('COMMIT');

    return { ...inserted.rows[0], orderTotal };
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error(rollbackError.message);
    }
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { create };
