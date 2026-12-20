(()=>{
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const system=matchMedia('(prefers-reduced-motion: reduce)')
const settings=$('#motion')
let quiet=false
try{quiet=localStorage.getItem('shorya-motion')==='off'}catch{}
const paused=()=>system.matches||quiet
function motion(){
 document.documentElement.classList.toggle('quiet',paused())
 settings.textContent=system.matches?'Motion reduced by system':quiet?'Enable motion':'Reduce motion'
 settings.disabled=system.matches
 if(paused())document.getAnimations().forEach(a=>a.cancel())
}
motion()
system.addEventListener('change',motion)
settings.onclick=()=>{
 quiet=!quiet;motion()
 try{localStorage.setItem('shorya-motion',quiet?'off':'on')}catch{}
}
const ease='cubic-bezier(.19,.78,.25,1)'
const animate=(el,frames,duration=430,delay=0)=>{
 if(!paused()&&el.animate)return el.animate(frames,{duration,easing:ease,delay,fill:'backwards'})
}
function rise(node,delay=0){
 animate(node,[{opacity:.08,transform:'translateY(17px)'},{opacity:1,transform:'translateY(0)'}],590,delay)
}
if('IntersectionObserver' in window){
 const once=new IntersectionObserver(list=>{
  for(const {target,isIntersecting} of list){
   if(!isIntersecting)continue
   once.unobserve(target)
   if(!target.contains(document.activeElement))rise(target)
  }
 },{rootMargin:'0px 0px -2% 0px',threshold:.035})
 all('.workhead, .feature, .grid article, .about, footer .wrap').forEach(node=>{
  if(node.getBoundingClientRect().top>innerHeight-50)once.observe(node)
 })
}
const filters=$('.filters')
filters.addEventListener('click',event=>{
 if(!event.target.matches('button'))return
 all('article:not([hidden])').filter(n=>n.getBoundingClientRect().top<innerHeight).forEach((n,i)=>{
  n.getAnimations().forEach(a=>a.cancel())
  animate(n,[{opacity:.38,transform:'translateY(8px)'},{opacity:1,transform:'none'}],330,i*45)
 })
})
const data=$('#analytics')
data.addEventListener('toggle',()=>{if(data.open)rise($('.analysis'))})
const views=[
 [['cine.jpg','Dashboard'],['explorer.jpg','Title explorer']],
 [['pitch.jpg','Overview'],['studio.jpg','Pitch editor']],
 [['agrinex.jpg','Farm overview'],['forecast.jpg','AI forecast']],
 [['sentinel.png','Station dashboard']]
]
const modal=$('#viewer'),stage=$('#viewer .stage'),title=$('#viewer h3'),picker=$('#viewer .picker')
let current=null
function selectors(group,entries,choose){
 group.replaceChildren()
 for(const [i,[url,name]] of entries.entries()){
  const b=document.createElement('button')
  b.type='button';b.textContent=name
  b.onclick=()=>choose(i)
  group.append(b)
 }
}
function update(group,index){
 Array.from(group.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
}
function swipe(node,fn){
 let point=null,skip=false
 node.addEventListener('touchstart',e=>{
  point=e.touches.length===1?e.touches[0]:null
  skip=false
 },{passive:true})
 node.addEventListener('touchmove',e=>{if(e.touches.length>1)point=null},{passive:true})
 node.addEventListener('touchend',e=>{
  if(!point)return
  const x=e.changedTouches[0].clientX-point.clientX,y=e.changedTouches[0].clientY-point.clientY
  point=null
  if(Math.abs(x)>40&&Math.abs(x)>1.6*Math.abs(y)){skip=true;fn(x<0?1:-1)}
 },{passive:true})
 node.addEventListener('click',e=>{if(skip&&e.detail){e.preventDefault();e.stopImmediatePropagation()}skip=false},true)
}
function swap(target,entry,dir,project){
 const img=target.querySelector('img')
 img.alt=project+' — '+entry[1]
 if(img.getAttribute('src')===entry[0])return
 img.src=entry[0]
 img.getAnimations().forEach(a=>a.cancel())
 animate(img,[{opacity:.45,translate:(dir*16)+'px 0'},{opacity:1,translate:'0 0'}],340)
}
all('.shot').forEach((button,i)=>{
 const entries=views[i],article=button.closest('article'),project=article.querySelector('h3').textContent
 let index=0
 const gallery=document.createElement('div')
 gallery.className='gallery'
 button.replaceWith(gallery);gallery.append(button)
 const navigation=document.createElement('div')
 navigation.className='picker'
 navigation.setAttribute('role','group');navigation.setAttribute('aria-label',project+' previews')
 function choose(next){
  if(next<0||next>=entries.length||index===next)return
  const direction=next-index;index=next
  swap(button,entries[index],direction,project)
  button.setAttribute('aria-label','Enlarge '+project+' '+entries[index][1])
  update(navigation,index)
  if(modal.open&&current?.button===button){
   resetZoom()
   swap(stage,entries[index],direction,project)
   update(picker,index)
  }
 }
 if(entries.length>1){
  gallery.append(navigation)
  selectors(navigation,entries,choose);update(navigation,index)
  swipe(button,d=>choose(index+d))
 }
 button.onclick=()=>{
  current={button,step:d=>choose(index+d)}
  title.textContent=project
  selectors(picker,entries,choose);update(picker,index);picker.hidden=entries.length<2
  swap(stage,entries[index],0,project)
  modal.showModal()
 }
})
const zoom=$('#magnify')
function resetZoom(){stage.classList.remove('zoomed');zoom.textContent='Zoom in';stage.scrollTo(0,0)}
zoom.onclick=()=>{
 if(stage.classList.contains('zoomed'))return resetZoom()
 stage.classList.add('zoomed');zoom.textContent='Fit image'
 stage.scrollLeft=(stage.scrollWidth-stage.clientWidth)/2
 stage.scrollTop=(stage.scrollHeight-stage.clientHeight)/2
}
stage.querySelector('img').onclick=()=>zoom.click()
swipe(stage,d=>{if(!stage.classList.contains('zoomed'))current.step(d)})
modal.addEventListener('keydown',e=>{
 if(stage.classList.contains('zoomed')||!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault();current.step(e.key==='ArrowRight'?1:-1)
})
modal.addEventListener('close',()=>{resetZoom();current=null})
const player=$('#playback'),step=$('#step'),events=$('#events')
let timer
function stop(){clearInterval(timer);timer=null;player.textContent='Play replay'}
player.onclick=()=>{
 if(timer)return stop()
 if(+step.value===+step.max){step.value=0;step.oninput()}
 player.textContent='Pause'
 timer=setInterval(()=>{
  step.valueAsNumber++;step.oninput()
  if(+step.value===+step.max)stop()
 },1350)
}
step.addEventListener('input',stop)
events.addEventListener('close',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
})()
