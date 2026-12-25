import * as T from 'three/webgpu'
import {attribute, texture, vec2, vec3, uniform, mix, pow, smoothstep, uv, reflect, normalize, dot, color, normalWorld, cameraPosition, positionWorld} from 'three/tsl'
import {profile,sea,lip,clamp,smooth} from './ride.js'

export function noiseMap(){
  const n=512,data=new Uint8Array(n*n*4)
  for(let c=0;c<3;c++){
    const field=new Float32Array(n*n)
    for(let f=4;f<=256;f*=2){
      const g=Float32Array.from({length:f*f},()=>Math.random()-.5)
      const amp=.54*Math.pow(4/f,.6)
      for(let y=0;y<n;y++){
        const j=y*f/n,b=Math.floor(j),dy=smooth(j-b),e=((b+1)%f)*f
        for(let x=0;x<n;x++){
          const i=x*f/n,a=Math.floor(i),dx=smooth(i-a),d=(a+1)%f
          field[y*n+x]+=amp*((1-dy)*(g[b*f+a]*(1-dx)+g[b*f+d]*dx)+dy*(g[e+a]*(1-dx)+g[e+d]*dx))
        }
      }
    }
    field.forEach((v,i)=>{data[i*4+c]=clamp(.5+v)*255;data[i*4+3]=255})
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

function waterMaterial(noise,time){
  const mat=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  const v=attribute('flow','vec3')
  const drift=vec2(time.mul(.054),time.mul(-.032))
  const band=texture(noise,uv().mul(vec2(.095,.063)).add(drift))
  const rip=texture(noise,uv().mul(vec2(.13,.32)).add(band.rg.mul(.16)).sub(drift))
  const small=texture(noise,uv().mul(vec2(.88,1.92)).add(rip.gb.mul(.19)).add(drift))
  const norm=normalize(normalWorld.add(vec3(rip.r.sub(.5),0,rip.g.sub(.5)).mul(.46)).add(small.rgb.sub(.5).mul(.27)))
  const eye=normalize(cameraPosition.sub(positionWorld))
  const refl=reflect(eye.negate(),norm)
  const fres=pow(dot(norm,eye).abs().oneMinus(),2.5)
  const sun=pow(dot(refl,normalize(vec3(-.23,.38,-1))).max(0),420)
  const scatter=band.b.mul(.36).add(rip.b.mul(.22)).add(v.x).sub(.31)
  const depth=mix(color('#00396b'),color('#008698'),scatter.mul(1.55).clamp())
  const water=mix(depth,color('#54ffcf'),smoothstep(.56,1.26,scatter))
  const shine=mix(water,color('#6ccde8'),fres.mul(.48)).add(color('#fff7bd').mul(sun.mul(1.18)))
  const foamSignal=v.y.add(band.r.mul(.62)).add(rip.r.mul(.52)).add(small.b.mul(.45))
  const foam=smoothstep(1.32,1.47,foamSignal)
  const lace=smoothstep(.88,.98,rip.g.add(small.g.mul(.35))).mul(.4)
  mat.colorNode=mix(shine,color('#ecffff'),foam.add(lace).clamp()).mul(v.z)
  return mat
}
const cols=110,rows=147,face=72,edge=99
export function ocean(scene,map){
  const geo=new T.BufferGeometry(),ids=[]
  const attr=(name,size)=>{
    const a=new T.BufferAttribute(new Float32Array(rows*cols*size),size).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name,a);return a
  }
  const pos=attr('position',3),flow=attr('flow',3),uvs=attr('uv',2)
  for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
    const k=j*cols+i
    if(i!==edge+1)ids.push(k-cols-1,k-cols,k,k-cols-1,k,k-1)
  }
  geo.setIndex(ids)
  const time=uniform(0),surface=new T.Mesh(geo,waterMaterial(map,time))
  surface.frustumCulled=false
  scene.add(surface)
  const paths=Array.from({length:cols},(_,i)=>i<20?-6-100*((20-i)/20)**2:-6+(i-20)/(face-20)*(6+lip))
  const distances=Array.from({length:rows},(_,j)=>-11+j*.265+Math.max(0,j-90)**2*.046)
  const foam=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xe4ffff}),rows*4)
  foam.frustumCulled=false
  scene.add(foam)
  const obj=new T.Object3D()
  const trail=[]
  return ride=>{
    if(!ride.time)trail.length=0
    trail.unshift({q:ride.q,x:ride.x+ride.wave.center,weight:ride.air?0:1})
    while(trail.length>2&&trail.at(-2).q<ride.q-12)trail.pop()
    let cursor=trail.length-1
    time.value=ride.time
    for(let j=0;j<rows;j++){
      const d=distances[j],w=profile(ride.q+d,ride.time)
      const top=sea(lip,w)
      // Resample the board track behind the tail regardless of frame rate.
      while(cursor>0&&trail[cursor-1].q<=w.q+.65)cursor--
      const left=trail[cursor],right=trail[Math.max(0,cursor-1)]
      const blend=clamp((w.q+.65-left.q)/Math.max(.001,right.q-left.q))
      const track=left.x+(right.x-left.x)*blend-w.center
      const age=-d-.65
      const strength=age>0&&w.q+.65>=left.q?(left.weight+(right.weight-left.weight)*blend)*clamp(1-age/7):0
      const curl=.38+w.tube*2.27+.08*Math.sin(w.q*.38-w.t*2)
      const radius=2.98+.24*Math.sin(w.q*.13)
      let x,y
      for(let i=0;i<=edge;i++){
        const k=j*cols+i,s=Math.max(0,(i-face)/(edge-face)),angle=curl*s
        x=i<=face?paths[i]:lip-radius*(1-Math.cos(angle))+.46*(1-Math.exp(-4.2*angle))
        y=i<=face?sea(x,w):top+radius*Math.sin(angle)
        const u=paths[Math.min(i,face)]+angle*radius
        const shared=Math.sin(w.q*2.5+u*2+w.t*4)*s*s
        y+=shared*.095
        x+=shared*.11
        pos.setXYZ(k,w.center+x,y,-d)
        const shade=1-.25*w.tube*clamp(1-s*1.8)*smooth((x+3)*.52)
        const wake=strength*clamp(1-Math.abs(Math.abs(x-track)-(.17+age*.19))/(.19+age*.1))
        const turbulence=wake*.96+smooth((s-.48)/.52)*1.14+.12*s+clamp((-x-16)*.14)*.24
        flow.setXYZ(k,.36+.61*clamp((y+.2)/5)+.21*s+.09*Math.sin(x*2+w.q*.24),turbulence,shade)
        uvs.setXY(k,u+w.t*.38,w.q+Math.sin(u*1.4+w.t)*.12)
      }
      // The far shoulder is a separate surface behind the rolling lip.
      for(let i=edge+1;i<cols;i++){
        const k=j*cols+i,u=i-edge-1,offset=u*.58+Math.max(0,u-5)**3*.8
        pos.setXYZ(k,w.center+lip+offset,top*(1-smooth(u/6))+.06*Math.sin(u+w.q)*smooth(u/6),-d)
        flow.setXYZ(k,.32,.14,.86)
        uvs.setXY(k,lip+offset,w.q)
      }
      for(let n=0;n<4;n++){
        const a=w.t*4+j*57.82+n*31.4
        const h=n<2?.12+.08*Math.sin(a*2.6):.014+.05*Math.abs(Math.sin(a*2.6))
        obj.position.set(w.center+x+(.12+n*.11)*Math.cos(a),y+(.13+n*.09)*Math.sin(a)+.12,-d+.2*Math.sin(a*3))
        obj.scale.set(h,h*(n%2?.55:1),h*1.5)
        obj.updateMatrix()
        foam.setMatrixAt(j*4+n,obj.matrix)
      }
    }
    foam.instanceMatrix.needsUpdate=true
    pos.needsUpdate=flow.needsUpdate=uvs.needsUpdate=true
    geo.computeVertexNormals()
  }
}

