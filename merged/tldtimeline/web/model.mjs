export const monthName=(value,wide=false)=>new Date(value+'-01T00:00:00Z').toLocaleDateString('en-CA',{month:wide?'long':'short',year:'numeric',timeZone:'UTC'})
export const pretty=value=>new Date(value+'T00:00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
export const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
export const format=n=>n.toLocaleString('en-CA')

// Retain both labels so that an internationalized name and its DNS spelling are searchable.
export function records(data){
 return data.rows.map(([key,display,kind,status,script,created,delegated,reports])=>({
  key,display,kind,status,script,created,delegated,reports,idn:key.startsWith('xn--'),
  search:[key,display,script,kind].join(' ').toLowerCase()
 }))
}
export function address(input){
 let s=input.trim().toLowerCase().normalize('NFC').replace(/[。．｡]/g,'.')
 if(!s||s.length>2048||/\s/.test(s))return ''
 s=s.replace(/^https?:\/\//,'').split(/[/?#]/)[0].replace(/:\d+$/,'').replace(/\.$/,'')
 if(!s||/[@%:\\]/.test(s))return ''
 const key=s.split('.').at(-1)
 if(!key||/^\d+$/.test(key))return ''
 try{return new URL('https://tld.'+key).hostname.split('.').at(-1)}catch{return ''}
}
export function exact(list,text){
 const key=address(text)
 return list.find(r=>r.key===key)||list.find(r=>r.display===text.trim().toLowerCase().replace(/^\./,''))
}
export function comparison(left,right){
 const kind=left.delegated&&right.delegated?'delegated':left.created&&right.created?'created':null
 if(!kind)return {kind:null}
 const difference=days(left[kind],right[kind])
 return {kind,difference}
}
export function calendar(list){
 const dated=list.filter(v=>v.delegated).sort((a,b)=>a.delegated.localeCompare(b.delegated)||a.key.localeCompare(b.key))
 if(!dated.length)throw Error('No ICANN records')
 const first=dated[0].delegated.slice(0,7),last=dated.at(-1).delegated.slice(0,7)
 const months=[]
 let total=0
 for(let i=0;i<=(+last.slice(0,4)-+first.slice(0,4))*12+(+last.slice(5)-+first.slice(5));i++){
  const stamp=new Date(Date.UTC(+first.slice(0,4),+first.slice(5)-1+i,1)).toISOString().slice(0,7)
  const entries=dated.filter(r=>r.delegated.startsWith(stamp))
  total+=entries.length
  months.push({stamp,entries,total,retired:entries.filter(r=>r.status==='Retired').length,idn:entries.filter(r=>r.idn).length})
 }
 return months
}
export function filter(list,query,kind,status,order,delegatedYear=''){
 const term=query.trim().toLowerCase().normalize('NFC').replace(/^\./,'')
 const key=term.includes('.')?address(term):''
 const found=list.filter(r=>(!term||r.search.includes(term)||r.key===key)&&
  (!delegatedYear||r.delegated?.slice(0,4)===delegatedYear)&&(!status||r.status===status)&&(!kind||r.kind===kind||kind==='idn'&&r.idn||kind==='round'&&r.delegated))
 if(['recent','early','old','new'].includes(order)){
  const field=['old','new'].includes(order)?'delegated':'created'
  found.sort((a,b)=>a[field]&&b[field]?a[field].localeCompare(b[field])*(['recent','new'].includes(order)?-1:1):Number(Boolean(b[field]))-Number(Boolean(a[field])))
 }
 return found
}
export function csv(list,edition=''){
 const row=values=>values.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')
 return [row(['ASCII ending','Display ending','IANA category','IANA status','Script','WHOIS created','ICANN delegated (2012 round)','IANA report links','Edition','Revocation report','Days from delegation to report','IANA record']),
  ...list.map(r=>{
   const report=revocation(r)
   return row([r.key,r.display,r.kind,r.status,r.script,r.created,r.delegated,
    r.reports.map(a=>'https://www.iana.org'+a[2]).join(' '),edition,report?.date,report?.interval,'https://www.iana.org/domains/root/db/'+r.key])
  })].join('\r\n')+'\r\n'
}

// This is a historical view of surviving records, not a reconstruction of the root on that day.
export function earlyYears(list,endYear=2012){
 const dated=list.filter(v=>v.status==='Active'&&v.created&&+v.created.slice(0,4)<=endYear)
  .sort((a,b)=>a.created.localeCompare(b.created)||a.key.localeCompare(b.key))
 if(!dated.length)return []
 const years=[]
 let total=0
 for(let year=+dated[0].created.slice(0,4);year<=endYear;year++){
  const entries=dated.filter(v=>v.created.startsWith(String(year)))
  total+=entries.length
  years.push({stamp:String(year),entries,total,countries:entries.filter(v=>v.kind==='Country Code').length,idn:entries.filter(v=>v.idn).length})
 }
 return years
}

// Group by the original delegation, regardless of when a later notice appeared.
// Only the edition status determines whether an ending counts as retired.
export function delegationYears(list){
 const years=new Map()
 for(const item of list){
  if(!item.delegated)continue
  const year=item.delegated.slice(0,4)
  if(!years.has(year))years.set(year,{year,entries:[],Active:[],Retired:[]})
  const group=years.get(year)
  group.entries.push(item)
  group[item.status].push(item)
 }
 return [...years.values()].sort((a,b)=>a.year.localeCompare(b.year)).map(group=>{
  for(const key of ['Active','Retired'])group[key].sort((a,b)=>a.key.localeCompare(b.key))
  return {...group,percent:100*group.Retired.length/group.entries.length}
 })
}

// A report date can differ from the day of a technical change. Never treat a
// transfer as a retirement or guess which event to use in a repeated history.
export function revocation(item){
 if(!item.delegated||item.status!=='Retired')return null
 const reports=item.reports.filter(r=>r[1]==='Revocation')
 if(reports.length!==1||reports[0][0]<item.delegated)return null
 const [date,,path]=reports[0]
 return {date,path,interval:days(item.delegated,date)}
}

export function reportRange(list){
 const pairs=list.map(item=>({item,report:revocation(item)})).filter(p=>p.report)
 pairs.sort((a,b)=>a.report.interval-b.report.interval||a.item.key.localeCompare(b.item.key))
 if(!pairs.length||pairs[0].report.interval===pairs.at(-1).report.interval)return null
 return {count:pairs.length,shortest:pairs[0],longest:pairs.at(-1)}
}
