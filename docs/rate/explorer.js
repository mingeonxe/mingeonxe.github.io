'use strict'
const actions=['Stretching','Chest expansion (horizontal)','Chest expansion (vertical)','Torso twist (left)','Torso twist (right)','Walking in place','Limb extension (left)','Limb extension (right)','Front lunge (left)','Front lunge (right)','Limb extension (both)','Squat','Raise left hand','Raise right hand','Side lunge (left)','Side lunge (right)','Wave left hand','Wave right hand','Pick up an object','Throw left','Throw right','Kick left','Kick right','Stretch left','Stretch right','Jump in place','Bow']
const titles=['Depth','Radar','LiDAR','<b class="flow">mmWave<wbr>Flow</b>','<b class="rate">RaTE</b>','<b class="track">RaTE+<wbr>Track</b>']
const modelNames=['Depth','Radar','LiDAR','mmWaveFlow (our reproduction)','RaTE','RaTE+Track']
const legend='<div class="hint"><span>Top · front</span><span>Bottom · side</span><div>Point age</div><div class="swatches" aria-label="Age 0, 1, 2, 3, 4 or more"><i>0</i><i>1</i><i>2</i><i>3</i><i>4+</i></div></div>'
const option=(v,name)=>'<option value="'+v+'">'+name+'</option>'
const code=(prefix,num)=>prefix+String(num).padStart(2,'0')
const action=e=>actions[+e.name.slice(-2)-1]
const label=e=>e.name+' · '+action(e)+' · '+(e.clip?'Frames '+e.start+'–'+(e.start+59):'Frame '+e.start)
const gallery=$('#gallery')
const zoom=document.createElement('dialog')
zoom.innerHTML='<div class="dialogbar"><strong></strong><button>Close ×</button></div><div class="magnified" tabindex="0"></div>'
document.body.append(zoom)
zoom.setAttribute('aria-label','Enlarged figure')
$('button',zoom).onclick=()=>zoom.close()
zoom.addEventListener('close',()=>$('.magnified',zoom).replaceChildren())
function enlarge(src,alt,wide=false){
  $('strong',zoom).textContent=alt
  const area=$('.magnified',zoom)
  const img=new Image()
  img.src=src
  img.alt=alt
  img.className=wide?'wide':''
  area.replaceChildren(img)
  zoom.showModal()
  area.scrollTo(0,0)
}
for(const a of document.querySelectorAll('figure.paper a')){
  a.onclick=ev=>{
    if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return
    ev.preventDefault()
    enlarge(a.href,$('b',a.closest('figure')).textContent,true)
  }
}
function setup(entries){
  gallery.innerHTML='<div class="toolbar"><button id="filterButton" aria-expanded="false" aria-controls="options"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M1 5h5m4 0h9M1 15h10m4 0h4"/><circle cx="8" cy="5" r="2"/><circle cx="13" cy="15" r="2"/></svg>Filters</button><span id="filtersActive"></span><span role="status" id="matches"></span></div>'+
    '<div class="filters" id="options" hidden>'+
    '<label>Format<select id="format"><option value="">All examples</option><option value="still">Stills</option><option value="clip">Clips</option></select></label>'+
    '<label>Action<select id="action">'+option('','All actions')+actions.map((s,i)=>option(code('A',i+1),code('A',i+1)+' · '+s)).join('')+'</select></label>'+
    '<label>Participant<select id="person">'+option('','All participants')+Array.from({length:10},(_,i)=>option('S'+(31+i),'S'+(31+i))).join('')+'</select></label>'+
    '<button id="clear">Reset filters</button></div>'+
    '<div class="picker"><button id="previous" aria-label="Previous example">←</button><select id="example" aria-label="Choose example"></select><button id="following" aria-label="Next example">→</button></div>'+
    '<div id="chosen"><div class="sceneBar"><p id="identity"></p><label><input type="checkbox" id="track"> Show RaTE+Track</label></div>'+
    '<div id="comparison"></div><div id="scores"></div></div>'
  const format=$('#format'),act=$('#action'),person=$('#person'),select=$('#example'),check=$('#track')
  const filterButton=$('#filterButton')
  function expandFilters(open){
    filterButton.setAttribute('aria-expanded', String(open))
    $('#options').hidden=!open
  }
  filterButton.onclick=()=>expandFilters($('#options').hidden)
  $('#options').onkeydown=event=>{
    if(event.key==='Escape'){expandFilters(false);filterButton.focus()}
  }
  let pool,player,current
  let gallerySeen=false
  onView(gallery,()=>{
    gallerySeen=true
    for(const img of gallery.querySelectorAll('img[data-src]'))img.src=img.dataset.src
  },'60px')
  const fits=(e,except)=> (except===format||!format.value||format.value===(e.clip?'clip':'still'))&&
    (except===act||!act.value||e.name.endsWith(act.value))&&(except===person||!person.value||e.name.startsWith(person.value))
  function filter(id){
    for(const control of [format,act,person]){
      for(const o of control.options)if(o.value)o.disabled=!entries.some(e=>fits(e,control)&&(control===format?(e.clip?'clip':'still')===o.value:e.name.includes(o.value)))
    }
    pool=entries.filter(e=>fits(e))
    $('#filtersActive').textContent=[format.value?format.selectedOptions[0].textContent:'',act.value,person.value].filter(Boolean).join(' · ')
    select.innerHTML=pool.map(e=>option(e.id,'#'+e.id+' · '+action(e)+(e.clip?' · Clip':''))).join('')
    for(const choice of select.options){
      const entry=entries[choice.value-1]
      choice.setAttribute('aria-label','#'+entry.id+' · '+label(entry))
    }
    select.value=pool.find(e=>e.id===id)?.id||pool[0]?.id||''
    choose()
  }
  function choose(){
    player?.dispose()
    player=null
    current=pool[select.selectedIndex]
    const e=current
    $('#matches').textContent=pool.length+' '+(pool.length===1?'match':'matches')
    $('#previous').disabled=$('#following').disabled=pool.length<2
    $('#chosen').hidden=!e
    $('#orbit').hidden=!e
    if(!e)return
    $('#identity').innerHTML='Sheet '+e.sheet+' · '+e.name+' · <span class="unit">'+(e.clip?'Frames '+e.start+'–'+(e.start+59):'Frame '+e.start)+'</span>'
    $('#identity').setAttribute('aria-live','polite')
    for(const link of document.querySelectorAll('[data-example]'))link.setAttribute('aria-pressed',String(+link.dataset.example===e.id))
    check.parentNode.hidden=e.id>40
    const target=$('#comparison')
    target.replaceChildren()
    const track=e.id<=40&&check.checked
    if(e.clip){
      const holder=document.createElement('div')
      target.append(holder)
      player=movie(holder,e.id,e.start,label(e),titles.slice(0,5))
      $('.scene',holder).insertAdjacentHTML('beforeend',legend)
      holder.addEventListener('clipframe',ev=>{
        if(current===e)selectPose(ev.detail)
      })
      const bar=document.createElement('div')
      bar.className='clipnav'
      target.append(bar)
      const magnify=document.createElement('select')
      magnify.setAttribute('aria-label','Magnify a video column')
      magnify.innerHTML=option('','All views')+option('body','Compare with LiDAR')+['Depth','Radar','LiDAR','mmWaveFlow','RaTE'].map((n,i)=>option(i,'Zoom · '+n)).join('')
      const inspect=document.createElement('a')
      inspect.href='#orbit'
      inspect.textContent='Rotate this frame in 3D ↓'
      inspect.onclick=focusOrbit
      bar.append(magnify,inspect)
      magnify.onchange=()=>{
        const scene=$('.scene',holder)
        const triple=magnify.value==='body'
        const single=!triple&&magnify.value!==''
        scene.classList.toggle('enlarged',single)
        scene.classList.toggle('triple',triple)
        scene.classList.toggle('depthOnly',magnify.value==='0')
        scene.style.setProperty('--offset',(single?-20*Number(magnify.value):0)+'%')
        for(const [i,node] of Array.from($('.headings',holder).children).entries())node.hidden=triple?i<2:single&&i!==+magnify.value
        $('.headings',holder).classList.toggle('single',single)
        $('.headings',holder).classList.toggle('triple',triple)
        if(holder.getBoundingClientRect().top<60)$('#chosen').scrollIntoView({block:'start'})
      }
      if(e.missing.length){
        const absent=document.createElement('span')
        absent.className='absent'
        absent.setAttribute('role','status')
        bar.append(absent)
        const update=()=>{
          const text=e.missing.includes(+$('input',holder).value)?'mmWaveFlow · no output':'mmWaveFlow · available'
          if(absent.textContent!==text)absent.textContent=text
        }
        new MutationObserver(update).observe($('input',holder),{attributes:true,attributeFilter:['aria-valuetext']})
        update()
      }
      const focus=document.createElement('button')
      focus.textContent='Sheet frame '+e.focus
      focus.className='text'
      focus.onclick=()=>player.seek(e.focus-e.start)
      bar.append(focus)
      if(e.id===68){
        const teaser=document.createElement('button')
        teaser.className='text'
        teaser.textContent='Manuscript frame 212'
        teaser.onclick=()=>player.seek(212-e.start)
        bar.append(teaser)
      }
    }else{
      const count=track?6:5
      const grid=document.createElement('div')
      grid.className='stills'+(track?' withTrack':'')
      for(let i=0;i<count;i++){
        const col=document.createElement('div')
        col.innerHTML='<div class="columnLabel">'+titles[i]+'</div>'
        for(let v=0;v<(e.id>40&&i!==0?2:1);v++){
          const alt=label(e)+' · '+modelNames[i]+(i===0?'':v?' side':' front')
          if(i===5&&!e.hasTrack){
            col.insertAdjacentHTML('beforeend','<div class="missing">no output</div>')
            continue
          }
          const b=document.createElement('button')
          const src='examples/'+e.id+'-'+i+'-'+v+'.webp'
          b.setAttribute('aria-label','Enlarge '+alt)
          b.innerHTML='<img width="470" height="506" alt="'+alt+'">'
          b.onclick=()=>enlarge(src,alt)
          if(gallerySeen)$('img',b).src=src
          else $('img',b).dataset.src=src
          col.append(b)
        }
        if(!i&&e.id>40)col.insertAdjacentHTML('beforeend',legend)
        grid.append(col)
      }
      target.append(grid)
    }
    const meta=e.id>40?'Front above, side below. ':'Front view. '
    const info=meta+'Darker radar points are newer. mmWaveFlow (our reproduction) is placed at its training target’s centroid.'
    const methods=Object.keys(e.scores).filter(k=>track||k!=='track')
    const archived=track&&!e.hasTrack
    const names={flow:'mmWave<wbr>Flow',rate:'RaTE',track:'RaTE+<wbr>Track'+(archived?'*':'')}
    function comparisonTable(caption,metrics,first=0){
      const heads=methods.map(k=>'<th class="'+k+'" scope="col">'+names[k]+'</th>').join('')
      const rows=metrics.map((metric,i)=>{
        const values=methods.map(k=>'<td data-model="'+k+'">'+(e.scores[k][first+i]??'—')+'</td>').join('')
        return '<tr><th scope="row">'+metric+'</th>'+values+'</tr>'
      }).join('')
      return '<table class="metrics"><caption>'+caption+'</caption><thead><tr><th scope="col">Measure</th>'+heads+'</tr></thead><tbody>'+rows+'</tbody></table>'
    }
    const metrics=['Arm precision ↑','Arm recall ↑','Leg precision ↑','Leg recall ↑','Outside body <span class="unit">>10 cm</span> (%) ↓','Centroid error (cm) ↓']
    if(e.clip)metrics.push('Frames scored')
    const caption=e.clip?'Whole clip · Frames '+e.start+'–'+(e.start+59):'Frame '+e.start+' · Sampled scores'
    const distance=e.id<=40?'<details class="distances"><summary>Compare distances</summary>'+
      comparisonTable('All output points · Distances in mm',['Centered CD ↓','Centered EMD ↓','Positioned CD ↓','Positioned EMD ↓'],6)+'</details>':''
    const extra=archived?'<p class="archive">* No unique track for this frame. RaTE+Track scores refer to the track selected for the original sheet.</p>':''
    const note=e.clip?'Limb precision and recall at 5 cm pool counts over frames with output. Other scores average those frames.':'Limb scores at 5 cm use a sample of 256 points and can fluctuate from frame to frame.'
    $('#scores').innerHTML='<p class="note">'+info+'</p>'+extra+'<div class="scoreArea">'+comparisonTable(caption,metrics)+distance+
      '<p class="note">'+note+' Shape scores use centered clouds. Centroid error is horizontal. A dash means unavailable.</p></div>'
    showOrbit(e,player)
  }
  act.onchange=person.onchange=format.onchange=()=>filter(current?.id)
  check.onchange=select.onchange=choose
  function move(d){select.selectedIndex=(select.selectedIndex+d+pool.length)%pool.length;choose()}
  $('#previous').onclick=()=>move(-1)
  $('#following').onclick=()=>move(1)
  function reset(id){format.value=act.value=person.value='';check.checked=false;filter(id)}
  $('#clear').onclick=()=>reset(1)
  $('#failureLink').onclick=()=>{expandFilters(false);reset(5)}
  $('#rotateJump').onclick=event=>{
    expandFilters(false)
    reset(68)
    jump.seek(15)
    focusOrbit(event,212-current.start)
  }
  $('#rotateJump').hidden=false
  $('#routes').hidden=false
  for(const button of document.querySelectorAll('[data-example]')){
    button.onclick=()=>{
      expandFilters(false)
      reset(+button.dataset.example)
      select.focus({preventScroll:true})
      $('.picker').scrollIntoView()
    }
  }
  reset(1)
}
const orbit=$('#orbit')
orbit.innerHTML='<h3>Rotate the predicted point clouds</h3><p class="note" id="pose"></p>'+
'<div class="clouds"><div class="headings"><span class="rate">RaTE</span><span class="without">RaTE w/o time-aware</span><span class="flow">mmWaveFlow</span></div>'+
'<div class="stage3d"><canvas tabindex="0" role="img" aria-describedby="help"></canvas><span id="missing3d" hidden>no output</span><span id="cloudState" role="status"></span></div>'+
'<div id="scrub3d" hidden><button aria-label="Previous 3D frame" id="back3d">'+icon('prev')+'</button><input type="range" min="0" max="59" aria-label="3D frame"><button aria-label="Next 3D frame" id="next3d">'+icon('next')+'</button><a href="#comparison">Back to clip ↑</a></div>'+
'<div class="views"><button id="front">Front</button><button id="side">Side</button><button id="reset">Reset view</button><label>Zoom <input type="range" min="75" max="230" value="100" aria-label="Zoom in 3D viewer"></label></div></div>'+
'<p class="note" hidden id="poseCaveat">At this instant, RaTE has higher arm precision but lower arm recall than RaTE w/o time-aware when evaluated on all centered points. The table above scores the whole clip. <a href="#jump">See the front views with LiDAR</a></p>'+
'<p class="note" id="help">Drag or use arrow keys to rotate all three models. Each prediction is centered separately to compare shape. <a href="#gallery">Choose another example</a> to change the pose.</p>'
const cv=$('canvas',orbit),ctx=cv.getContext('2d'),scale=$('.views input',orbit)
function focusOrbit(event,index){
  event.preventDefault()
  if(activeClip)activeClip.seek(index??activeClip.index())
  orbit.scrollIntoView()
  cv.focus({preventScroll:true})
}
$('#routes a').onclick=focusOrbit
$('#poseCaveat a').onclick=event=>{
  event.preventDefault()
  jump.seek(15)
  $('#jump').scrollIntoView({block:'center'})
  $('#jump [data-play]').focus({preventScroll:true})
}
$('#scrub3d a').onclick=event=>{
  event.preventDefault()
  $('#chosen').scrollIntoView()
  $('#comparison [data-play]').focus({preventScroll:true})
}
const scrub=$('#scrub3d input')
let yaw=.38,pitch=-.09,clouds=[],picked,ready=false
let activeClip=null, geometry=null, request=null, poseIndex=0

