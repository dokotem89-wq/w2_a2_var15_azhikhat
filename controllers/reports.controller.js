const reports = require('../services/reports.service');

async function sales(req, res) {
  res.json(await reports.sales(req.query));
}

module.exports = { sales };
