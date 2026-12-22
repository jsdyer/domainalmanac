import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonParams,examples,leaderboard,comparisonCsv,directoryURL} from '../web/snapshot.mjs';
import {selection} from '../web/model.mjs';

const records=[['.ca',3,28,40],['.co.uk',1,99,99],['.café',3,28,37],['.io',0,0,0]].map(([extension,sale_count,price_avg,price_max],i)=>({
  extension,slug:'tld-'+i,periods:{'1y':{sale_count,price_avg,price_max,price_sum:sale_count*price_avg}}
}));
const presets={defaults:['.ca','.co.uk','.io'],period:'1y',examples:[['.ca','.café'],['.ca','.ca'],['.absent']]};
test('extended presets support IDNs and skip missing and duplicate combinations',()=>{
  const groups=examples(presets,records);
  assert.deepEqual(groups,[presets.defaults,['.ca','.café']]);
  const params=comparisonParams(groups[1],'1y','price_avg');
  assert.equal(params.get('also'),'');
  assert.deepEqual(selection(params,records,presets).selected.map(r=>r.extension),groups[1]);
  assert.deepEqual(new URL(directoryURL(groups[1],'1y','price_avg',10),'https://example.org/').searchParams.getAll('pick'),['ca','café']);
});
test('rankings keep ties and exclude empty or below-threshold samples',()=>{
  assert.deepEqual(leaderboard(records,'1y','price_avg').map(r=>r.rank),[1,2,2]);
  assert.deepEqual(leaderboard(records,'1y','price_avg',2).map(r=>r.rank),[1,1]);
  assert.equal(leaderboard(records,'1y','price_avg',4).length,0);
});
test('comparison export distinguishes a single sale, zero sales and the reduced mean',()=>{
  const csv=comparisonCsv({selected:records,period:'1y'},'2026-12-01');
  assert.ok(csv.includes('"3","84","28","40","22.00"'));
  assert.ok(csv.includes('"1","99","99","99",""'));
  assert.ok(csv.includes('"0","0","","",""'));
});
