const repository = require('../models/reports.repository');

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function dateFilter(value, name) {
  if (value === undefined) {
    return null;
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    throw badRequest(name + ' must be a valid date in YYYY-MM-DD format');
  }

  const date = new Date(value + 'T00:00:00Z');

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw badRequest(name + ' must be a valid date in YYYY-MM-DD format');
  }

  return value;
}

async function sales(query) {
  const from = dateFilter(query.from, 'from');
  const to = dateFilter(query.to, 'to');

  if (from && to && from > to) {
    throw badRequest('from must be on or before to');
  }

  return repository.sales(from, to);
}

module.exports = { sales };
