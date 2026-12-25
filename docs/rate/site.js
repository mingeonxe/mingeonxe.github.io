'use strict'
const $ = (sel, scope=document) => scope.querySelector(sel)
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const menu = $('#menu')
function expandMenu(open){
  menu.setAttribute('aria-expanded',String(open))
  $('#links').classList.toggle('open',open)
}
menu.onclick=()=>expandMenu(menu.getAttribute('aria-expanded')==='false')
document.addEventListener('click',e=>{if(!menu.contains(e.target))expandMenu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){expandMenu(false);menu.focus()}})
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('pre').textContent)
    $('.bib span').textContent='Citation copied.'
  }catch{
    const r=document.createRange()
    r.selectNodeContents($('pre'))
    getSelection().removeAllRanges()
    getSelection().addRange(r)
    $('.bib span').textContent='Citation selected. Use Copy on your device.'
  }
}
function onView(node,fn,margin='250px'){
  const observer=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting){observer.disconnect();fn()}
  },{rootMargin:margin})
  observer.observe(node)
}
const paths={play:'M6 3L21 12L6 21Z',pause:'M5 4h5v16H5zM14 4h5v16h-5z',prev:'M6 4H4v16h2zm14 0L7 12l13 8z',next:'M18 4h2v16h-2zM4 4l13 8L4 20z'}
function icon(symbol){return '<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="'+paths[symbol]+'"/></svg>'}
function movie(root,key,start,desc,labels,auto=false){
  const main=key==='hero',feature=main||key==='jump'
  root.className='player'
  root.innerHTML='<div class="headings">'+labels.map(label=>'<span>'+label+'</span>').join('')+'</div>'+
    '<div class="scene"><video playsinline muted loop preload="none" width="'+(feature?1680:1760)+'" height="'+(feature?464:760)+'" aria-label="'+desc+'"></video></div>'+
    '<div class="controls" role="group" aria-label="'+desc+' controls">'+
    '<button data-play aria-label="Play">'+icon('play')+'</button><button data-prev aria-label="Previous frame">'+icon('prev')+'</button><button data-next aria-label="Next frame">'+icon('next')+'</button>'+
    '<input type="range" min="0" max="59" value="0" aria-label="Frame in clip"><span class="frame"></span>'+
    '<select aria-label="Playback speed"><option value=".25">0.25×</option><option value=".5">0.5×</option><option value=".8">0.8×</option><option selected value="1">1×</option><option value="1.5">1.5×</option></select></div>'
  const video=$('video',root),play=$('[data-play]',root),slider=$('input',root),frame=$('.frame',root)
  let active=true,visible=false,shouldPlay=auto&&!reduce.matches,pending=null
  const show=n=>{
    frame.textContent='Frame '+(start+n)
    slider.value=n
    slider.setAttribute('aria-valuetext',frame.textContent)
    if(!feature)root.dispatchEvent(new CustomEvent('clipframe',{detail:n}))
  }
  const current=()=>Math.min(59,Math.floor(video.currentTime*10+.0001))
  show(0)
  const src='media/'+key+'.mp4'
  video.dataset.clip=src
  const controller=new AbortController()
  let objectURL, loading
  // Keep precise seeking on static hosts that do not support range requests.
  function load(){
    if(loading)return loading
    video.poster='media/'+key+'.webp'
    loading=fetch(src,{signal:controller.signal}).then(r=>{
      if(!r.ok)throw new Error('Clip unavailable')
      return r.blob()
    }).then(blob=>{
      if(!active)return
      objectURL=URL.createObjectURL(blob)
      video.preload='auto'
      video.src=objectURL
      video.playbackRate=+$('select',root).value
      if(visible&&shouldPlay)run()
    }).catch(()=>{
      if(!active)return
      loading=null
      frame.textContent='Retry play'
    })
    return loading
  }
  function run(){
    if(!objectURL){load();return}
    video.play().catch(()=>{if(active&&video.paused)button()})
  }
  function button(){
    play.innerHTML=icon(video.paused?'play':'pause')
    play.setAttribute('aria-label',video.paused?'Play':'Pause')
  }
  function seek(n){
    shouldPlay=false
    video.pause()
    load()
    n=Math.max(0,Math.min(59,n))
    show(n)
    if(video.readyState===0){pending=n}
    else{pending=null;video.currentTime=(n+.25)/10}
  }
  video.onloadedmetadata=()=>{
    if(pending!==null){video.currentTime=(pending+.25)/10;pending=null}
  }
  video.onplay=button
  video.onpause=button
  video.onseeked=()=>show(current())
  if(!video.requestVideoFrameCallback)video.ontimeupdate=()=>{if(!video.paused)show(current())}
  if(video.requestVideoFrameCallback){
    const sync=(_,m)=>{
      if(!active)return
      if(!video.paused)show(Math.round(m.mediaTime*10))
      video.requestVideoFrameCallback(sync)
    }
    video.requestVideoFrameCallback(sync)
  }
  play.onclick=()=>{shouldPlay=video.paused;if(shouldPlay)run();else video.pause()}
  $('[data-prev]',root).onclick=()=>seek((pending??current())-1)
  $('[data-next]',root).onclick=()=>seek((pending??current())+1)
  slider.oninput=()=>seek(+slider.value)
  $('select',root).onchange=e=>{video.playbackRate=+e.target.value}
  const watch=new IntersectionObserver(([e])=>{
    if(!active)return
    visible=e.isIntersecting
    if(visible){load();if(shouldPlay)run()}else video.pause()
  })
  watch.observe(root)
  const stop=()=>{if(reduce.matches){shouldPlay=false;video.pause()}}
  reduce.addEventListener('change',stop)
  if(main)load()
  return {seek,paused:()=>video.paused,index:()=>Number(slider.value),dispose(){active=false;watch.disconnect();reduce.removeEventListener('change',stop);video.pause();controller.abort();video.removeAttribute('src');video.load();if(objectURL)URL.revokeObjectURL(objectURL)}}
}
movie($('#hero'),'hero',212,'S31 jumping in place, synchronized front views',['Radar input','<b class="rate">RaTE</b>','LiDAR reference'],true)
const jump=movie($('#jump'),'jump',197,'Jump with and without time awareness',['<b class="without">RaTE w/o time-aware</b>','<b class="rate">RaTE</b>','LiDAR reference'])
$('#jumpTo').onclick=()=>{jump.seek(15);$('#jump').scrollIntoView({block:'center'})}
document.addEventListener('focusin',ev=>{
  if(!ev.target.closest('header')&&menu.getAttribute('aria-expanded')==='true')expandMenu(false)
})

