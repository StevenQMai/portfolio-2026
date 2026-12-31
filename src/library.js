import '@fontsource/caveat/latin-500.css'
import './library.css'
import { collection } from './manga.js'
import { illustrate } from './diorama.js'
import { reader } from './reader.js'
import { cue } from './sound.js'

const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const portrait = matchMedia('(max-width: 730px), (max-aspect-ratio: 9/10)')
const night = () => document.documentElement.dataset.theme === 'dark'
const rank = i => String(i+1).padStart(2,'0')
const motifs = {
  trail: 'M11 5C-6 34 36 37 22 5L17 7C27 28 0 27 15 7Z M34 2L36 9L43 9L37 13L39 20L34 16L28 20L30 13L25 9L32 9Z',
  gym: 'M9 17a13 13 0 1 0 26 0a13 13 0 1 0 -26 0 M13 8l18 18 M13 26L31 8 M9 16q13 2 14 14 M21 4q1 12 14 14',
  crystal: 'M6 12l10 -8h13l9 8 -16 19z M6 12h32 M16 4l-2 8 8 19 7 -19 -7 -8 -8 8 M29 12V4',
  city: 'M4 29V6h36v23z M15 6v11a7 7 0 1 0 14 0V6 M6 12q16 26 32 0 M19 10h7',
  fire: 'M9 26l26 5 M8 31l27 -6 M20 23Q8 20 15 10l2 5Q24 9 21 2Q30 7 27 16l5 -4Q33 23 20 23Z'
}
const marks = {
  trail: ['..oo..','..oo..','oooooo','.oooo.','.o..o.','o....o'],
  gym: ['.oooo.','o.oo.o','oooooo','o.oo.o','o.oo.o','.oooo.'],
  crystal: ['..oo..','.oooo.','oooooo','.o..o.','..oo..','..oo..'],
  city: ['oooooo','o....o','o.oo.o','o.oo.o','o....o','oooooo'],
  fire: ['...o..','..oo..','.ooo.o','oooooo','oo.o.o','.oooo.']
}
function spine(entry) {
  const canvas = document.createElement('canvas')
  const [shade,base,bright,paper]=entry.tones
  canvas.width=10
  canvas.height=entry.height
  const ctx=canvas.getContext('2d')
  const draw=(x,y,w,h,color)=>{
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  const h=entry.height
  draw(0,0,10,h,'#281b32')
  draw(1,1,8,h-2,base)
  draw(1,1,1,h-3,bright)
  draw(2,1,6,1,bright)
  draw(8,2,1,h-3,shade)
  draw(2,3,5,1,paper)
  draw(3,5,4,1,paper)
  draw(1,h-5,8,2,bright)
  draw(1,h-3,8,1,shade)
  draw(4,h-8,2,2,paper)
  marks[entry.scene].forEach((row,y)=>[...row].forEach((p,x)=>{
    if(p==='o') draw(x+2,y+7,1,1,y<3?paper:bright)
  }))
  return canvas
}

function buildShelf(bedroom) {
  const shelf=document.createElement('div')
  shelf.className='manga-shelf'
  shelf.setAttribute('role','group')
  shelf.setAttribute('aria-label','Favorite manga')
  bedroom.append(shelf)
  const buttons=collection.map(entry=>{
    const button=document.createElement('button')
    button.setAttribute('aria-label',entry.title)
    button.setAttribute('aria-haspopup','dialog')
    const book=spine(entry)
    book.style.height=entry.height/26*100+'%'
    button.append(book)
    shelf.append(button)
    return button
  })
  // The outer bookcase scrolls out of the crop in tighter compositions.
  // Fit this row inside its second cubby whenever the whole row is visible.
  function place() {
    const {left,width}=bedroom.getBoundingClientRect()
    const units=Number(getComputedStyle(bedroom).getPropertyValue('--width'))
    const box={480:[-25,70,51,25],336:[-61,66,53,25],216:[-61,70,53,25]}[units]
    const visible=width && left+box[0]*width/units>=3
    shelf.classList.toggle('in-case',!!visible)
    for(const [i,key] of ['--x','--y','--w','--h'].entries()) {
      if(visible) shelf.style.setProperty(key,box[i])
      else shelf.style.removeProperty(key)
    }
  }
  new ResizeObserver(place).observe(bedroom.parentNode)
  place()
  return buttons
}

function mangaPage({image,alt}) {
  const panel=new Image()
  panel.className='manga-panel'
  panel.src=image
  panel.alt=alt
  panel.draggable=false
  return panel
}

export function initLibrary() {
  const buttons=buildShelf(document.querySelector('.bedroom'))
  const dialog=document.createElement('dialog')
  dialog.id='reading'
  dialog.setAttribute('aria-label','Manga reading journal')
  dialog.innerHTML=`
    <div class="folio">
      <div class="paper-page notes">
        <div class="writing">
          <div class="number"></div>
          <h2></h2><small></small>
          <p class="thought"></p>
          <dl></dl>
          <p class="pencil"></p>
          <svg viewBox="0 0 44 34" aria-hidden="true"><path/></svg>
        </div>
      </div>
      <div class="paper-page picture">
        <strong></strong>
        <button class="diorama"><canvas width="160" height="170"></canvas></button>
        <p></p>
      </div>
      <div class="cover" aria-hidden="true"><strong></strong><canvas width="160" height="170"></canvas><span></span></div>
      <button class="to-cover"><span class="ribbon">Back to cover</span></button>
      <button class="reopen" aria-label="Open book"></button>
      <button class="corner prev" aria-label="Previous page"></button>
      <button class="corner next" aria-label="Next page"></button>
      <button class="shelve" aria-label="Return book to shelf" autofocus>×</button>
    </div>
    <span class="sr-only" aria-live="polite"></span>`
  document.body.append(dialog)
  const zoom=document.createElement('dialog')
  zoom.id='page-detail'
  zoom.setAttribute('aria-label','Enlarged manga page')
  zoom.innerHTML='<button aria-label="Close enlarged page">×</button>'
  document.body.append(zoom)
  zoom.onclick=()=>zoom.close()
  zoom.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Escape') {
      e.preventDefault()
      zoom.close()
    }
  }
  const get=selector=>dialog.querySelector(selector)
  const folio=get('.folio'), picture=get('.picture'), notes=get('.notes')
  const art=get('.diorama canvas'), cover=get('.cover')
  const jackets=new Map()
  const pages=new Map()
  for(const entry of collection){
    if(entry.page) pages.set(entry,mangaPage(entry.page))
    if(!entry.cover) continue
    const image=new Image()
    image.alt=''
    image.onload=()=>image.classList.add('ready')
    image.src=entry.cover
    jackets.set(entry,image)
  }
  const bed=document.querySelector('.bed')
  let index=0, readingNotes=false, busy=false, closing=false, drag
  let frame, last, start, action, pointer, timer, stopReader, ambience, revision=0
  const animate=(el,frames,ms)=>el.animate(frames,{
    duration:reduce.matches?0:ms, easing:'cubic-bezier(.33,.03,.2,1)'
  }).finished.catch(()=>{})
  const elapsed=()=> (performance.now()-start)/1000
  function draw() {
    illustrate(art,collection[index].scene,night(),elapsed(),action,pointer)
  }
  function loop(now) {
    if(dialog.open && !document.hidden && !picture.hidden && !reduce.matches && now-last>=65){
      draw()
      last=now
    }
    if(dialog.open && !reduce.matches && !picture.hidden && !document.hidden) frame=requestAnimationFrame(loop)
  }
  function refresh() {
    cancelAnimationFrame(frame)
    if(!dialog.open || dialog.classList.contains('jacket-view')) return
    picture.hidden=portrait.matches && readingNotes
    notes.hidden=portrait.matches && !readingNotes
    if(!picture.hidden && !collection[index].page) {
      draw()
      last=performance.now()
      loop(last)
    }
    get('.sr-only').textContent=collection[index].title+(portrait.matches?(readingNotes?', notes':', illustration'):'')
  }
  function theme() {
    if(!dialog.open || collection[index].page) return
    const copy=art.cloneNode()
    copy.getContext('2d').drawImage(art,0,0)
    art.after(copy)
    draw()
    animate(copy,[{opacity:1},{opacity:0}],700).then(()=>copy.remove())
    illustrate(get('.cover canvas'),collection[index].scene,night())
  }
  new MutationObserver(theme).observe(document.documentElement,{attributeFilter:['data-theme']})
  portrait.addEventListener('change',refresh)
  reduce.addEventListener('change',refresh)
  document.addEventListener('visibilitychange',refresh)
  function clearReader() {
    clearTimeout(timer)
    clearInterval(ambience)
    stopReader?.()
    stopReader=null
    dialog.classList.remove('quiet')
  }
  // Leave space beside the book for the bed, or below it on a phone.
  function makeRoom() {
    const box=bed.getBoundingClientRect()
    const unit=box.width/Number(getComputedStyle(bed).getPropertyValue('--w'))
    const cat=Number(getComputedStyle(bed).getPropertyValue('--cat'))
    const boundary=box.left+(cat-34)*unit
    const above=box.top-24*unit
    const side=boundary/folio.offsetWidth > above/folio.offsetHeight
    const room=(side?boundary:above)-24
    const fit=Math.min(1,Math.max(.65,room/(side?folio.offsetWidth:folio.offsetHeight)))
    const offset=(space,total,dim)=>Math.min(0,Math.max(16+(dim*fit-total)/2,(space-total)/2))
    const dx=side?offset(boundary,innerWidth,folio.offsetWidth):0
    const dy=side?0:offset(above,innerHeight,folio.offsetHeight)
    folio.style.setProperty('--fit',fit)
    folio.style.setProperty('--shift',dx+'px')
    folio.style.setProperty('--lift',dy+'px')
  }
  new ResizeObserver(()=>{if(stopReader) makeRoom()}).observe(bed)
  function linger() {
    clearReader()
    timer=setTimeout(()=>{
      if(document.hidden) return linger()
      makeRoom()
      dialog.classList.add('quiet')
      stopReader=reader(bed,collection[index].tones,reduce.matches)
    },17000)
    ambience=setInterval(()=>{
      if(!picture.hidden) cue(collection[index].scene)
    },6500)
  }
  function fill() {
    const entry=collection[index]
    const [shade,base,bright]=entry.tones
    folio.style.setProperty('--binding',shade)
    folio.style.setProperty('--trim',base)
    folio.style.setProperty('--thread',bright)
    get('.number').textContent='Nº  '+rank(index)
    get('h2').textContent=get('.picture strong').textContent=get('.cover strong').textContent=entry.title
    get('small').textContent=get('.cover span').textContent=entry.author
    cover.querySelector('img')?.remove()
    if(jackets.has(entry)) cover.append(jackets.get(entry))
    get('.thought').textContent=entry.reflection || 'What makes this story stay with me?'
    get('dl').replaceChildren()
    for(const [key,label] of [['character','Favorite character'],['moment','Favorite moment or arc'],['takeaway','What I took away']]){
      const dt=document.createElement('dt'), dd=document.createElement('dd')
      dt.textContent=label
      dd.textContent=entry[key]
      get('dl').append(dt,dd)
    }
    get('.pencil').textContent=entry.note || 'Notes to come…'
    get('path').setAttribute('d',motifs[entry.scene])
    get('.picture p').textContent=entry.caption
    picture.classList.toggle('comic',!!entry.page)
    picture.querySelector('.manga-panel')?.remove()
    if(entry.page) get('.diorama').append(pages.get(entry))
    get('.diorama').setAttribute('aria-label',entry.caption+' — '+entry.interaction)
    get('.writing').scrollTop=0
    buttons.forEach((b,i)=>b.classList.toggle('taken',index===i))
    start=performance.now()
    action=-100
    pointer=0
    if(!entry.cover) illustrate(get('.cover canvas'),entry.scene,night())
    refresh()
  }
  // Measure the actual selected spine and the closed cover in viewport space.
  // Reverse this flight on exit, remeasuring after any turn or resize.
  function flight(back) {
    const source=buttons[index].firstChild.getBoundingClientRect()
    const dest=cover.getBoundingClientRect()
    const zoom=folio.getBoundingClientRect().width/folio.offsetWidth
    const dx=(source.x+source.width/2-dest.x-dest.width/2)/zoom
    const dy=(source.y+source.height/2-dest.y-dest.height/2)/zoom
    const scale=source.height/dest.height
    const keys=[
      {transform:`translate(${dx}px,${dy}px) scale(${scale}) rotateY(-72deg)`},
      {transform:`translate(${dx*.93}px,${dy*.93-12}px) scale(${scale*1.6}) rotateY(-57deg)`},
      {transform:portrait.matches?'none':'translateX(-50%)'}
    ]
    // Let the illustrated jacket settle briefly at full size before opening.
    if(!back && collection[index].cover){
      keys[2].offset=.56
      keys.push({transform:keys[2].transform})
      return animate(cover,keys,960)
    }
    return animate(cover,back?keys.reverse():keys,back?440:540)
  }
  async function openCover(back) {
    const id=revision
    const mobile=portrait.matches
    if(!mobile) {
      const center=[{transform:'translateX(-25%)'},{transform:'none'}]
      animate(folio,back?center.reverse():center,480)
    }
    const leaf=mobile?(readingNotes?notes:picture):picture
    const keys=[{transform:'perspective(1600px) rotateY(0)'},{transform:'perspective(1600px) rotateY(-90deg)'}]
    const page=[{transform:'perspective(1600px) rotateY(90deg)',filter:'brightness(.68)'},{transform:'none',filter:'brightness(1)'}]
    const swing=()=>animate(cover,back?keys.slice().reverse():keys,235)
    const reveal=()=>mobile?Promise.resolve():animate(leaf,back?page.reverse():page,245)
    if(back) await reveal()
    if(id!==revision) return
    leaf.style.visibility=mobile?'visible':'hidden'
    cover.hidden=false
    await swing()
    if(!back && id===revision) {
      cover.hidden=true
      leaf.style.visibility='visible'
      await reveal()
    }
  }
  async function toggleCover() {
    if(busy) return
    busy=true
    const id=revision
    const returning=dialog.classList.contains('jacket-view')
    clearReader()
    dialog.className='unfold'
    if(returning) refresh()
    cue('page')
    await openCover(!returning)
    if(id!==revision) return
    busy=false
    if(returning) {
      dialog.className=''
      linger()
      get('.to-cover').focus({preventScroll:true})
    } else {
      cancelAnimationFrame(frame)
      dialog.className='jacket-view'
      get('.reopen').focus({preventScroll:true})
    }
  }
  async function open(i) {
    if(dialog.open) return
    const id=++revision
    busy=true
    index=i
    readingNotes=false
    dialog.className='travelling'
    cover.hidden=false
    picture.style.visibility=''
    dialog.showModal()
    fill()
    cue('slide')
    await flight(false)
    if(id!==revision) return
    dialog.className='unfold'
    cue('page')
    await openCover(false)
    if(id!==revision) return
    dialog.className=''
    busy=false
    get('.shelve').focus({preventScroll:true})
    linger()
  }
  function finish() {
    if(zoom.open) zoom.close()
    revision++
    cancelAnimationFrame(frame)
    clearReader()
    for(const animation of folio.getAnimations({subtree:true})) animation.cancel()
    folio.querySelectorAll('[data-copy]').forEach(node=>node.remove())
    for(const page of [picture,notes]) page.classList.remove('turning')
    folio.style.rotate=''
    buttons[index].classList.remove('taken')
    dialog.close()
    closing=busy=false
    drag=null
    if(!document.querySelector('#pics').hidden) buttons[index].focus({preventScroll:true})
  }
  async function close() {
    if(closing || !dialog.open) return
    if(busy) return finish()
    closing=busy=true
    const id=revision
    clearTimeout(timer)
    clearInterval(ambience)
    if(dialog.classList.contains('jacket-view')) {
      dialog.classList.remove('jacket-view')
    } else {
      dialog.classList.add('unfold')
      cue('page')
      await openCover(true)
    }
    if(id!==revision) return
    dialog.classList.add('travelling','home')
    cue('binding')
    await flight(true)
    if(id===revision) finish()
  }
  // Hold the old spread underneath the turning leaf. Canvas pixels aren't
  // copied by cloneNode, so freeze just this frame for the moving paper.
  function snapshot(el) {
    const copy=el.cloneNode(true)
    copy.inert=true
    copy.dataset.copy=''
    copy.setAttribute('aria-hidden','true')
    const canvas=copy.querySelector('canvas')
    if(canvas) canvas.getContext('2d').drawImage(art,0,0)
    folio.append(copy)
    const writing=copy.querySelector('.writing')
    if(writing) writing.scrollTop=el.querySelector('.writing').scrollTop
    return copy
  }
  async function turn(direction) {
    if(busy) return
    if(dialog.classList.contains('jacket-view')) return toggleCover()
    busy=true
    const id=revision, single=portrait.matches
    const previous=index
    const incoming=direction>0?picture:notes
    const bottom=single?null:snapshot(incoming)
    const outgoing=snapshot(single?(readingNotes?notes:picture):(direction>0?notes:picture))
    outgoing.classList.add('turning')
    outgoing.style.transformOrigin=direction>0?'left':'right'
    const fold=sign=>({
      transform:`perspective(1400px) rotateY(${sign*89}deg) skewY(${-sign*3}deg)`,
      filter:'brightness(.62)',borderRadius:'4% 10% 7% 4%'
    })
    const flat={transform:'none',filter:'brightness(1)'}
    cue('page')
    if(!single || readingNotes===(direction>0)) index=(index+direction+collection.length)%collection.length
    if(single) readingNotes=!readingNotes
    if(previous!==index){
      fill()
      linger()
    } else refresh()
    await animate(outgoing,[flat,fold(-direction)],single?360:225)
    outgoing.remove()
    if(id!==revision) return
    if(bottom){
      incoming.classList.add('turning')
      await animate(incoming,[fold(direction),flat],245)
      incoming.classList.remove('turning')
      bottom.remove()
    }
    if(id===revision) busy=false
  }
  buttons.forEach((button,i)=>button.onclick=()=>open(i))
  // A swipe can suppress the browser's next synthetic click. Use the
  // touch release for taps and keep clicks for keyboard and mouse.
  function tap(button,activate) {
    let down
    button.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
    button.onpointerdown=e=>{ if(e.pointerType==='touch' && e.isPrimary) down=e }
    button.onpointercancel=()=>{down=null}
    button.onpointerup=e=>{
      if(!down || down.pointerId!==e.pointerId) return
      if(Math.hypot(down.clientX-e.clientX,down.clientY-e.clientY)<12) activate()
      down=null
    }
    button.onclick=activate
  }
  tap(get('.shelve'),close)
  tap(get('.to-cover'),toggleCover)
  tap(get('.reopen'),toggleCover)
  tap(get('.prev'),()=>turn(-1))
  tap(get('.next'),()=>turn(1))
  dialog.onclick=e=>{ if(e.target===dialog) close() }
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.onkeydown=e=>{
    if(['Escape','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      e.stopPropagation()
      if(e.key==='Escape') close()
      else turn(e.key==='ArrowRight'?1:-1)
    }
  }
  folio.onpointerdown=e=>{
    if(busy || !e.isPrimary || e.button!==0 || e.target.closest('.shelve,.corner,.to-cover,.reopen')) return
    drag={x:e.clientX,y:e.clientY}
  }
  folio.onpointermove=e=>{
    if(e.target===art){
      const box=art.getBoundingClientRect()
      pointer=(e.clientX-box.left)*160/box.width
    }
    if(!drag) return
    const dx=e.clientX-drag.x
    if(Math.abs(dx)>12 && Math.abs(dx)>Math.abs(e.clientY-drag.y)){
      folio.setPointerCapture(e.pointerId)
      if(!reduce.matches) folio.style.rotate='y '+Math.max(-9,Math.min(9,dx/12))+'deg'
    }
  }
  folio.onpointerup=e=>{
    if(drag) {
      const dx=e.clientX-drag.x
      if(Math.abs(dx)>34 && Math.abs(dx)>Math.abs(e.clientY-drag.y)) turn(dx<0?1:-1)
    }
    folio.onpointercancel()
  }
  folio.onpointercancel=()=>{ drag=null; folio.style.rotate='' }
  get('.diorama').onclick=()=>{
    if(busy) return
    if(collection[index].page){
      zoom.querySelector('.manga-panel')?.remove()
      zoom.append(picture.querySelector('.manga-panel').cloneNode(true))
      zoom.showModal()
      zoom.scrollTop=0
      return
    }
    action=elapsed()
    cue(collection[index].scene)
    if(reduce.matches) illustrate(art,collection[index].scene,night(),1,.15,80)
  }
  new MutationObserver(()=>{
    if(dialog.open && document.querySelector('#pics').hidden) finish()
  }).observe(document.querySelector('#pics'),{attributeFilter:['hidden']})
}
