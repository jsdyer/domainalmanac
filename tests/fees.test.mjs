import test from 'node:test';
import assert from 'node:assert/strict';
import { estimate, compareFees, statementCsv } from '../web/registrar-fees/model.mjs';

const defaults = {period:'nov', extension:'com', count:10000, retail:1500, accreditation:'none'};
const fees = changes => estimate({...defaults,...changes});

test('registry, ICANN and customer totals use integer cents', () => {
  assert.deepEqual(fees({}), {unit:1097,registry:10970000,transaction:200000,fixed:0,
    subtotal:11170000,sales:15000000,remainder:3830000,change:710000});
  assert.equal(fees({count:1000000}).change,71000000);
  assert.equal(fees({period:'oct'}).unit,1026);
});
test('announced .net price is separate and fixed fees apply once', () => {
  assert.equal(fees({extension:'net'}).unit,1091);
  assert.equal(fees({extension:'net',period:'mar'}).unit,1200);
  assert.equal(fees({accreditation:'annual'}).fixed,400000);
  assert.equal(fees({accreditation:'new',count:1}).remainder,-749617);
});
test('arbitrary volumes work and invalid inputs cannot leave plausible totals', () => {
  assert.equal(fees({count:98765,retail:0}).remainder,-98765*1117);
  for (const changes of [{count:0},{count:1.2},{retail:NaN},{period:'latest'},{extension:'ca'}])
    assert.throws(()=>fees(changes),RangeError);
});

test('comparing extensions holds volume and fixed fee constant at every rate date', () => {
  for (const [period, delta] of [['oct',65],['nov',-6],['mar',103]]) {
    const choice = {...defaults, period, accreditation:'new', count:217};
    const comparison = compareFees(choice);
    assert.equal(comparison.otherExtension,'net');
    assert.equal(comparison.difference,delta * 217);
    assert.equal(comparison.other.fixed,750000);
    assert.equal(comparison.current.sales, comparison.other.sales);
    assert.equal(compareFees({...choice,extension:'net'}).difference,-delta * 217);
  }
});

test('statement describes the selected rate, negative balance and unchanged assumptions', () => {
  const csv = statementCsv({...defaults,period:'mar',extension:'net',count:12,retail:1000,accreditation:'new'});
  assert.match(csv,/March 2027 \(announced scenario\)/);
  assert.ok(csv.includes('"Selected fees","7646.40"'));
  assert.ok(csv.includes('"After selected fees","-7526.40"'));
  assert.ok(csv.includes('"Difference for .com","-12.36"'));
  assert.ok(csv.includes('FY27 assumption of USD 0.20 per name'));
  assert.throws(()=>statementCsv({...defaults,extension:'=fake'}),RangeError);
});

test('fractional fixed fees round per name once while preserving the exact total', () => {
  const csv = statementCsv({...defaults, count:1280, accreditation:'annual'});
  assert.ok(csv.includes('"Selected fees","18297.60"'));
  assert.ok(csv.includes('"Selected fees per name","14.30"'));
});
