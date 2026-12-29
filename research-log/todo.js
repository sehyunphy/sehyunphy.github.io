'use strict'
// To-do tab: shows todo.json, which the daily digest keeps up to date from email. Read only.
const TODO=(()=>{
const DAY=864e5
const num=s=>Date.parse(s+'T00:00:00Z')/DAY
const isDay=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')
const list=x=>Array.isArray(x)?x:[]
function h(tag,cls,text,parent){
 const e=document.createElement(tag);if(cls)e.className=cls
 if(text)e.textContent=text
 if(parent)parent.append(e);return e
}
const inDays=n=>n<0?'overdue by '+-n+'d':n===0?'today':'in '+n+'d'
function task(t,today,parent){
 const p=Math.max(0,Math.min(100,Number(t.progress)||0)),box=h('li','task'+(t.done?' done':''),'',parent)
 const head=h('div','thead','',box)
 h('span','tid','#'+t.id,head)
 if(t.tag)h('span','ttag',t.tag,head)
 h('span','ttitle',t.title,head)
 const row=h('div','trow','',box),scale=h('div','scale','',row)
 scale.setAttribute('role','progressbar');scale.setAttribute('aria-label','Progress of task '+t.id)
 for(const [k,v] of [['min',0],['max',100],['now',p]])scale.setAttribute('aria-value'+k,v)
 h('i','','',scale).style.width=p+'%'
 h('b','',p+'%',row)
 const bits=[]
 if(t.by)bits.push(t.by==='you'?'set by you':'AI estimate')
 if(t.done)bits.push('finished '+t.done)
 else{
  if(isDay(t.due))bits.push('due '+t.due+' ('+inDays(num(t.due)-num(today))+')')
  if(isDay(t.created)&&t.created<today)bits.push('unfinished for '+(num(today)-num(t.created))+'d')
 }
 const meta=h('small','',bits.join(' · '),row)
 if(!t.done&&isDay(t.due)&&num(t.due)-num(today)<=3)meta.className='late'
 if(t.reason)h('p','treason',t.reason,box)
 const logs=list(t.log)
 if(logs.length){
  const ul=h('ul','tlog','',box)
  for(const x of logs){const li=h('li','','',ul);h('small','',x.date,li);li.append(' '+x.text);h('small','',' '+x.progress+'%',li)}
 }
 if(t.next&&!t.done)h('p','tnext','Next: '+t.next,box)
}
function render(box,data,today){
 box.replaceChildren()
 if(!data){h('p','lede','No to-do list yet. It appears after the first daily digest reads your message.',box);return}
 const tasks=list(data.tasks),open=tasks.filter(t=>!t.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||a.created.localeCompare(b.created)||a.id-b.id)
 const done=tasks.filter(t=>t.done).sort((a,b)=>b.done.localeCompare(a.done))
 h('p','lede',open.length+' open, '+done.length+' finished.'+(data.updated?' Last message read '+data.updated.slice(0,16).replace('T',' ')+'.':''),box)
 const cols=h('div','todocols','',box),main=h('section','','',cols),side=h('aside','','',cols)
 h('h3','','Things to do',main)
 const ol=h('ol','tasks','',main);for(const t of open)task(t,today,ol)
 if(!open.length)h('p','hint','Nothing open. Add tasks from the daily digest email.',main)
 if(done.length){
  const d=h('details','','',main);h('summary','','Finished ('+done.length+')',d)
  const dl=h('ol','tasks','',d);for(const t of done)task(t,today,dl)
 }
 if(list(data.suggestions).length){
  h('h3','','Suggested next',side)
  for(const s of data.suggestions){const r=h('div','sug','',side);h('div','',s.title,r);h('small','',s.why,r)}
 }
 const soon=list(data.events).filter(e=>isDay(e.date)&&e.date>=today).sort((a,b)=>a.date.localeCompare(b.date))
 if(soon.length){
  h('h3','','Coming up',side)
  for(const e of soon){const r=h('div','sug','',side);h('small','',e.date+' · '+inDays(num(e.date)-num(today)),r);h('div','',e.title,r)}
 }
}
return {render}
})()
