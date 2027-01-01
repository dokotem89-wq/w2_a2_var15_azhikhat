const categories = ['main', 'soup', 'salad', 'drink', 'dessert'];

const menuItemSchema = {
  name: { type: 'string', required: true, min: 2, max: 100 },
  category: { type: 'enum', required: true, values: categories },
  price: { type: 'number', required: true, min: 0.01, max: 99999999.99 },
  weightG: { type: 'integer', required: true, min: 1, max: 2147483647 },
  isVegetarian: { type: 'boolean' },
  available: { type: 'boolean' }
};

const menuItemPutSchema = {
  ...menuItemSchema,
  isVegetarian: { type: 'boolean', required: true },
  available: { type: 'boolean', required: true }
};

const orderItemSchema = {
  orderId: { type: 'string', pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i },
  customerEmail: { type: 'string', max: 254, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  quantity: { type: 'integer', required: true, min: 1, max: 2147483647 }
};

function validationError(message) {
  const error = new Error('Validation failed');
  error.status = 400;
  error.details = message;
  error.code = 'VALIDATION_ERROR';
  return error;
}

function validateValue(key, rawValue, rule) {
  if (rule.type === 'boolean') {
    if (rawValue === undefined || rawValue === null || rawValue === '') {
      return rule.required
        ? { error: `${key} is required` }
        : { value: false };
    }

    if ([true, 'true', 'on', '1', 1].includes(rawValue)) {
      return { value: true };
    }

    if ([false, 'false', 'off', '0', 0].includes(rawValue)) {
      return { value: false };
    }

    return { error: `${key} must be a boolean` };
  }

  if (rule.type === 'string' || rule.type === 'enum' || rule.type === 'date') {
    if (rawValue !== undefined && rawValue !== null && typeof rawValue !== 'string') {
      return { error: `${key} must be a string` };
    }

    const value = String(rawValue ?? '').trim();

    if (rule.required && value === '') {
      return { error: `${key} is required` };
    }

    if (value === '') {
      return { value: undefined };
    }

    if (rule.type === 'string') {
      if (rule.min !== undefined && value.length < rule.min) {
        return { error: `${key} must be at least ${rule.min} characters` };
      }
      if (rule.max !== undefined && value.length > rule.max) {
        return { error: `${key} must be at most ${rule.max} characters` };
      }
      if (rule.pattern && !rule.pattern.test(value)) {
        return { error: key + ' has an invalid format' };
      }
      return { value };
    }

    if (rule.type === 'enum') {
      if (!Array.isArray(rule.values) || !rule.values.includes(value)) {
        return { error: `${key} must be one of: ${(rule.values || []).join(', ')}` };
      }
      return { value };
    }

    if (rule.type === 'date') {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return { error: `${key} must be a valid date` };
      }
      if (rule.min !== undefined && date < new Date(rule.min)) {
        return { error: `${key} must be on or after ${rule.min}` };
      }
      if (rule.max !== undefined && date > new Date(rule.max)) {
        return { error: `${key} must be on or before ${rule.max}` };
      }
      return { value };
    }
  }

  if (rule.type === 'number' || rule.type === 'integer') {
    if (rawValue !== undefined && rawValue !== null && typeof rawValue !== 'number' && typeof rawValue !== 'string') {
      return { error: key + ' must be a number' };
    }
    const text = String(rawValue ?? '').trim();
    if (rule.required && text === '') {
      return { error: `${key} is required` };
    }
    if (text === '') {
      return { value: undefined };
    }

    const number = Number(text);
    if (!Number.isFinite(number)) {
      return { error: `${key} must be a number` };
    }
    if (rule.type === 'integer' && !Number.isInteger(number)) {
      return { error: `${key} must be an integer` };
    }
    if (rule.min !== undefined && number < rule.min) {
      return { error: `${key} must be greater than or equal to ${rule.min}` };
    }
    if (rule.max !== undefined && number > rule.max) {
      return { error: `${key} must be less than or equal to ${rule.max}` };
    }
    return { value: number };
  }

  return { error: `${key} has unsupported type` };
}

function validate(schema) {
  return (req, res, next) => {
    const values = {};
    const errors = {};
    const body = req.body || {};

    for (const [key, rule] of Object.entries(schema)) {
      const result = validateValue(key, body[key], rule);
      if (result.error) {
        errors[key] = result.error;
      } else if (result.value !== undefined) {
        values[key] = result.value;
      }
    }

    req.validated = values;

    if (Object.keys(errors).length > 0) {
      return next(validationError(errors));
    }

    next();
  };
}

module.exports = { validate, menuItemSchema, menuItemPutSchema, orderItemSchema, categories };
