import {updateSelection} from './retail.mjs';
import {comparisonParams, examples, leaderboard, comparisonCsv, directoryURL, topSalePreview} from './snapshot.mjs?v=top-sale';
import { withoutHighest, comparisonLeaders, windows, number, dollars, normalize, selection, measures, chartRows } from './model.mjs';
const $ = (id) => document.getElementById(id);
const names = ['tld', 'compare-input', 'also'];

const cell = (tag, value) => {
  const e = document.createElement(tag);
  e.textContent = value;
  return e;
};
// Move the catalogue revision to the source notes, away from the file date.
window.addEventListener('load',()=>{
  const note=document.querySelector('.intro cc-notice');
  if(note)$('sources').append(note);
});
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
  const {presets,records}=edition;
  const timeline=$('timeline-link');
  const shared=new Set(timeline.dataset.ext.split(' '));
  const exampleRows=examples(presets,records);
  exampleRows.forEach((group,i)=>{
    const b=cell('button',i===0?'Default':group.join('  '));
    b.type='button';
    b.title='Compare '+group.join(', ');
    b.onclick=()=>{apply(group,i===0?presets.period:current.period,i===0?'sale_count':metric);revealBoard();};
    $('examples').append(b);
  });
  function apply(values,period,measure){
    const query=comparisonParams(values,period,measure);
    if(query.toString()!==location.search.slice(1))history.pushState(null,'',location.pathname+'?'+query);
    render(query);
  }
  function revealBoard(){
    if(matchMedia('(max-width:820px)').matches && !$('feedback').textContent && current.selected.length)
      $('board').scrollIntoView();
  }
  function listLeaders(period) {
    const min=metric==='price_avg'?presets.averageMinimum||10:1;
    const ranked=leaderboard(records,period,metric,min);
    $('ranking').hidden=false;
    $('all-ranked').href=directoryURL([],period,metric,min);
    $('rank-scope').textContent=measures[metric]+' · '+windows[period].toLowerCase();
    const list=$('ranked');list.replaceChildren();
    for (const r of ranked.slice(0,presets.leaderRows||5)){
      const item=cell('li',''),link=cell('a','');
      link.href='./records/'+r.slug+'/#period-'+period;
      link.append(cell('span',String(r.rank).padStart(2,'0')),cell('strong',r.extension),cell('b',metric==='sale_count'?number(r.value):dollars(r.value)));
      item.append(link);
      list.append(item);
    }
    $('basis').textContent=number(ranked.length)+' extensions with '+(min===1?'reported sales':'at least '+min+' sales')+'. '+(metric==='price_avg'?'Minimum applies to this list only.':'Ties share a rank.');
  }
  function updateActions() {
    const extensions=current.selected.map(r=>r.extension);
    const link=new URL(location.pathname,location.origin);
    link.search=comparisonParams(extensions,current.period,metric);
    link.hash='board';
    $('permalink').href=link;
    $('permalink').hidden=true;
    $('copy').textContent='Copy link';
    $('directory-pick').href=directoryURL(extensions,current.period,metric,0);
    $('export').hidden=!extensions.length;
    const [left,right]=extensions.map(ext=>ext.slice(1)).filter(key=>shared.has(key));
    timeline.hidden=!right;
    if(right){
      timeline.href='./tldtimeline/#'+new URLSearchParams({left,right});
      timeline.textContent='Registry history of .'+left+' and .'+right+' →';
    }
    for (const [i,button] of [...$('examples').children].entries()){
      button.setAttribute('aria-pressed',String(extensions.join(',')===exampleRows[i].join(',')));
    }
  }
  $('copy').onclick=async()=>{
    const url=$('permalink').href;
    try{
      await navigator.clipboard.writeText(url);
      if(url===$('permalink').href)$('copy').textContent='Link copied ✓';
    }catch{
      $('permalink').hidden=false;
      $('permalink').focus();
    }
  };
  $('export').onclick=()=>{
    const file=new Blob(['\uFEFF',comparisonCsv(current,edition.checked_at)],{type:'text/csv;charset=utf-8'});
    const a=cell('a','');a.download='domain-sales-'+current.period+'-'+edition.checked_at+'.csv';
    a.href=URL.createObjectURL(file);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  function drawBoard() {
    const {period, selected} = current;
    updateActions();
    listLeaders(period);
    $('board').hidden = !selected.length;
    $('figures').hidden = !selected.length;
    $('board-title').textContent = measures[metric] + ' · ' + windows[period].toLowerCase();
    for (const button of $('metrics').children)
      button.setAttribute('aria-pressed', String(button.value === metric));
    const bars = chartRows(selected, period, metric).map(r => {
      const link = cell('a', '');
      link.href = './records/' + r.slug + '/#period-' + period;
      link.className = 'bar';
      const label = cell('strong', r.extension);
      const count = metric === 'sale_count' || r.value === null ? '' : number(r.count) + (r.count === 1 ? ' sale' : ' sales');
      const amount = r.value === null ? 'No sales' :
        metric === 'sale_count' ? number(r.value) : dollars(r.value);
      const track = cell('span', '');
      track.className = 'track';
      track.setAttribute('aria-hidden', 'true');
      track.style.setProperty('--width', r.width + '%');
      link.append(label, cell('small', count), cell('b', amount), track);
      const description = [r.extension, count, amount, measures[metric], windows[period]];
      if (metric === 'price_avg' && r.count) {
        const {amount: adjusted, note} = topSalePreview(byName.get(r.extension).periods[period]);
        const preview = cell('span', 'Without top sale');
        preview.className = 'top-sale';
        const summary = adjusted === null ? note : adjusted + ' · ' + note;
        preview.append(cell('span', summary));
        link.append(preview);
        description.push('Without top sale', summary);
      }
      link.setAttribute('aria-label',description.filter(Boolean).join(' · ')+'. See extension record');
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
    updateSelection(rows.map(r=>r.extension), period);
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
    const requestedNames=state.values.filter(x=>x!=='.');
    if(new Set(requestedNames).size<requestedNames.length)
      $('feedback').append(' Repeated extensions appear once.');
    if(!requestedNames.length)$('feedback').textContent='Enter an extension or choose an example.';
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
        cell('td', topSalePreview(stats).amount ?? '—'),
        cell('td', stats.sale_count ? dollars(stats.price_max) : '—'),
      );
      return tr;
    });
    $('results').replaceChildren(...rows);
    showImpact(state);
  }
  $('controls').addEventListener('submit', (e) => {
    e.preventDefault();
    apply(names.map(id=>$(id).value),$('period').value,metric);
    revealBoard();
  });
  $('period').onchange=()=>{
    if(names.every((id,i)=>normalize($(id).value)===current.values[i]))
      apply(current.values,$('period').value,metric);
  };
  for(const id of names)$(id).addEventListener('focus',()=>$(id).select());
  window.addEventListener('popstate', () => render(location.search));
  render(location.search);
  $('controls').hidden = false;
  const target=location.hash.slice(1);
  if(['compare','board','retail','figures','ranking','outlier','highlights','sources'].includes(target))
    $(target)?.scrollIntoView();
}
start().catch((error) => {
  console.error(error);
  $('feedback').textContent =
    'The interactive comparison could not load. Open an extension profile below to read all the published figures.';
});
