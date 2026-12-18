const express = require('express');
const path = require('path');

const pagesRoutes = require('./routes/pages.routes');
const menuItemsRoutes = require('./routes/menu-items.routes');
const apiRoutes = require('./routes/api.routes');
const calculatorRoutes = require('./routes/calculator.routes');

const logger = require('./middlewares/logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(logger);

app.use('/', pagesRoutes);
app.use('/menu-items', menuItemsRoutes);
app.use('/api', apiRoutes);
app.use('/calculator', calculatorRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
