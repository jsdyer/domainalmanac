import {lookupKeyword} from './domainsales/keywords.mjs';
import {dollars,number} from './model.mjs';
import {wordRows} from './pairs.mjs';

const get = id => document.getElementById(id);
const {pairs,groups,edition} = JSON.parse(get('word-data').textContent);
const chart = get('word-chart'), place = get('place'), pair = get('pair');
const link = get('word-link'), trim = get('trim'), other = get('other-words');
const form = get('word-form'), fields = [get('one'),get('two')];
let current = pairs[0], revision = 0;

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
  count.textContent = row.missing ? 'No matching record' :
    (row.count ? number(row.count) + (row.count === 1 ? ' sale' : ' sales') : 'No sales left') +
    (trim.checked ? ' · Removed ' : ' · Top ') + dollars(row.high);
  box.append(label,value,track,count);
  return box;
}

async function draw(words) {
  current = words;
  const position = {start:"starting with",end:"ending with",exact:"matching",middle:"containing"}[place.value];
  get("word-title").textContent = "What did domains " + position + " these words" + (place.value === "middle" ? " in the middle" : "") + " sell for?";
  const ticket = ++revision;
  link.hidden = true;
  const [first,second] = words;
  const keys = words.map(w => w.toLowerCase());
  if (keys[0] === keys[1]) {
    chart.textContent = 'Choose two different words.';
    return;
  }
  const index = pairs.findIndex(p => p.every((w,i) => w.toLowerCase() === keys[i]));
  let custom = pair.querySelector('[value="custom"]');
  if (index === -1 && !custom) pair.add(new Option('Your words','custom'));
  if (index >= 0) custom?.remove();
  pair.value = index < 0 ? 'custom' : String(index);
  fields.forEach((field,i) => field.value = words[i]);
  try {
    const results = keys.map(k => Object.hasOwn(groups,k) ? groups[k] : lookupKeyword(edition,k));
    if (results.some(v => v instanceof Promise)) chart.textContent = 'Checking the saved edition…';
    const records = await Promise.all(results);
    if (ticket !== revision) return;
    const rows = wordRows(words,records,place.value,trim.checked);
    chart.replaceChildren(...rows.map(point));
    const params = new URLSearchParams({first,second,place:place.value});
    if (trim.checked) params.set('trim','1');
    link.href = '?' + params + '#word-prices';
    link.hidden = false;
  } catch {
    if (ticket === revision) chart.textContent = 'Saved figures unavailable. Choose another pair or try again.';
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
