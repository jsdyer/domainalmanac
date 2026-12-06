import { windows, number, dollars, normalize, selection, measures, chartRows } from './model.mjs';
const $ = (id) => document.getElementById(id);
const names = ['tld', 'compare-input', 'also'];
const params = ['tld', 'compare', 'also'];
const cell = (tag, value) => {
  const e = document.createElement(tag);
  e.textContent = value;
  return e;
};
async function start() {
  const response = await fetch('./data/market.json');
  if (!response.ok) throw Error('The comparison could not load.');
  const edition = await response.json();
  const byName = new Map(edition.records.map((r) => [r.extension, r]));
  const list = document.createDocumentFragment();
  for (const r of edition.records)
    list.append(new Option(r.extension, r.extension));
  $('extensions').replaceChildren(list);
  $('period').replaceChildren(
    ...Object.entries(windows).map(([id, label]) => new Option(label, id)),
  );
  let current, metric;
  function drawBoard() {
    const {period, selected} = current;
    $('board').hidden = !selected.length;
    $('board-title').textContent = measures[metric] + ' · ' + windows[period].toLowerCase();
    for (const button of $('metrics').children)
      button.setAttribute('aria-pressed', String(button.value === metric));
    const bars = chartRows(selected, period, metric).map(r => {
      const link = cell('a', '');
      link.href = './records/' + r.slug + '/#period-' + period;
      link.className = 'bar';
      const label = cell('strong', r.extension);
      const count = metric === 'sale_count' ? '' : number(r.count) + (r.count === 1 ? ' sale' : ' sales');
      const amount = r.value === null ? 'No sales' :
        metric === 'sale_count' ? number(r.value) : dollars(r.value);
      const track = cell('span', '');
      track.className = 'track';
      track.setAttribute('aria-hidden', 'true');
      track.style.setProperty('--width', r.width + '%');
      link.append(label, cell('small', count), cell('b', amount), track);
      return link;
    });
    $('bars').replaceChildren(...bars);
  }
  for (const [id, label] of Object.entries(measures)) {
    const button = cell('button', label);
    button.type = 'button';
    button.value = id;
    button.onclick = () => {
      metric = id;
      const url = new URL(location.href);
      url.searchParams.set('measure', metric);
      history.replaceState(null, '', url);
      drawBoard();
    };
    $('metrics').append(button);
  }
  function render(q) {
    const state = selection(q, edition.records, edition.presets);
    current = state;
    const requested = new URLSearchParams(q).get('measure');
    metric = Object.hasOwn(measures, requested) ? requested : 'sale_count';
    drawBoard();
    names.forEach((id, i) => {
      $(id).value = state.values[i] === '.' ? '' : state.values[i];
    });
    $('period').value = state.period;
    const unknown = state.values.filter((v) => v !== '.' && !byName.has(v));
    $('feedback').textContent = unknown.length
      ? 'No published extension profile for ' +
        [...new Set(unknown)].join(', ') +
        '. Choose a listed extension.'
      : '';
    $('table-context').textContent =
      windows[state.period] + ' · reported aftermarket transactions';
    const highest = Math.max(
      0,
      ...state.selected.map((r) => r.periods[state.period].sale_count),
    );
    const rows = state.selected.map((r) => {
      const stats = r.periods[state.period],
        tr = document.createElement('tr');
      const label = cell('th', '');
      label.scope = 'row';
      const link = cell('a', r.extension);
      link.href = './records/' + r.slug + '/';
      label.append(link);
      const sample = cell('td', '');
      const mark = cell('span', number(stats.sale_count));
      mark.className = 'count-value';
      mark.style.setProperty(
        '--share',
        (highest ? (100 * stats.sale_count) / highest : 0) + '%',
      );
      sample.append(mark);
      tr.append(
        label,
        sample,
        cell('td', dollars(stats.price_sum)),
        cell('td', stats.sale_count ? dollars(stats.price_avg) : '—'),
        cell('td', stats.sale_count ? dollars(stats.price_max) : '—'),
      );
      return tr;
    });
    $('results').replaceChildren(...rows);
  }
  $('controls').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new URLSearchParams();
    names.forEach((id, i) => q.set(params[i], normalize($(id).value).slice(1)));
    q.set('period', $('period').value);
    q.set('measure', metric);
    history.pushState(null, '', location.pathname + '?' + q);
    render(q);
  });
  window.addEventListener('popstate', () => render(location.search));
  render(location.search);
  $('controls').hidden = false;
  if (location.hash === '#board') $('board').scrollIntoView();
  if (location.hash === '#highlights') $('highlights')?.scrollIntoView();
}
start().catch(() => {
  $('feedback').textContent =
    'The interactive comparison could not load. Open an extension profile below to read all the published figures.';
});
