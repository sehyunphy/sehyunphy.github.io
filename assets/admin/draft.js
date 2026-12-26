(()=>{
'use strict'
const $=id=>document.getElementById(id)
const base='https://github.com/sehyunphy/sehyunphy.github.io/'
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(new Date())
const uid=crypto.randomUUID().slice(0,8)
let imageURL=''
function refresh(){
 const k=$('kind').value,blog=k==='blog',writing=blog||k==='review'
 $('date').textContent=day()
 $('writing').hidden=$('actions').hidden=!writing
 $('photo').hidden=!blog
 $('upload').hidden=writing
 $('upload').href=base+'upload/main/'+(k==='pdf'?'review-pdfs':'files')
 $('heading').textContent=writing?$('title').value||'Untitled':k==='pdf'?'PDF review':'Public files'
 $('copy').textContent=writing?$('body').value:k==='pdf'?'Choose a PDF on GitHub. The filename becomes the review title. Use underscores for spaces.':'Choose your files on GitHub. They appear on the Files page after deployment.'
 $('guide').textContent=writing?'Copy the draft, paste it into the GitHub editor with Ctrl+V or ⌘V, then commit. The filename is filled in for you.':'Sign in on GitHub, select files and commit them to main.'
 $('pictures').hidden=!blog
 $('notice').textContent=''
}
function draft(){
 const title=$('title').value.trim(),body=$('body').value.trim(),blog=$('kind').value==='blog'
 const photo=blog&&$('uploads').files[0]
 if(!title||!body&&!photo)throw Error('Add a title and text or a photo.')
 if(/[<>]/.test(title)||/github_pat_|gh[pousr]_|{%|{{|<\s*\/?\s*[a-z]/i.test(title+'\n'+body))throw Error('Remove credentials, HTML or Liquid tags.')
 if(photo&&!/^[\p{L}\p{N}_.-]+\.(jpg|jpeg|png|webp)$/iu.test(photo.name))throw Error('Use a JPG, PNG or WebP filename with letters, numbers, underscores or hyphens.')
 const slug=title.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,48)||'entry'
 const filename=day()+'-'+slug+'-'+uid+'.md'
 const lines=['---','layout: '+(blog?'post':'review'),'title: '+JSON.stringify(title),'date: '+day()]
 if(photo)lines.push('image: '+JSON.stringify('/assets/blog/'+photo.name))
 return {filename,folder:blog?'_posts':'_reviews',text:lines.concat(['---','',body,'']).join('\n')}
}
$('uploads').onchange=()=>{
 const photo=$('uploads').files[0]
 if(imageURL)URL.revokeObjectURL(imageURL)
 $('pictures').replaceChildren()
 $('photoLink').hidden=$('photoHelp').hidden=!photo
 if(photo){
  const img=document.createElement('img')
  img.src=imageURL=URL.createObjectURL(photo);img.alt=photo.name;$('pictures').append(img)
 }
 refresh()
}
$('kind').onchange=$('title').oninput=$('body').oninput=refresh
$('prepare').onclick=()=>{
 let data
 try{data=draft()}catch(e){$('notice').textContent=e.message;return}
 if(!navigator.clipboard){$('notice').textContent='Clipboard unavailable. Download the Markdown file instead.';return}
 const copying=navigator.clipboard.writeText(data.text)
 const url=base+'new/main/'+data.folder+'?filename='+encodeURIComponent(data.filename)
 const link=document.createElement('a')
 link.href=url;link.target='_blank';link.rel='noopener';link.textContent='Open editor ↗'
 $('notice').replaceChildren(link)
 copying.then(()=>{link.before('Copied. Paste the draft in GitHub. ');link.click()}).catch(()=>{link.before('Copy failed. Download the Markdown file and copy its contents. ')})
}
$('save').onclick=()=>{
 try{
  const data=draft(),a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data.text],{type:'text/markdown'}))
  a.download=data.filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  const link=document.createElement('a')
  link.href=base+'upload/main/'+data.folder;link.target='_blank';link.rel='noopener';link.textContent='Upload the downloaded file ↗'
  $('notice').replaceChildren(link)
 }catch(e){$('notice').textContent=e.message}
}
refresh()
})()