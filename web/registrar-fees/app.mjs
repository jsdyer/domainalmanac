import { estimate } from './model.mjs';
const form = document.querySelector('form');
const id = name => document.getElementById(name);
const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const money = cents => currency.format(cents / 100);
if (new URLSearchParams(location.search).get('extension') === 'net') form.elements.extension.value = 'net';

function render() {
  const invalid = form.querySelector(':invalid');
  id('results').hidden = Boolean(invalid);
  id('jump').textContent = 'See fee breakdown ↓';
  if (invalid) {
    id('summary').textContent = invalid.labels[0].textContent.trim() + ' — ' + invalid.validationMessage;
    return;
  }
  const values = Object.fromEntries(new FormData(form));
  const count = Number(values.count);
  const result = estimate({...values, count, retail:Math.round(Number(values.retail)*100)});
  id('jump').textContent = money(result.subtotal) + ' in fees ↓';
  id('summary').textContent = money(result.subtotal) + ' in selected fees · ' +
    money(result.subtotal/count) + ' per .' + values.extension + ' name' +
    (values.period === 'mar' ? ' · announced scenario' : '');
  for (const key of ['registry','transaction','fixed','sales','remainder']) id(key).textContent = money(result[key]);
  id('unit').textContent = money(result.unit);
  id('difference').textContent = money(result.change) + ' more in registry fees than at October 2026 rates for the same volume.';
  if (!result.change) id('difference').textContent = 'These registry fees match the October 2026 price for this extension.';
  for (const key of ['registry','transaction','fixed']) {
    id(key+'Bar').style.width = (100 * result[key] / result.subtotal) + '%';
  }
}
form.addEventListener('input', render);
form.addEventListener('submit', event => event.preventDefault());
for (const button of form.querySelectorAll('[data-count]')) button.addEventListener('click', () => {
  form.elements.count.value = button.dataset.count;
  render();
});
window.addEventListener('pageshow', render);
render();
