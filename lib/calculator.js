function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateOrder(input) {
  const subtotal = Number(input.subtotal);
  const distanceKm = Number(input.distanceKm);

  const rushHour =
    input.rushHour === true ||
    input.rushHour === 'true' ||
    input.rushHour === 'on' ||
    input.rushHour === '1';

  const promoCode = String(input.promoCode || '').trim().toUpperCase();
  const tipPercent = Number(input.tipPercent || 0);

  const discount = promoCode === 'STUDENT10' ? subtotal * 0.1 : 0;

  let deliveryFee = 0;

  if (subtotal <= 15000) {
    deliveryFee = 500;

    if (distanceKm > 3) {
      deliveryFee += (distanceKm - 3) * 150;
    }

    if (rushHour) {
      deliveryFee *= 1.5;
    }
  }

  const tip = subtotal * (tipPercent / 100);
  const total = subtotal - discount + deliveryFee + tip;

  return {
    subtotal: round2(subtotal),
    distanceKm: round2(distanceKm),
    rushHour,
    promoCode,
    deliveryFee: round2(deliveryFee),
    discount: round2(discount),
    tip: round2(tip),
    total: round2(total)
  };
}

module.exports = { calculateOrder };