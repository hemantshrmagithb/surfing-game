import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Ride,sea,profile,duration} from '../src/ride.js'

function run(r,seconds,controls={}){
  for(let i=0;i<Math.round(seconds*100);i++)r.step(.01,controls)
}
test('board follows the wave across turns and pumping builds speed',()=>{
  const r=new Ride(),idle=new Ride()
  for(let f=0;f<500;f++){
    r.step(.01,{steer:Math.sin(f*.05),pump:true})
    assert.equal(r.y,sea(r.x,profile(r.q,r.time)))
    assert.ok(r.x<=4.05&&r.x>=-5.5)
  }
  run(idle,5)
  assert.ok(r.q>idle.q)
})
test('steeper launch increases impulse, grabs and spins pay on landing',()=>{
  const high=new Ride(),low=new Ride()
  high.x=3.5
  high.y=sea(high.x,high.wave)
  for(const r of [high,low])r.step(.01,{launch:true})
  assert.ok(high.vy>low.vy)
  run(low,.5,{spin:-1,grab:true})
  assert.ok(low.air&&low.score<10)
  run(low,1)
  assert.equal(low.air,0)
  assert.equal(low.y,sea(low.x,low.wave))
  assert.match(low.message,/360° Melon grab/)
  assert.ok(low.score>=400)
})
test('barrel rewards require tucking in the pocket',()=>{
  const tucked=new Ride(),standing=new Ride(),outside=new Ride()
  for(const r of [tucked,standing,outside]){
    r.q=115;r.wave=profile(r.q,0)
    if(r===outside)r.x=-5
    run(r,2,{tuck:r!==standing})
  }
  assert.ok(tucked.combo>=2)
  assert.equal(standing.combo,0)
  assert.equal(outside.combo,0)
  assert.ok(tucked.speed>standing.speed)
})
test('special consumes a full meter, scores and returns to the surface',()=>{
  const r=new Ride()
  r.step(.01,{special:true})
  assert.ok(!r.air)
  r.charge=1
  r.step(.01,{special:true})
  assert.ok(r.special&&r.boost)
  assert.equal(r.charge,0)
  run(r,2.4)
  assert.ok(!r.air&&r.score>1200)
})
test('full session remains finite, respects combo limit, then freezes',()=>{
  const r=new Ride()
  for(let i=0;i<duration*100+1;i++){
    r.step(.01,{steer:Math.sin(i/70),pump:true,spin:1,grab:true,launch:i%170===0,tuck:r.wave.tube>.45,special:r.charge===1})
    assert.ok(Number.isFinite(r.y+r.speed+r.score+r.x+r.q))
    assert.ok(r.combo<=5&&r.charge<=1)
  }
  const {time,score,q}=r
  run(r,1)
  assert.deepEqual([r.time,r.score,r.q],[time,score,q])
})
