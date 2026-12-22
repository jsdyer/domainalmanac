import {comparisonParams} from './snapshot.mjs';
import {dollars, normalize, number, windows} from './model.mjs';

const columns = ['extension', 'sale_count', 'price_sum', 'price_avg', 'price_max'];
const fields = {q:'dir-filter', period:'dir-period', min:'dir-min', average:'dir-price', sort:'dir-sort'};
const $ = id => document.getElementById(id);
const fold = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Filter on the publisher's average, keeping zero-sale rows out of price filters.
export function matching(records, {q, period, min, average, sort}) {
  const term = fold(normalize(q).slice(1));
  return records.filter(({extension, periods}) => {
    const stats = periods[period];
    return fold(extension.slice(1)).includes(term) && stats.sale_count >= Number(min)
      && (!average || (stats.sale_count > 0 && stats.price_avg >= Number(average)));
  }).sort((a,b) => {
    const left = a.periods[period], right = b.periods[period];
    const numeric = sort === 'extension' ? 0 : right[sort] - left[sort];
    return numeric || a.extension.localeCompare(b.extension);
  });
}

export function compareURL(picks, period, sort) {
  const measure = sort === 'extension' ? 'sale_count' : sort;
  return '../?' + comparisonParams([...picks],period,measure) + '#board';
}

function node(tag, text, role) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (role) el.setAttribute('role',role);
  return el;
}

