const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const app = require('../app');

const dataPath = path.join(__dirname, '..', 'data', 'menu-items.json');
let originalData;
let server;
let baseUrl;

async function postForm(pathname, fields) {
  return fetch(`${baseUrl}${pathname}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    redirect: 'manual'
  });
}

test.before(async () => {
  originalData = await fs.readFile(dataPath, 'utf8');
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
  if (originalData !== undefined) {
    await fs.writeFile(dataPath, originalData, 'utf8');
  }
});

test('home and about pages render successfully', async () => {
  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Restaurant and Food Delivery/);

  const about = await fetch(`${baseUrl}/about`);
  const aboutHtml = await about.text();
  assert.equal(about.status, 200);
  assert.match(aboutHtml, /Azhikhat Nurai/);
  assert.match(aboutHtml, /252989/);
  assert.match(aboutHtml, /Variant:<\/strong> 15/);
});

test('menu list, create form, and calculator page render', async () => {
  const list = await fetch(`${baseUrl}/menu-items`);
  assert.equal(list.status, 200);
  assert.match(await list.text(), /Beef Plov/);

  const form = await fetch(`${baseUrl}/menu-items/new`);
  const formHtml = await form.text();
  assert.equal(form.status, 200);
  assert.match(formHtml, /name="name"/);
  assert.match(formHtml, /name="category"/);
  assert.match(formHtml, /name="weightG"/);

  const calculator = await fetch(`${baseUrl}/calculator`);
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
  const html = await response.text();

  assert.equal(response.status, 400);
  assert.match(html, /name is required/);
  assert.match(html, /value="   "/);
});

test('JSON list supports search, category filter and sorting', async () => {
  const response = await fetch(`${baseUrl}/api/menu-items?q=beef&category=main&sort=price&order=desc`);
  const items = await response.json();

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(items));
  assert.ok(items.length >= 2);
  assert.ok(items.every((item) => item.category === 'main'));
  assert.ok(items[0].price >= items[1].price);
});

test('JSON list rejects unsupported query values with 400', async () => {
  const badCategory = await fetch(`${baseUrl}/api/menu-items?category=invalid`);
  assert.equal(badCategory.status, 400);
  const badSort = await fetch(`${baseUrl}/api/menu-items?sort=createdAt`);
  assert.equal(badSort.status, 400);
});

test('JSON detail returns an item and uses the required NotFound shape', async () => {
  const existing = await fetch(`${baseUrl}/api/menu-items/11111111-1111-4111-8111-111111111111`);
  assert.equal(existing.status, 200);
  assert.equal((await existing.json()).name, 'Beef Plov');

  const missing = await fetch(`${baseUrl}/api/menu-items/does-not-exist`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {
    error: 'NotFound',
    message: 'Menu item not found'
  });
});

test('GET JSON calculator returns a result and validates query values', async () => {
  const valid = await fetch(`${baseUrl}/api/calculate?subtotal=5000&distanceKm=4&tipPercent=10`);
  const result = await valid.json();
  assert.equal(valid.status, 200);
  assert.equal(result.total, 6150);

  const invalid = await fetch(`${baseUrl}/api/calculate?subtotal=-1&distanceKm=bad`);
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error, 'BadRequest');
});

test('duplicate menu-item name returns 409 and a field-level message', async () => {
  const response = await postForm('/menu-items', {
    name: '  beef plov  ',
    category: 'main',
    price: '3000',
    weightG: '400'
  });
  const html = await response.text();

  assert.equal(response.status, 409);
  assert.match(html, /already exists/i);
});

test('successful create uses a 303 redirect and stores timestamps', async () => {
  const response = await postForm('/menu-items', {
    name: 'Automated Test Dish',
    category: 'dessert',
    price: '1500',
    weightG: '180',
    available: 'true'
  });

  assert.equal(response.status, 303);
  assert.match(response.headers.get('location'), /^\/menu-items\//);

  const record = JSON.parse(await fs.readFile(dataPath, 'utf8'))
    .find((item) => item.name === 'Automated Test Dish');
  assert.ok(record);
  assert.ok(record.id);
  assert.ok(record.createdAt);
  assert.ok(record.updatedAt);
});

test('EJS escapes an injected script string on the details page', async () => {
  const response = await postForm('/menu-items', {
    name: '<script>alert(1)</script>',
    category: 'dessert',
    price: '1000',
    weightG: '100'
  });
  assert.equal(response.status, 303);

  const location = response.headers.get('location');
  const details = await fetch(`${baseUrl}${location}`);
  const html = await details.text();
  assert.equal(details.status, 200);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
});

test('unknown HTML and API URLs return 404', async () => {
  const page = await fetch(`${baseUrl}/this-page-does-not-exist`);
  assert.equal(page.status, 404);
  assert.match(await page.text(), /Page not found/);

  const api = await fetch(`${baseUrl}/api/unknown`);
  assert.equal(api.status, 404);
  assert.equal((await api.json()).error, 'NotFound');
});

test('item edit, update and delete routes complete the CRUD workflow', async () => {
  const created = await postForm('/menu-items', {
    name: 'CRUD Route Test',
    category: 'salad',
    price: '900',
    weightG: '120'
  });
  assert.equal(created.status, 303);
  const id = created.headers.get('location').split('/').pop().split('?')[0];

  const editPage = await fetch(`${baseUrl}/menu-items/${id}/edit`);
  assert.equal(editPage.status, 200);
  assert.match(await editPage.text(), /value="CRUD Route Test"/);

  const invalidUpdate = await postForm(`/menu-items/${id}`, {
    name: ' A',
    category: 'salad',
    price: '1100',
    weightG: '140'
  });
  assert.equal(invalidUpdate.status, 400);
  assert.match(await invalidUpdate.text(), /at least 2 characters/);

  const updated = await postForm(`/menu-items/${id}`, {
    name: 'CRUD Route Test Updated',
    category: 'salad',
    price: '1100',
    weightG: '140'
  });
  assert.equal(updated.status, 303);
  assert.equal(updated.headers.get('location'), `/menu-items/${id}?msg=updated`);

  const details = await fetch(`${baseUrl}/menu-items/${id}`);
  const detailsHtml = await details.text();
  assert.equal(details.status, 200);
  assert.match(detailsHtml, /CRUD Route Test Updated/);
  assert.match(detailsHtml, /1100 KZT/);

  const deleted = await postForm(`/menu-items/${id}/delete`, {});
  assert.equal(deleted.status, 303);
  assert.equal(deleted.headers.get('location'), '/menu-items?msg=deleted');

  const missing = await fetch(`${baseUrl}/menu-items/${id}`);
  assert.equal(missing.status, 404);
});
