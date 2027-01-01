const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const pool = require('../db/pool');
const app = require('../app');

const runId = randomUUID();
const names = [];
const customerEmail = 'app-test-' + runId + '@example.com';
let server;
let baseUrl;
let firstItem;
let secondItem;

function testName(label) {
  const name = label + ' ' + runId;
  names.push(name);
  return name;
}

async function request(pathname, options = {}) {
  return fetch(baseUrl + pathname, options);
}

async function postForm(pathname, fields) {
  return request(pathname, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    redirect: 'manual'
  });
}

async function sendJson(method, pathname, data) {
  return request(pathname, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data)
  });
}

async function insertFixture(name, price) {
  const result = await pool.query(
    'INSERT INTO menu_items (name, category, price, weight_g, available) VALUES ($1, $2, $3, $4, $5) RETURNING id, name',
    [name, 'main', price, 300, true]
  );
  return result.rows[0];
}

test.before(async () => {
  firstItem = await insertFixture(testName('Test Beef A'), 2500);
  secondItem = await insertFixture(testName('Test Beef B'), 3000);
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
  try {
    if (server && server.listening) {
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
    }
    await pool.query('DELETE FROM orders WHERE customer_email = $1', [customerEmail]);
    await pool.query('DELETE FROM menu_items WHERE name = ANY($1::text[])', [names]);
  } finally {
    await pool.end();
  }
});

test('home and about pages render successfully', async () => {
  const home = await request('/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Restaurant and Food Delivery/);

  const about = await request('/about');
  assert.equal(about.status, 200);
  const html = await about.text();
  assert.match(html, /Azhikhat Nurai/);
  assert.match(html, /252989/);
  assert.match(html, /Variant:<\/strong> 15/);
});

test('menu list, create form, and calculator page render', async () => {
  const list = await request('/menu-items');
  assert.equal(list.status, 200);
  assert.ok((await list.text()).includes(firstItem.name));

  const form = await request('/menu-items/new');
  assert.equal(form.status, 200);
  const html = await form.text();
  assert.match(html, /name="name"/);
  assert.match(html, /name="category"/);
  assert.match(html, /name="weightG"/);

  const calculator = await request('/calculator');
  assert.equal(calculator.status, 200);
  assert.match(await calculator.text(), /Delivery Calculator/);
});

test('invalid create submission returns 400 and preserves entered values', async () => {
  const response = await postForm('/menu-items', {
    name: '   ',
    category: 'main',
    price: '2500',
    weightG: '300'
  });
  assert.equal(response.status, 400);
  const html = await response.text();
  assert.match(html, /name is required/);
  assert.match(html, /value="   "/);
});

test('JSON list supports search, filter, sorting and pagination', async () => {
  const query = '?q=' + runId + '&category=main&sort=price&order=desc&limit=1';
  const response = await request('/api/menu-items' + query + '&page=1');
  assert.equal(response.status, 200);
  const body = await response.json();

  assert.ok(Array.isArray(body.data));
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].id, secondItem.id);
  assert.equal(body.data[0].category, 'main');
  assert.deepEqual(body.meta, { page: 1, limit: 1, total: 2 });

  const next = await request('/api/menu-items' + query + '&page=2');
  assert.equal(next.status, 200);
  const nextBody = await next.json();
  assert.equal(nextBody.data[0].id, firstItem.id);
  assert.deepEqual(nextBody.meta, { page: 2, limit: 1, total: 2 });
});

test('JSON list rejects unsupported query values with 400', async () => {
  for (const query of ['category=invalid', 'sort=createdAt', 'limit=51', 'page=0']) {
    const response = await request('/api/menu-items?' + query);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'BadRequest');
  }
});

test('JSON detail distinguishes an invalid ID from a missing item', async () => {
  const existing = await request('/api/menu-items/' + firstItem.id);
  assert.equal(existing.status, 200);
  const item = await existing.json();
  assert.equal(item.name, firstItem.name);
  assert.deepEqual(item.orderItems, []);

  const invalid = await request('/api/menu-items/not-a-uuid');
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'BadRequest');

  const missing = await request('/api/menu-items/' + randomUUID());
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {
    error: 'NotFound',
    message: 'Menu item not found'
  });
});

test('GET JSON calculator returns a result and validates query values', async () => {
  const valid = await request('/api/calculate?subtotal=5000&distanceKm=4&tipPercent=10');
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).total, 6150);

  const invalid = await request('/api/calculate?subtotal=-1&distanceKm=bad');
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'BadRequest');
});

test('duplicate menu-item name returns 409 and a field-level message', async () => {
  const response = await postForm('/menu-items', {
    name: '  ' + firstItem.name.toUpperCase() + '  ',
    category: 'main',
    price: '3000',
    weightG: '400'
  });
  assert.equal(response.status, 409);
  assert.match(await response.text(), /already exists/i);
});

