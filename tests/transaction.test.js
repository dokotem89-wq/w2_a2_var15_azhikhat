const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const pool = require('../db/pool');
const orderItems = require('../models/order-items.repository');

const menuItemId = '11111111-1111-4111-8111-111111111111';

test('creating an order and a line item succeeds', async () => {
  const customerEmail = 'test-' + randomUUID() + '@example.com';

  try {
    const item = await orderItems.create(menuItemId, { customerEmail, quantity: 2 });
    assert.equal(item.quantity, 2);
    assert.equal(item.orderTotal, item.unitPrice * 2);

    const result = await pool.query(
      'SELECT COUNT(*) FROM orders WHERE customer_email = $1',
      [customerEmail]
    );
    assert.equal(Number(result.rows[0].count), 1);
  } finally {
    await pool.query('DELETE FROM orders WHERE customer_email = $1', [customerEmail]);
  }
});

test('a failed order item insert rolls back the new order', async () => {
  const customerEmail = 'rollback-' + randomUUID() + '@example.com';

  try {
    await assert.rejects(
      orderItems.create(menuItemId, { customerEmail, quantity: 0 }),
      { code: '23514' }
    );

    const result = await pool.query(
      'SELECT COUNT(*) FROM orders WHERE customer_email = $1',
      [customerEmail]
    );
    assert.equal(Number(result.rows[0].count), 0);
  } finally {
    await pool.query('DELETE FROM orders WHERE customer_email = $1', [customerEmail]);
  }
});

test.after(async () => {
  await pool.end();
});
