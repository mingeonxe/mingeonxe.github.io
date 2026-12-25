'use strict'
/* Author-only part of the Method section. method.enc = salt(16) | iv(12) | AES-256-GCM ciphertext; key = PBKDF2-SHA-256. */
{
  const box=$('#authorOnly'),form=$('form',box),pass=$('#authorKey'),keep=$('#authorKeep'),say=$('#authorSay'),slot='rate-method'
  const saved=()=>{try{return localStorage.getItem(slot)}catch{return null}}
  const store=v=>{try{v?localStorage.setItem(slot,v):localStorage.removeItem(slot)}catch{}}
  async function open(secret){
    const reply=await fetch('method.enc')
    if(!reply.ok)throw new Error('load')
    const raw=new Uint8Array(await reply.arrayBuffer())
    const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveKey'])
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:raw.slice(0,16),iterations:600000},base,{name:'AES-GCM',length:256},false,['decrypt'])
    const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(16,28)},key,raw.slice(28))
    const data=JSON.parse(new TextDecoder().decode(plain))
    let html=data.html
    for(const [name,b64] of Object.entries(data.images)){
      const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'image/png'}))
      html=html.replaceAll(name,url)
    }
    const body=$('#authorBody')
    body.innerHTML=html
    for(const a of body.querySelectorAll('figure.paper a'))a.onclick=ev=>{
      if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return
      ev.preventDefault()
      enlarge(a.href,$('b',a.closest('figure')).textContent,true)
    }
    form.hidden=true
    body.hidden=false
  }
  let busy=false
  async function attempt(secret,remember){
    if(busy)return
    busy=true
    say.textContent='Opening…'
    try{
      await open(secret)
      if(remember)store(secret)
      say.textContent=''
    }catch(e){
      if(e.name==='OperationError'){store(null);say.textContent='That password does not open this section.'}
      else say.textContent='The section could not be loaded. Try again.'
    }
    busy=false
  }
  form.onsubmit=ev=>{ev.preventDefault();attempt(pass.value.trim(),keep.checked);pass.value=''}
  box.addEventListener('toggle',()=>{if(box.open&&!form.hidden&&saved())attempt(saved(),false)})
  box.addEventListener('click',ev=>{
    if(ev.target.id!=='authorLock')return
    store(null)
    $('#authorBody').replaceChildren()
    $('#authorBody').hidden=true
    form.hidden=false
    box.open=false
  })
}
