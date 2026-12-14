import {hash,random,type Point,type ExtractionSite} from './model';
import {navigation,type Arena} from './arenas';
import {distance} from './map';

export const EXTRACTION_SECONDS=7;
export const EXTRACTION_CAPACITY=3;
// The three main sites define geographic alert regions, even after a site closes.
export function extractionRegion(arena:Arena,p:Point){
  let best=0;for(let i=1;i<arena.exits.length;i++)if(distance(p,arena.exits[i])<distance(p,arena.exits[best]))best=i;
  return best;
}
export function extractionRegionPolygon(arena:Arena,region:number):Point[]{
  let polygon:Point[]=[{x:0,y:0},{x:arena.width,y:0},{x:arena.width,y:arena.height},{x:0,y:arena.height}];
  const a=arena.exits[region];
  for(const b of arena.exits){
    if(a===b)continue;
    const side=(p:Point)=>2*(b.x-a.x)*p.x+2*(b.y-a.y)*p.y-(b.x*b.x+b.y*b.y-a.x*a.x-a.y*a.y);
    const out:Point[]=[];
    for(let i=0;i<polygon.length;i++){
      const p=polygon[i],q=polygon[(i+1)%polygon.length],sp=side(p),sq=side(q);
      if(sp<=0)out.push(p);
      if((sp<=0)!==(sq<=0)){const t=sp/(sp-sq);out.push({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});}
    }
    polygon=out;
  }
  return polygon;
}
export function createExtractionSystem(arena:Arena,seed:number){
  const nav=navigation(arena),rng=random(hash(`${seed}:final-extraction`));
  const sites:ExtractionSite[]=arena.exits.map((e,i)=>({...e,id:`main-${i}`,capacity:3,used:0,final:false,region:i}));
  let ended=false;
  function openFinal(now:number){
    // Choose a clear pad near the centre with routes to all three main sites.
    for(let attempt=0;attempt<400;attempt++){
      const p=nav.nearest({x:arena.width*(.38+rng()*.24),y:arena.height*(.38+rng()*.24)});
      if(nav.blocked(p,38)||!arena.exits.every(e=>nav.route(e,p).length))continue;
      sites.push({...p,id:'final',name:'Final extraction',opens:now,capacity:3,used:0,final:true,region:extractionRegion(arena,p)});return;
    }
    throw Error('No reachable final extraction pad near the centre');
  }
  function complete(id:string,now:number){
    const site=sites.find(e=>e.id===id);
    if(ended||!site||now<site.opens||site.used>=site.capacity)return false;
    site.used++;
    if(site.final&&site.used===site.capacity)ended=true;
    else if(!site.final&&sites.filter(e=>!e.final).every(e=>e.used===e.capacity)&&!sites.some(e=>e.final))openFinal(now);
    return true;
  }
  return {sites,complete,get ended(){return ended;},snapshot:()=>sites.map(e=>({...e}))};
}
