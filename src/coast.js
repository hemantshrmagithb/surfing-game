import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {clamp,smooth} from './ride.js'
const {sin,cos,PI}=Math
let seed=71
function rand(){ seed=(seed*16807)%2147483647;return seed/2147483647 }
function sky(scene,noise){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=768
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(2048,768)
  const a=noise.image.data
  function sample(x,y,c){
    return a[4*((Math.floor(x)&511)+(Math.floor(y)&511)*512)+c]/255
  }
  for(let j=0;j<768;j++){
    const y=1-j/570
    for(let i=0;i<2048;i++){
      const x=i/570-1.8
      const dist=Math.hypot(x+.24,y-.31)
      const h=smooth(y*1.5),glow=clamp(.35/(.2+dist*2.3))
      const n=sample(i*.66,j*.9,2)*.52+sample(i*1.4,j*2,1)*.25+sample(i*.25,j*.4,0)*.23
      const cloud=smooth((n-.49-.29*y)*13)*smooth(y*15)
      const k=(j*2048+i)*4
      const sun=(1-smooth((dist-.048)*480))*160
      image.data[k]=172-155*h+glow*139+cloud*98+sun
      image.data[k+1]=224-h*111+glow*49+cloud*60+sun
      image.data[k+2]=236-h*38-glow*68+cloud*38+sun
      image.data[k+3]=255
    }
  }
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const screen=new T.Mesh(new T.PlaneGeometry(720,270),new T.MeshBasicMaterial({map,fog:false}))
  screen.position.set(0,32,-200)
  scene.add(screen)
  scene.background=new T.Color(0xb2e2ec)
  scene.fog=new T.FogExp2(0x8ad3ec,.0092)
}

const V=(x,y,z)=>new T.Vector3(x,y,z)
const rgb=v=>new T.Color(v)
function coastTile(idx){
  const parts=[]
  function paint(g,c){
    const col=rgb(c),n=g.attributes.position.count
    const arr=new Float32Array(n*3)
    for(let i=0;i<n;i++)col.toArray(arr,i*3)
    g.setAttribute('color',new T.BufferAttribute(arr,3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  function rock(x,y,z,w,h,d,c,level=0){
    const g=new T.DodecahedronGeometry(1,level)
    g.scale(w,h,d);g.rotateY(rand());g.translate(x,y,z)
    paint(g,c)
  }
  function stick(start,end,base,tip,c){
    const vec=end.clone().sub(start)
    const g=new T.CylinderGeometry(tip,base,vec.length(),base<.1?3:6).toNonIndexed()
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),vec.normalize()))
    const mid=start.clone().lerp(end,.5)
    g.translate(mid.x,mid.y,mid.z)
    paint(g,c)
  }
  function palm(x,z,h){
    let top=V(x,.2,z)
    const lean=rand()*2+.6
    for(let i=1;i<=4;i++){
      const p=V(x+lean*sin(i*.4),h*i/4,z+i*.12)
      stick(top,p,.16-i*.014,.15-i*.014,0x8a5d39)
      top=p
    }
    for(let j=0;j<11;j++){
      const a=j*2.4,len=h*(.31+rand()*.28)
      const p=top.clone().add(V(cos(a)*len*.5,rand()*1.3+.25,sin(a)*len*.5))
      const end=top.clone().add(V(cos(a)*len,p.y-top.y-rand()*1.6-.75,sin(a)*len))
      const c=rgb(0x52952b).lerp(rgb(0x0f502d),rand())
      stick(top,p,.04,.16,c)
      stick(p,end,.16,.014,c)
      for(let k=1;k<10;k++){
        const t=k/10
        const base=t<.5?top.clone().lerp(p,t*2):p.clone().lerp(end,t*2-1)
        const l=.32*sin(t*PI)
        for(const side of [-1,1]){
          const vec=V(.46*cos(a)-l*side*sin(a),-.36*sin(t*PI),.46*sin(a)+l*side*cos(a))
          stick(base,base.clone().add(vec),.085,.008,c)
        }
      }
    }
  }
  function karst(x,z,r,h){
    const rings=17,steps=27,points=[],colors=[]
    const flutes=Array.from({length:steps},()=>1+.32*rand())
    for(let i=0;i<rings;i++){
      const t=i/(rings-1)
      const f=(.84+.13*cos(t*6)-.25*Math.exp(-((t-.1)**2)/.007))*(1-smooth((t-.77)*4.4))
      for(let j=0;j<steps;j++){
        const a=j*2*PI/steps
        const radius=r*f*(flutes[j]+rand()*.13+.09*sin(t*13+j))
        const y=t*h-2.6+rand()*1.25+h*.08*t*sin(a*3)
        const p=V(x+radius*cos(a)+t*r*.32,y,z+radius*sin(a)*.82)
        points.push(p)
        const c=rgb(0x303241).lerp(rgb(0xe4ae70),rand()*.34+(flutes[j]-1)*1.2+.1*cos(a))
        const plant=t>.74+rand()*.15||rand()<.08||t<.24
        if(plant)c.copy(rgb(0x0b432d).lerp(rgb(0x86af35),rand()*.74))
        colors.push(c)
        if(plant&&i>1&&j%2===0)rock(p.x,p.y,p.z,r*.19,r*(.12+rand()*.13),r*.17,c)
      }
    }
    const pos=[],cols=[]
    for(let i=1;i<rings;i++)for(let j=0;j<steps;j++){
      const a=i*steps+j,b=i*steps+(j+1)%steps
      for(const k of [a-steps,a,b,b,b-steps,a-steps]){
        pos.push(...points[k].toArray())
        cols.push(...colors[k].toArray())
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    g.computeVertexNormals()
    parts.push(g)
  }
  for(let i=0;i<3;i++){
    karst(-44-rand()*20,-i*26,10+rand()*11,36+rand()*38)
    karst(42+rand()*26,-i*30,8+rand()*6,19+rand()*20)
  }
  const z=-28-rand()*12
  karst(-33,z,11,31+rand()*14)
  karst(-26,z-10,6.8,16+rand()*10)
  if(idx%2)karst(-18,-68,4,15+rand()*12)
  rock(-35,-2.6,-38,23,3.8,40,0xe7c986,2)
  for(let i=0;i<17;i++){
    const d=rand()*49-24
    const x=-15-d*d*.013-rand()*2
    if(i%2)palm(x,d-38,4+rand()*6)
    rock(x-3,.75,d-38,2+rand()*2,1+rand()*2,3,0x40772f)
    if(i%3===0)rock(x+2,.18,d-38,1.7,1.3,1.5,0x616059)
  }
  const merged=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  return new T.Mesh(merged,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}

export function scenery(scene,map){
  sky(scene,map)
  const tiles=Array.from({length:4},(_,i)=>coastTile(i))
  scene.add(...tiles)
  const sun=new T.DirectionalLight(0xffe7b7,2.45)
  sun.position.set(20,38,-16)
  const fill=new T.DirectionalLight(0xffefcc,1.1)
  fill.position.set(-20,16,15)
  scene.add(sun,fill,new T.HemisphereLight(0xe2f6ff,0x6cbcca,1.65))
  return ride=>{
    tiles.forEach((tile,i)=>tile.position.z=(ride.q+(4-i)*80+195)%320-195)
  }
}
