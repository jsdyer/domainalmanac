import test from 'node:test';
import assert from 'node:assert/strict';
import { estimate } from '../web/registrar-fees/model.mjs';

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
