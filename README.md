
# Assignment 2 – Express Web Application

## 1. Project Description
This project is a restaurant menu management application built with Express 5 and EJS.

The application allows users to create, view, edit, delete, search, filter and sort menu items.

## 2. Technologies
- Node.js
- Express 5
- EJS
- JavaScript
- JSON file storage
- HTML and CSS

## 3. Installation and Run

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

Development mode:

```bash
npm run dev
```

Run tests:

```bash
npm test
```

Open: http://localhost:3000

## 4. Project Structure

- `app.js` – Express configuration
- `server.js` – starts the server
- `routes/` – application routes
- `controllers/` – handles requests
- `services/` – business logic
- `models/` – JSON data operations
- `middlewares/` – validation and error handling
- `views/` – EJS pages
- `public/` – CSS and static files
- `data/` – JSON data
- `lib/` – calculator from Assignment 1

## 5. Main Pages

| Method | Route | Description |
|---|---|---|
| GET | `/` | Home page |
| GET | `/menu-items` | Menu list |
| GET | `/menu-items/new` | Create form |
| POST | `/menu-items` | Create item |
| GET | `/menu-items/:id` | Item details |
| GET | `/menu-items/:id/edit` | Edit form |
| POST | `/menu-items/:id` | Update item |
| POST | `/menu-items/:id/delete` | Delete item |
| GET | `/calculator` | Calculator |
| GET | `/about` | Student information |

## 6. JSON API

| Method | Route | Description |
|---|---|---|
| GET | `/api/menu-items` | Get all menu items |
| GET | `/api/menu-items/:id` | Get one menu item |
| GET | `/api/calculate` | Calculator result |

The menu API supports search, filtering and sorting.

## 7. Middleware

The project includes custom middleware:

- Logger – records requests and response time.
- Validate – checks input data.
- LoadItem – finds an item by ID.
- NotFound – handles unknown routes.
- ErrorHandler – handles application errors.

## 8. Business Rule

Each menu item must have a unique name.

If a user creates an item with an existing name, the application returns `409 Conflict`.

## 9. Security

EJS escaped output (`<%= %>`) is used to protect against XSS attacks.

The application was tested with a script input to check that JavaScript is displayed as text and not executed.

## 10. Screenshots

### Menu List with Filters
![Menu List](screen/01-menu-list-filters.png)

### Form Validation
![Form Errors](screen/02-form-validation-errors.png)

### Menu Item Details
![Item Details](screen/03-menu-item-details.png)

### 404 Page
![404 Page](screen/04-not-found-404.png)

### XSS Protection
![XSS Test](screen/05-xss-escaped.png)

## 11. Testing

The project uses Node.js test tools to check application functionality, validation, API endpoints and error handling.

## 12. Student Information

- Student: Azhikhat Nurai
- Student ID: 252989
- Assignment: A2 – Web Application Architecture with Express
- Variant: 15
- Branch: as2

## A3 ER Diagram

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

- One order can contain zero or many order items (1:N). Each order item belongs to exactly one order.
- One menu item can appear in zero or many order items (1:N). Each order item refers to exactly one menu item.
- Orders and menu items have a many-to-many (M:N) relationship through the order_items table.
- The pair (order_id, menu_item_id) is unique, so a dish can appear only once per order.
- Menu item names are unique after trimming and ignoring letter case.
- The order_id foreign key uses ON DELETE CASCADE because order items belong to their order.
- The menu_item_id foreign key uses ON DELETE RESTRICT to protect the order history and prevent deleting dishes used in orders.

## A3 Sales Report

`GET /api/reports/sales` returns sales by menu item for delivered orders. It uses the unit price stored in each order item, not the current menu price. Optional `from` and `to` parameters use the YYYY-MM-DD format and filter the order creation date in UTC. Both dates are inclusive.

Example: `/api/reports/sales?from=2026-12-25&to=2026-12-26`.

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

The server passes the two dates as SQL parameters. If a date is not provided, the parameter is null.

## A3 External APIs

Copy the API settings from `.env.example` into your local `.env`, keeping your real database password. The public APIs do not need a key. The Open-Meteo key setting is optional for a configured commercial endpoint.

- `GET /api/external/weather?q=Astana`: geocoding finds the city, then Open-Meteo returns current rain, showers, snow, temperature and weather code. The server rounds temperature and calculates a 500 KZT surcharge for bad weather, otherwise 0.
- `GET /api/external/nutrition?q=<barcode>`: Open Food Facts returns product name, brands and selected nutrients. Missing values are null. The server calculates sugars for 250 g or ml from the per-100 values. Use a barcode from a packaged drink.
- `GET /api/menu-items/:id?include=external&city=Astana`: adds weather data to details; the city defaults to Astana. For drinks, add `&barcode=<barcode>` to look up a selected packaged product. The barcode is supplied by the caller, not stored in the menu.
- `GET /api/calculate?subtotal=5000&distanceKm=4&city=Astana`: adds the weather surcharge to the delivery fee and total. It also applies when the ordinary delivery fee is free. Without a city, the A2 calculation is unchanged.

Each upstream fetch times out after 5 seconds. Successful results are cached for 10 minutes. Repeat a request and look for `Cache hit` in the server log. Invalid input returns 400, missing city or product 404, upstream failures or invalid data 502, and timeouts 504.

Weather data: [Open-Meteo](https://open-meteo.com/). Product data: [Open Food Facts](https://world.openfoodfacts.org/).

## A3 Postman Tests

1. Run `npm run db:setup` and `npm start`.
2. In a second PowerShell terminal in the project folder, start an instance with a failing external API:

```powershell
$env:PORT = "3001"
$env:OPEN_METEO_GEOCODING_URL = "http://127.0.0.1:1"
npm start
```

3. Import `postman/restaurant.postman_collection.json` and `postman/restaurant.postman_environment.json` in Postman.
4. Select the Restaurant A3 Local environment and run the entire Restaurant A3 - Variant 15 collection in order with one iteration.

The collection has 27 requests and 54 assertions. It tests CRUD, pagination, search, sorting, order items, sales, external APIs and the calculator. Negative tests check validation, invalid IDs, missing records, duplicate records, foreign key restrictions and an external API failure. The last request uses `brokenBaseUrl` to check a 502 response from the second instance. All other requests use `baseUrl`.

The create request saves the generated item ID in a collection variable for later requests. It deletes the temporary menu item. The order test creates one new test order per run, which is not included in the delivered sales report. The collection expects the seed records to exist and the public external APIs to be reachable.

Stop the second server after testing. The main instance and .env file are unchanged.
