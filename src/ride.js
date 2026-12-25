export const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n))
export const smooth=t=>clamp(t)**2*(3-2*clamp(t))
export const approach=(x,target,rate,dt)=>x+(target-x)*(1-Math.exp(-rate*dt))
export const duration=90
export const lip=4.5
const {sin,cos,PI}=Math

// q is distance along the break, x is across the face relative to its moving center.
// The renderer samples a whole row at once. The board samples the very same profile.
export function profile(q,t){
  const phase=((q+12)%195+195)%195
  const tube=smooth((phase-87)/27)*smooth((183-phase)/28)
  const center=1.2*sin(q*.046+t*.42)+.48*sin(q*.092-t*.36)
  const height=3.35+.48*sin(q*.08-t*.5)+.26*cos(q*.157+t*.4)+tube*.36
  const base=.16*sin(q*.22-t*1.8)+.09*cos(q*.48+t*1.9)
  return {q,t,center,height,base,tube,phase}
}
export function sea(x,w){
  const u=clamp((x+2.4)/(lip+2.4))
  return w.base+w.height*u**2.55+.075*sin(x*1.7+w.q*.55-w.t*2.7)
    +.042*sin(x*3.1-w.q*1.1+w.t*3)+.18*sin(x*.9+w.q*.17+w.t)*clamp(-x/5)
}
export function slopes(x,w){
  const side=profile(w.q+.42,w.t),back=profile(w.q-.42,w.t)
  return {
    dx:(sea(x+.22,w)-sea(x-.22,w))/.44,
    dq:(sea(x+w.center-side.center,side)-sea(x+w.center-back.center,back))/.84
  }
}

export class Ride{
  constructor(event=()=>{}){
    this.event=event
    this.time=this.q=this.vx=this.score=this.charge=this.combo=this.chain=0
    this.x=.45
    this.wave=profile(0,0)
    this.speed=10
    this.y=sea(this.x,this.wave)
    this.spin=this.pump=this.air=this.tuck=this.grab=this.boost=this.impact=0
    this.cooldown=this.tubeTime=this.vy=this.turn=this.spins=0
    this.message=''
    this.messageTime=0
  }
  say(line,seconds=.95){ this.message=line;this.messageTime=seconds }
  reward(name,points,energy){
    this.combo=Math.min(5,this.combo+1)
    this.chain=4
    this.score+=points*this.combo
    this.charge=clamp(this.charge+energy)
    this.say(name+' +'+points*this.combo)
  }
  launch(special,grade){
    this.air=.001
    this.vy=special?12:5.1+this.speed*.135+grade*1.65+Math.max(this.vx*grade*.12,0)
    this.spins=this.spin=this.turn=this.grabTime=0
    this.special=special
    if(special){this.charge=0;this.boost=3;this.say('Monsoon rush!',1.4)}
    this.event('launch')
  }
  land(){
    this.air=0
    this.cooldown=.32
    this.impact=1
    this.event('splash')
    const grabbed=this.grabTime>.13
    if(this.special)this.reward('Monsoon rush',1200,0)
    else{
      const n=this.spins
      const trick=[n?n*360+'°':'',grabbed?'Melon grab':''].filter(Boolean).join(' ')||'Air'
      this.reward(trick,60+180*n+(grabbed?160:0),.09+.13*n+(grabbed?.14:0))
    }
    this.grab=this.spin=this.vy=0
    this.special=false
  }
  step(dt,input){
    if(this.time>=duration)return
    dt=Math.min(dt,duration-this.time)
    this.time+=dt
    this.messageTime-=dt
    this.chain-=dt
    if(this.chain<=0)this.combo=0
    this.cooldown-=dt
    this.impact=Math.max(0,this.impact-3.7*dt)
    this.boost=Math.max(0,this.boost-dt)
    const grade=slopes(this.x,this.wave).dx
    const tube=this.wave.tube>.44
    const tuck=input.tuck&&!this.air
    this.tuck=approach(this.tuck,tuck?1:0,12,dt)
    this.pump=Math.max(0,this.pump-dt)
    if(!this.air&&input.pump&&!this.pump&&!tuck){
      this.pump=.55
      this.speed=Math.min(20,this.speed+1.8+Math.max(0,grade))
      this.event('pump')
    }
    if(!this.air&&(input.launch||input.special)&&this.cooldown<=0){
      if(tube&&this.x>-2.9)this.say('Tuck under the lip',.7)
      else if(input.special&&this.charge<1)this.say('Charge special with tricks')
      else this.launch(!!input.special,grade)
    }
    this.vx=approach(this.vx,(input.steer||0)*(this.air?3.1:6.1),this.air?2.2:6,dt)
    this.x=clamp(this.x+this.vx*dt,-5.5,4.05)
    if(this.x===-5.5||this.x===4.05)this.vx=0
    const target=this.boost?26:10+2*clamp(grade)+1.6*this.tuck
    this.speed=approach(this.speed,target,this.boost?3:.52,dt)
    if(!this.air)this.speed=clamp(this.speed-this.vx*grade*dt*.9,7,26)
    this.q+=this.speed*dt
    const w=this.wave=profile(this.q,this.time)
    const surface=sea(this.x,w)
    this.score+=this.speed*dt*.65
    if(this.air){
      this.air+=dt
      this.vy-=13.6*dt
      this.y+=this.vy*dt
      this.grab=approach(this.grab,input.grab?1:0,15,dt)
      if(input.grab)this.grabTime+=dt
      // Commit one complete rotation at a time, with a landing assist on the last turn.
      if(input.spin&&!this.turn&&this.vy>-.7&&!this.special){
        this.dir=input.spin
        this.turn=.001
        this.spins++
      }
      if(this.turn){
        this.turn=clamp(this.turn+dt*1.85)
        this.spin=this.dir*2*PI*smooth(this.turn)
        if(this.turn===1)this.turn=this.spin=0
      }
      if(this.special)this.spin=4*PI*smooth(this.air/1.64)
      if(this.vy<0&&this.y<=surface){this.y=surface;this.land()}
    }else{
      this.y=surface
      if(w.tube>.5&&this.x>=-1.9&&this.x<3.25&&tuck){
        this.tubeTime+=dt
        if(this.tubeTime>=.65){
          this.tubeTime-=.65
          this.reward('Barrel',110,.1)
        }
      }else{
        this.tubeTime=0
        if(w.tube>.6&&this.x>=-1.9&&!tuck)this.speed=approach(this.speed,7,3,dt)
      }
    }
  }
  hint(pad){
    const key=(a,b)=>pad?b:a
    if(this.air)return this.special?'':key('E  Grab   ·   Q / R  Spin','X  Grab   ·   LB / RB  Spin')
    if(this.wave.phase>67&&this.wave.phase<174){
      if(this.x< -1.9)return 'Steer right into the barrel'
      if(this.x>=3.25)return 'Steer left into the barrel'
      return this.tuck>.6?'':key('Hold S to tuck','Hold LT to tuck')
    }
    if(this.charge===1)return key('Shift  ·  Monsoon rush','Y  ·  Monsoon rush')
    return this.time<7?key('A / D  Steer   ·   W  Pump   ·   Space  Launch','Stick  Steer   ·   RT  Pump   ·   A  Launch'):''
  }
}
