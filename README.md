# Assignment 3 - Restaurant and Food Delivery

**Student:** Azhikhat Nurai  
**Student ID:** 252989  
**Variant:** 15  
**Branch:** a3

## Project

This project continues Assignment 2. The restaurant menu now uses PostgreSQL instead of a JSON file. Users can manage dishes, search the menu, calculate delivery costs, view sales and check weather and product nutrition. The original EJS pages still work.

**Technologies:** Node.js, Express 5, EJS, PostgreSQL, pg, dotenv, HTML, CSS and Postman.

## Setup

Install Node.js and PostgreSQL. Create a database called `restaurant_a3` in pgAdmin or run this SQL in the default `postgres` database:

```sql
CREATE DATABASE restaurant_a3;
```

Open the project folder in a terminal. On a fresh clone, run:

```powershell
npm install
Copy-Item .env.example .env
```

Open `.env` and replace `your_password` in `DATABASE_URL` with your PostgreSQL password. Change the username or port if needed.

```env
PORT=3000
DATABASE_URL=postgresql://postgres:your_password@127.0.0.1:5432/restaurant_a3
```

Keep the external API settings from `.env.example`. The public APIs do not require a key for this project. Do not upload `.env` to GitHub.

```powershell
npm run db:setup
npm start
```

Open http://localhost:3000. Use Ctrl+C to stop the server.

## Database Design

```mermaid
erDiagram
    orders ||..o{ order_items : contains
    menu_items ||..o{ order_items : appears_in

    menu_items {
        uuid id PK
        varchar(100) name
        text category
        numeric price "precision 10, scale 2"
        integer weight_g
        boolean is_vegetarian
        boolean available
        text created_by
        timestamptz created_at
        timestamptz updated_at
    }

    orders {
        uuid id PK
        varchar(254) customer_email
        text status
        timestamptz created_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid menu_item_id FK
        integer quantity
        numeric unit_price "precision 10, scale 2"
        timestamptz created_at
    }
```

- `menu_items` stores dishes and drinks.
- `orders` stores customer emails, order status and dates.
- `order_items` connects orders and dishes and stores quantity and unit price.
- An order can have many order items (1:N). A dish can be used in many order items (1:N). Together, orders and dishes have an M:N relationship.
- `ON DELETE CASCADE` removes the order items when an order is deleted because those items belong to that order.
- `ON DELETE RESTRICT` prevents deleting a dish used in an order. This protects the order history.

The tables use UUID primary keys, foreign keys and `created_at` timestamps. CHECK constraints require positive prices, weights and quantities, valid categories and valid order statuses. Dish names are unique, ignoring case and surrounding spaces. The pair `order_id, menu_item_id` is also unique.

Indexes support name search, category filtering, the foreign keys and report dates. The unique index on `(order_id, menu_item_id)` also indexes `order_id`.

`db/schema.sql` creates the tables and `db/seed.sql` adds 10 menu items, 5 orders and 10 order items. Beef Plov contains the student name in `created_by`. The setup command runs both SQL files.

## Project Structure

| File or folder | Purpose |
|---|---|
| `app.js`, `server.js` | Express app and server |
| `db/` | Database connection, setup and SQL files |
| `routes/`, `controllers/` | Routes and request handling |
| `services/` | Business logic and external API clients |
| `models/` | PostgreSQL queries |
| `middlewares/` | Validation, logging and error handling |
| `views/`, `public/` | EJS pages and styles |
| `lib/` | Delivery calculator |
| `tests/`, `postman/` | Automated tests and API requests |

## Database Connection and Errors

The project uses `pg` because it supports direct SQL and parameterized queries. The app reads `DATABASE_URL` with dotenv and uses one connection pool. It closes the pool on SIGINT and SIGTERM.

User values are passed as SQL parameters (`$1`, `$2`, etc.) to prevent SQL injection. Sorting is limited to `name`, `price` and `weightG` with `asc` or `desc`. Input is validated before writing to the database. EJS escapes user text in HTML.

| PostgreSQL code | HTTP status |
|---|---|
| `23505` (duplicate) | 409 |
| `23503` or `23001` (foreign key/restrict) | 409 for deletion, 400 for an invalid reference |
| `23514` (CHECK violation) | 400 |
| `22P02` (invalid input, such as UUID) | 400 |

Database errors are logged on the server. The client receives a clear message instead of the raw database error.

## Pages

| URL | Page |
|---|---|
| `/` | Home |
| `/menu-items` | Menu list and CRUD |
| `/calculator` | Delivery calculator |
| `/reports/sales` | Sales report |
| `/weather` | Weather lookup |
| `/nutrition` | Nutrition lookup |
| `/about` | Student information |

## JSON API

