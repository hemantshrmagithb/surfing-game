import * as T from 'three/webgpu'
import {sea,slopes,smooth} from './ride.js'
const V=(...v)=>new T.Vector3(...v),up=V(0,1,0)
const {sin,cos,PI}=Math
const shirt=0x06254b,trim=0xff842a,skin=0xc46b37,shorts=0xfa4614,hair=0x191422
function mesh(parent,geo,c){
  const obj=new T.Mesh(geo,new T.MeshPhongMaterial({color:c,shininess:15,specular:0x181413}))
  parent.add(obj);return obj
}
function oval(parent,c,x,y,z,a,b,d){
  const o=mesh(parent,new T.SphereGeometry(1,14,10),c)
  o.scale.set(a,b,d);o.position.set(x,y,z)
  return o
}
function rod(parent,c,r1,r2){
  const o=mesh(parent,new T.CylinderGeometry(r2,r1,1,12),c)
  return (a,b)=>{
    o.position.lerpVectors(a,b,.5)
    o.scale.y=a.distanceTo(b)
    o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  }
}
function deck(parent){
  const g=new T.BufferGeometry(),p=[],idx=[],uv=[]
  for(let i=0;i<=40;i++){
    const t=i/40,z=t*2.45-1.32,width=.355*Math.pow(Math.max(0,sin(t*PI)),.56)
    for(let j=0;j<=16;j++){
      const a=j*PI/8
      p.push(cos(a)*width,.065*sin(a)+.19*(1-t)**5+.07*t**5,z)
      uv.push(.5+cos(a)*width/.72,t)
      const k=i*17+j
      if(i*j)idx.push(k-18,k-1,k,k-18,k,k-17)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff7e1';ctx.fillRect(0,0,256,512)
  ctx.fillStyle='#ff5114';ctx.fillRect(97,0,42,512);ctx.fillRect(150,0,10,512)
  ctx.fillStyle='#062044';ctx.fillRect(36,380,184,80)
  ctx.fillStyle='#ffb522';ctx.fillRect(36,388,184,6)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const board=mesh(parent,g,0xffffff)
  board.material.map=map
  board.material.side=T.DoubleSide
}
export function surfer(scene){
  const root=new T.Group(),body=new T.Group()
  scene.add(root);root.add(body)
  deck(root)
  oval(body,shorts,0,0,0,.164,.16,.216)
  oval(body,shirt,0,.095,0,.158,.17,.194)
  oval(body,shirt,-.026,.305,0,.179,.288,.251)
  oval(body,skin,-.055,.565,0,.09,.146,.087)
  oval(body,trim,-.052,.521,0,.115,.044,.123)
  oval(body,trim,.002,.024,0,.167,.029,.216)
  const head=new T.Group()
  head.position.set(-.09,.708,-.008)
  head.rotation.y=-1.22
  body.add(head)
  oval(head,skin,-.01,0,0,.137,.168,.125)
  oval(head,skin,-.123,-.015,0,.035,.03,.024)
  oval(head,hair,.02,.089,0,.174,.153,.158)
  for(let i=0;i<10;i++){
    const a=i*.628
    const tuft=oval(head,hair,.02+.13*cos(a),.112+.04*sin(a*3),.113*sin(a),.06,.117,.065)
    tuft.rotation.z=-.88+.4*sin(a*3)
  }
  const limbs=[]
  for(const s of [-1,1]){
    oval(head,skin,0,-.006,s*.122,.034,.044,.024)
    oval(head,hair,-.127,.023,s*.05,.009,.012,.02)
    const foot=oval(root,skin,-.026,.135,s*.427,.157,.059,.069)
    foot.rotation.y=s<0?-.63:.18
    oval(root,skin,-.13,.122,s*.427+(s===-1?-.075:.01),.06,.035,.065)
    const knee=oval(root,skin,0,0,0,.087,.092,.086)
    const elbow=oval(root,skin,0,0,0,.06,.065,.06)
    const hand=oval(root,skin,0,0,0,.047,.049,.09)
    const calf=rod(root,skin,.049,.086),thigh=rod(root,shorts,.152,.123),quad=rod(root,skin,.115,.084)
    const cuff=rod(root,trim,.125,.125),lower=rod(root,skin,.065,.038),upper=rod(root,skin,.088,.062)
    const sleeve=rod(root,shirt,.116,.092),edge=rod(root,trim,.094,.093)
    const shoulder=oval(root,shirt,0,0,0,.112,.113,.111)
    limbs.push((r,crouch,lean)=>{
      const point=(x,y,z)=>V(x,y,z).applyQuaternion(body.quaternion).add(body.position)
      const hip=point(0,0,s*.129),ankle=V(.032,.16,s*.43)
      const bend=V(-.196-crouch*.126,(hip.y+.16)/2+.024,s*.377-.068)
      knee.position.copy(bend)
      calf(ankle,bend)
      const hem=hip.clone().lerp(bend,.78)
      thigh(hip,hem);cuff(hem,hip.clone().lerp(bend,.85));quad(hem,bend)
      const joint=point(-.034,.407,s*.205)
      shoulder.position.copy(joint)
      const wrist=V(-.33+s*.39+lean*.4,joint.y-.16+.12*sin(r.time*3+s)+s*lean*.36,s*.844)
      const reach=Math.max(r.grab,r.special?sin(PI*smooth(r.air/1.68)):0)
      if(s===1)wrist.lerp(V(-.326,.09,.17),reach)
      if(s===-1)wrist.y+=reach*.49
      const mid=joint.clone().lerp(wrist,.5)
      mid.y-=.075
      mid.x+=.09
      const end=joint.clone().lerp(mid,.65)
      elbow.position.copy(mid);hand.position.copy(wrist)
      sleeve(joint,end);edge(end,joint.clone().lerp(mid,.73));upper(end,mid);lower(mid,wrist)
    })
  }
  const shadow=oval(scene,0x002648,0,0,0,.35,.026,1.03)
  shadow.material.transparent=true;shadow.material.opacity=.35
  return r=>{
    const w=r.wave,{dx,dq}=slopes(r.x,w),lean=r.vx/6.1,fly=smooth(r.air/.24)*smooth((r.y-sea(r.x,w))/.55)
    const crouch=Math.max(r.impact*.8,r.tuck,r.grab,.36*fly,r.pump?sin(r.pump/.55*PI)*.84:0)
    const yaw=-Math.atan2(r.vx,r.speed)
    const pitch=Math.atan(dq+dx*r.vx/r.speed)
    const roll=Math.atan(dx)
    root.position.set(w.center+r.x,r.y+.046,0)
    shadow.position.set(root.position.x,sea(r.x,w)+.02,.035)
    shadow.rotation.set(pitch,yaw,roll,'YXZ')
    root.rotation.set(pitch*(1-fly)+r.vy*.045*fly,yaw+r.spin,roll*(1-fly)-lean*.095+r.grab*.52+(r.special?2*PI*smooth(r.air/1.62):0),'YXZ')
    body.position.set(.066+lean*.07,.87-.27*crouch+.025*sin(r.time*4),-.04)
    body.rotation.set(-.11+.08*lean,-.48,.28+.68*crouch-lean*.25-roll*.62)
    for(const limb of limbs)limb(r,crouch,lean)
  }
}
