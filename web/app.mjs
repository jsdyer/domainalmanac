import { withoutHighest, comparisonLeaders, windows, number, dollars, normalize, selection, measures, chartRows } from './model.mjs';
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
  function showImpact({selected,period}) {
    const rows=selected.map(r=>({...r,impact:withoutHighest(r.periods[period])}));
    $('outlier').hidden=!rows.length;
    $('outlier-window').textContent=windows[period]+' · NameBio figures checked '+edition.checked_at+' · USD';
    $('leaders').textContent=comparisonLeaders(rows);
    const high=Math.max(0,...rows.map(r=>r.impact?.average||0));
    $('impacts').replaceChildren(...rows.map(row=>{
      const card=cell('article','');
      const title=cell('a',row.extension+' · '+number(row.periods[period].sale_count)+(row.periods[period].sale_count===1?' sale':' sales'));
      title.href='./records/'+row.slug+'/#period-'+period;
      card.append(title);
      if(!row.impact){
        card.append(cell('p',row.periods[period].sale_count?'No reliable comparison from these totals.':'No recorded sales for this period.'));
        return card;
      }
      const {n,average,total,high:top,rest,share}=row.impact;
      for(const [title,price] of [['All sales',average],['Without highest',rest]]){
        if(price===null) continue;
        const label=cell('div',title);
        label.append(cell('b',dollars(price)));
        const bar=cell('div','');bar.className='impact-bar';
        bar.style.setProperty('--fill',100*price/high+'%');
        card.append(label,bar);
      }
      if(rest===null) card.append(cell('p','Only one sale. Removing it leaves no average.'));
      else {
        const portion=share*100;
        card.append(cell('p','A '+dollars(top)+' sale supplied '+(portion<.1?'less than 0.1':portion.toFixed(1))+'% of the total.'));
        const detail=cell('details','');
        detail.append(cell('summary','Check the math'),cell('p','('+dollars(total)+' − '+dollars(top)+') ÷ '+number(n-1)+' = '+dollars(rest)+' per sale.'));
        card.append(detail);
      }
      return card;
    }));
    const q=new URLSearchParams({extensions:rows.map(r=>r.extension).join(','),period});
    $('sales-handoff').href='https://coolcode.ca/domainsales/?'+q+'#extensions';
    const [tld='',compare='',also='']=rows.map(r=>r.extension);
    $('impact-link').href='?'+new URLSearchParams({tld,compare,also,period,measure:'price_avg'})+'#outlier';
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
    showImpact(state);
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
  if (location.hash === '#outlier') $('outlier').scrollIntoView();
  if (location.hash === '#board') $('board').scrollIntoView();
  if (location.hash === '#highlights') $('highlights')?.scrollIntoView();
}
start().catch(() => {
  $('feedback').textContent =
    'The interactive comparison could not load. Open an extension profile below to read all the published figures.';
});
