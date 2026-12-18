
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
![Menu List](screenshots/01-menu-list-filters.png)

### Form Validation
![Form Errors](screenshots/02-form-validation-errors.png)

### Menu Item Details
![Item Details](screenshots/03-menu-item-details.png)

### 404 Page
![404 Page](screenshots/04-not-found-404.png)

### XSS Protection
![XSS Test](screenshots/05-xss-escaped.png)

## 11. Testing

The project uses Node.js test tools to check application functionality, validation, API endpoints and error handling.

## 12. Student Information

- Student: YOUR FULL NAME
- Student ID: YOUR STUDENT ID
- Assignment: A2 – Web Application Architecture with Express
- Variant: 15
- Branch: as2
