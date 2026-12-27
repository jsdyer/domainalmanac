import {comparison,records,exact,monthName,pretty,calendar,earlyYears,filter,csv,format,days,delegationYears,revocation,reportRange} from './model.mjs'
const $=id=>document.getElementById(id)
function el(tag,text,cls){
 const n=document.createElement(tag)
 if(text!==undefined)n.textContent=text
 if(cls)n.className=cls
 return n
}
function anchor(text,href){const a=el('a',text);a.href=href;return a}
function button(text,click){const b=el('button',text);b.onclick=click;return b}
const label=r=>'.'+r.display
const unit=(n,s)=>format(n)+' '+s+(n===1?'':'s')
const bidi=r=>{const b=el('bdi',label(r));b.dir='ltr';return b}
const dateLabel=(kind)=>kind==='delegated'?'ICANN delegation':'WHOIS creation'
const get=async k=>{const answer=await fetch('./data/'+k+'.json');if(!answer.ok)throw Error(k);return answer.json()}
let stopPlayback=()=>{}
let generation=0
function run(data,cfg,params){
 const list=records(data),byKey=new Map(list.map(r=>[r.key,r]))
 const modern=calendar(list),annual=earlyYears(list)
 let months,last,peak,bars,early,period
 const when=(stamp,wide=false)=>stamp.length===4?stamp:monthName(stamp,wide)
 const coverage=list.filter(r=>r.status==='Active').length
 const round=list.filter(r=>r.delegated)
 const source=data.sources
 const sales=$('sales'),market=new Set(sales.dataset.market.split(' '))
 const url=(name)=>source.iana+'/'+name
 const state={
  A:byKey.get(params.get('left'))||byKey.get(data.examples[0][0]),
  B:byKey.get(params.get('right'))||byKey.get(data.examples[0][1]),
  month:0,page:0
 }
 const frame=(view='compare')=>'#'+new URLSearchParams({left:state.A.key,right:state.B.key,[early?'year':'month']:months[state.month].stamp,edition:data.edition,view})
 let timer=null
 function stop(){
  if(timer!==null)clearInterval(timer)
  timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false')
 }
 stopPlayback=stop
 function tick(index){
  state.month=Math.min(Math.max(index,0),months.length-1)
  const m=months[state.month]
  $('month').value=state.month
  $('month').setAttribute('aria-valuetext',when(m.stamp,true)+', '+unit(m.entries.length,'ending'))
  $('selectedMonth').textContent=when(m.stamp)
  $('volume').textContent=format(m.entries.length)
  $('running').textContent=format(m.total)
  $('retired').textContent=format(early?m.countries:m.retired)
  bars.forEach((bar,n)=>{bar.classList.toggle('now',n===state.month);bar.classList.toggle('future',n>state.month)})
  $('prev').disabled=state.month===0;$('next').disabled=state.month===months.length-1
  $('monthNote').textContent=m.entries.length?unit(m.idn,'internationalized ending')+' this '+period+'. Choose an ending to put it in slot A.'+(early?'':' Gold outlines mark retired names.'):'No matching records this '+period+'.'
  $('cloud').replaceChildren()
  for(const r of m.entries){
   const b=button('',()=>pick('A',r,true))
   b.append(bidi(r));b.title=pretty(early?r.created:r.delegated)+' · '+r.status
   if(r.status==='Retired'){b.className='retired';b.setAttribute('aria-label',label(r)+', retired')}
   $('cloud').append(b)
  }
  $('permalink').href=frame('wave')
  if(m===last)stop()
 }
 function jump(stamp,scroll=false){
  stop()
  if(!months || early!==(stamp.length===4))configure(stamp.length===4&&annual.length>0)
  tick(Math.max(0,months.findIndex(m=>m.stamp===stamp)))
  if(scroll)$('wave').scrollIntoView({block:'start'})
 }
 function configure(mode){
  early=mode
  months=early?annual:modern
  last=months.at(-1)
  period=early?'year':'month'
  peak=months.reduce((best,m)=>m.entries.length>best.entries.length?m:best)
  const largest=peak.entries.length
  $('early').setAttribute('aria-pressed',String(early))
  $('expansion').setAttribute('aria-pressed',String(!early))
  $('icann').href=early?source.whois:source.icann
  $('icann').textContent=early?'IANA WHOIS →':'ICANN list →'
  $('scope').textContent=early?
   'These '+format(last.total)+' active endings have WHOIS creation dates through 2012. The busiest year here was '+peak.stamp+'. Retired endings are missing, so this understates the size of the historical root.':
   'ICANN recorded '+format(last.total)+' delegations from '+when(months[0].stamp,true)+' to '+when(last.stamp,true)+'. The peak was '+format(largest)+' in '+when(peak.stamp,true)+'. The table covers this application round only.'
  $('eventKind').textContent=early?'Created':'Delegated'
  $('supplement').textContent=early?'Country codes':'Now retired'
  $('oneBar').textContent='Each bar is one '+period
  $('start').textContent='First '+period
  $('peak').textContent='Busiest '+period
  $('permalink').textContent=early?'Year link':'Month link'
  $('ceiling').textContent=largest+' endings'
  $('first').textContent=when(months[0].stamp);$('last').textContent=when(last.stamp)
  $('month').max=months.length-1
  $('bars').replaceChildren()
  bars=months.map((m,i)=>{
   const bar=el('div'),fill=el('i')
   fill.style.height=(100*m.entries.length/largest)+'%'
   bar.title=when(m.stamp)+' · '+m.entries.length
   bar.onclick=()=>{stop();tick(i)}
   bar.append(fill);$('bars').append(bar)
   return bar
  })
 }
 $('early').disabled=!annual.length
 $('early').onclick=()=>jump(annual.some(v=>v.stamp==='1987')?'1987':annual[0].stamp)
 $('expansion').onclick=()=>jump(cfg.month)
 $('month').oninput=e=>{stop();tick(+e.target.value)}
 $('prev').onclick=()=>{stop();tick(state.month-1)}
 $('next').onclick=()=>{stop();tick(state.month+1)}
 $('start').onclick=()=>jump(months[0].stamp)
 $('peak').onclick=()=>jump(peak.stamp)
 $('play').onclick=()=>{
  if(timer!==null){stop();return}
  if(state.month===months.length-1)tick(0)
  $('play').textContent='Pause';$('play').setAttribute('aria-pressed','true')
  timer=setInterval(()=>tick(state.month+1),1000)
 }
 function trace(slot,r,kind){
  const card=$('card'+slot),file=$('history'+slot)
  const title=el('div',undefined,'row')
  title.append(el('span',slot+' / '+r.kind),el('span',r.status,'badge'))
  const name=el('h3')
  name.append(bidi(r))
  if(r.display.length>10)name.className='long'
  const small=el('div',r.idn?r.key+' · '+r.script+' script':r.script+' script','spelling')
  const own=kind||(r.delegated?'delegated':r.created?'created':null)
  const row=el('div',undefined,'dateLine')
  row.append(el('span',own?dateLabel(own):'Creation or delegation'),el('strong',own?pretty(r[own]):'Date unavailable'))
  card.replaceChildren(title,name,small,row)
  const info=el('div',undefined,'details')
  if(r.delegated)info.append(button('See '+monthName(r.delegated.slice(0,7))+' ↓',()=>jump(r.delegated.slice(0,7),true)))
  else if(r.created&&r.created<'2013')info.append(button('See '+r.created.slice(0,4)+' ↓',()=>jump(r.created.slice(0,4),true)))
  info.append(anchor('IANA record →',url(r.key)))
  card.append(info)
  file.replaceChildren()
  const heading=el('h3')
  heading.append(bidi(r));file.append(heading)
  function event(date,what,text,href){
   const entry=el('div',undefined,'entryNote')
   entry.append(el('small',date),anchor(what+' →',href))
   if(text)entry.append(el('p',text))
   file.append(entry)
  }
  if(r.created)event(pretty(r.created),'WHOIS creation',null,source.whois+r.key)
  if(r.delegated){
   event(pretty(r.delegated),'ICANN delegation',null,source.icann)
   const explore=anchor('Explore the endings delegated in '+r.delegated.slice(0,4)+' ↓',
    '#'+new URLSearchParams({view:'retired',ending:r.key,edition:data.edition,left:state.A.key,right:state.B.key}))
   // Following the same fragment twice does not dispatch another hashchange.
   explore.onclick=()=>{
    if(explore.hash===location.hash){
     showYear(r)
     $('retiredView').scrollIntoView({block:'start'})
    }
   }
   file.append(explore)
  }
  if(!r.created&&!r.delegated)file.append(el('p','No creation date or ICANN delegation date in this edition.'))
  if(r.created&&r.delegated){
   const delta=days(r.created,r.delegated)
   file.append(el('p',delta===0?'Both records carry the same date.':'The WHOIS date is '+unit(Math.abs(delta),'day')+(delta<0?' after':' before')+' the delegation date.','aside'))
  }
  for(const m of cfg.milestones.filter(item=>item.keys.includes(r.key)))event(m.when,m.event,m.text,m.source)
  for(const [d,topic,path]of r.reports)event(pretty(d),topic+' report',null,'https://www.iana.org'+path)
  if(!r.reports.length&&!r.created&&!r.delegated)file.append(anchor('Open the root database entry →',url(r.key)))
 }
 function compare(){
  const a=state.A,b=state.B
  const {kind,difference}=comparison(a,b)
  for(const slot of ['A','B']){
   const r=state[slot]
   $('input'+slot).value=label(r)
   $('input'+slot).removeAttribute('aria-invalid')
   trace(slot,r,kind)
  }
  const summary=$('difference')
  summary.replaceChildren()
  const title=el('strong'),caption=el('span')
  if(a===b){
   title.textContent='Same ending'
   caption.textContent='Change either slot to compare two different names.'
  }else if(kind){
   title.textContent=difference?unit(Math.abs(difference),'day')+' apart':'Same day'
   if(!difference)caption.textContent=dateLabel(kind)+' dates match for this pair.'
   else{
    caption.append(bidi(difference>0?a:b),kind==='delegated'?' was delegated before ':' has an earlier WHOIS creation date than ',bidi(difference>0?b:a),'.')
   }
  }else{
   title.textContent='Different records'
   caption.textContent='No shared date type. Check the source notes below.'
  }
  summary.append(title,caption)
  const listed=[...new Set([a,b])].filter(r=>market.has(r.key))
  sales.hidden=!listed.length
  if(listed.length){
   const [tld,compare='']=listed.map(r=>r.key)
   sales.href='../?'+new URLSearchParams({tld,compare,also:'',period:'all'})+'#board'
   sales.textContent='See reported sales for '+listed.map(label).join(' and ')+' →'
  }
  for(const item of $('examples').children)item.setAttribute('aria-pressed',String(item.dataset.pair===a.key+' '+b.key))
  $('notice').replaceChildren()
  $('permalink').href=frame('wave')
 }
 function pick(slot,row,scroll){
  stop()
  state[slot]=row;compare()
  if(scroll){$('compare').scrollIntoView({block:'start'});$('input'+slot).focus({preventScroll:true})}
 }
 $('examples').replaceChildren()
 for(const [a,b]of data.examples){
  const pair=button('',()=>{
   state.A=byKey.get(a);state.B=byKey.get(b)
   if(state.A.delegated)jump(state.A.delegated.slice(0,7))
   else if(state.A.created&&state.A.created<'2013')jump(state.A.created.slice(0,4))
   else stop()
   compare()
   if(innerWidth<760)$('compare').scrollIntoView({block:'start'})
  })
  pair.append(bidi(byKey.get(a)),' / ',bidi(byKey.get(b)))
  pair.dataset.pair=a+' '+b
  $('examples').append(pair)
 }
 $('names').replaceChildren(...list.map(r=>new Option(r.idn?r.key:r.kind,label(r))))
 for(const slot of ['A','B']){
  const input=$('input'+slot)
  $('pick'+slot).onsubmit=e=>{
   e.preventDefault()
   const r=exact(list,input.value)
   if(!r){
    $('notice').textContent='No matching ending in slot '+slot+'. Try .ca, .museum or a website name.'
    input.setAttribute('aria-invalid','true');input.focus();return
   }
   pick(slot,r,false)
  }
  input.onfocus=()=>input.select()
 }
 $('switch').onclick=()=>{
  ;[state.A,state.B]=[state.B,state.A]
  stop();compare();$('compare').scrollIntoView({block:'start'})
 }
 $('copy').onclick=async()=>{
  const href=new URL(frame(),location.href).href
  try{await navigator.clipboard.writeText(href);$('notice').textContent='Comparison link copied.'}
  catch{$('notice').replaceChildren('Copy this link · ',anchor(href,href))}
 }
 // The status belongs to the whole edition, even when browsing an earlier year.
 const years=delegationYears(round)
 const shortcuts=(cfg.spotlights||[]).map(k=>byKey.get(k)).filter(r=>r?.delegated)
 const file=$('reportCard'),member=$('member')
 let current
 function describe(r){
  current=r
  const report=revocation(r)
  const name=el('h3')
  name.append(bidi(r))
  const status=anchor(r.status+' in IANA ↗',url(r.key))
  const top=el('div',undefined,'row')
  top.append(name,status)
  function marker(date,link){
   const row=el('div',undefined,'marker')
   row.append(el('strong',pretty(date)),link)
   return row
  }
  file.replaceChildren(top,marker(r.delegated,anchor('ICANN delegation ↗',source.icann)))
  if(report){
   const interval=el('span',unit(report.interval,'day')+' later','interval')
   file.append(interval,marker(report.date,anchor('Revocation report ↗','https://www.iana.org'+report.path)))
  }else if(r.status==='Active'){
   file.append(marker(data.edition,anchor('Active in root file ↗',source.root)))
  }else{
   file.append(el('p','No single matching revocation report in this edition.'))
  }
  for(const b of document.querySelectorAll('#retiredView [data-name]'))b.setAttribute('aria-pressed',String(b.dataset.name===r.key))
  $('yearLink').href='#'+new URLSearchParams({view:'retired',ending:r.key,edition:data.edition})
  $('yearLink').replaceChildren('Link to ',bidi(r))
 }
 function showYear(r){
  stop()
  const year=r.delegated.slice(0,4)
  const group=years.find(g=>g.year===year)
  $('classYear').textContent=year
  $('classShare').textContent=format(group.Retired.length)+' of '+format(group.entries.length)+' retired · '+group.percent.toFixed(1)+'%'
  for(const b of $('cohorts').children)b.setAttribute('aria-pressed',String(b.dataset.year===year))
  for(const b of $('roster').children){
   const label=b.dataset.status,rows=group[label]
   b.textContent=label+' · '+format(rows.length)
   b.disabled=!rows.length
   b.setAttribute('aria-pressed',String(label===r.status))
   b.onclick=()=>{if(current.status!==label)showYear(rows[0])}
  }
  member.replaceChildren(...group[r.status].map(item=>new Option(label(item)+(item.idn?' / '+item.key:''),item.key)))
  member.value=r.key
  $('inspect').textContent='See '+format(group[r.status].length)+' '+r.status.toLowerCase()+' ↓'
  describe(r)
 }
 $('cohorts').replaceChildren(...years.map(g=>{
  const first=shortcuts.find(r=>g.Retired.includes(r))||g.Retired[0]||g.Active[0]
  const choose=button('',()=>{
   showYear(first)
   if(matchMedia('(max-width: 760px)').matches){
    $('file').scrollIntoView({block:'start'})
    member.focus({preventScroll:true})
   }
  })
  const track=el('span',undefined,'shareBar'),share=el('i')
  share.style.width=g.percent+'%'
  track.append(share)
  choose.dataset.year=g.year
  choose.title=g.year+' · '+g.percent.toFixed(1)+'% retired'
  choose.setAttribute('aria-label',g.year+' · '+g.Retired.length+' of '+g.entries.length+' retired, '+g.percent.toFixed(1)+'%')
  choose.append(el('strong',g.year),track,el('span',format(g.Retired.length)+' / '+format(g.entries.length)))
  return choose
 }))
 $('spotlights').replaceChildren(...shortcuts.map(r=>{
  const b=button('',()=>showYear(r))
  b.append(bidi(r))
  b.dataset.name=r.key
  return b
 }))
 const gaps=reportRange(round)
 $('gaps').hidden=!gaps
 $('extremes').replaceChildren()
 if(gaps){
  $('gapScope').textContent='Delegation to report · '+format(gaps.count)+' matches across all years'
  for(const [title,{item,report}]of [['Shortest',gaps.shortest],['Longest',gaps.longest]]){
   const b=button('',()=>{
    showYear(item)
    $('file').scrollIntoView({block:'nearest'})
    member.focus({preventScroll:true})
   })
   b.dataset.name=item.key
   b.append(title+' · ',bidi(item),' · '+unit(report.interval,'day'))
   $('extremes').append(b)
  }
 }
 $('roster').replaceChildren(...['Retired','Active'].map(status=>{
  const b=el('button')
  b.dataset.status=status
  return b
 }))
 $('yearScope').replaceChildren('ICANN lists ',anchor(format(round.length)+' delegations',source.icann),
  ' from this round. On '+pretty(data.edition)+', IANA listed ',
  anchor(format(round.filter(r=>r.status==='Retired').length)+' as retired',source.iana),
  '. Pick a year or a name. An ending like .shaw is separate from shaw.ca, which uses .ca.')
 member.onchange=()=>describe(byKey.get(member.value))
 $('place').onclick=()=>pick('A',current,true)
 $('inspect').onclick=()=>{
  reset()
  kind.value='round'
  $('directoryYear').value=current.delegated.slice(0,4)
  $('status').value=current.status
  search()
  $('directory').scrollIntoView({block:'start'})
  $('q').focus({preventScroll:true})
 }
 $('directoryYear').replaceChildren(new Option('All years',''),...years.map(g=>new Option(g.year,g.year)))
 const initial=byKey.get(params.get('ending'))
 showYear(initial?.delegated?initial:shortcuts[0]||round.find(r=>r.status==='Retired')||round[0])
 const kind=$('kind')
 kind.replaceChildren(...[new Option('All groups',''),new Option('2012 round','round'),new Option('Internationalized','idn')])
 for(const k of [...new Set(list.map(v=>v.kind))].sort())kind.add(new Option(k,k))
 const size=cfg.pageSize
 let found=[]
 function paginate(){
  const start=state.page*size
  const box=$('results')
  box.replaceChildren()
  if(found.length===0)box.append(el('p','Nothing matches these filters. Clear them or try a shorter search.'))
  for(const r of found.slice(start,start+size)){
   const line=el('div',undefined,'directoryRow'),id=anchor('',url(r.key))
   id.append(bidi(r))
   if(r.idn)id.append(el('small',r.key))
   const type=el('span',r.kind)
   type.append(el('small',r.status+' · '+r.script))
   const time=el('span',undefined,'dates')
   if(r.created)time.append(el('span','Created · '+pretty(r.created)))
   if(r.delegated)time.append(el('span','Delegated · '+pretty(r.delegated)))
   const report=revocation(r)
   if(report)time.append(anchor('Revocation report · '+pretty(report.date)+' ↗','https://www.iana.org'+report.path))
   if(!r.created&&!r.delegated)time.append(el('span','No comparable date'))
   const buttons=el('div',undefined,'assign')
   for(const side of ['A','B']){
    const btn=button(side,()=>pick(side,r,true))
    btn.setAttribute('aria-label','Compare '+label(r)+' in slot '+side)
    buttons.append(btn)
   }
   line.append(id,type,time,buttons)
   box.append(line)
  }
  $('page').textContent=found.length?format(start+1)+'–'+format(Math.min(start+size,found.length)):'0'
  $('back').disabled=!start;$('more').disabled=start+size>=found.length
 }
 function search(){
  state.page=0
  found=filter(list,$('q').value,kind.value,$('status').value,$('sort').value,$('directoryYear').value)
  $('total').textContent=format(found.length)+' of '+format(list.length)+' endings'
  $('sortNote').textContent='Created = WHOIS record. Delegated = ICANN 2012 round. Missing dates sort last.'
  $('download').disabled=found.length===0
  paginate()
 }
 for(const id of ['q','kind','directoryYear','status','sort'])$(id).oninput=search
 for(const [id,step]of [['back',-1],['more',1]])$(id).onclick=()=>{
  state.page+=step;paginate();$('results').scrollIntoView({block:'start'});$('results').querySelector('a')?.focus({preventScroll:true})
 }
 function reset(){
  for(const id of ['q','kind','directoryYear','status'])$(id).value=''
  $('sort').selectedIndex=0;search()
 }
 $('reset').onclick=reset
 $('download').onclick=()=>{
  const object=URL.createObjectURL(new Blob([csv(found,data.edition)],{type:'text/csv;charset=utf-8'}))
  const download=anchor('',object)
  download.download='tld-timeline-'+data.edition+'.csv';download.click()
  setTimeout(()=>URL.revokeObjectURL(object),3000)
 }
 $('icann').href=$('delegations').href=source.icann
 $('database').href=source.iana;$('reports').href=source.reports;$('root').href=source.root
 $('raw').href='./data/'+data.edition+'.json'
 $('coverage').textContent='Captured '+pretty(data.edition)+' · '+format(coverage)+' active endings and '+format(list.length-coverage)+' retired entries. Of the '+format(modern.at(-1).total)+' strings on the ICANN list, '+format(round.filter(r=>r.status==='Retired').length)+' are marked retired in this edition. The IANA root file version is '+data.version+'.'
 $('whoisNote').textContent='The index contains '+format(list.filter(r=>r.created).length)+' WHOIS creation dates and '+format(list.reduce((n,r)=>n+r.reports.length,0))+' IANA change reports. We checked WHOIS for active names outside the ICANN list and a selection of newer names. '+(data.withoutDate.length?'No creation date appeared for '+data.withoutDate.map(n=>'.'+n).join(', ')+'.':'')
 const requested=params.get('year')
 jump(annual.some(v=>v.stamp===requested)?requested:params.get('month')||cfg.month)
 compare();reset()
 $('loaded').hidden=false;$('error').textContent=''
 const section=params.get('view')==='retired'?'retiredView':params.get('view')==='wave'?'wave':params.has('left')?'compare':location.hash.slice(1)
 if(['compare','directory','notes','wave','retiredView'].includes(section))$(section).scrollIntoView({block:'start'})
}
function fail(e){$('error').textContent='Unable to load this edition. Reload the page to try again.';console.error(e)}
async function start(){
 const cfg=await get('settings'),menu=$('edition')
 menu.replaceChildren(...cfg.editions.map(s=>new Option(s,s)))
 async function open(k,params){
  stopPlayback()
  const id=++generation
  menu.value=k
  const data=await get(k)
  if(id===generation)run(data,cfg,params)
 }
 function apply(){
  const params=new URLSearchParams(location.hash.slice(1)),key=params.get('edition')
  open(cfg.editions.includes(key)?key:cfg.editions.at(-1),params).catch(fail)
 }
 menu.onchange=()=>open(menu.value,new URLSearchParams()).catch(fail)
 window.addEventListener('hashchange',()=>{stopPlayback();if(location.hash.includes('='))apply()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback()})
 apply()
}
start().catch(fail)
