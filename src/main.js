import {Ride,duration} from './ride.js'
import {buildScene} from './scene.js'
const $=id=>document.getElementById(id)
let mode='home',prior='home',ride,draw,loading
let muted=false,best=0,padActive=false
const keys=new Set(),taps=new Set()
let previous=[]
try{best=Number(localStorage.krabiBest)||0;muted=localStorage.krabiMuted==='true'}catch{}
const fmt=n=>Math.floor(n).toLocaleString('en-US')
const clip=name=>$(name+'-clip')||new Audio('/'+name+'.wav')
const surf=clip('surf')
surf.loop=true
const clips=['splash','rush'].map(clip)
function audioState(){
  const on=mode==='play'&&!muted
  if(on)surf.play().catch(()=>{})
  else surf.pause()
  if(!on)clips.forEach(a=>a.pause())
  icon('audio',muted?'muted':'speaker',muted?'Unmute':'Mute')
}
function effect(name){
  if(muted)return
  const a=clips[name==='launch'?1:0]
  a.currentTime=0
  a.volume=name==='pump'?.16:.92
  a.playbackRate=name==='pump'?1.5:1
  a.play().catch(()=>{})
}
function icon(id,name,label){
  $(id).querySelector('use').setAttribute('href','#'+name)
  $(id).title=label;$(id).setAttribute('aria-label',label)
}
function change(next){
  mode=document.body.dataset.screen=next
  document.activeElement?.blur()
  $('home').hidden=next!=='home'&&!(next==='help'&&prior==='home')
  $('hud').hidden=next!=='play'
  $('hold').hidden=next!=='play'
  $('shade').hidden=next==='home'||next==='play'
  $('controls').hidden=next!=='help'
  $('menu').hidden=next==='help'
  $('status').hidden=true
  const done=next==='end'
  $('headline').textContent=done?'Ride complete':'Paused'
  $('resume').textContent=done?'Ride again':'Resume'
  $('restart').hidden=done
  $('result').textContent=ride?fmt(ride.score)+' points   ·   Best '+fmt(Math.max(ride.score,best)):''
  document.querySelector('.best').textContent=fmt(best)
  keys.clear();taps.clear();audioState()
  if(next==='play')update()
}
function save(){
  if(ride&&ride.score>best){
    best=Math.floor(ride.score)
    try{localStorage.krabiBest=best}catch{}
  }
}
async function start(){
  if(loading)return
  loading=true; $('start').disabled=true
  $('status').textContent='Catching a wave…'
  $('status').hidden=false
  if(!muted){surf.volume=.45;surf.play().catch(()=>{})}
  try{
    if(!draw)draw=await buildScene()
    save()
    ride=new Ride(effect)
    draw(ride,0)
    last=performance.now()
    change('play')
  }catch(e){
    console.error(e)
    surf.pause()
    $('status').textContent='Could not start 3D. Enable WebGPU or WebGL 2 and reload.'
  }finally{loading=false; $('start').disabled=false}
}
function back(){
  if(mode==='play')change('pause')
  else if(mode==='pause')change('play')
  else if(mode==='help')change(prior)
  else if(mode==='end')change('home')
}
$('start').onclick=start
$('restart').onclick=start
$('resume').onclick=()=>mode==='end'?start():back()
$('back').onclick=$('hold').onclick=back
$('exit').onclick=()=>{save();change('home')}
document.querySelectorAll('[data-help]').forEach(b=>b.onclick=()=>{
  if(!loading){prior=mode;change('help')}
})
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>document.fullscreenElement?icon('full','shrink','Exit fullscreen'):icon('full','expand','Fullscreen')
$('audio').onclick=()=>{
  muted=!muted;audioState()
  try{localStorage.krabiMuted=muted}catch{}
}
function menuButtons(){
  const container=mode==='home'?'home':mode==='help'?'controls':'menu'
  return [...$(container).querySelectorAll('button')].filter(b=>!b.hidden)
}
function menuAction(action){
  if(loading)return
  if(action==='back'){back();return}
  if(mode==='play')return
  const list=menuButtons()
  const i=list.indexOf(document.activeElement)
  if(action==='ok')(i>=0?list[i]:list[0]).click()
  else list[i<0?0:(list.length+i+action)%list.length].focus()
}
addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  padActive=false
  const code=e.code
  if(code==='Tab'&&mode==='play'){e.preventDefault();return}
  if(e.repeat)return
  if(code==='Escape'||code==='KeyP')menuAction('back')
  else if(mode!=='play'){
    if(code==='Enter'||code==='Space'){
      e.preventDefault()
      if(document.activeElement.tagName==='BUTTON')document.activeElement.click()
      else menuAction('ok')
    }else if(code==='ArrowUp'||code==='ArrowDown')menuAction(code==='ArrowUp'?-1:1)
  }else{
    if(code==='Space'||code.startsWith('Arrow'))e.preventDefault()
    keys.add(code);taps.add(code)
  }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{if(mode==='play')back()})
