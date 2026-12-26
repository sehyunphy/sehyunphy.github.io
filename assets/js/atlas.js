(()=>{
 const root=document.querySelector('.atlas'), get=s=>root.querySelector(s)
 const svg=get('svg'),filter=get('select'),query=get('input'),info=get('output')
 const themes={
 'Photoemission':/arpes|photoemission/i,'Cuprates':/cuprate|bi2212|ybco/i,
 'Lattice dynamics':/phonon|lattice dynamics/i,'Cavity QED':/cavit|polariton|plasmon/i,
 'Kagome':/kagome/i,'Charge order':/charge.density|cdw|charge order/i,
 'Topology':/topolog|weyl|chern|majorana/i,'Superconductivity':/superconduct|cooper pair|fese/i,
 'Ultrafast optics':/ultrafast|pump.probe|time.resolved/i
 }
 const colors=['#136d77','#ad503e','#65479d','#9a6819','#317d55','#465aae','#973675']
 const papers=[],seen=new Set(),freq=new Map()
 for(const day of JSON.parse(get('#digest').textContent)||[])for(const p of day.papers||[]){
   const key=String(p.id||p.url||p.title).replace(/v\d+$/,'')
   if(!p.title||seen.has(key))continue
   seen.add(key)
   const tags=[...new Set([...[p.keywords,p.tags].flat().filter(x=>typeof x==='string'&&x),...Object.keys(themes).filter(k=>themes[k].test(p.title))])]
   if(!tags.length)tags.push(p.categories?.[0]||'Other')
   const terms=[...new Set((p.title.toLowerCase().match(/[a-z0-9]{4,}/g)||[]).filter(w=>!/^(with|from|using|through|under|into|between|study|observation|quantum|induced|their|based|states|effect|high|tunable)$/.test(w)))]
   const authors=[p.authors||''].flat(),year=String(p.year||p.published||p.date||(/^\d{4}\./.test(key)?'20'+key.slice(0,2):day.date)).slice(0,4)
   const name=(authors[0]||'Unknown').split(',')[0].trim().split(/\s+/).pop()
   papers.push({p,tags,terms,label:name+' · '+year,search:[p.title,...authors,...tags,year].join(' ').toLowerCase()})
   for(const t of tags)freq.set(t,(freq.get(t)||0)+1)
 }
 const topics=[...freq.keys()].sort((a,b)=>freq.get(b)-freq.get(a))
 filter.add(new Option('All topics',''))
 for(const t of topics)filter.add(new Option(t+' ('+freq.get(t)+')',t))
 function el(parent,tag,attrs={},txt=''){
   const n=document.createElementNS(svg.namespaceURI,tag)
   for(const k in attrs)n.setAttribute(k,attrs[k])
   n.textContent=txt;parent.append(n);return n
 }
 let layer,z,x,y,drag,links,nodes
 function transform(){layer.setAttribute('transform','translate('+x+' '+y+') scale('+z+')')}
 function zoom(f,a=svg.clientWidth/2,b=svg.clientHeight/2){
   const next=Math.min(6,Math.max(.13,z*f))
   x=a-(a-x)*next/z;y=b-(b-y)*next/z;z=next;transform()
 }
 function show(n){
   info.replaceChildren()
   const link=document.createElement('a')
   link.textContent=n.p.title+' ↗'
   if(/^https?:\/\//i.test(n.p.url))link.href=n.p.url
   info.append(link,document.createElement('br'),n.label+' — '+n.tags.join(' · '))
   for(const l of links)l.line.setAttribute('opacity',l.a===n||l.b===n?1:.13)
   for(const a of nodes)a.dot.setAttribute('r',a===n?10:6)
 }
 function position(n){
   n.g.setAttribute('transform','translate('+n.x+' '+n.y+')')
   for(const l of n.edges){
     const i=l.a===n?1:2
     l.line.setAttribute('x'+i,n.x);l.line.setAttribute('y'+i,n.y)
   }
 }
 function draw(){
   drag=null;svg.replaceChildren();layer=el(svg,'g');links=[]
   const matches=papers.filter(n=>(!filter.value||n.tags.includes(filter.value))&&n.search.includes(query.value.trim().toLowerCase()))
   nodes=matches.slice(0,180)
   get('#count').textContent=nodes.length+' of '+matches.length+' papers'
   info.textContent=nodes.length?'Select a dot for the paper and its topics.':papers.length?'No matching papers.':'The map will appear with the first arXiv picks.'
   svg.style.display=nodes.length?'block':'none'
   if(!nodes.length)return
   const groups=new Map()
   for(const n of nodes){
     const t=filter.value||n.tags[0]
     if(!groups.has(t))groups.set(t,[])
     groups.get(t).push(n);n.edges=[]
   }
   const w=svg.clientWidth,h=svg.clientHeight
   const cols=Math.max(1,Math.round(Math.sqrt(groups.size*w/h*.68)))
   const widths=Array(cols).fill(0),heights=[],blocks=[]
   for(const [t,list] of groups){
     const i=blocks.length,c=i%cols,r=Math.floor(i/cols),m=Math.ceil(Math.sqrt(list.length*.48))
     widths[c]=Math.max(widths[c],m*145+55,t.length*10+40)
     heights[r]=Math.max(heights[r]||0,Math.ceil(list.length/m)*45+100)
     blocks.push({t,list,c,r,m})
   }
   const sum=arr=>arr.reduce((a,b)=>a+b,0)
   for(const {t,list,c,r,m} of blocks){
     const left=sum(widths.slice(0,c))+30,top=sum(heights.slice(0,r))+43,color=colors[topics.indexOf(t)%colors.length]
     el(layer,'text',{x:left,y:top,fill:color,style:'font-size:19px;font-weight:600'},t)
     list.forEach((n,i)=>Object.assign(n,{x:left+12+i%m*145,y:top+39+Math.floor(i/m)*45+(i%2)*10,color}))
   }
   nodes.forEach((a,i)=>{
     const ranked=nodes.slice(0,i).map(b=>{
       const common=a.tags.filter(t=>b.tags.includes(t)&&t!=='Other').concat(a.terms.filter(t=>b.terms.includes(t)))
       return {b,common}
     }).filter(l=>l.common.length).sort((u,v)=>v.common.length-u.common.length||Math.hypot(a.x-u.b.x,a.y-u.b.y)-Math.hypot(a.x-v.b.x,a.y-v.b.y))
     for(const {b,common} of ranked.slice(0,2)){
       const line=el(layer,'line',{stroke:'#719995','stroke-width':1.6,opacity:.52})
       el(line,'title',{},common.join(', '))
       const l={a,b,line};links.push(l);a.edges.push(l);b.edges.push(l)
     }
   })
   for(const n of nodes){
     n.g=el(layer,'g',{role:'button',tabindex:0,'aria-label':n.p.title})
     el(n.g,'title',{},n.p.title)
     n.dot=el(n.g,'circle',{r:6,fill:n.color})
     el(n.g,'text',{x:11,y:5,fill:'#203845'},n.label)
     n.g.onpointerdown=e=>start(e,n)
     n.g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();show(n)}}
     position(n)
   }
   z=Math.min(1.35,w/sum(widths),h/sum(heights));x=(w-z*sum(widths))/2;y=(h-z*sum(heights))/2;transform()
 }
 function start(e,n){
   e.stopPropagation();svg.setPointerCapture(e.pointerId)
   drag={n,x:e.clientX,y:e.clientY};if(n)show(n)
 }
 svg.onpointerdown=e=>start(e,null)
 svg.onpointermove=e=>{
   if(!drag)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y,n=drag.n
   if(n){n.x+=dx/z;n.y+=dy/z;position(n)}else{x+=dx;y+=dy;transform()}
   drag.x=e.clientX;drag.y=e.clientY
 }
 svg.onlostpointercapture=svg.onpointercancel=svg.onpointerup=()=>drag=null
 svg.addEventListener('wheel',e=>{e.preventDefault();const b=svg.getBoundingClientRect();zoom(e.deltaY>0?.88:1.14,e.clientX-b.left,e.clientY-b.top)},{passive:false})
 const [minus,plus,reset]=root.querySelectorAll('button')
 minus.onclick=()=>zoom(.8);plus.onclick=()=>zoom(1.25)
 reset.onclick=()=>{filter.value=query.value='';draw()}
 filter.onchange=query.oninput=draw;window.addEventListener('resize',draw);draw()
})()
