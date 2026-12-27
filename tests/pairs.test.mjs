import test from 'node:test';
import assert from 'node:assert/strict';
import {wordRows} from '../web/pairs.mjs';

test('use totals for both prices and remove just one tied maximum', () => {
  const words=['A','B'], records=[{start:[3,133.33,150,400]}, {start:[1,321,321,321]}];
  const rows = wordRows(words,records,'start',true);
  assert.deepEqual(rows.map(r=>[r.label,r.count,r.value,r.width]),[['A…',2,125,100],['B…',0,null,0]]);
  assert.equal(wordRows(words, records,'start',false)[0].value,400/3);
});
test('a missing record is never a zero-dollar observation', () => {
  const rows = wordRows(['Maple','Hockey'],[undefined,{start:[1,100,100,100]}],'end',true);
  assert.ok(rows.every(r => r.missing && r.width===0 && r.value===undefined));
  assert.equal(rows[1].label,'…Hockey');
});