function directory({records, presets, checked_at}) {
  const size = Number.isSafeInteger(presets?.directoryPageSize) && presets.directoryPageSize > 0
    ? presets.directoryPageSize : 24;
  const extensions = new Set(records.map(r=>r.extension));
  const picks = new Set();
  const query = new URLSearchParams(history.state?.directory ?? location.search);
  const period = $('dir-period');
  for (const [key,label] of Object.entries(windows)) period.add(new Option(label,key));
  for (const [key,id] of Object.entries(fields)) {
    const control = $(id);
    if (!query.has(key)) continue;
    control.value = query.get(key);
    if (control.tagName === 'SELECT' && control.selectedIndex < 0) control.selectedIndex = 0;
    if (!control.validity.valid) control.value = '';
  }
  for (const name of query.getAll('pick').map(normalize))
    if (extensions.has(name) && picks.size < 3) picks.add(name);

  let matches, settings, limit;
  const rows = $('dir-rows');
  const more = $('dir-more');
  const filters = () => Object.fromEntries(Object.entries(fields).map(([k,id])=>[k,$(id).value]));

  function share() {
    const params = new URLSearchParams();
    for (const [key,value] of Object.entries(settings)) if(value) params.set(key,value);
    for (const name of picks) params.append('pick',name.slice(1));
    return params.toString();
  }

  function updatePicks() {
    $('dir-link').href = './?' + share();
    const canCompare = picks.size > 1;
    const compare = $('dir-go');
    compare.hidden = !canCompare;
    compare.href = compareURL(picks,settings.period,settings.sort);
    compare.textContent = 'Compare ' + picks.size + ' →';
    $('dir-limit').textContent = ['Pick 2 or 3 extensions to compare.',
      'Pick one more to compare.', '', 'Remove one to add another.'][picks.size];
    $('dir-picks').replaceChildren(...Array.from(picks, name => {
      const remove = node('button',name + ' ×');
      remove.type = 'button';
      remove.setAttribute('aria-label','Remove ' + name);
      remove.onclick = () => {
        picks.delete(name);
        updatePicks();
        ($('dir-picks').querySelector('button') || $('dir-filter')).focus();
      };
      return remove;
    }));
    for (const button of rows.querySelectorAll('button')) {
      const selected = picks.has(button.value);
      button.setAttribute('aria-pressed',String(selected));
      button.disabled = !selected && picks.size >= 3;
      button.textContent = selected ? '✓ Added' : '+ Add';
    }
  }

  rows.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if(!button || button.disabled) return;
    if(picks.has(button.value)) picks.delete(button.value);
    else if(picks.size < 3) picks.add(button.value);
    updatePicks();
  });

  function row({extension,slug,periods}) {
    const {sale_count:n, price_sum:sum, price_avg:avg, price_max:high} = periods[settings.period];
    const item = node('div',null,'row');
    item.className = 'dir-row';
    const name = node('span',null,'rowheader');
    const link = node('a',extension);
    link.href = './' + slug + '/#period-' + settings.period;
    name.append(link);
    item.append(name);
    const values = [number(n), dollars(sum), n ? dollars(avg) : '—', n ? dollars(high) : '—'];
    for (const [i,value] of values.entries()) {
      const cell = node('span',null,'cell');
      const label = node('small',$('dir-head').children[i+1].textContent);
      label.setAttribute('aria-hidden','true');
      cell.append(label,value);
      item.append(cell);
    }
    item.children[columns.indexOf(settings.sort)].className = 'dir-ranked';
    const cell = node('span',null,'cell');
    const add = node('button');
    add.type = 'button';
    add.value = extension;
    add.setAttribute('aria-label','Select ' + extension + ' for comparison');
    cell.append(add);
    item.append(cell);
    return item;
  }

  function append() {
    const end = Math.min(matches.length,limit);
    rows.append(...matches.slice(rows.childElementCount,end).map(row));
    $('dir-total').textContent = number(end) + ' of ' + number(matches.length) + ' matches · '
      + windows[settings.period] + ' · USD';
    more.hidden = end >= matches.length;
    more.textContent = 'Show ' + number(Math.min(size,matches.length-end)) + ' more';
    updatePicks();
  }

  function render() {
    settings = filters();
    rows.replaceChildren();
    limit = size;
    matches = matching(records,settings);
    const invalid = !$('dir-min').validity.valid || !$('dir-price').validity.valid;
    if (invalid) matches = [];
    const index = columns.indexOf(settings.sort);
    for (const [i,head] of Array.from($('dir-head').children).entries())
      head.setAttribute('aria-sort',i===index ? index===0 ? 'ascending':'descending' : 'none');
    append();
    $('dir-empty').hidden = !!matches.length;
    if (invalid) {
      $('dir-empty').textContent = 'Use whole sales counts and prices to the nearest cent, starting at zero.';
      $('dir-link').hidden = true;
    } else {
      $('dir-empty').textContent = 'No matches. Try fewer letters or lower the minimum.';
      $('dir-link').hidden = false;
    }
  }

  for(const id of Object.values(fields))
    $(id).addEventListener($(id).tagName === 'SELECT' ? 'change':'input',render);
  $('dir-reset').onclick = ()=>{
    for(const id of Object.values(fields)) {
      if ($(id).tagName === 'SELECT') $(id).selectedIndex = 0;
      else $(id).value = '';
    }
    render();
    $('dir-filter').focus();
  };
  more.onclick=()=>{
    const first = rows.childElementCount;
    limit += size;
    append();
    rows.children[first]?.querySelector('a').focus();
  };
  // Preserve the working set on Back. Only the explicit view link sends the
  // search terms and filters to CoolCode when followed.
  document.addEventListener('click',event=>{
    const link = event.target.closest('a');
    if (link && link.origin === location.origin && !link.getAttribute('href').startsWith('#'))
      history.replaceState({directory:share(),directoryLimit:limit},'');
  },true);

  render();
  if(history.state?.directoryLimit > size) {
    limit = history.state.directoryLimit;
    append();
  }
  $('directory').hidden = false;
  const groupLink = location.hash.startsWith('#group-') || location.hash === '#alphabet';
  $('alphabet').open = groupLink;
  if (groupLink) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  $('dir-total').title = 'NameBio checked ' + checked_at;
}

if (typeof document !== 'undefined') {
  fetch('../data/market.json')
    .then(res=>{if (!res.ok) throw Error('Missing edition'); return res.json();})
    .then(directory)
    .catch(()=>{ $('dir-error').hidden=false; });
}
