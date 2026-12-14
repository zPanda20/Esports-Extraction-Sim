import {hash, random, type Point, type ZoneState} from './model';
import {navigation, type Arena} from './arenas';
import {clamp, distance} from './map';

// Engine 2.7.0 battle royale ring, modelled on competitive Apex: seven rings
// that hold then close, nested centres drawn inside the previous ring with a
// bias toward playable ground, escalating zone damage and a final close.
// Squads only learn the current and next ring; survey beacons scanned by a
// Recon reveal the ring after next. Broadcast viewers see the full forecast.
// A ring is announced, held for a countdown, then closes in from the previous ring.
export interface Ring extends Point {radius:number;closeStart:number;closedAt:number;damage:number;}
export interface ZonePlan {rings:Ring[];beacons:Point[];start:number;end:number;}

const FRACTIONS=[1,.62,.42,.28,.17,.095,.045,0];
const HOLDS=[0,60,50,50,45,45,40,50];
const CLOSES=[0,50,40,40,35,30,30,70];
// Zone damage per second while outside the ring, by ring index.
const DAMAGE=[2,3,5,8,12,18,25,40];

const plans=new Map<string,ZonePlan>();
export function zonePlan(arena:Arena,seed:number):ZonePlan{
  const key=arena.id+':'+seed;let plan=plans.get(key);if(plan)return plan;
  const nav=navigation(arena),rng=random(hash(`${seed}:rings-v27`));
  const initial=Math.hypot(arena.width,arena.height)/2;
  const features=[...arena.buildings.map(b=>({x:b.x+b.w/2,y:b.y+b.h/2,w:3})),...arena.obstacles.filter(o=>o.kind!=='wall').map(o=>({x:o.x+o.w/2,y:o.y+o.h/2,w:.4}))];
  const rings:Ring[]=[];let t=0,prev:Point={x:arena.width/2,y:arena.height/2};
  for(let i=0;i<FRACTIONS.length;i++){
    const radius=initial*FRACTIONS[i];
    let center=prev;
    if(i>0&&radius>0){
      const room=Math.max(0,(rings[i-1].radius-radius)*.88);
      let best:{p:Point;score:number}|undefined;
      for(let k=0;k<14;k++){
        const a=rng()*Math.PI*2,r=Math.sqrt(rng())*room;
        const p=nav.nearest({x:clamp(prev.x+Math.cos(a)*r,radius*.35,arena.width-radius*.35),y:clamp(prev.y+Math.sin(a)*r,radius*.35,arena.height-radius*.35)});
        if(distance(p,prev)>room+20)continue;
        const playable=features.reduce((n,f)=>n+(distance(f,p)<Math.max(radius,140)?f.w:0),0);
        const score=playable+rng()*2;
        if(!best||score>best.score)best={p,score};
      }
      center=best?.p??prev;
    }else if(i>0)center=prev;
    const closeStart=t+HOLDS[i],closedAt=closeStart+CLOSES[i];
    rings.push({x:center.x,y:center.y,radius,closeStart,closedAt,damage:DAMAGE[i]});
    t=closedAt;prev=center;
  }
  const beacons:Point[]=[];
  for(let gx=0;gx<4;gx++)for(let gy=0;gy<2;gy++){
    const p=nav.nearest({x:arena.width*(.14+gx*.24+(rng()-.5)*.08),y:arena.height*(.28+gy*.44+(rng()-.5)*.1)});
    beacons.push(p);
  }
  plan={rings,beacons,start:rings[1].closeStart,end:rings.at(-1)!.closedAt};plans.set(key,plan);return plan;
}

/** Index of the ring currently being held or closed toward at this time. */
export function ringIndex(plan:ZonePlan,time:number){
  for(let i=1;i<plan.rings.length;i++)if(time<plan.rings[i].closedAt)return i;
  return plan.rings.length-1;
}

/** Full zone state, as the broadcast sees it. */
export function zoneAtV27(plan:ZonePlan,time:number):ZoneState&{ring:number;damage:number;closing:boolean}{
  const i=ringIndex(plan,time),target=plan.rings[i],from=plan.rings[i-1]??target;
  const closeStart=target.closeStart,closeEnd=target.closedAt;
  const f=closeEnd>closeStart?clamp((time-closeStart)/(closeEnd-closeStart),0,1):1;
  const center={x:from.x+(target.x-from.x)*f,y:from.y+(target.y-from.y)*f};
  const radius=from.radius+(target.radius-from.radius)*f;
  const final=plan.rings.at(-1)!;
  return {center,radius,nextCenter:{x:target.x,y:target.y},nextRadius:target.radius,finalCenter:{x:final.x,y:final.y},
    closesAt:time<closeStart?closeStart:closeEnd,phase:i,ring:i,damage:target.damage,closing:time>=closeStart&&time<closeEnd};
}

/** What a squad legitimately knows: the live ring and the next one, nothing further. */
export function teamZone(state:ZoneState):ZoneState{
  return {...state,finalCenter:{...state.nextCenter}};
}