test('successful create uses a 303 redirect and stores timestamps in PostgreSQL', async () => {
  const name = testName('Automated Test Dish');
  const response = await postForm('/menu-items', {
    name,
    category: 'dessert',
    price: '1500',
    weightG: '180',
    available: 'true'
  });
  assert.equal(response.status, 303);

  const result = await pool.query(
    'SELECT id, created_at, updated_at FROM menu_items WHERE name = $1',
    [name]
  );
  assert.equal(result.rowCount, 1);
  const record = result.rows[0];
  assert.equal(response.headers.get('location'), '/menu-items/' + record.id + '?msg=created');
  assert.ok(record.created_at instanceof Date);
  assert.ok(record.updated_at instanceof Date);
});

test('EJS escapes an injected script string on the details page', async () => {
  const response = await postForm('/menu-items', {
    name: testName('<script>alert(1)</script>'),
    category: 'dessert',
    price: '1000',
    weightG: '100'
  });
  assert.equal(response.status, 303);
  const details = await request(response.headers.get('location'));
  assert.equal(details.status, 200);
  const html = await details.text();
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
});

test('unknown HTML and API URLs return 404', async () => {
  const page = await request('/this-page-does-not-exist');
  assert.equal(page.status, 404);
  assert.match(await page.text(), /Page not found/);

  const api = await request('/api/unknown');
  assert.equal(api.status, 404);
  assert.equal((await api.json()).error, 'NotFound');
});

test('item edit, update and delete routes complete the CRUD workflow', async () => {
  const name = testName('CRUD Route Test');
  const updatedName = testName('CRUD Route Test Updated');
  const created = await postForm('/menu-items', {
    name,
    category: 'salad',
    price: '900',
    weightG: '120'
  });
  assert.equal(created.status, 303);
  const id = created.headers.get('location').split('/').pop().split('?')[0];

  const editPage = await request('/menu-items/' + id + '/edit');
  assert.equal(editPage.status, 200);
  assert.ok((await editPage.text()).includes('value="' + name + '"'));

  const invalid = await postForm('/menu-items/' + id, {
    name: ' A',
    category: 'salad',
    price: '1100',
    weightG: '140'
  });
  assert.equal(invalid.status, 400);
  assert.match(await invalid.text(), /at least 2 characters/);

  const updated = await postForm('/menu-items/' + id, {
    name: updatedName,
    category: 'salad',
    price: '1100',
    weightG: '140'
  });
  assert.equal(updated.status, 303);
  assert.equal(updated.headers.get('location'), '/menu-items/' + id + '?msg=updated');

  const details = await request('/menu-items/' + id);
  assert.equal(details.status, 200);
  const html = await details.text();
  assert.ok(html.includes(updatedName));
  assert.match(html, /1100 KZT/);

  const deleted = await postForm('/menu-items/' + id + '/delete', {});
  assert.equal(deleted.status, 303);
  assert.equal(deleted.headers.get('location'), '/menu-items?msg=deleted');

  const missing = await request('/menu-items/' + id);
  assert.equal(missing.status, 404);
});

test('JSON create, update and delete work with PostgreSQL', async () => {
  const data = {
    name: testName('API Dish'),
    category: 'dessert',
    price: 1200,
    weightG: 200,
    isVegetarian: true,
    available: true
  };

  const invalid = await sendJson('POST', '/api/menu-items', { ...data, price: -1 });
  assert.equal(invalid.status, 400);
  assert.ok((await invalid.json()).details.price);

  const created = await sendJson('POST', '/api/menu-items', data);
  assert.equal(created.status, 201);
  const item = await created.json();
  const path = '/api/menu-items/' + item.id;
  assert.equal(created.headers.get('location'), path);
  assert.equal(item.name, data.name);

  const duplicate = await sendJson('POST', '/api/menu-items', data);
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error, 'Conflict');

  const updated = await sendJson('PUT', path, { ...data, price: 1500 });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).price, 1500);

  const deleted = await request(path, { method: 'DELETE' });
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), '');

  const missing = await request(path);
  assert.equal(missing.status, 404);
});

test('order item creation, JOIN details and restricted deletion', async () => {
  const path = '/api/menu-items/' + firstItem.id;
  const created = await sendJson('POST', path + '/order-items', {
    customerEmail,
    quantity: 2
  });
  assert.equal(created.status, 201);
  const item = await created.json();
  assert.equal(item.menuItemId, firstItem.id);
  assert.equal(item.orderTotal, 5000);

  const lines = await request(path + '/order-items');
  assert.equal(lines.status, 200);
  assert.ok((await lines.json()).some(row => row.id === item.id));

  const details = await request(path);
  assert.equal(details.status, 200);
  assert.ok((await details.json()).orderItems.some(row => row.id === item.id));

  const conflict = await request(path, { method: 'DELETE' });
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).error, 'Conflict');

  const stillExists = await request(path);
  assert.equal(stillExists.status, 200);
});

test('sales report returns rows and rejects invalid dates', async () => {
  const report = await request('/api/reports/sales?from=2026-12-25&to=2026-12-26');
  assert.equal(report.status, 200);
  const rows = await report.json();
  assert.ok(Array.isArray(rows));
  for (const row of rows) {
    assert.equal(typeof row.menuItemId, 'string');
    assert.equal(typeof row.orderCount, 'number');
    assert.equal(typeof row.quantitySold, 'number');
    assert.equal(typeof row.revenue, 'number');
  }

  const invalid = await request('/api/reports/sales?from=invalid');
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'BadRequest');
});
