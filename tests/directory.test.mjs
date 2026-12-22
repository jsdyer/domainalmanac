import test from 'node:test';
import assert from 'node:assert/strict';
import {matching,compareURL} from '../web/directory.mjs';
import {selection} from '../web/model.mjs';

const records=[
  ['.ca',1,200],['.café.uk',3,250],['.abc',0,0],['.new',5,200],
].map(([extension,n,avg])=>({
  extension,periods:{'1y':{sale_count:n,price_avg:avg,price_sum:n*avg,price_max:avg}},
}));
const search = (options={})=>matching(records,{
  q:'',min:'',average:'',period:'1y',sort:'sale_count',...options,
}).map(r=>r.extension);

test('directory searches compound and international extensions, independently of presets',()=>{
  assert.deepEqual(search({q:' .CAFE'}),['.café.uk']);
  assert.deepEqual(search({q:'uk'}),['.café.uk']);
  assert.deepEqual(search({q:'.ca'}),['.café.uk','.ca']);
  assert.deepEqual(search({q:'.not-present'}),[]);
});

test('directory combines minimums and price ordering without treating missing prices as zero',()=>{
  assert.deepEqual(search({min:'2'}),['.new','.café.uk']);
  assert.deepEqual(search({min:'2',average:'250'}),['.café.uk']);
  assert.deepEqual(search({sort:'price_avg'}),['.café.uk','.ca','.new','.abc']);
  assert.deepEqual(search({sort:'extension'}),['.abc','.ca','.café.uk','.new']);
  assert.deepEqual(search({average:'0'}),['.new','.café.uk','.ca']);
});

test('selected extensions and period reach comparison without applying a default third extension',()=>{
  const url = new URL(compareURL(new Set(['.ca','.café.uk']),'1y','price_max'),'https://coolcode.ca/domainalmanac/records/');
  const found=selection(url.search,records,{defaults:['.abc','.ca','.new'],period:'all'});
  assert.deepEqual(found.selected.map(r=>r.extension),['.ca','.café.uk']);
  assert.equal(url.searchParams.get('measure'),'price_max');
  assert.equal(url.pathname,'/domainalmanac/');
  assert.equal(found.period,'1y');
});
