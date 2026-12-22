import { compareFees, estimate, periodName, statementCsv } from './model.mjs?v=2';
import { volumes } from './settings.mjs';

const id = name => document.getElementById(name);
const form = id('calculator');
const fields = form.elements;
const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const money = cents => currency.format(cents / 100);
const number = n => n.toLocaleString('en-US');
const element = (tag,text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

if (new URLSearchParams(location.search).get('extension') === 'net') {
  fields.extension.querySelector('[value="net"]').defaultSelected = true;
}

function scenario() {
  return {
    extension:fields.extension.value,
    period:fields.period.value,
    count:fields.count.valueAsNumber,
    retail:Math.round(fields.retail.valueAsNumber * 100),
    accreditation:fields.accreditation.value,
  };
}

function render() {
  const invalid = form.querySelector(':invalid');
  const choice = scenario();
  for (const button of id('picks').children) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.count) === choice.count));
  }
  for (const button of document.querySelectorAll('.rates button')) {
    const active = choice.period === button.dataset.period && choice.extension === button.dataset.extension;
    button.setAttribute('aria-pressed', String(active));
  }
  for (const control of [fields.count,fields.retail]) {
    control.setAttribute('aria-invalid', String(!control.validity.valid));
  }
  id('contrast').hidden = id('results').hidden = Boolean(invalid);
  id('input-error').hidden = !invalid;
  id('jump').hidden = Boolean(invalid);
  if (invalid) {
    id('summary').textContent = 'Check the highlighted entry to update the bill.';
    id('input-error').textContent = invalid === fields.count
      ? 'Enter a whole number from 1 to 100,000,000 names.'
      : 'Enter a customer price from $0 to $10,000 with up to two decimal places.';
    return;
  }
  const {extension, period, count} = choice;
  const {current:result, other, otherExtension, difference} = compareFees(choice);
  id('jump').textContent = money(result.subtotal) + ' in fees ↓';
  const total = element('strong',money(result.subtotal));
  const batch = number(count) + ' .' + extension + (count === 1 ? ' name' : ' names');
  total.classList.toggle('large',total.textContent.length > 13);
  id('summary').replaceChildren(element('span',batch + ' · ' + periodName(period)),total,
    element('span','Selected fees · ' + money(Math.round(result.subtotal/count)) + ' per name'));
  for (const key of ['registry','transaction','fixed','sales','remainder']) {
    id(key).textContent = money(result[key]);
  }
  id('remainder').classList.toggle('negative',result.remainder < 0);
  id('unit').textContent = money(result.unit);
  id('batch').textContent = batch + ' · ' + periodName(period);
  id('alternative').textContent = 'Switching to .' + otherExtension + ' would cost ' +
    money(other.subtotal) + ' in selected fees, ' + money(Math.abs(difference)) +
    (difference > 0 ? ' more' : ' less') + ' for the same volume.';
  id('switch').textContent = 'Switch to .' + otherExtension;
  id('difference').textContent = result.change
    ? 'Registry fees for .' + extension + ' are ' + money(result.change) + ' higher than at October 2026 rates.'
    : 'Registry fees for .' + extension + ' match the October 2026 rate.';
  for (const key of ['registry','transaction','fixed']) {
    id(key+'Bar').style.width = (100 * result[key] / result.subtotal) + '%';
  }
}

function selectRate(extension,period) {
  fields.extension.value = extension;
  fields.period.value = period;
  render();
  if (!form.reportValidity()) return;
  id('heading').focus({preventScroll:true});
  id('heading').scrollIntoView({block:'start'});
}
for (const row of document.querySelectorAll('.rates tr[data-period]')) {
  const period = row.dataset.period;
  for (const [index, extension] of ['com','net'].entries()) {
    const unit = estimate({period, extension, count:1, retail:0, accreditation:'none'}).unit;
    const button = element('button',money(unit));
    button.type = 'button';
    button.dataset.period = period;
    button.dataset.extension = extension;
    button.setAttribute('aria-label','Use ' + money(unit) + ' for .' + extension + ' in ' + periodName(period));
    button.addEventListener('click',() => selectRate(extension,period));
    row.cells[index+1].replaceChildren(button);
  }
}
id('switch').addEventListener('click',() => {
  selectRate(fields.extension.value === 'net' ? 'com' : 'net',fields.period.value);
});

for (const count of new Set(volumes)) {
  if (!Number.isInteger(count) || count < Number(fields.count.min) || count > Number(fields.count.max)) continue;
  const label = count % 1000000 === 0 ? number(count/1000000) + ' million' : number(count);
  const button = element('button',label);
  button.type = 'button';
  button.dataset.count = count;
  button.addEventListener('click',() => {
    fields.count.value = count;
    render();
  });
  id('picks').append(button);
}
form.addEventListener('input',render);
form.addEventListener('submit',event => event.preventDefault());
// The reset event fires before the controls regain their original values.
form.addEventListener('reset',() => setTimeout(render,0));
id('download').addEventListener('click',() => {
  if (!form.reportValidity()) return;
  const values = scenario();
  const csv = new Blob(['\uFEFF',statementCsv(values)], {type:'text/csv;charset=utf-8'});
  const link = element('a','');
  link.href = URL.createObjectURL(csv);
  link.download = 'registrar-fees-' + values.extension + '-' + values.period + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),2000);
});
window.addEventListener('pageshow',render);
form.hidden = id('instruction').hidden = false;
render();
