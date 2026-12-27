import test from 'node:test';
import assert from 'node:assert/strict';
import {wordRows,wordTitle} from '../web/pairs.mjs';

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

test('word position can change the lead and ties use the displayed cents', () => {
  const words = ['One','Two'];
  const records = [
    {start:[2,300,400,600],end:[1,100,100,100]},
    {start:[2,200,300,400],end:[2,400,500,800]},
  ];
  assert.equal(wordTitle(wordRows(words,records,'start',false),'start'),'One leads at the start');
  assert.equal(wordTitle(wordRows(words,records,'end',false),'end'),'Two leads at the end');
  assert.equal(wordTitle(wordRows(words,records,'end',true),'end'),'Words at the end');
  assert.equal(wordTitle(wordRows(words,records,'middle',false),'middle'),'Words in the middle');
  assert.equal(wordTitle([{value:100.003},{value:100.004}],'start'),'Same average at the start');
});
