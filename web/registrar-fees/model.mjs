// USD cents. Verisign Q3 2026 Form 10-Q and ICANN FY27 budget, pp. 39–41.
// Keep explicit editions so a historic comparison never silently changes.
const prices = new Map([
  ['oct', {com:1026, net:1091}],
  ['nov', {com:1097, net:1091}],
  ['mar', {com:1097, net:1200}],
]);

export function estimate({period, extension, count, retail, accreditation}) {
  if (!prices.has(period) || !['com','net'].includes(extension) ||
      !['none','annual','new'].includes(accreditation) ||
      !Number.isSafeInteger(count) || count < 1 || count > 100000000 ||
      !Number.isSafeInteger(retail) || retail < 0 || retail > 1000000) {
    throw new RangeError('Outside calculator limits');
  }
  const unit = prices.get(period)[extension];
  const registry = unit * count;
  const transaction = 20 * count;
  const fixed = accreditation === 'none' ? 0 : accreditation === 'annual' ? 400000 : 750000;
  const subtotal = registry + transaction + fixed;
  const sales = retail * count;
  return {unit, registry, transaction, fixed, subtotal, sales, remainder:sales-subtotal,
    change:(unit-prices.get('oct')[extension])*count};
}
