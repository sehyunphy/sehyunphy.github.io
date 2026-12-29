const endpoint='https://api.github.com/repos/sehyunphy/sho-research-log'
const CONFIG='/contents/projects.json'
async function api(token,path='',method='GET',body){
 if(!token)throw Error('Connect GitHub first.')
 let r=await fetch(endpoint+path,{method,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',body:body?JSON.stringify(body):undefined})
 if(!r.ok){
  if(r.status===404&&method==='GET'&&path.startsWith('/contents/'))return null
  throw Error('GitHub '+r.status+' · '+(r.status===409?'Reload and try again.':'Check access to sho-research-log and Contents permissions.'))
 }
 return r.json()
}
async function verify(t){
 let r=await api(t)
 if(!r.private||r.id!==1514629605||r.full_name!=='sehyunphy/sho-research-log')throw Error('Private repository check failed.')
}
function route(id){
 if(!/^[0-9a-f]{64}$/.test(id))throw Error('Invalid paper ID')
 return '/contents/papers/'+id+'.json'
}
const decode=b64=>new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g,'')),x=>x.charCodeAt(0)))
const encode=text=>{let bytes=new TextEncoder().encode(text);return {bytes,content:btoa(Array.from(bytes,v=>String.fromCharCode(v)).join(''))}}
async function readRemote(t,id){
 let file=await api(t,route(id))
 if(!file)return {data:{days:{}}}
 if(!file.content)throw Error('Cannot read existing record. Kept it unchanged.')
 let data=JSON.parse(decode(file.content))
 if(data.id!==id||!data.days)throw Error('Unexpected record. Kept it unchanged.')
 return {data,sha:file.sha}
}
async function writeRemote(t,id,data,sha){
 let {bytes,content}=encode(JSON.stringify(data))
 if(bytes.length>950000)throw Error('Record too large. Shorten notes before syncing.')
 await verify(t)
 return api(t,route(id),'PUT',{message:'Update private reading record',sha,content})
}
async function readConfig(t){
 let file=await api(t,CONFIG)
 if(!file)return {data:SHO.defaults()}
 if(!file.content)throw Error('Cannot read projects.json. Kept it unchanged.')
 let raw
 try{raw=JSON.parse(decode(file.content))}catch{throw Error('projects.json is not valid JSON. Fix or delete it in sho-research-log.')}
 return {data:SHO.sanitize(raw),sha:file.sha}
}
async function writeConfig(t,data,sha){
 let {bytes,content}=encode(JSON.stringify(data,null,1))
 if(bytes.length>200000)throw Error('Project list too large.')
 await verify(t)
 return api(t,CONFIG,'PUT',{message:'Update research projects',sha,content})
}
async function readTodo(t){
 let file=await api(t,'/contents/todo.json')
 try{return file?.content?JSON.parse(decode(file.content)):null}catch{return null}
}
function localDay(){let d=new Date();return [d.getFullYear(),String(1+d.getMonth()).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function drawGraph(doc,box,map,go){
 box.replaceChildren()
 let el=(tag,parent,txt='')=>{let e=doc.createElementNS('http://www.w3.org/1999/xhtml',tag);e.textContent=txt;parent.append(e);return e}
 let info=el('p',box,'Select a reference to see which passages link it to others. Each line means the two numbers were marked together.')
 if(!map.numbers.length){info.textContent='Add a reference or citation group first.';return}
 let svg=(tag,parent,att)=>{let e=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(let k in att)e.setAttribute(k,att[k]);parent.append(e);return e}
 let canvas=svg('svg',box,{viewBox:'0 0 680 430',width:'100%'});canvas.style.cssText='display:block;max-height:52vh;background:#101f31;border-radius:12px'
 let sel=el('select',box);sel.setAttribute('aria-label','Focus reference')
 for(let n of [0,...map.numbers])el('option',sel,n?'Focus ['+n+']':'All references').value=n
 let detail=el('div',box)
 function paint(){
  canvas.replaceChildren();detail.replaceChildren()
  let focus=+sel.value,groups=map.groups.filter(g=>!focus||g.nums.includes(focus))
  let ids=focus?[...new Set([focus,...groups.flatMap(g=>g.nums)])]:map.numbers
  let show=ids.slice(0,56),pos=new Map(),edges=new Map()
  show.forEach((n,i)=>{
   let a=2*Math.PI*i/show.length-Math.PI/2
   pos.set(n,focus&&i===0?[340,215]:[340+300*Math.cos(a),215+185*Math.sin(a)])
  })
  for(let g of groups){
   let nums=g.nums.filter(n=>pos.has(n))
   for(let a of nums)for(let b of nums)if(a<b&&(!focus||a===focus||b===focus)){
    let k=a+'-'+b,o=edges.get(k)||{a,b,count:0,color:g.color};o.count++;edges.set(k,o)
   }
   let row=el('p',detail),label='p. '+g.page+' · '+g.label
   if(go)el('button',row,label).onclick=()=>go(g.page);else el('strong',row,label)
   row.append(doc.createTextNode('  '+g.text))
  }
  for(let {a,b,count,color} of edges.values()){
   let [x1,y1]=pos.get(a),[x2,y2]=pos.get(b)
   let l=svg('line',canvas,{x1,y1,x2,y2,stroke:/^#[a-f0-9]{6}$/i.test(color)?color:'#82d3dd','stroke-opacity':focus?0.9:0.45,'stroke-width':Math.min(6,1+count)})
   svg('title',l,{}).textContent=count+' shared passage(s)'
  }
  for(let [n,[x,y]] of pos){
   let g=svg('g',canvas,{cursor:'pointer'});svg('circle',g,{cx:x,cy:y,r:show.length>36?11:16,fill:n===focus?'#f9bf68':'#caede6'})
   svg('text',g,{x,y:y+4,'font-size':n>99?9:12,'text-anchor':'middle',fill:'#0e2531'}).textContent=n
   g.onclick=()=>{sel.value=n===focus?0:n;paint()}
  }
  if(ids.length>56)el('p',detail,'Showing 56 of '+ids.length+'. Choose any number from the menu to focus.')
  if(!groups.length)el('p',detail,'No marked passages for this selection.')
 }
 sel.onchange=paint;paint()
}
function publicPath(id){return '/contents/_reviews/sho-'+route(id).split('/').pop().replace('.json','.html')}
async function site(t,id,method='GET',body){
 let response=await fetch('https://api.github.com/repos/sehyunphy/sehyunphy.github.io'+publicPath(id),{
  method,headers:{Authorization:'Bearer '+t,Accept:'application/vnd.github+json','Content-Type':'application/json'},
  credentials:'omit',cache:'no-store',redirect:'error',body:body?JSON.stringify(body):undefined})
 if(response.status===404&&method==='GET')return null
 if(!response.ok)throw Error('Homepage returned '+response.status+'. Check Contents write access or refresh the review.')
 let file=await response.json()
 if(method==='GET'&&(!file.content||!atob(file.content).startsWith('---\nlayout: review\nsho_id: '+id+'\n')))throw Error('This path contains a different file. No changes made.')
 return file
}
async function unpublish(t,id){
 let file=await site(t,id)
 if(!file)throw Error('No matching public review found. Check GitHub access.')
 await site(t,id,'DELETE',{sha:file.sha,message:'Unpublish SHO review'})
}
const $=id=>document.getElementById(id)
const MODES=['progress','papers','daily','todo']
let session='',records=[],mode=location.hash==='#todo'?'todo':'progress',idle,epoch=0,todo=null
let cfg=null,cfgSha,dirty=false,saveTimer,saving=null,saveState='saved',saveError=''
function lock(){
 session='';epoch++;records=[];clearTimeout(idle);clearTimeout(saveTimer);$('key').value=$('find').value=$('status').textContent=''
 cfg=null;cfgSha=undefined;dirty=false;saving=null;saveState='saved';SHO.reset()
 $('items').replaceChildren();$('paper').replaceChildren();$('board').replaceChildren();$('tasks').replaceChildren();todo=null;$('lock').hidden=$('desk').hidden=true;$('gate').hidden=false
}
function touch(){if(session){clearTimeout(idle);idle=setTimeout(lock,900000)}}
for(let type of ['pointerdown','keydown','wheel'])window.addEventListener(type,touch)
window.addEventListener('pagehide',lock)
function make(parent,tag,text,fn){
 let e=document.createElement(tag);e.textContent=text||'';parent.append(e)
 if(fn)e.onclick=()=>work(e,fn);return e
}
async function work(b,fn){b.disabled=true;$('status').textContent=''
 try{await fn()}catch(e){$('status').textContent=e.message}finally{b.disabled=false}}
async function reload(){
 const t=session,stamp=++epoch
 await verify(t)
 const list=await api(t,'/contents/papers')
 let all=[]
 for(let f of list||[]){
  if(stamp!==epoch)return
  if(!/^[a-f0-9]{64}\.json$/.test(f.name))continue
  let r=await readRemote(t,f.name.slice(0,-5));if(r.sha)all.push(r)
 }
 const c=await readConfig(t),plan=await readTodo(t)
 if(stamp!==epoch)return
 todo=plan
 cfgSha=c.sha
 if(!dirty)cfg=c.data
 records=all.sort((a,b)=>(b.data.updated||'').localeCompare(a.data.updated||''));$('lock').hidden=$('desk').hidden=false;$('gate').hidden=true;touch();view()
}
$('unlock').onclick=()=>work($('unlock'),async()=>{
 session=$('key').value.trim();$('key').value='';touch()
 try{await reload()}catch(e){lock();throw e}
})
$('key').onkeydown=e=>{if(e.key==='Enter')$('unlock').click()}
$('lock').onclick=lock;$('reload').onclick=()=>work($('reload'),reload)
for(let type of MODES)$(type).onclick=()=>{mode=type;view()}
$('find').oninput=listItems

// ---------- projects board ----------
function view(){
 for(let type of MODES){$(type).className=mode===type?'active':'';$(type).setAttribute('aria-selected',String(mode===type))}
 $('board').hidden=mode!=='progress';$('tasks').hidden=mode!=='todo';$('reader').hidden=mode==='progress'||mode==='todo'
 if(mode==='progress')board();else if(mode==='todo')TODO.render($('tasks'),todo,localDay());else listItems()
}
function board(){
 SHO.render($('board'),{records:records.map(r=>r.data),config:cfg,today:localDay(),changed,open:openPaper})
 paintSave()
}
function openPaper(id){
 mode='papers';$('find').value='';view()
 let i=records.findIndex(r=>r.data.id===id),btn=$('items').children[i]
 if(btn){btn.click();btn.scrollIntoView({block:'nearest'});$('paper').scrollIntoView({block:'start'})}
}
function changed(soft){
 dirty=true;saveState='pending';clearTimeout(saveTimer);saveTimer=setTimeout(flush,1500)
 if(soft)SHO.rename($('board'),cfg);else board()
 paintSave()
}
function paintSave(){
 let box=$('savestate');if(!box)return
 box.replaceChildren();box.className=saveState
 if(saveState==='error'){
  box.append(saveError+' ')
  make(box,'button','Retry save',flush).className='link'
 }else box.textContent={pending:'Unsaved changes',saving:'Saving…',saved:cfgSha?'Projects saved':'Using default projects'}[saveState]||''
}
async function flush(){
 clearTimeout(saveTimer)
 if(saving)await saving.catch(()=>{})
 if(!dirty||!session)return
 const t=session,stamp=epoch,snapshot=JSON.stringify(cfg)
 saveState='saving';paintSave()
 saving=writeConfig(t,cfg,cfgSha)
 try{
  let res=await saving
  if(stamp!==epoch)return
  cfgSha=res?.content?.sha
  if(JSON.stringify(cfg)===snapshot){dirty=false;saveState='saved'}
  else{saveState='pending';saveTimer=setTimeout(flush,1500)}
 }catch(e){
  if(stamp!==epoch)return
  saveState='error';saveError=/^GitHub 40[134]/.test(e.message)?'Could not save. The token needs Contents read and write on sho-research-log.':e.message
 }finally{saving=null;paintSave()}
}

// ---------- papers and daily log ----------
function listItems(){
 let box=$('items');box.replaceChildren();$('paper').replaceChildren()
 let rows=records.flatMap(r=>mode==='papers'?[{r,date:''}]:Object.keys(r.data.days).map(date=>({r,date})))
 if(mode==='daily')rows.sort((a,b)=>b.date.localeCompare(a.date))
 for(let {r,date} of rows){
  let p=r.data
  if(!JSON.stringify(date?[p.title,date,p.days[date]]:p).toLowerCase().includes($('find').value.toLowerCase()))continue
  let b=make(box,'button','',()=>{for(let other of box.children)other.className='';b.className='active';show(r,date)})
  make(b,'small',date||(p.updated||'').slice(0,10));make(b,'div',p.title)
 }
 if(box.firstChild)box.firstChild.click()
 else make($('paper'),'p',records.length?'No matching entries.':'No papers yet. Use Review in Zotero to sync your first entry.')
}
function show(r,date){
 const box=$('paper'),p=r.data
 box.replaceChildren();make(box,'small',date||'PAPER REVIEW').className='cap';make(box,'h2',p.title)
 make(box,'p',[p.authors,p.doi].filter(Boolean).join(' · '))
 let proj=cfg&&SHO.projectOf(records.map(x=>x.data),cfg,p.id)
 if(proj)make(box,'p','Project: '+proj.name+(proj.how==='manual'?' (set by you)':proj.hit.length?' (matched '+proj.hit.slice(0,4).join(', ')+')':'')).className='proj-line'
 let pages=new Set(Object.values(p.days).flatMap(d=>d.pages))
 let meter=make(box,'progress');meter.max=p.total||1;meter.value=pages.size
 make(box,'small',pages.size+' of '+p.total+' pages visited · '+Object.keys(p.days).length+' reading days')
 async function change(fn,msg){
  if(msg&&!confirm(msg+' This changes the private repository. Git history and local Zotero notes are retained.'))return
  let copy=JSON.parse(JSON.stringify(p)),stamp=epoch
  if(fn){fn(copy);copy.updated=new Date().toISOString();await writeRemote(session,p.id,copy,r.sha)}
  else{await verify(session);await api(session,route(p.id),'DELETE',{sha:r.sha,message:'Remove private reading record'})}
  if(stamp===epoch)await reload()
 }
 if(!date){
  if(p.map){let details=make(box,'details');make(details,'summary','Reference map');drawGraph(document,make(details,'div'),p.map)}
  make(box,'pre',p.review||'No final review yet.')
  if(p.memos?.length){let details=make(box,'details');make(details,'summary','Private memos');for(let m of p.memos)make(details,'pre','p. '+m.page+' '+m.label+' · '+m.text)}
  make(box,'button','Unpublish from homepage',async()=>{if(confirm('Remove this review from the public site? Git history remains. Requires website Contents write access.')){await unpublish(session,p.id);$('status').textContent='Unpublished. Allow time for GitHub Pages to rebuild.'}}).className='red'
  if(p.review)make(box,'button','Delete private review',()=>change(c=>{delete c.review;delete c.map;delete c.memos},'Remove this review and map?')).className='red'
 }
 for(let key of date?[date]:Object.keys(p.days).sort().reverse()){
  let d=p.days[key];make(box,'hr');make(box,'h3',key)
  make(box,'small','Pages visited · '+d.pages.join(', '));let area=make(box,'textarea');area.value=d.text||'';area.setAttribute('aria-label','Log for '+key)
  let row=make(box,'div');row.className='bar'
  make(row,'button','Save entry',()=>change(c=>{c.days[key].text=area.value})).className='main'
  make(row,'button','Delete day',()=>change(c=>delete c.days[key],'Delete the entry for '+key+'?')).className='red'
 }
 if(!date){make(box,'hr');make(box,'button','Delete private paper and all entries',()=>change(null,'Remove this paper and every reading day? Unpublish separately if needed.')).className='red'}
}
