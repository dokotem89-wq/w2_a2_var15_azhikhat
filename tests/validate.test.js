const test = require('node:test');
const assert = require('node:assert/strict');
const { validate } = require('../middlewares/validate');

function runValidator(schema, body) {
  return new Promise((resolve) => {
    const req = { body };
    validate(schema)(req, {}, (error) => resolve({ error, validated: req.validated }));
  });
}

test('validate supports strings, numbers, integers, enums, dates and booleans', async () => {
  const schema = {
    name: { type: 'string', required: true, min: 2, max: 10 },
    price: { type: 'number', required: true, min: 0.01 },
    quantity: { type: 'integer', required: true, min: 1, max: 10 },
    category: { type: 'enum', required: true, values: ['main', 'dessert'] },
    createdOn: { type: 'date', required: true, min: '2020-01-01', max: '2030-01-01' },
    active: { type: 'boolean' }
  };
  const result = await runValidator(schema, {
    name: 'Soup',
    price: '100.5',
    quantity: '2',
    category: 'main',
    createdOn: '2026-12-18',
    active: 'true'
  });

  assert.equal(result.error, undefined);
  assert.equal(result.validated.price, 100.5);
  assert.equal(result.validated.quantity, 2);
  assert.equal(result.validated.active, true);
});

test('validate collects all field errors and forwards one 400 error with next(err)', async () => {
  const schema = {
    name: { type: 'string', required: true, min: 2 },
    price: { type: 'number', required: true, min: 1 },
    quantity: { type: 'integer', required: true },
    category: { type: 'enum', required: true, values: ['main', 'dessert'] },
    createdOn: { type: 'date', required: true }
  };
  const result = await runValidator(schema, {
    name: ' ',
    price: '0',
    quantity: '2.5',
    category: 'unknown',
    createdOn: 'not-a-date'
  });

  assert.equal(result.error.status, 400);
  assert.equal(Object.keys(result.error.details).length, 5);
  assert.ok(result.error.details.name);
  assert.ok(result.error.details.price);
  assert.ok(result.error.details.quantity);
  assert.ok(result.error.details.category);
  assert.ok(result.error.details.createdOn);
});