// Wake history stays in course coordinates so steering leaves a curved track.
export function spray(scene){
  const count=650,geo=new T.IcosahedronGeometry(1,0)
  const bubbles=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:0xe3ffff,transparent:true,opacity:.83}),count)
  bubbles.frustumCulled=false
  scene.add(bubbles)
  const bits=[],obj=new T.Object3D()
  let last=0
  return r=>{
    const dt=r.time-last
    if(dt<0||r.time===0)bits.length=0
    last=r.time
    if(!r.air){
      const amount=r.impact>.94?125:Math.min(45,Math.ceil(dt*810))
      for(let i=0;i<amount;i++){
        const s=Math.random()<.5?-1:1
        bits.push({x:r.x+r.wave.center+s*.17,q:r.q-.7+Math.random()*.44,y:r.y+.1,
          vx:s*(Math.random()*2+.6)-r.vx*.42,vy:Math.random()*(2+Math.abs(r.vx)*.26+4*r.impact),
          size:.012+Math.random()**2*.057,age:0})
      }
    }
    let n=0
    for(let i=bits.length-1;i>=0;i--){
      const p=bits[i]
      p.age+=Math.max(0,dt)
      if(r.q-p.q>10||n>=count){bits.splice(i,1);continue}
      const w=profile(p.q,r.time),x=p.x+p.age*p.vx
      const y=Math.max(sea(x-w.center,w)+.028,p.y+p.age*(p.vy-6*p.age))
      obj.position.set(x,y,r.q-p.q)
      const size=p.size*clamp(1.4-p.age*1.7)
      obj.scale.set(size,size*.66,size*(p.age>.22?4:1.55))
      obj.updateMatrix()
      bubbles.setMatrixAt(n++,obj.matrix)
    }
    bubbles.count=n;bubbles.instanceMatrix.needsUpdate=true
  }
}
