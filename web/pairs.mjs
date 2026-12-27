import {withoutHighest} from './model.mjs';

export function wordRows(words, records, place, trim) {
  const labels = {start:['','…'],end:['…',''],exact:['',''],middle:['…','…']};
  const [before,after] = labels[place];
  const rows = words.map((word,i) => {
    const label = before + word + after;
    const record = records[i]?.[place];
    if (!Array.isArray(record)) return {word,label,missing:true};
    const [sale_count,,price_max,price_sum] = record;
    const impact = withoutHighest({sale_count,price_max,price_sum});
    if (!impact) return {word,label,missing:true};
    return {word,label,high:impact.high,count:impact.n-Number(trim),
            value:trim ? impact.rest : impact.average};
  });
  const max = Math.max(...rows.map(row => row.value || 0));
  return rows.map(row => ({...row,width:row.value ? row.value / max * 100 : 0}));
}
