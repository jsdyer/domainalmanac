import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, selection, chartRows } from '../web/model.mjs';
const data = ['.ca', '.games', '.lol', '.art'].map((extension) => ({
  extension,
}));
const defaults = { defaults: ['.ca', '.games', '.lol'], period: '1y' };
test('defaults and shared comparisons accept every captured extension', () => {
  assert.deepEqual(
    selection('', data, defaults).selected.map((r) => r.extension),
    defaults.defaults,
  );
  const custom = selection(
    '?tld=ART&compare=ca&also=&period=all_retail',
    data,
    defaults,
  );
  assert.deepEqual(
    custom.selected.map((r) => r.extension),
    ['.art', '.ca'],
  );
  assert.equal(custom.period, 'all_retail');
});
test('unknown extensions are not zero sales, duplicates are removed, windows validated', () => {
  const s = selection(
    'tld=ca&compare=.CA&also=unreported&period=anything',
    data,
    defaults,
  );
  assert.equal(s.period, '1y');
  assert.deepEqual(
    s.selected.map((r) => r.extension),
    ['.ca'],
  );
  assert.equal(s.values[2], '.unreported');
  assert.equal(normalize(' .GAMES '), '.games');
});

test('the price chart scales comparable values and keeps empty prices distinct from zero', () => {
  const records = [[2, 60], [4, 240], [0, 0]].map(([sale_count, price_avg]) => ({
    periods: { '1y': { sale_count, price_avg } },
  }));
  const prices = chartRows(records, '1y', 'price_avg');
  assert.deepEqual(prices.map(r => r.width), [25, 100, 0]);
  assert.equal(prices[2].value, null);
  assert.equal(chartRows(records.slice(2), '1y', 'sale_count')[0].value, 0);
  assert.equal(chartRows(records.slice(2), '1y', 'price_avg')[0].width, 0);
});

import {withoutHighest,comparisonLeaders} from '../web/model.mjs';
test('one high removed from totals, excluding unsupported and single-sale ranks',()=>{
  const stats=(sale_count,price_sum,price_max)=>withoutHighest({sale_count,price_sum,price_max});
  assert.equal(stats(3,205,100).rest,52.5);
  assert.equal(stats(1,50,50).rest,null);
  assert.equal(stats(0,0,0),null);
  assert.equal(stats(2,5,21),null);
  assert.equal(stats(2,25,10),null);
  const rows=[{extension:'.a',impact:stats(2,500,490)},{extension:'.b',impact:stats(2,400,200)},{extension:'.c',impact:stats(1,5000,5000)}];
  assert.match(comparisonLeaders(rows),/all sales · .a.*each · .b/);
  assert.equal(comparisonLeaders(rows.slice(1)),'');
});