// Preserve the manuscript's full table. On narrow screens show one group of
// columns at a time so that the same measure lines up for all models.
const measureGroups={
  'main-table':[
    ['Arms',[3,4],'Fair placement · precision and recall at 5 cm'],
    ['Legs',[5,6],'Fair placement · precision and recall at 5 cm'],
    ['Shape',[7,8],'Fair placement · our LiDAR reference'],
    ['Position',[9],'Predicted position · horizontal centroid error'],
    ['CD / EMD',[1,2],'mmWaveFlow protocol · 10⁻² m²']
  ],
  ablations:[
    ['Precision',[2,3],'Arm precision · fair placement'],
    ['Recall',[5,6],'Arm recall · fair placement'],
    ['Out10',[8,9],'Predicted position · points outside the body'],
    ['P range',[1,4],'Precision · range across training seeds'],
    ['R range',[1,7],'Recall · range across training seeds']
  ],
  rooms:[
    ['F-scores',[4,5],'Matching tolerance in cm'],
    ['CD-L1',[1],'Mean and range across training seeds'],
    ['Distances',[2,3],'Accuracy and completeness']
  ],
  robust:[
    ['Positioned',[1,2],'At the predicted position'],
    ['Out10',[3],'Predicted position · points outside the body'],
    ['Fair',[4,5],'Arm precision and recall · fair placement']
  ]
}
for(const [id,groups] of Object.entries(measureGroups)){
  const table=$('#'+id), area=table.parentElement
  const media=matchMedia(['robust','rooms'].includes(id)?'(max-width:750px)':'(max-width:1100px)')
  const control=document.createElement('div')
  control.className='measures'
  control.setAttribute('role','group')
  control.setAttribute('aria-label',table.caption.textContent+' · choose measures')
  const hint=document.createElement('div')
  hint.className='measureHint'
  hint.setAttribute('role','status')
  let chosen=0
  const buttons=groups.map(([name],index)=>{
    const button=document.createElement('button')
    button.textContent=name
    button.setAttribute('aria-controls',id)
    button.onclick=()=>{chosen=index;update()}
    control.append(button)
    return button
  })
  area.prepend(control,hint)
  function update(){
    const compact=media.matches
    control.hidden=hint.hidden=!compact
    area.classList.toggle('compact',compact)
    const [,columns,desc]=groups[chosen]
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===chosen)))
    hint.textContent=desc
    for(const row of table.rows){
      if(row.classList.contains('protocol')){row.hidden=compact;continue}
      for(const cell of row.cells)cell.hidden=compact&&cell.cellIndex!==0&&!columns.includes(cell.cellIndex)
    }
  }
  media.addEventListener('change',update)
  update()
}

function openResult(hash){
  const entry=document.getElementById(hash.slice(1))
  if(!entry?.matches('#results > details'))return
  entry.open=true
  $('summary',entry).focus({preventScroll:true})
  entry.scrollIntoView()
}
for(const link of document.querySelectorAll('.resultLinks a')){
  link.onclick=()=>openResult(link.hash)
}
window.addEventListener('hashchange',()=>openResult(location.hash))
if(location.hash)openResult(location.hash)
