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

const periodLabels = new Map([
  ['oct','October 2026'],
  ['nov','November 2026'],
  ['mar','March 2027 (announced scenario)'],
]);
export const periodName = period => periodLabels.get(period);

export function compareFees(scenario) {
  const current = estimate(scenario);
  const otherExtension = scenario.extension === 'com' ? 'net' : 'com';
  const other = estimate({...scenario, extension:otherExtension});
  return {current, otherExtension, other, difference:other.subtotal-current.subtotal};
}

// Only validated scenario codes, integer inputs and modelled amounts are exported.
export function statementCsv(scenario) {
  const {current:r, otherExtension, other, difference} = compareFees(scenario);
  const usd = cents => (cents / 100).toFixed(2);
  const rows = [
    ['Item','Value','Unit','Basis'],
    ['Extension','.' + scenario.extension,'','One year per name'],
    ['Rate date',periodName(scenario.period),'','Fee examples reviewed 6 December 2026'],
    ['Volume',scenario.count,'names','One-year registrations or renewals'],
    ['Customer price',usd(scenario.retail),'USD per name','Including customer transaction charges before tax'],
    ['Registry price',usd(r.unit),'USD per name','Verisign'],
    ['Registry fees',usd(r.registry),'USD','Registry price times volume'],
    ['ICANN transactions',usd(r.transaction),'USD','FY27 assumption of USD 0.20 per name'],
    ['Fixed fees',usd(r.fixed),'USD',({none:'Excluded',annual:'Annual fee',new:'Application and annual fee'})[scenario.accreditation]],
    ['Selected fees',usd(r.subtotal),'USD','Registry plus ICANN transactions plus selected fixed fees'],
    ['Selected fees per name',usd(Math.round(r.subtotal/scenario.count)),'USD per name','Rounded to the nearest cent'],
    ['Customer payments',usd(r.sales),'USD','Customer price times volume'],
    ['After selected fees',usd(r.remainder),'USD','Before variable accreditation fees and other costs'],
    ['Change in registry fees',usd(r.change),'USD','Compared with October 2026 for this extension'],
    ['Selected fees for .' + otherExtension,usd(other.subtotal),'USD','Same date, volume and fixed fees'],
    ['Difference for .' + otherExtension,usd(difference),'USD','Alternative minus selected total'],
    ['Source notes','https://coolcode.ca/domainalmanac/registrar-fees/#fee-sources','','Domain Market Almanac'],
  ];
  return rows.map(row => row.map(v => '"' + String(v).replaceAll('"','""') + '"').join(',')).join('\r\n');
}
