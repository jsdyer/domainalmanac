import {lookupKeyword} from './domainsales/keywords.mjs';
import {placements} from './domainsales/model.mjs?v=3';
import {number, dollars} from './model.mjs';

const form = document.querySelector('#keyword-form');
const status = document.querySelector('#keyword-status');
const results = document.querySelector('#keyword-rows');
const input = form.elements.keyword;
let revision = 0;
let edition;
let selection = new URLSearchParams();

export function updateSelection(extensions, period) {
  selection = new URLSearchParams({extensions:extensions.join(','), period});
  document.querySelector('#sales-handoff').href = './domainsales/?' + selection + '#extensions';
  document.querySelector('#edition-link').href = './domainsales/?' + selection + '&paired=1#extensions';
  for (const a of results.querySelectorAll('a')) {
    a.href = detailURL(a.dataset.term, a.dataset.position);
  }
}

function detailURL(keyword, position) {
  const params = new URLSearchParams(selection);
  params.set('keyword', keyword);
  params.set('position', position);
  return './domainsales/?' + params + '#retail';
}

input.addEventListener('input', () => {
  revision++;
  results.replaceChildren();
  status.textContent = '';
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const term = input.value.trim().toLowerCase();
  const ticket = ++revision;
  results.replaceChildren();
  if (!term) {
    status.textContent = 'Enter a keyword without an extension.';
    return;
  }
  status.textContent = 'Looking up retail sales…';
  try {
    if (!edition) {
      const response = await fetch('./domainsales/data/index.json');
      if (!response.ok) throw Error();
      edition = await response.json();
    }
    const values = await lookupKeyword(edition, term);
    if (ticket !== revision) return;
    if (!values) {
      status.textContent = 'No retail keyword record for “' + term + '” in the saved edition.';
      return;
    }
    status.textContent = '“' + term + '” · ' + edition.retrieved + ' · Select a position to test the effect of the highest sale.';
    for (const [position, label] of Object.entries(placements)) {
      const [count, avg, high] = values[position] ?? [0];
      const row = document.createElement(count ? 'a' : 'div');
      if (count) {
        row.dataset.term = term;
        row.dataset.position = position;
        row.href = detailURL(term, position);
      }
      const title = document.createElement('strong');
      title.textContent = label + (count ? ' ↗' : '');
      row.append(title);
      for (const text of count
        ? [number(count) + (count === 1 ? ' sale' : ' sales'), 'Mean ' + dollars(avg), 'High ' + dollars(high)]
        : ['No reported sales']) {
        const field = document.createElement('span');
        field.textContent = text;
        row.append(field);
      }
      results.append(row);
    }
  } catch {
    if (ticket === revision) status.textContent = 'The saved figures could not load. Retry or browse the keyword profiles.';
  }
});
form.hidden = false;
