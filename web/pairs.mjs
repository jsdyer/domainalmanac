import {dollars,withoutHighest} from './model.mjs';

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

// Compare the displayed averages, including ties at cent precision.
export function wordTitle(rows, place) {
  const location = {start:'at the start',end:'at the end',exact:'as the whole name',middle:'in the middle'}[place];
  if (rows.some(row => row.value == null)) return 'Words ' + location;
  const [a,b] = rows.map(row => row.value);
  if (dollars(a) === dollars(b)) return 'Same average ' + location;
  return rows[a > b ? 0 : 1].word + ' leads ' + location;
}
