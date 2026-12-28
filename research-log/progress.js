'use strict'
// Research progress board: project classification, daily progress series,
// the two-panel figure and OpenAlex next-read suggestions.
const SHO=(()=>{
const PALETTE=['#116557','#a8432f','#3d4f9c','#9a7213','#6d4791','#2c7f9b','#5c6b2e','#b0456f']
const GREY='#8a9a9e'
const NONE='_none'
const defaults=()=>({version:1,projects:[
 {id:'p1',title:'Cavity-enhanced superconductivity',keywords:[],color:0},
 {id:'p2',title:'Coherent phonon study on cuprates',keywords:[],color:1},
 {id:'p3',title:'FeSe/STO',keywords:[],color:2}],assign:{}})

// ---------- text matching ----------
const STOP=new Set(('a an the of on in for and or to with by at from via as into onto under over near between toward towards '+
 'its their this that these those is are be using use based new novel study effect analysis research').split(' '))
const GENERIC=new Set(('review recent progress perspective observation evidence role origin theory model high low induced large strong '+
 'mediated electron film single unit cell mode control interface surface bulk new '+
 'first two three case approach measurement result insight probing probe revealed revealing direct possible general simple '+
 'experimental theoretical effective dependence dependent temperature properties property state system material sample').split(' '))
const fold=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function stem(w){
 if(w.length>4&&w.endsWith('ies'))return w.slice(0,-3)+'y'
 if(w.length>3&&w.endsWith('s')&&!/(ss|us|is)$/.test(w))return w.slice(0,-1)
 return w
}
const words=s=>fold(s).split(/[^a-z0-9]+/).filter(Boolean)
const tokens=s=>words(s).map(stem)
function terms(k){
 return fold(k).split(/[^a-z0-9*]+/).map(part=>{
  const prefix=part.endsWith('*'),base=part.replace(/\*+/g,'')
  return base?{t:prefix?base:stem(base),prefix}:null
 }).filter(Boolean)
}
const termKey=ts=>ts.map(t=>t.t+(t.prefix?'*':'')).join(' ')
function titleWords(title){
 return [...new Set(words(title).filter(w=>w.length>1&&!STOP.has(w)&&!STOP.has(stem(w))))]
}
function keywordsOf(project){
 const out=[],seen=new Set()
 const add=(label,auto)=>{const ts=terms(label),key=termKey(ts);if(!ts.length||seen.has(key))return;seen.add(key);out.push({label,terms:ts,key,auto})}
 for(const w of titleWords(project.title))add(w,true)
 for(const k of project.keywords)add(k,false)
 return out
}
function count(toks,ts){
 let n=0
 outer:for(let i=0;i+ts.length<=toks.length;i++){
  for(let j=0;j<ts.length;j++){const t=ts[j],w=toks[i+j];if(t.prefix?!w.startsWith(t.t):w!==t.t)continue outer}
  n++
 }
 return n
}
function reviewText(p){
 let r=String(p.review||'')
 const cut=r.indexOf('REFERENCE INDEX');if(cut>=0)r=r.slice(0,cut)
 const skip=new Set([p.title,p.authors,p.doi].map(v=>String(v||'').trim()).filter(Boolean))
 return r.split('\n').map(l=>l.trim()).filter(l=>l&&!skip.has(l)).join('\n')
}
function docOf(p){
 const body=[reviewText(p),
  ...Object.values(p.days||{}).map(d=>d?.text||''),
  ...(Array.isArray(p.memos)?p.memos:[]).map(m=>m?.text||'')].join('\n')
 return {title:tokens(p.title),body:tokens(body)}
}
// Keyword weight: rarer across your papers counts more (idf), common physics words taken from a
// title count less, keywords you add count more, and a keyword shared by several projects is split.
const COMMON=new Set(('enhanced enhancement induced driven high low temperature large strong control controlled dynamic '+
 'order state phase property quantum electronic giant ultra').split(' '))
function classify(records,cfg){
 const lists=cfg.projects.map(keywordsOf),shared=new Map()
 for(const list of lists)for(const k of new Set(list.map(k=>k.key)))shared.set(k,(shared.get(k)||0)+1)
 const docs=new Map(records.map(p=>[p.id,docOf(p)])),N=Math.max(1,records.length),idf=new Map()
 for(const list of lists)for(const k of list)if(!idf.has(k.key)){
  let df=0;for(const d of docs.values())if(count(d.title,k.terms)||count(d.body,k.terms))df++
  idf.set(k.key,Math.log(1+N/Math.max(1,df)))
 }
 const out=new Map()
 for(const p of records){
  const doc=docs.get(p.id)
  const scores=cfg.projects.map((proj,i)=>{
   let score=0;const hit=[]
   for(const k of lists[i]){
    const a=count(doc.title,k.terms),b=count(doc.body,k.terms)
    if(!a&&!b)continue
    const w=idf.get(k.key)*(k.auto?(k.terms.length===1&&COMMON.has(k.terms[0].t)?0.4:1):1.5)/shared.get(k.key)
    score+=w*(3*Math.min(a,3)+Math.min(b,5));hit.push(k.label)
   }
   return {id:proj.id,score,hit}
  })
  const best=[...scores].sort((x,y)=>y.score-x.score)[0]
  const manual=cfg.assign[p.id]
  let project=null,how='none'
  if(manual){project=manual===NONE?null:manual;how='manual'}
  else if(best&&best.score>0){project=best.id;how='auto'}
  out.set(p.id,{project,how,hit:(scores.find(s=>s.id===project)||{hit:[]}).hit})
 }
 return out
}

// ---------- progress ----------
const isDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)
const pageList=day=>(Array.isArray(day?.pages)?day.pages:[]).map(Number).filter(n=>Number.isFinite(n)&&n>0)
// Each paper is worth up to 1: 0.6 for pages covered, 0.2 for notes and memos, 0.2 for the written review.
function timeline(p){
 const dates=Object.keys(p.days||{}).filter(isDay).sort()
 let total=Math.max(1,Math.floor(+p.total)||0)
 for(const d of dates)for(const n of pageList(p.days[d]))if(n>total)total=n
 const seen=new Set(),steps=[];let notes=0
 dates.forEach((d,i)=>{
  const day=p.days[d]||{},pages=pageList(day),before=seen.size
  pages.forEach(n=>seen.add(n));notes+=String(day.text||'').trim().length
  let review=0
  if(i===dates.length-1){
   notes+=(Array.isArray(p.memos)?p.memos:[]).reduce((a,m)=>a+String(m?.text||'').trim().length,0)
   review=reviewText(p).length
  }
  const coverage=Math.min(1,seen.size/total)
  steps.push({date:d,pages:pages.length,fresh:seen.size-before,coverage,
   score:0.6*coverage+0.2*Math.min(1,notes/600)+0.2*Math.min(1,review/400)})
 })
 return {total,steps,seen:seen.size,first:dates[0]||null,last:dates.at(-1)||null}
}
const DAY=864e5
const toT=d=>Date.parse(d+'T00:00:00Z')
const shift=(d,n)=>new Date(toT(d)+n*DAY).toISOString().slice(0,10)
const span=(a,b)=>Math.round((toT(b)-toT(a))/DAY)
function scoreAt(t,d){let s=0;for(const st of t.steps){if(st.date>d)break;s=st.score}return s}
function buildView(records,cls,tl,groupIds,range,today){
 const lasts=records.map(p=>tl.get(p.id).last).filter(Boolean).sort()
 const firsts=records.map(p=>tl.get(p.id).first).filter(Boolean).sort()
 const end=lasts.length&&lasts.at(-1)>today?lasts.at(-1):today
 let start=firsts[0]||end
 if(range!=='all'){const s=shift(end,1-(+range));if(s>start)start=s}
 if(span(start,end)<13)start=shift(end,-13)
 const days=[];for(let d=start;d<=end&&days.length<5000;d=shift(d,1))days.push(d)
 const blank=()=>({papers:days.map(()=>0),score:days.map(()=>0),pages:days.map(()=>0)})
 const by={},total=blank()
 for(const g of groupIds)by[g]=blank()
 for(const p of records){
  const t=tl.get(p.id),g=cls.get(p.id).project||NONE,row=by[g]
  if(!row||!t.first)continue
  let k=0,cur=0
  days.forEach((d,i)=>{
   while(k<t.steps.length&&t.steps[k].date<=d){cur=t.steps[k].score;if(t.steps[k].date===d)row.pages[i]+=t.steps[k].pages;k++}
   if(t.first<=d)row.papers[i]++
   row.score[i]+=cur
  })
 }
 for(const g of groupIds)for(const f of ['papers','score','pages'])by[g][f].forEach((v,i)=>total[f][i]+=v)
 return {days,by,total}
}
function stats(papers,tl,today){
 const from=shift(today,-13),active=new Set()
 let score=0,pages=0,done=0,last=null
 for(const p of papers){
  const t=tl.get(p.id);if(!t.steps.length)continue
  const s=t.steps.at(-1);score+=s.score;pages+=t.seen;if(s.coverage>=0.9)done++
  if(!last||t.last>last)last=t.last
  for(const st of t.steps)if(st.date>=from&&st.date<=today)active.add(st.date)
 }
 return {n:papers.length,score,pages,done,last,active:active.size}
}

// ---------- formatting ----------
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
function fmtDay(d,withYear){const [y,m,dd]=d.split('-').map(Number);return MON[m-1]+' '+dd+(withYear?', '+y:'')}
const plural=(n,w)=>n+' '+w+(n===1?'':'s')
const short=(s,n=70)=>{s=String(s||'');return s.length>n?s.slice(0,n-1).trimEnd()+'…':s}
const num=v=>v>=10?v.toFixed(1):v.toFixed(2)

// ---------- DOM helpers ----------
function h(tag,props,...kids){
 const e=document.createElement(tag)
 for(const [k,v] of Object.entries(props||{})){
  if(v==null||v===false)continue
  if(k==='class')e.className=v
  else if(k==='text')e.textContent=v
  else if(k==='style')for(const [a,b] of Object.entries(v))e.style.setProperty(a,b)
  else if(k==='dataset')Object.assign(e.dataset,v)
  else if(k.startsWith('on'))e.addEventListener(k.slice(2),v)
  else e.setAttribute(k,v===true?'':v)
 }
 for(const c of kids.flat())if(c!=null&&c!==false)e.append(c instanceof Node?c:String(c))
 return e
}
const NS='http://www.w3.org/2000/svg'
function S(tag,parent,att={},txt){
 const e=document.createElementNS(NS,tag)
 for(const k in att)if(att[k]!=null)e.setAttribute(k,att[k])
 if(txt!=null)e.textContent=txt
 if(parent)parent.append(e)
 return e
}

// ---------- figure ----------
function axis(max,minTop,integer,div=4){
 max=Math.max(max,minTop)
 const raw=max/div,e=10**Math.floor(Math.log10(raw)),f=raw/e
 let step=(f<=1?1:f<=2?2:f<=2.5?(integer?2:2.5):f<=5?5:10)*e
 if(integer)step=Math.max(1,Math.round(step))
 const top=Math.ceil(max/step-1e-9)*step,ticks=[]
 for(let v=0;v<=top+1e-9;v+=step)ticks.push(+v.toFixed(6))
 return {top,ticks}
}
function drawFigure(wrap,view,groups,metric,onCursor){
 wrap.replaceChildren()
 const W=Math.max(300,Math.floor(wrap.getBoundingClientRect().width)||900),narrow=W<600
 const L=narrow?44:60,R=narrow?10:16,T=6,hA=narrow?190:250,gap=narrow?26:30,hB=narrow?66:86,B=30
 const H=T+hA+gap+hB+B,n=view.days.length,x0=L,x1=W-R,pw=x1-x0,yB0=T+hA+gap
 const pad=Math.min(14,pw/Math.max(n,1)/2+2)
 const X=i=>n<2?x0+pw/2:x0+pad+(pw-2*pad)*i/(n-1)
 const live=groups.filter(g=>g.has)
 const key=metric==='score'?'score':'papers'
 const A=axis(Math.max(0,...view.total[key]),metric==='score'?1:4,metric!=='score')
 const Bx=axis(Math.max(0,...view.total.pages),2,true,2)
 const YA=v=>T+hA-(v/A.top)*hA,YB=v=>yB0+hB-(v/Bx.top)*hB
 const ink='#172d36',fs=narrow?11:12
 const svg=S('svg',wrap,{viewBox:`0 0 ${W} ${H}`,width:W,height:H,tabindex:0,role:'img',
  'aria-label':(key==='score'?'Cumulative progress score':'Cumulative papers read')+' per project and pages read per day, '+fmtDay(view.days[0],true)+' to '+fmtDay(view.days.at(-1),true)+'. Use the arrow keys to read values by day.'})
 const serif={'font-family':'Georgia,serif','font-size':fs,fill:ink}
 // frames with inward ticks on all four sides
 for(const [y0,hh,ax,Y] of [[T,hA,A,YA],[yB0,hB,Bx,YB]]){
  S('rect',svg,{x:x0,y:y0,width:pw,height:hh,fill:'none',stroke:ink,'stroke-width':1})
  for(const v of ax.ticks){
   const y=Y(v)
   if(v>0&&v<ax.top)S('line',svg,{x1:x0,x2:x1,y1:y,y2:y,stroke:'#e7ece9'})
   S('line',svg,{x1:x0,x2:x0+5,y1:y,y2:y,stroke:ink});S('line',svg,{x1:x1,x2:x1-5,y1:y,y2:y,stroke:ink})
   S('text',svg,{...serif,x:x0-7,y:y+4,'text-anchor':'end'},key==='score'&&ax===A?(+v.toFixed(2)).toString():String(v))
  }
 }
 const steps=[1,2,7,14,30,61,91,182,365,730],room=Math.max(2,Math.floor(pw/(narrow?62:84)))
 const every=steps.find(s=>(n-1)/s<=room)||730,yearly=span(view.days[0],view.days.at(-1))>300
 for(let i=n-1;i>=0;i--){
  const x=X(i),major=(n-1-i)%every===0
  if(!major&&!(n<=62))continue
  const len=major?5:2.5
  for(const [top,bot] of [[T,T+hA],[yB0,yB0+hB]]){
   S('line',svg,{x1:x,x2:x,y1:bot,y2:bot-len,stroke:ink});S('line',svg,{x1:x,x2:x,y1:top,y2:top+len,stroke:ink})
  }
  if(major){
   const [y,m,d]=view.days[i].split('-')
   const edge=x1-x<28?['end',x1]:x-x0<28?['start',x0]:['middle',x]
   S('text',svg,{...serif,x:edge[1],y:yB0+hB+18,'text-anchor':edge[0]},yearly?MON[m-1]+" '"+y.slice(2):MON[m-1]+' '+(+d))
  }
 }
 S('text',svg,{...serif,'font-style':'italic',x:x0+9,y:T+19},'(a)')
 S('text',svg,{...serif,'font-style':'italic',x:x0+9,y:yB0+17},'(b)')
 const rot=(y,label)=>S('text',svg,{...serif,'font-size':fs,'text-anchor':'middle',transform:`translate(${narrow?11:14} ${y}) rotate(-90)`},label)
 rot(T+hA/2,key==='score'?'Progress score':'Papers read');rot(yB0+hB/2,narrow?'Pages':'Pages / day')
 // (b) stacked daily bars
 const bw=Math.max(1.5,Math.min(16,pw/Math.max(n,1)*0.66))
 for(let i=0;i<n;i++){
  let acc=0
  for(const g of live){
   const v=view.by[g.id].pages[i];if(!v)continue
   S('rect',svg,{x:X(i)-bw/2,y:YB(acc+v),width:bw,height:YB(acc)-YB(acc+v),fill:g.color})
   acc+=v
  }
 }
 // (a) cumulative staircase per project, plus the sum when several projects have data
 const lines=live.map(g=>({vals:view.by[g.id][key],color:g.color,dash:g.id===NONE?'4 3':null,w:2}))
 if(live.length>1)lines.push({vals:view.total[key],color:ink,dash:'2 3',w:1.2})
 for(const ln of lines){
  let d='M'+x0+' '+YA(ln.vals[0]).toFixed(1)+'H'+X(0).toFixed(1)
  for(let i=1;i<n;i++)d+='H'+X(i).toFixed(1)+'V'+YA(ln.vals[i]).toFixed(1)
  d+='H'+x1
  S('path',svg,{d,fill:'none',stroke:ln.color,'stroke-width':ln.w,'stroke-dasharray':ln.dash,'stroke-linejoin':'round'})
  if(n<=120&&ln.w>1.5)for(let i=0;i<n;i++)if(ln.vals[i]>(i?ln.vals[i-1]:0)+1e-9)
   S('circle',svg,{cx:X(i),cy:YA(ln.vals[i]),r:3.2,fill:'#fff',stroke:ln.color,'stroke-width':1.6})
 }
 // cursor
 const cur=S('line',svg,{y1:T,y2:yB0+hB,stroke:ink,'stroke-opacity':.45,'stroke-dasharray':'3 3',visibility:'hidden'})
 let at=n-1
 const move=i=>{at=Math.max(0,Math.min(n-1,i));cur.setAttribute('x1',X(at));cur.setAttribute('x2',X(at));cur.setAttribute('visibility','visible');onCursor(at)}
 const hit=S('rect',svg,{x:x0,y:T,width:pw,height:yB0+hB-T,fill:'transparent'})
 hit.addEventListener('pointermove',e=>{const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width;move(Math.round((x-x0)/pw*(n-1)))})
 hit.addEventListener('pointerleave',()=>{cur.setAttribute('visibility','hidden');onCursor(n-1)})
 svg.addEventListener('keydown',e=>{
  const k={ArrowLeft:-1,ArrowRight:1}[e.key]
  if(k){e.preventDefault();move(at+k*(e.shiftKey?7:1))}
  else if(e.key==='Home'){e.preventDefault();move(0)}
  else if(e.key==='End'){e.preventDefault();move(n-1)}
 })
 svg.addEventListener('blur',()=>{cur.setAttribute('visibility','hidden');onCursor(n-1)})
 onCursor(n-1)
}

// ---------- next reads (OpenAlex) ----------
const OA='https://api.openalex.org'
async function oa(path){
 const r=await fetch(OA+path,{credentials:'omit',referrerPolicy:'no-referrer'})
 if(r.status===404)return null
 if(!r.ok)throw Error(r.status===429?'OpenAlex daily free limit reached. Try again tomorrow.':'OpenAlex returned '+r.status+'. Try again later.')
 return r.json()
}
const cleanDoi=d=>{const s=fold(d).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//,'').replace(/^doi:\s*/,'');return /^10\.\d{4,9}\/\S+$/.test(s)?s:''}
const wid=u=>{const s=String(u||'').split('/').pop().toUpperCase();return /^W\d+$/.test(s)?s:''}
const FIELDS='id,doi,display_name,publication_year,cited_by_count,topics,authorships'
async function suggest(project,cls,records,tl,today){
 const kws=keywordsOf(project)
 const allDois=new Set(records.map(p=>cleanDoi(p.doi)).filter(Boolean))
 const mine=records.filter(p=>cls.get(p.id).project===project.id&&cleanDoi(p.doi))
  .sort((a,b)=>String(tl.get(b.id).last).localeCompare(String(tl.get(a.id).last))).slice(0,12)
 const readIds=new Set(),readTopics=new Set(),cand=new Map()
 const bump=(w,field,from)=>{const id=wid(w);if(!id)return;const c=cand.get(id)||{refs:0,rel:0,from:[]};c[field]++;if(!c.from.includes(from))c.from.push(from);cand.set(id,c)}
 for(let i=0;i<mine.length;i+=4){
  const got=await Promise.all(mine.slice(i,i+4).map(p=>
   oa('/works/doi:'+cleanDoi(p.doi).split('/').map(encodeURIComponent).join('/')+'?select=id,referenced_works,related_works,topics').then(w=>({p,w}))))
  for(const {p,w} of got){
   if(!w)continue
   readIds.add(wid(w.id))
   for(const t of w.topics||[])if(t?.display_name)readTopics.add(t.display_name)
   for(const r of w.referenced_works||[])bump(r,'refs',p.title)
   for(const r of (w.related_works||[]).slice(0,20))bump(r,'rel',p.title)
  }
 }
 for(const id of readIds)cand.delete(id)
 const weight=c=>c.refs+0.4*c.rel
 const top=[...cand.entries()].sort((a,b)=>weight(b[1])-weight(a[1])).slice(0,40)
 let pool=[],mode='refs'
 if(top.length){
  const res=await oa('/works?filter=ids.openalex:'+top.map(t=>t[0]).join('|')+'&per-page=50&select='+FIELDS)
  pool=(res?.results||[]).map(w=>({w,c:cand.get(wid(w.id))||null,rank:0}))
 }
 if(pool.length<2){
  mode=pool.length?'mixed':'search'
  const q=[project.title,...project.keywords.slice(0,3)].join(' ')
  const res=await oa('/works?search='+encodeURIComponent(q)+'&filter=from_publication_date:'+shift(today,-5*365)+'&per-page=25&select='+FIELDS)
  pool=pool.concat((res?.results||[]).map((w,rank)=>({w,c:null,rank})))
 }
 const scored=pool.filter(({w})=>w?.display_name&&!allDois.has(cleanDoi(w.doi))&&!readIds.has(wid(w.id))).map(x=>{
  const t=tokens(x.w.display_name),match=kws.filter(k=>count(t,k.terms)>0).map(k=>k.label)
  const base=x.c?2*x.c.refs+0.8*x.c.rel:2-0.08*x.rank
  return {...x,match,s:base+1.2*match.length+0.3*Math.log10(1+(x.w.cited_by_count||0))}
 }).sort((a,b)=>b.s-a.s)
 const picks=[],titles=new Set()
 for(const x of scored){
  const k=fold(x.w.display_name).replace(/[^a-z0-9]/g,'')
  if(titles.has(k))continue
  titles.add(k);picks.push(x);if(picks.length===2)break
 }
 const topics=new Map()
 for(const x of scored.slice(0,25))for(const t of (x.w.topics||[]).slice(0,2))if(t?.display_name)topics.set(t.display_name,(topics.get(t.display_name)||0)+1)
 const ranked=[...topics.entries()].sort((a,b)=>b[1]-a[1])
 const fresh=readTopics.size?ranked.find(([t,c])=>c>=2&&!readTopics.has(t)):null
 let direction=null
 if(fresh)direction={topic:fresh[0],text:fresh[1]+' of the works around your reading sit in '+fresh[0]+', which none of this project’s papers cover yet. Worth a look before going deeper.'}
 else if(ranked[0])direction={topic:ranked[0][0],text:'Work around this project concentrates on '+ranked[0][0]+'. A recent review there can tie your reading together.'}
 return {mode,checked:new Date(),used:mine.length,direction,picks:picks.map(({w,c,match})=>{
  const doi=String(w.doi||''),id=wid(w.id)
  const url=doi.startsWith('https://doi.org/')?doi:id?'https://openalex.org/'+id:null
  const au=(w.authorships||[]).map(a=>a?.author?.display_name).filter(Boolean)
  const who=au.length?au[0].split(' ').pop()+(au.length>1?' et al.':''):''
  let why=''
  if(c&&c.refs>1)why='Cited by '+c.refs+' of your papers'
  else if(c&&c.refs===1)why='Cited in '+short(c.from[0],60)
  else if(c)why='Related to '+short(c.from[0],60)
  else why='Matches this project’s title'
  if(match.length&&c)why+=', on '+match.slice(0,2).join(' and ')
  return {title:w.display_name,url,meta:[who,w.publication_year].filter(Boolean).join(', '),cites:w.cited_by_count||0,why}
 })}
}

// ---------- board ----------
const ui={metric:'papers',range:'all',recs:new Map(),busy:new Set(),focus:null,select:null,ctx:null,gen:0}
let figureObserver=null
function render(box,ctx){
 const keep=ui.focus||document.activeElement?.dataset?.focus,pick=ui.select;ui.focus=ui.select=null
 const drafts=new Map([...box.querySelectorAll('input[data-focus],textarea[data-focus]')].map(i=>[i.dataset.focus,i.value]))
 if(figureObserver){figureObserver.disconnect();figureObserver=null}
 box.replaceChildren()
 ui.ctx=ctx
 const {records,config,today}=ctx
 const cls=classify(records,config),tl=new Map(records.map(p=>[p.id,timeline(p)]))
 const color=p=>PALETTE[p.color%PALETTE.length]
 const unassigned=records.filter(p=>!cls.get(p.id).project)
 const groups=config.projects.map(p=>({id:p.id,name:p.title,color:color(p),papers:records.filter(r=>cls.get(r.id).project===p.id)}))
 if(unassigned.length)groups.push({id:NONE,name:'Unassigned',color:GREY,papers:unassigned})
 groups.forEach(g=>g.has=g.papers.some(p=>tl.get(p.id).first))
 const nameOf=id=>h('span',{dataset:{pname:id},text:(config.projects.find(p=>p.id===id)||{}).title||'Unassigned'})
 const changed=(soft)=>ctx.changed(soft)

 // toolbar
 const seg=h('div',{class:'seg',role:'group','aria-label':'Measure'},
  ...[['papers','Papers read'],['score','Progress score']].map(([k,label])=>h('button',{type:'button','aria-pressed':String(ui.metric===k),text:label,onclick:()=>{ui.metric=k;render(box,ctx)}})))
 const range=h('select',{'aria-label':'Date range',onchange:e=>{ui.range=e.target.value;render(box,ctx)}},
  ...[['all','All time'],['90','Last 90 days'],['30','Last 30 days']].map(([v,l])=>h('option',{value:v,text:l})))
 range.value=ui.range
 const addProject=h('button',{type:'button',text:'Add project',onclick:()=>{
  const used=new Set(config.projects.map(p=>p.color%PALETTE.length))
  const c=[...PALETTE.keys()].find(i=>!used.has(i))??config.projects.length%PALETTE.length
  const id='p'+Date.now().toString(36)
  config.projects.push({id,title:'New project',keywords:[],color:c});ui.focus=ui.select='title-'+id;changed()
 }})
 box.append(h('div',{class:'tools'},seg,range,h('span',{class:'grow'}),addProject,h('span',{id:'savestate','aria-live':'polite'})))

 // one-sentence summary of today and the past week
 const touched=d=>records.filter(p=>tl.get(p.id).steps.some(s=>s.date===d))
 const todayPapers=touched(today),todayPages=todayPapers.reduce((a,p)=>a+tl.get(p.id).steps.find(s=>s.date===today).pages,0)
 const weekAgo=shift(today,-7),weekPapers=records.filter(p=>tl.get(p.id).steps.some(s=>s.date>weekAgo&&s.date<=today))
 const gained=records.reduce((a,p)=>a+scoreAt(tl.get(p.id),today)-scoreAt(tl.get(p.id),weekAgo),0)
 const lede=h('p',{class:'lede'})
 if(!records.length)lede.append('Nothing logged yet. Review a paper in Zotero and its reading days will show up here.')
 else{
  if(todayPapers.length){
   const per=groups.map(g=>({g,n:g.papers.filter(p=>todayPapers.includes(p)).reduce((a,p)=>a+tl.get(p.id).steps.find(s=>s.date===today).pages,0)})).filter(x=>x.n).sort((a,b)=>b.n-a.n)
   const where=x=>x.g.id===NONE?'unassigned papers':nameOf(x.g.id)
   lede.append('Today you read '+plural(todayPages,'page'))
   if(todayPapers.length>1)lede.append(' across '+todayPapers.length+' papers')
   if(per.length===1)lede.append(' in ',where(per[0]))
   else if(per.length>1)lede.append(', mostly in ',where(per[0]))
   lede.append('. ')
  }else{
   const last=records.map(p=>tl.get(p.id).last).filter(Boolean).sort().at(-1)
   lede.append(last?'No reading logged today. Your last session was '+fmtDay(last,last.slice(0,4)!==today.slice(0,4))+'. ':'No reading days logged yet. ')
  }
  lede.append(weekPapers.length?'Over the past week you worked on '+plural(weekPapers.length,'paper')+' and added '+num(Math.max(0,gained))+' to your progress score.':'Nothing logged in the past week.')
 }
 box.append(lede)

 // figure
 const view=buildView(records,cls,tl,groups.map(g=>g.id),ui.range,today)
 const legend=h('div',{class:'legend'}),plot=h('div',{class:'plot'})
 const key=ui.metric==='score'?'score':'papers'
 const showGroups=groups.filter(g=>g.id!==NONE||g.has)
 const onCursor=i=>{
  legend.replaceChildren(h('strong',{class:'day',text:fmtDay(view.days[i],true)}))
  for(const g of showGroups){
   const v=view.by[g.id][key][i],pg=view.by[g.id].pages[i]
   legend.append(h('span',{class:g.has?'':'muted',style:{'--c':g.color}},h('i',{class:'sw'+(g.id===NONE?' dash':'')}),
    g.id===NONE?'Unassigned':nameOf(g.id),' ',h('b',{text:key==='score'?num(v):String(v)}),pg?h('small',{text:' +'+pg+' pp'}):null))
  }
 }
 const fig=h('figure',{class:'fig'},legend,plot,h('figcaption',{class:'caption'},
  '(a) '+(key==='score'
   ?'Cumulative progress score per project. Each paper adds up to 1: 0.6 for the share of its pages you have visited, 0.2 for daily notes and memos, and 0.2 for a written review.'
   :'Cumulative papers read per project. A paper counts from its first reading day.')+
  (groups.filter(g=>g.has).length>1?' The dotted black line is the sum.':'')+
  ' (b) Pages read per day, stacked by project.'))
 box.append(fig)
 const draw=()=>drawFigure(plot,view,showGroups,ui.metric,onCursor)
 requestAnimationFrame(draw)
 if(window.ResizeObserver){let w=0;figureObserver=new ResizeObserver(es=>{const nw=Math.round(es[0].contentRect.width);if(w&&Math.abs(nw-w)>4)draw();w=nw});figureObserver.observe(plot)}

 // projects
 const grid=h('div',{class:'projects'})
 const others=id=>new Set(config.projects.filter(p=>p.id!==id).flatMap(p=>keywordsOf(p).map(k=>k.key)))
 for(const proj of config.projects){
  const g=groups.find(x=>x.id===proj.id),st=stats(g.papers,tl,today),kws=keywordsOf(proj)
  const col=h('div',{class:'proj',style:{'--c':color(proj)}})
  const fit=el=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'}
  const title=h('textarea',{class:'pname',rows:1,'aria-label':'Project title',dataset:{focus:'title-'+proj.id},maxlength:120,spellcheck:'false',
   onchange:e=>{const v=e.target.value.replace(/\s+/g,' ').trim().slice(0,120);if(!v){e.target.value=proj.title;fit(e.target);return}e.target.value=proj.title=v;fit(e.target);changed(true)},
   onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}},oninput:e=>fit(e.target)})
  title.value=proj.title;requestAnimationFrame(()=>fit(title))
  col.append(h('div',{class:'phead'},title,h('button',{type:'button',class:'link red',text:'Remove',
   'aria-label':'Remove project '+proj.title,onclick:()=>{
    if(!confirm('Remove “'+proj.title+'”? Its papers move to another project or to Unassigned. Reading records are not changed.'))return
    config.projects.splice(config.projects.indexOf(proj),1)
    for(const [k,v] of Object.entries(config.assign))if(v===proj.id)delete config.assign[k]
    ui.recs.delete(proj.id);changed()
   }})))
  col.append(h('p',{class:'pstats',text:st.n
   ?[plural(st.n,'paper'),num(st.score)+' progress',plural(st.pages,'page')+' read',st.done?st.done+' finished':null,
     st.last?'last read '+fmtDay(st.last,st.last.slice(0,4)!==today.slice(0,4)):null,st.active?'active '+st.active+' of the last 14 days':null].filter(Boolean).join(', ')
   :'No papers yet. Add keywords that appear in your papers’ titles or notes.'}))
  // keywords
  const chips=h('div',{class:'chips','aria-label':'Keywords'})
  for(const k of kws){
   if(k.auto)chips.append(h('span',{class:'chip auto',title:'From the project title',text:k.label}))
   else chips.append(h('span',{class:'chip'},k.label,h('button',{type:'button','aria-label':'Remove keyword '+k.label,text:'×',onclick:()=>{
    proj.keywords=proj.keywords.filter(x=>x!==k.label);ui.focus='kw-'+proj.id;changed()}})))
  }
  col.append(chips)
  const input=h('input',{type:'text',placeholder:'Add keywords, comma separated',maxlength:200,'aria-label':'Add keywords to '+proj.title,dataset:{focus:'kw-'+proj.id}})
  const add=()=>{
   const have=new Set(kws.map(k=>k.key));let n=0
   for(const raw of input.value.split(',')){const v=raw.trim().slice(0,60),key=termKey(terms(v));if(!key||have.has(key))continue;have.add(key);proj.keywords.push(v);n++}
   input.value='';if(n){ui.focus=ui.cleared='kw-'+proj.id;changed()}
  }
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}})
  col.append(h('div',{class:'kwform'},input,h('button',{type:'button',text:'Add',onclick:add})))
  // keyword ideas from this project's paper titles
  const taken=new Set([...kws.map(k=>k.key),...others(proj.id)]),df=new Map()
  const ok=w=>w.length>2&&!/^\d+$/.test(w)&&!STOP.has(w)&&!GENERIC.has(stem(w))&&!COMMON.has(stem(w))&&!taken.has(stem(w))
  for(const p of g.papers)for(const w of new Set(words(p.title)))if(ok(w))df.set(w,(df.get(w)||0)+1)
  for(const p of records)if(!g.papers.includes(p))for(const w of new Set(words(p.title)))if(df.has(w))df.set(w,df.get(w)-2)
  const ideas=[...df.entries()].filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]||b[0].length-a[0].length).slice(0,4)
  if(ideas.length)col.append(h('div',{class:'chips ideas'},h('small',{text:'From your papers:'}),
   ...ideas.map(([w])=>h('button',{type:'button',class:'chip add',text:'+ '+w,'aria-label':'Add keyword '+w,onclick:()=>{proj.keywords.push(w);ui.focus='kw-'+proj.id;changed()}}))))
  // next reads
  const next=h('div',{class:'next'},h('h4',{text:'Next reads'}))
  const rec=ui.recs.get(proj.id),busy=ui.busy.has(proj.id)
  const run=async()=>{
   const gen=ui.gen,id=proj.id
   ui.busy.add(id);render(box,ui.ctx)
   let result
   try{result=await suggest(proj,cls,records,tl,today)}catch(e){result={error:e.message||'Could not reach OpenAlex.'}}
   if(gen!==ui.gen||!ui.ctx)return
   ui.busy.delete(id);ui.recs.set(id,result);render(box,ui.ctx)
  }
  if(busy)next.append(h('p',{class:'hint',text:'Looking up references on OpenAlex…'}))
  else if(rec?.error)next.append(h('p',{class:'hint err',text:rec.error}),h('button',{type:'button',class:'link',text:'Try again',onclick:run}))
  else if(rec){
   if(!rec.picks.length)next.append(h('p',{class:'hint',text:'No new papers found. Add a keyword or read a paper with a DOI, then try again.'}))
   for(const r of rec.picks)next.append(h('div',{class:'rec'},
    r.url?h('a',{href:r.url,target:'_blank',rel:'noopener noreferrer',text:r.title}):h('span',{class:'t',text:r.title}),
    h('small',{text:[r.meta,plural(r.cites,'citation'),r.why].filter(Boolean).join('. ')+'.'})))
   if(rec.direction)next.append(h('p',{class:'dir'},rec.direction.text,' ',
    h('a',{href:'https://scholar.google.com/scholar?q='+encodeURIComponent(rec.direction.topic+' review'),target:'_blank',rel:'noopener noreferrer',text:'Search reviews'})))
   next.append(h('p',{class:'hint'},(rec.mode==='search'?'Based on the project title and keywords':'Based on the references of '+plural(rec.used,'paper'))+
    ', checked '+rec.checked.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+'. ',h('button',{type:'button',class:'link',text:'Refresh',onclick:run})))
  }else{
   next.append(h('button',{type:'button',text:'Suggest next reads',onclick:run}),
    h('p',{class:'hint',text:'Looks up what this project’s papers cite on OpenAlex.'}))
  }
  col.append(next)
  col.append(paperList(g.papers,proj.id))
  grid.append(col)
 }
 if(unassigned.length){
  grid.append(h('div',{class:'proj',style:{'--c':GREY}},h('h3',{class:'pname static',text:'Unassigned'}),
   h('p',{class:'pstats',text:(unassigned.length===1?'1 paper matches':unassigned.length+' papers match')+' no project keywords. Add a keyword to a project, or pick a project below.'}),
   paperList(unassigned,NONE,true)))
 }
 box.append(h('p',{class:'kwnote'},'Each word of a project title is a keyword, and you can add your own under each title. Matching ignores case and plurals, and a trailing * matches a word stem, as in supercond*. A paper goes to the project whose keywords it matches most strongly in its title, notes and review. Use the menu next to any paper to move it by hand.'),grid)

 function paperList(papers,gid,open){
  const list=h('details',{class:'plist',open:open||null},h('summary',{text:'Papers ('+papers.length+')'}))
  if(!papers.length)list.append(h('p',{class:'hint',text:'Papers matched to this project appear here.'}))
  for(const p of [...papers].sort((a,b)=>String(tl.get(b.id).last).localeCompare(String(tl.get(a.id).last)))){
   const t=tl.get(p.id),c=cls.get(p.id),cov=t.steps.length?t.steps.at(-1).coverage:0
   const sel=h('select',{'aria-label':'Project for '+short(p.title,40),onchange:e=>{
    const v=e.target.value;if(v)config.assign[p.id]=v;else delete config.assign[p.id];changed()}},
    h('option',{value:'',text:'Auto'}),...config.projects.map(x=>h('option',{value:x.id},nameOf(x.id))),h('option',{value:NONE,text:'No project'}))
   sel.value=c.how==='manual'?(config.assign[p.id]||''):''
   const why=c.how==='manual'?'set by you':c.hit.length?'matched '+c.hit.slice(0,4).join(', '):'no keyword match'
   list.append(h('div',{class:'row'},
    h('div',{},h('button',{type:'button',class:'t',text:p.title,onclick:()=>ctx.open(p.id)}),
     h('div',{class:'meter','aria-hidden':'true'},h('i',{style:{width:Math.round(cov*100)+'%'}})),
     h('small',{text:Math.round(cov*100)+'% of pages'+(t.last?', last read '+fmtDay(t.last):'')+', '+why})),sel))
  }
  return list
 }
 for(const [k,v] of drafts){const el=box.querySelector('[data-focus="'+CSS.escape(k)+'"]');if(el&&k!==pick&&!(k===keep&&ui.cleared===k)&&el.value!==v){el.value=v;if(el.tagName==='TEXTAREA')requestAnimationFrame(()=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'})}}
 ui.cleared=null
 if(keep){const el=box.querySelector('[data-focus="'+CSS.escape(keep)+'"]');if(el){el.focus();if(keep===pick)el.select()}}
}
function rename(box,config){
 for(const el of box.querySelectorAll('[data-pname]')){const p=config.projects.find(x=>x.id===el.dataset.pname);if(p)el.textContent=p.title}
}
function sanitize(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.projects))return defaults()
 const out={version:1,projects:[],assign:{}},ids=new Set()
 for(const p of raw.projects.slice(0,16)){
  const id=String(p?.id||'');if(!/^[a-z0-9]{1,24}$/.test(id)||ids.has(id))continue;ids.add(id)
  const kw=[...new Set((Array.isArray(p.keywords)?p.keywords:[]).map(k=>String(k).trim().slice(0,60)).filter(Boolean))].slice(0,100)
  const c=Number.isInteger(p.color)?((p.color%PALETTE.length)+PALETTE.length)%PALETTE.length:out.projects.length%PALETTE.length
  out.projects.push({id,title:String(p.title||'Untitled project').trim().slice(0,120)||'Untitled project',keywords:kw,color:c})
 }
 if(raw.assign&&typeof raw.assign==='object')for(const [k,v] of Object.entries(raw.assign))if(/^[0-9a-f]{64}$/.test(k)&&(v===NONE||ids.has(v)))out.assign[k]=v
 return out
}
function reset(){ui.gen++;ui.ctx=null;ui.recs.clear();ui.busy.clear();if(figureObserver){figureObserver.disconnect();figureObserver=null}}
function projectOf(records,config,id){const c=classify(records,config).get(id);if(!c)return null;const p=config.projects.find(x=>x.id===c.project);return {name:p?p.title:'Unassigned',how:c.how,hit:c.hit}}
return {render,rename,sanitize,defaults,reset,projectOf}
})()
