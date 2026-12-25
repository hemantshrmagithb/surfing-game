import * as T from 'three/webgpu'
import {noiseMap,ocean,spray} from './water.js'
import {scenery} from './coast.js'
import {surfer} from './surfer.js'
import {approach,sea,profile,clamp} from './ride.js'

export async function buildScene(){
  const renderer=new T.WebGPURenderer({antialias:true,forceWebGL:location.search.includes('webgl'),powerPreference:'high-performance'})
  await renderer.init()
  const canvas=renderer.domElement
  canvas.dataset.backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
  document.querySelector('#world').appendChild(canvas)
  const camera=new T.PerspectiveCamera(64,1,.07,360)
  const scene=new T.Scene()
  const map=noiseMap()
  const coast=scenery(scene,map),water=ocean(scene,map),foam=spray(scene),player=surfer(scene)
  let ratio=Math.min(1.5,devicePixelRatio,Math.max(.75,1800/innerWidth)),elapsed=0,frames=0
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth,innerHeight)
  }
  resize()
  addEventListener('resize',resize)
  const target=new T.Vector3(),pos=new T.Vector3(),look=new T.Vector3()
  return (r,dt)=>{
    if(dt>0){
      frames++;elapsed+=dt
      if(frames===60){
        if(elapsed>1.55&&ratio>.76){ratio=Math.max(.75,ratio-.25);resize()}
        frames=elapsed=0
      }
    }
    coast(r);water(r);foam(r);player(r)
    const w=r.wave,x=r.x+w.center,tube=w.tube,bank=r.vx/6
    const z=4.4+clamp(1.3-camera.aspect)*1.65+r.speed*.023-tube*.56
    const behind=profile(r.q-z,r.time)
    const cx=Math.min(behind.center+1.9,x-1.44-bank*.47+tube*.64)
    const height=sea(r.x,w),air=r.y-height
    const cy=Math.max(behind.base+1.5,2.18+height*.88+air*.84-r.tuck*.62)
    pos.set(cx,cy,z)
    target.set(x+.49+bank*.36,1.11+height*.8+air*.94-r.tuck*.28,-3.6)
    if(dt===0){
      camera.position.copy(pos);look.copy(target)
    }else{
      camera.position.lerp(pos,1-Math.exp(-8*dt))
      look.lerp(target,1-Math.exp(-12*dt))
    }
    camera.lookAt(look)
    camera.rotateZ(bank*.058+Math.sin(r.time*2.1)*.009)
    camera.fov=approach(camera.fov,57+(r.speed-10)*.84+r.boost*.85,5,dt||1)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
}
