const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateOrder } = require('../lib/calculator');

test('calculator applies the student discount and tip', () => {
  const result = calculateOrder({
    subtotal: 10000,
    distanceKm: 2,
    promoCode: 'STUDENT10',
    tipPercent: 10,
    rushHour: false
  });

  assert.equal(result.discount, 1000);
  assert.equal(result.deliveryFee, 500);
  assert.equal(result.tip, 1000);
  assert.equal(result.total, 10500);
});

test('calculator applies the rush-hour delivery multiplier for eligible orders', () => {
  const result = calculateOrder({
    subtotal: 5000,
    distanceKm: 5,
    rushHour: true,
    tipPercent: 0
  });

  assert.equal(result.deliveryFee, 1200);
  assert.equal(result.total, 6200);
});

test('calculator does not charge a delivery fee above the free-delivery threshold', () => {
  const result = calculateOrder({
    subtotal: 20000,
    distanceKm: 10,
    rushHour: true,
    tipPercent: 0
  });

  assert.equal(result.deliveryFee, 0);
  assert.equal(result.total, 20000);
});
