import {lookupKeyword} from './domainsales/keywords.mjs';
import {dollars,number} from './model.mjs';
import {wordRows,wordTitle} from './pairs.mjs?v=position';

const get = id => document.getElementById(id);
const {pairs,groups,edition} = JSON.parse(get('word-data').textContent);
const chart = get('word-chart'), place = get('place'), pair = get('pair');
const link = get('word-link'), trim = get('trim'), other = get('other-words');
const form = get('word-form'), fields = [get('one'),get('two')];
const preview = get('alternative'), reverse = get('reverse-position'), title = get('word-title');
let current = pairs[0], revision = 0, lastResult;

function sales(row) {
  if (row.missing) return 'No matching record';
  if (!row.count) return 'No sales left';
  return number(row.count) + (row.count === 1 ? ' sale' : ' sales');
}

function alternative(row) {
  const box = document.createElement('div');
  const label = document.createElement('span');
  label.textContent = row.label;
  const value = document.createElement('strong');
  value.textContent = row.value == null ? '—' : dollars(row.value);
  const count = document.createElement('small');
  count.textContent = sales(row);
  box.append(label,value,count);
  return box;
}

function point(row) {
  const box = document.createElement('div');
  box.className = 'word-row';
  const label = document.createElement(row.missing ? 'span' : 'a');
  label.textContent = row.label;
  if (!row.missing) {
    const params = new URLSearchParams({keyword:row.word.toLowerCase(),position:place.value});
    label.href = './domainsales/?' + params + '#retail';
    label.title = 'Inspect the saved totals for ' + row.word;
  }
  const value = document.createElement('strong');
  value.textContent = row.value == null ? '—' : dollars(row.value);
  const track = document.createElement('i');
  track.setAttribute('aria-hidden','true');
  track.style.setProperty('--part',row.width + '%');
  const count = document.createElement('small');
  count.textContent = sales(row) + (row.missing ? '' : (trim.checked ? ' · Removed ' : ' · Top ') + dollars(row.high));
  box.append(label,value,track,count);
  return box;
}

function message(text) {
  title.textContent = 'Compare domain sales';
  chart.textContent = text;
  link.hidden = preview.hidden = true;
}

async function draw(words) {
  current = words;
  const ticket = ++revision;
  const [first,second] = words;
  const keys = words.map(w => w.toLowerCase());
  if (keys[0] === keys[1]) {
    message('Choose two different words.');
    return;
  }
  const index = pairs.findIndex(p => p.every((w,i) => w.toLowerCase() === keys[i]));
  let custom = pair.querySelector('[value="custom"]');
  if (index === -1 && !custom) pair.add(new Option('Your words','custom'));
  if (index >= 0) custom?.remove();
  pair.value = index < 0 ? 'custom' : String(index);
  fields.forEach((field,i) => field.value = words[i]);
  try {
    // Both positions use the same records. Keep focus on the button when swapping.
    if (lastResult?.words !== words) {
      const results = keys.map(k => Object.hasOwn(groups,k) ? groups[k] : lookupKeyword(edition,k));
      if (results.some(v => v instanceof Promise)) message('Checking the saved edition…');
      const records = await Promise.all(results);
      if (ticket !== revision) return;
      lastResult = {words,records};
    }
    const {records} = lastResult;
    const rows = wordRows(words,records,place.value,trim.checked);
    title.textContent = wordTitle(rows,place.value);
    chart.replaceChildren(...rows.map(point));
    const otherPlace = place.value === 'start' ? 'end' : 'start';
    const alternatives = wordRows(words,records,otherPlace,trim.checked);
    get('alt-title').textContent = wordTitle(alternatives,otherPlace);
    get('alt-prices').replaceChildren(...alternatives.map(alternative));
    reverse.value = otherPlace;
    reverse.textContent = otherPlace === 'end' ? 'Show endings' : 'Show starts';
    reverse.hidden = preview.hidden = false;
    const params = new URLSearchParams({first,second,place:place.value});
    if (trim.checked) params.set('trim','1');
    link.href = '?' + params + '#word-prices';
    link.hidden = false;
  } catch {
    if (ticket === revision) message('Saved figures unavailable. Choose another pair or try again.');
  }
}
function restore() {
  const q = new URLSearchParams(location.search);
  const words = ['first','second'].map(key => q.get(key)?.trim());
  place.value = q.get('place');
  if (!place.value) place.value = 'start';
  trim.checked = q.get('trim') === '1';
  draw(words.every(w => w && w.length <= 100) ? words : pairs[0]);
}
function showForm(open) {
  form.hidden = !open;
  other.setAttribute('aria-expanded',String(open));
  if (open) fields[0].select();
}
reverse.onclick = () => {
  place.value = reverse.value;
  draw(current);
};
other.onclick = () => showForm(form.hidden);
form.onsubmit = e => {
  e.preventDefault();
  const words = fields.map(field => field.value.trim());
  if (!words.every(Boolean) || words[0].toLowerCase() === words[1].toLowerCase()) {
    fields[1].setCustomValidity('Enter two different words.');
    form.reportValidity();
    return;
  }
  draw(words);
};
form.oninput = () => fields[1].setCustomValidity('');
pair.onchange = () => {
  showForm(false);
  draw(pairs[pair.value] || current);
};
place.onchange = trim.onchange = () => draw(current);
get('word-tools').hidden = false;
window.addEventListener('popstate',restore);
restore();