addEventListener('gamepaddisconnected',()=>{if(mode==='play'&&padActive)back();padActive=false})
function input(){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)
  const buttons=pad?.buttons.map(b=>b.pressed)||[]
  const edge=i=>buttons[i]&&!previous[i]
  const axis=pad?.axes[0]||0
  const stick=Math.abs(axis)>.16?axis:0
  if(stick||buttons.some(Boolean))padActive=true
  const game=mode==='play'
  if(edge(9)||edge(1))menuAction(mode==='home'&&edge(9)?'ok':'back')
  else if(!game){
    if(edge(0))menuAction('ok')
    if(edge(12)||edge(13))menuAction(edge(12)?-1:1)
  }
  const held=(...codes)=>codes.some(k=>keys.has(k))
  const pressed=(...codes)=>codes.some(k=>taps.has(k))
  const state={
    steer:stick||Number(held('KeyD','ArrowRight')||!!buttons[15])-Number(held('KeyA','ArrowLeft')||!!buttons[14]),
    launch:game&&(pressed('Space')||edge(0)),pump:held('KeyW','ArrowUp')||buttons[7],
    tuck:held('KeyS','ArrowDown')||buttons[6],grab:held('KeyE')||buttons[2],
    spin:Number(held('KeyQ')||!!buttons[4])-Number(held('KeyR')||!!buttons[5]),
    special:pressed('ShiftLeft','ShiftRight')||edge(3)
  }
  previous=buttons;taps.clear()
  return state
}
function update(){
  const r=ride,remaining=Math.ceil(duration-r.time)
  $('clock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  $('clock').style.color=remaining<=10?'#ffde22':'white'
  $('score').textContent=fmt(r.score)
  $('combo').textContent=r.combo>1?'×'+r.combo:''
  $('speed').textContent=Math.round(r.speed*3.6)
  $('bar').firstElementChild.style.transform='scaleX('+r.charge+')'
  $('power').textContent=r.charge===1?'Special ready':'Special'
  $('hint').textContent=r.hint(padActive)
  $('trick').textContent=r.messageTime>0?r.message:r.air&&r.grab>.6?'Melon grab':''
  $('streaks').style.display=r.boost?'block':'none'
  surf.volume=.4+.34*r.wave.tube+.2*r.speed/26
  surf.playbackRate=.86+r.speed*.017
}
let last=performance.now()
function frame(now){
  requestAnimationFrame(frame)
  const dt=Math.max(0,Math.min(.15,(now-last)/1000))
  last=now
  const state=input()
  if(mode!=='play')return
  const steps=Math.max(1,Math.ceil(dt*100))
  for(let i=0;i<steps;i++){
    ride.step(dt/steps,state)
    state.launch=state.special=false
  }
  draw(ride,dt)
  update()
  if(ride.time>=duration){save();change('end')}
}
change('home')
requestAnimationFrame(frame)