| Method | Endpoint | Success |
|---|---|---|
| GET | `/api/menu-items` | 200, data and pagination |
| GET | `/api/menu-items/:id` | 200, dish and related order items |
| POST | `/api/menu-items` | 201, created dish and Location header |
| PUT | `/api/menu-items/:id` | 200, updated dish |
| DELETE | `/api/menu-items/:id` | 204, empty response |
| GET | `/api/menu-items/:id/order-items` | 200, order items |
| POST | `/api/menu-items/:id/order-items` | 201, created order item and order total |
| GET | `/api/reports/sales` | 200, sales rows |
| GET | `/api/external/weather?q=Astana` | 200, weather data |
| GET | `/api/external/nutrition?q=5449000000996` | 200, product data |
| GET | `/api/calculate` | 200, delivery calculation |

List example:

```text
/api/menu-items?q=beef&category=main&sort=price&order=desc&page=1&limit=5
```

The response contains `data` and `meta` with `page`, `limit` and `total`. The maximum limit is 50. The details endpoint uses a single LEFT JOIN query to include related records.

Example body for POST or PUT:

```json
{
  "name": "Mango Cake",
  "category": "dessert",
  "price": 1800,
  "weightG": 250,
  "isVegetarian": true,
  "available": true
}
```

Invalid data or IDs return 400, missing records return 404, and duplicates or restricted deletion return 409.

## Transaction

`POST /api/menu-items/:id/order-items` creates a new order and its first order item in one transaction. Example body:

```json
{
  "customerEmail": "customer@example.com",
  "quantity": 2
}
```

An existing new order can also be used by sending `orderId` and `quantity` instead of `customerEmail`.

The repository checks the dish and its availability, uses its current price, inserts the order item and calculates the total. It uses `BEGIN`, `COMMIT` and `ROLLBACK`. If the order item insert fails, the new order is not saved. The rollback test checks this with a quantity of zero.

## Sales Report

`GET /api/reports/sales?from=2026-12-25&to=2026-12-26`

The report counts delivered orders, the number of dishes sold and revenue in KZT. It uses the stored unit price, not the current menu price. Both dates are optional and inclusive (UTC). The SQL uses JOIN, GROUP BY, COUNT and SUM.

```sql
SELECT m.id AS "menuItemId", m.name,
       COUNT(DISTINCT o.id)::integer AS "orderCount",
       SUM(oi.quantity)::double precision AS "quantitySold",
       SUM(oi.quantity * oi.unit_price)::double precision AS revenue
FROM menu_items m
JOIN order_items oi ON oi.menu_item_id = m.id
JOIN orders o ON o.id = oi.order_id
WHERE o.status = 'delivered'
  AND ($1::date IS NULL OR o.created_at >= ($1::date::timestamp AT TIME ZONE 'UTC'))
  AND ($2::date IS NULL OR o.created_at < (($2::date + 1)::timestamp AT TIME ZONE 'UTC'))
GROUP BY m.id, m.name
ORDER BY revenue DESC, m.name ASC, m.id ASC;
```

The two dates are passed as parameters. Without a date, its parameter is null.

## External APIs

**Open-Meteo:** returns city, country, temperature, rain, showers, snowfall and weather code. The server rounds the temperature and adds `badWeather` and `deliverySurcharge` (500 KZT for bad weather, otherwise 0).

**Open Food Facts:** returns barcode, product name, brands, energy, sugars, fat, protein and salt per 100 g or ml. The server also calculates sugars per 250 g or ml. Missing values are null.

Examples:

- `/api/external/weather?q=Astana`
- `/api/external/nutrition?q=5449000000996`
- `/api/menu-items/:id?include=external&city=Astana` adds weather to item details. For a drink, add `&barcode=5449000000996` for nutrition.
- `/api/calculate?subtotal=5000&distanceKm=4&city=Astana` includes the weather surcharge in delivery and total.

The server calls both APIs using fetch with a 5-second timeout. API URLs and optional keys are read from `.env`. Successful responses are cached in memory for 10 minutes. Repeating a request shows `Cache hit` in the terminal.

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 404 | City or product not found |
| 502 | External API failure or invalid response |
| 504 | External API timeout |

Sources: [Open-Meteo](https://open-meteo.com/) and [Open Food Facts](https://world.openfoodfacts.org/).

## Testing

Run the automated tests after setting up the database:

```powershell
npm test
```

Latest local result: 29 passed, 0 failed. Tests cover the pages, CRUD, validation, transactions, calculator and external APIs.

### Postman

1. Start the main server with `npm start`.
2. Open a second PowerShell terminal and run the following commands to test a failing external API:

```powershell
$env:PORT = "3001"
$env:OPEN_METEO_GEOCODING_URL = "http://127.0.0.1:1"
npm start
```

3. Import `postman/restaurant.postman_collection.json` and `postman/restaurant.postman_environment.json`.
4. Select Restaurant A3 Local and run all 27 requests in order, with one iteration.

The normal server uses `baseUrl` (port 3000). The second server uses `brokenBaseUrl` (port 3001) to test 502. The collection has 54 assertions and 11 negative requests, including validation, bad ID, not found, duplicates and restricted deletion. The created dish ID is saved and reused. The temporary dish is deleted; the new test order remains in the database with status `new`.

Latest local result: 54 passed, 0 failed. Internet access is needed for the live API requests. Stop the second server after testing.
