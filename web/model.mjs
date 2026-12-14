export const windows = {
  '1y': 'Past year',
  '1w': 'Past week',
  '1m': 'Past month',
  '3m': 'Past 3 months',
  '2y': 'Past 2 years',
  '3y': 'Past 3 years',
  '5y': 'Past 5 years',
  all: 'All recorded sales',
  all_retail: 'All-time retail',
  all_wholesale: 'All-time wholesale',
};
export const number = (value) => new Intl.NumberFormat('en-US').format(value);
export const dollars = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
export function normalize(value) {
  return (
    '.' +
    String(value || '')
      .trim()
      .toLowerCase()
      .replace(/^\.+/, '')
  );
}
export function selection(query, records, defaults) {
  const params = new URLSearchParams(query);
  const byName = new Map(records.map((r) => [r.extension, r]));
  const period = Object.hasOwn(windows, params.get('period'))
    ? params.get('period')
    : defaults.period;
  const values = ['tld', 'compare', 'also'].map((k, i) =>
    normalize(params.has(k) ? params.get(k) : defaults.defaults[i]),
  );
  const selected = [...new Set(values)]
    .map((v) => byName.get(v))
    .filter(Boolean);
  return { period, values, selected };
}

export const measures = {
  sale_count: 'Sales',
  price_sum: 'Total USD',
  price_avg: 'Average USD',
  price_max: 'Highest USD',
};

export function chartRows(records, period, metric) {
  const rows = records.map(({ extension, slug, periods }) => {
    const stats = periods[period];
    const count = stats.sale_count;
    const value = !count && ['price_avg', 'price_max'].includes(metric) ? null : stats[metric];
    return { extension, slug, count, value };
  });
  const max = Math.max(0, ...rows.map(r => r.value ?? 0));
  return rows.map(r => ({ ...r, width: max && r.value ? 100 * r.value / max : 0 }));
}

// Use the reported total. Multiplying a rounded average by n loses precision.
export function withoutHighest({sale_count:n, price_sum:total, price_max:high}) {
  if (!Number.isSafeInteger(n) || n<1 || !Number.isFinite(total) || !Number.isFinite(high) ||
      total<=0 || high<0 || high>total || high*n+0.01<total) return null;
  return {n, high, total, average:total/n, share:high/total,
          rest:n===1 ? null : (total-high)/(n-1)};
}

export function comparisonLeaders(rows) {
  const eligible=rows.filter(r=>r.impact && r.impact.rest!==null);
  if (eligible.length<2) return '';
  function leader(field) {
    const cents=eligible.map(r=>Math.round(r.impact[field]*100));
    const best=Math.max(...cents);
    return eligible.filter((r,i)=>cents[i]===best).map(r=>r.extension).join(' and ');
  }
  const first=leader('average'),last=leader('rest');
  return 'Highest average with all sales · '+first+'. Without one top sale each · '+last+
    '. Only extensions with two or more usable sales are ranked.';
}
