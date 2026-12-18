const { calculateOrder } = require('../lib/calculator');

function createError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  if (details) error.details = details;
  return error;
}

function parseCalculatorInput(source) {
  const subtotalText = source.subtotal;
  const distanceText = source.distanceKm;
  const tipText = source.tipPercent;

  const subtotal = Number(subtotalText);
  const distanceKm = Number(distanceText);
  const tipPercent = tipText === undefined || tipText === '' ? 0 : Number(tipText);
  const rushHour = source.rushHour === true ||
    source.rushHour === 'true' ||
    source.rushHour === 'on' ||
    source.rushHour === '1';
  const promoCode = String(source.promoCode || '').trim();
  const errors = {};

  if (subtotalText === undefined || String(subtotalText).trim() === '' ||
      !Number.isFinite(subtotal) || subtotal <= 0) {
    errors.subtotal = 'Subtotal must be greater than 0';
  }
  if (distanceText === undefined || String(distanceText).trim() === '' ||
      !Number.isFinite(distanceKm) || distanceKm < 0) {
    errors.distanceKm = 'Distance must be 0 or more';
  }
  if (!Number.isFinite(tipPercent) || tipPercent < 0 || tipPercent > 100) {
    errors.tipPercent = 'Tip must be between 0 and 100';
  }

  return {
    input: { subtotal, distanceKm, rushHour, promoCode, tipPercent },
    errors
  };
}

function showCalculator(req, res) {
  res.render('calculator', {
    title: 'Delivery Calculator',
    result: null,
    form: {
      subtotal: '',
      distanceKm: '',
      rushHour: false,
      promoCode: '',
      tipPercent: ''
    },
    errors: {}
  });
}

function calculatePage(req, res) {
  const parsed = parseCalculatorInput(req.body);
  if (Object.keys(parsed.errors).length > 0) {
    return res.status(400).render('calculator', {
      title: 'Delivery Calculator',
      result: null,
      form: req.body,
      errors: parsed.errors
    });
  }

  const result = calculateOrder(parsed.input);
  return res.render('calculator', {
    title: 'Delivery Calculator',
    result,
    form: req.body,
    errors: {}
  });
}

function apiCalculate(req, res) {
  const parsed = parseCalculatorInput(req.query);
  if (Object.keys(parsed.errors).length > 0) {
    throw createError(400, 'Validation failed', parsed.errors);
  }
  return res.json(calculateOrder(parsed.input));
}

module.exports = {
  showCalculator,
  calculatePage,
  apiCalculate
};
