import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {address,exact,records,filter,calendar,earlyYears,comparison,days,csv,delegationYears,revocation,reportRange} from '../web/model.mjs'
const edition=JSON.parse(readFileSync(new URL('../web/data/2026-12-24.json',import.meta.url)))
const all=records(edition)
const entry=text=>exact(all,text)
test('the selected date type must be available on both sides',()=>{
 assert.deepEqual(comparison(entry('.quebec'),entry('.xyz')),{kind:'delegated',difference:-56})
 assert.deepEqual(comparison(entry('.fido'),entry('.rogers')),{kind:'delegated',difference:0})
 assert.equal(comparison(entry('ca'),entry('com')).kind,'created')
 assert.equal(comparison(entry('web'),entry('merck')).kind,null)
 assert.equal(days(entry('ca').created,'1988-01-12'),243)
})
test('archive labels, local URL parsing, invalid names and internationalized forms',()=>{
 assert.equal(address('https://example.CA/path/?bad=.net'),'ca')
 assert.equal(address('example.org.:443/path'),'org')
 for(const s of ['.','', '198.51.100.1','user@org','b ad','https://[::1]'])assert.equal(address(s),'')
 assert.equal(entry('游戏').key,'xn--unup4y')
 assert.equal(entry('例子。游戏').key,'xn--unup4y')
 assert.equal(entry('.xn--unup4y').display,'游戏')
 assert.equal(entry('https://no-visitor-data.invalid'),undefined)
})
test('source coverage and rolling sums, including empty months',()=>{
 assert.equal(new Set(all.map(r=>r.key)).size,1590)
 const m=calendar(all)
 assert.equal(m[0].stamp,'2013-10')
 assert.equal(m.at(-1).stamp,'2022-04')
 assert.equal(m.at(-1).total,1235)
 assert.equal(m.reduce((n,t)=>n+t.retired,0),134)
 assert.equal(m.find(t=>t.stamp==='2014-04').entries.length,58)
 assert.equal(m.find(t=>t.stamp==='2016-07').entries.length,78)
 assert.equal(m.find(t=>t.stamp==='2021-03').entries.length,0)
 assert.equal(all.reduce((n,r)=>n+r.reports.length,0),1639)
 assert.equal(all.filter(v=>v.created).length,338)
 for(const report of all.flatMap(v=>v.reports)){
  assert.match(report[0],/^\d{4}-\d\d-\d\d$/)
  assert.match(report[2],/^\/reports\/(?:tld-transfer|c\.2\.9\.2\.d)\/[a-z0-9-]+$/)
 }
})
test('surviving records by year exclude retired labels even if a date is known',()=>{
 const m=earlyYears(all)
 assert.equal(m.at(-1).total,311)
 const canada=m.find(t=>t.stamp==='1987')
 assert.equal(canada.entries.length,10)
 assert.ok(canada.entries.includes(entry('ca')))
 assert.equal(earlyYears([{...entry('ca'),status:'Retired'}]).length,0)
})
test('the timeline expands for future records and preserves empty periods',()=>{
 const next={...entry('quebec'),key:'newexample',delegated:'2026-01-01'}
 const expanded=calendar([...all,next])
 assert.equal(expanded.at(-1).stamp,'2026-01')
 assert.equal(expanded.at(-1).total,1236)
 assert.equal(expanded.at(-2).entries.length,0)
})
test('filtering and exports preserve the two sources and scope',()=>{
 const titles=filter(all,'','round','Retired','new')
 assert.equal(titles.length,134)
 assert.ok(titles[0].delegated>=titles.at(-1).delegated)
 assert.equal(csv(titles).trim().split('\r\n').length,135)
 assert.equal(filter(all,'coolcode.ca','','','name')[0].key,'ca')
 assert.equal(filter(all,'游戏','idn','Active','name')[0].key,'xn--unup4y')
 assert.ok(filter(all,'','Country Code','Active','early').every(r=>r.kind==='Country Code'))
 assert.equal(filter(all,'','','Active','early')[0].created,'1985-01-01')
})
test('retirement counts use delegation years and the selected edition’s IANA status',()=>{
 const groups=delegationYears(all)
 assert.equal(groups.length,10)
 assert.equal(groups.flatMap(g=>g.entries).length,1235)
 assert.equal(groups.flatMap(g=>g.Retired).length,134)
 assert.deepEqual(groups.slice(0,5).map(g=>[g.year,g.Retired.length,g.entries.length]),[
  ['2013',0,73],['2014',11,406],['2015',44,390],['2016',77,340],['2017',2,12]
 ])
 const group=groups.find(g=>g.year==='2016')
 assert.equal(group.percent.toFixed(1),'22.6')
 assert.equal(group.Active.length,263)
 assert.ok(group.Retired.includes(entry('.shaw')))
 assert.ok(group.Active.includes(entry('.fido'))&&group.Active.includes(entry('.rogers')))
 for(const g of groups){
  assert.equal(g.Active.length+g.Retired.length,g.entries.length)
  const matches=filter(all,'','round','Retired','name',g.year)
  assert.deepEqual(new Set(matches),new Set(g.Retired))
 }
 assert.equal(filter(all,'大众汽车','idn','Retired','name','2016')[0].key,'xn--3oq18vl8pn36a')
 assert.equal(filter(all,'shaw','','Retired','name','2024').length,0)
})
test('the interval runs from ICANN delegation to the single IANA revocation report',()=>{
 const shaw=entry('.shaw')
 assert.equal(shaw.delegated,'2016-03-22')
 assert.deepEqual(revocation(shaw),{date:'2024-07-09',path:'/reports/tld-transfer/20240709-shaw',interval:3031})
 const intervals=all.map(revocation).filter(Boolean)
 assert.equal(intervals.length,134)
 assert.equal(Math.min(...intervals.map(r=>r.interval)),293)
 assert.equal(revocation(entry('.orientexpress')).interval,293)
 assert.equal(revocation({...shaw,status:'Active'}),null)
 assert.equal(revocation({...shaw,delegated:null}),null)
 assert.equal(revocation({...shaw,delegated:'2024-07-10'}),null)
 assert.equal(revocation({...shaw,reports:[...shaw.reports,shaw.reports[1]]}),null)
 assert.equal(revocation({...shaw,reports:[['2024-07-09','Transfer','/test']]}),null)
})
test('an added year with a retired label but no report counts without inventing a day count',()=>{
 const added={...entry('.shaw'),key:'extra',delegated:'2028-01-13',reports:[]}
 const group=delegationYears([added,...all]).at(-1)
 assert.deepEqual([group.year,group.percent,group.Active.length],['2028',100,0])
 assert.equal(revocation(added),null)
 assert.match(csv([added],'2028-01-15'),/"2028-01-15","","","https:\/\/www\.iana\.org\/domains\/root\/db\/extra"/)
})
test('shortest and longest gaps are data-driven and require distinct matched intervals',()=>{
 const {count,shortest,longest}=reportRange(all)
 assert.equal(count,134)
 assert.deepEqual([shortest.item.key,shortest.report.interval],['orientexpress',293])
 assert.deepEqual([longest.item.key,longest.report.interval],['goo',3993])
 assert.equal(reportRange([entry('.ca')]),null)
 assert.equal(reportRange([entry('.shaw'),entry('.rogers')]),null)
 const added={...entry('.shaw'),key:'added',delegated:'2024-07-08'}
 assert.equal(reportRange([...all,added]).shortest.report.interval,1)
})
