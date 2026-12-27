import {dollars, normalize, measures, windows, withoutHighest} from './model.mjs';

export function comparisonParams(extensions,period,measure){
  const [tld='',compare='',also='']=extensions.map(item=>normalize(item).slice(1));
  return new URLSearchParams({tld,compare,also,period,measure});
}

export function examples(presets, records) {
  const available=new Set(records.map(r=>r.extension));
  return [presets.defaults,...(presets.examples||[])].filter(group=>
    group.length>0 && group.length<=3 && new Set(group).size===group.length &&
    group.every(extension=>available.has(extension)));
}

// Competition ranks include ties, and exclude empty samples. For price
// averages the directory can apply a minimum to reduce single-sale effects.
export function leaderboard(records,period,metric,min=1) {
  const rows=records.filter(r=>r.periods[period].sale_count>=min)
    .map(r=>({...r,value:r.periods[period][metric],count:r.periods[period].sale_count}))
    .sort((a,b)=>b.value-a.value || a.extension.localeCompare(b.extension,'en'));
  let rank=0;
  rows.forEach((row,i)=>{
    if(!i || row.value!==rows[i-1].value)rank=i+1;
    row.rank=rank;
  });
  return rows;
}

// Use the same full-precision totals as the detailed panel and round for display only.
export function topSalePreview(stats) {
  const impact = withoutHighest(stats);
  if (!impact) return {amount: null, note: stats.sale_count ? 'Unavailable' : 'No sales'};
  if (impact.rest === null) return {amount: null, note: 'No sales left'};
  const {average, rest} = impact;
  const amount = dollars(rest);
  const drop = 100 * (1 - rest / average);
  if (dollars(average) === amount) return {amount, note: 'Same to the cent'};
  const percent = drop < 0.1 ? '<0.1' : drop.toFixed(1);
  return {amount, note: percent + '% lower'};
}

export function comparisonCsv(state,checked){
  const header=['Extension','Window','NameBio checked','Sales','Total USD','Average USD','Highest USD','Mean after removing one top sale USD','Profile'];
  const fields=state.selected.map(r=>{
    const stat=r.periods[state.period];
    const rest=withoutHighest(stat)?.rest;
    return [r.extension,windows[state.period],checked,stat.sale_count,stat.price_sum,
      stat.sale_count?stat.price_avg:'',stat.sale_count?stat.price_max:'',rest==null?'':rest.toFixed(2),
      'https://coolcode.ca/domainalmanac/records/'+r.slug+'/'];
  });
  const quote=x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"';
  return [header,...fields].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
}

export function directoryURL(extensions,period,measure,min){
  const p=new URLSearchParams({period});
  if(Object.hasOwn(measures,measure))p.set('sort',measure);
  if(min>0)p.set('min',String(min));
  for(const item of extensions)p.append('pick',item.slice(1));
  return './records/?'+p;
}