function showOrbit(e,player){
  activeClip=player
  $('#scrub3d').hidden=!e.clip
  if(e!==picked){
    request?.abort()
    geometry=null
    clouds=[]
    picked=e
    $('#cloudState').textContent=''
    if(ready)loadGeometry()
  }
  selectPose(0)
}
function selectPose(index){
  poseIndex=index
  const e=picked
  const frame=e.start+index
  const absent=e.clip&&e.missing.includes(index)
  const desc=e.name+' · '+action(e)+' · Frame '+frame
  $('#pose').textContent=desc
  $('#poseCaveat').hidden=!(e.id===68&&frame===212&&activeClip?.paused())
  cv.setAttribute('aria-label','Three synchronized 3D views of '+desc+(absent?'. No mmWaveFlow output.':''))
  $('#missing3d').hidden=!absent
  scrub.value=index
  scrub.setAttribute('aria-valuetext','Frame '+frame)
  $('#back3d').disabled=index===0
  $('#next3d').disabled=index===59
  if(ready)renderPose()
}
scrub.oninput=()=>activeClip?.seek(+scrub.value)
$('#back3d').onclick=()=>activeClip?.seek(poseIndex-1)
$('#next3d').onclick=()=>activeClip?.seek(poseIndex+1)

async function loadGeometry(){
  if(!picked)return
  const source=picked
  request?.abort()
  const controller=request=new AbortController()
  const message=$('#cloudState')
  message.textContent='Loading model outputs…'
  try{
    const res=await fetch('models/'+source.id+'.bin',{signal:controller.signal})
    if(!res.ok)throw new Error('Model outputs unavailable')
    const points=new Int16Array(await res.arrayBuffer())
    if(request!==controller)return
    const expected=source.clip?60*2560-source.missing.length*512:2560
    if(points.length!==expected*3)throw new Error('Incomplete model output')
    geometry=points
    message.textContent=''
    renderPose()
  }catch(err){
    if(controller.signal.aborted)return
    message.textContent='Could not load model outputs. '
    const retry=document.createElement('button')
    retry.textContent='Retry'
    retry.onclick=loadGeometry
    message.append(retry)
  }
}
function renderPose(){
  if(!geometry){draw();return}
  // Each missing prediction consumes no coordinates in the compact array.
  const missing=picked.missing||[]
  let offset=(poseIndex*2560-missing.filter(n=>n<poseIndex).length*512)*3
  clouds=[1024,1024,missing.includes(poseIndex)?0:512].map(n=>{
    if(!n)return []
    const mean=[0,0,0],cloud=[]
    for(let i=0;i<n;i++){
      const p=[geometry[offset++],geometry[offset++],geometry[offset++]]
      for(let j=0;j<3;j++)mean[j]+=p[j]/n
      cloud.push(p)
    }
    return cloud.map(p=>p.map((v,i)=>(v-mean[i])/1000))
  })
  draw()
}
function draw(){
  if(!ready)return
  const d=Math.min(3,devicePixelRatio),width=Math.round(cv.clientWidth*d),height=Math.round(cv.clientHeight*d)
  if(!width||!height)return
  if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height}
  ctx.clearRect(0,0,width,height)
  const w=width/3,m=Math.min(w,height)*.46*scale.value/100
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
  const colors=['#0072B2','#CC79A7','#D55E00']
  clouds.forEach((cloud,i)=>{
    if(!cloud.length)return
    ctx.save()
    ctx.beginPath();ctx.rect(i*w,0,w,height);ctx.clip()
    ctx.translate((i+.5)*w,height/2)
    const transform=([x,y,z])=>[x*sy-y*cy,z*cp-(x*cy+y*sy)*sp,(x*cy+y*sy)*cp+z*sp]
    ctx.strokeStyle='#d6e2eb';ctx.lineWidth=d*.8
    for(let j=-2;j<=2;j++)for(let axis=0;axis<2;axis++){
      ctx.beginPath()
      for(let a of [-1,1]){
        const [u,v]=transform(axis?[a,j/2,-.86]:[j/2,a,-.86])
        ctx.lineTo(u*m,-v*m)
      }
      ctx.stroke()
    }
    ctx.fillStyle=colors[i]
    for(const [u,v,depth] of cloud.map(transform).sort((a,b)=>b[2]-a[2])){
      ctx.globalAlpha=Math.max(.3,Math.min(.98,.78-depth*.75))
      ctx.beginPath();ctx.arc(u*m,-v*m,Math.max(d*.84,m*.012)*(i===2?1.16:1),0,Math.PI*2);ctx.fill()
    }
    ctx.restore()
  })
}
let grip=null
const rotate=(x,y)=>{yaw+=x;pitch=Math.max(-1.5,Math.min(1.5,pitch+y));draw()}
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);grip=[e.clientX,e.clientY]}
cv.onpointermove=e=>{if(!grip)return;rotate((e.clientX-grip[0])*.012,(e.clientY-grip[1])*.012);grip=[e.clientX,e.clientY]}
cv.onlostpointercapture=()=>{grip=null}
cv.onkeydown=e=>{
  const delta={ArrowRight:[.12,0],ArrowLeft:[-.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key]
  if(delta){e.preventDefault();rotate(...delta)}
}
$('#front').onclick=()=>{yaw=pitch=0;draw()}
$('#side').onclick=()=>{yaw=Math.PI/2;pitch=0;draw()}
$('#reset').onclick=()=>{yaw=.38;pitch=-.09;scale.value=100;draw()}
scale.oninput=draw
new ResizeObserver(draw).observe(cv)
onView(orbit,()=>{ready=true;loadGeometry()},'60px')
async function loadCatalog(){
  gallery.innerHTML='<p role="status">Loading comparisons…</p>'
  let entries
  try{
    const response=await fetch('catalog.json')
    if(!response.ok)throw Error()
    entries=await response.json()
  }catch{
    gallery.innerHTML='<p role="alert">Could not load comparisons. <button>Retry</button></p>'
    $('button',gallery).onclick=loadCatalog
    return
  }
  setup(entries)
}
loadCatalog()
