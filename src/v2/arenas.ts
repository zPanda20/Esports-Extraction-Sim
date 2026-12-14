import {hash,random,type Point,type ZoneState} from './model';
import {MAP,COVER,EXITS,SITES,CACHES,clamp} from './map';
export interface Obstacle {x:number;y:number;w:number;h:number;name:string;kind:'wall'|'crate'|'rock';}
export interface Building {x:number;y:number;w:number;h:number;name:string;}
export interface Arena {id:string;name:string;width:number;height:number;accent:string;ground:string;description:string;buildings:Building[];obstacles:Obstacle[];exits:(Point&{name:string;opens:number})[];sites:(Point&{name:string})[];caches:Point[];}
function create(id:string,name:string,width:number,height:number,accent:string,ground:string,description:string,buildings:Building[],cover:Obstacle[]):Arena{
  // Open floor plans with four real 64-unit doorways. Only wall segments collide.
  const walls:Obstacle[]=buildings.flatMap(b=>{const gap=64,t=12,x=b.x,y=b.y,w=b.w,h=b.h;return [
    {x,y,w:(w-gap)/2,h:t},{x:x+(w+gap)/2,y,w:(w-gap)/2,h:t},
    {x,y:y+h-t,w:(w-gap)/2,h:t},{x:x+(w+gap)/2,y:y+h-t,w:(w-gap)/2,h:t},
    {x,y,w:t,h:(h-gap)/2},{x,y:y+(h+gap)/2,w:t,h:(h-gap)/2},
    {x:x+w-t,y,w:t,h:(h-gap)/2},{x:x+w-t,y:y+(h+gap)/2,w:t,h:(h-gap)/2}
  ].map(r=>({...r,name:b.name,kind:'wall' as const}));});
  return {id,name,width,height,accent,ground,description,buildings,obstacles:[...walls,...cover],exits:[{x:80,y:height/2,name:'West transit',opens:70},{x:width-80,y:height*.42,name:'East uplink',opens:105},{x:width/2,y:height-70,name:'South dock',opens:140}],sites:buildings.slice(0,2).map((b,i)=>({x:b.x+b.w/2,y:b.y+b.h/2,name:i?'Research capsule':'Relay data core'})),caches:buildings.map(b=>({x:b.x+b.w/2,y:b.y+b.h/2+30}))};
}
const building=(x:number,y:number,name:string,w=200,h=160):Building=>({x,y,name,w,h});
function scatter(width:number,height:number,seed:number,buildings:Building[],count:number):Obstacle[]{
  const r=random(seed),out:Obstacle[]=[];
  for(let n=0;n<count*10&&out.length<count;n++){const x=140+r()*(width-280),y=140+r()*(height-280),w=25+r()*45,h=20+r()*35;
    if(buildings.some(b=>x+w>b.x-80&&x<b.x+b.w+80&&y+h>b.y-80&&y<b.y+b.h+80))continue;
    if(out.some(b=>x+w>b.x-30&&x<b.x+b.w+30&&y+h>b.y-30&&y<b.y+b.h+30))continue;
    out.push({x,y,w,h,name:out.length%3?'SUPPLY COVER':'BASALT',kind:out.length%3?'crate':'rock'});
  }
  // Internal equipment banks provide usable interior cover without blocking doors.
  for(const b of buildings)out.push({x:b.x+30,y:b.y+28,w:35,h:28,name:'CONSOLE',kind:'crate'});
  return out;
}
const station=[building(260,180,'RELAY 01'),building(1080,720,'CORE ARCHIVE'),building(670,150,'COOLANT'),building(260,700,'TRANSIT'),building(1040,180,'UPLINK'),building(670,650,'CARGO')];
const garden=[building(280,220,'GENE VAULT',240,190),building(1190,740,'SEED BANK',240,190),building(760,160,'GROW LAB'),building(230,810,'PUMP HOUSE'),building(1320,220,'SKY ARRAY'),building(730,720,'BIO DOME')];
const quarry=[building(200,200,'ORE CONTROL'),building(1120,780,'FURNACE'),building(650,240,'POWER EXCHANGE'),building(260,800,'SMELTER'),building(1100,200,'DRILL HUB'),building(650,760,'FREIGHT')];
const reach=Array.from({length:24},(_,i)=>building(400+(i%6)*680,300+Math.floor(i/6)*700,`${['RESEARCH','HABITAT','RELAY','TRANSIT','CARGO','REACTOR'][i%6]} ${Math.floor(i/6)+1}`,260,210));
export const EXTRACTION_ARENAS=[
  create('meridian-v2','Meridian Station',1600,1100,'#76e9d3','#14242b','Abandoned orbital industry · cyan conduits, open research halls, freight cover.',station,scatter(1600,1100,11,station,28)),
  create('verdant-v1','Verdant Array',1800,1200,'#c4ed65','#192c28','Overgrown biotech campus · lime wayfinding, greenhouse courtyards, supply islands.',garden,scatter(1800,1200,22,garden,36)),
  create('ember-v1','Ember Foundry',1600,1200,'#ffad75','#302523','Volcanic processing complex · orange hazard strips, basalt cover, industrial interiors.',quarry,scatter(1600,1200,33,quarry,38))
];
export const ROYALE_ARENA=create('horizon-v1','Horizon Reach',4800,3200,'#b7a0ff','#202635','A vast frontier colony · 24 enterable structures, scattered rock fields and industrial cover.',reach,scatter(4800,3200,44,reach,120));
export const LEGACY_ARENA:Arena={id:'legacy',...MAP,accent:'#a4d4cb',ground:'#142129',description:'Original archived arena',buildings:[],obstacles:COVER.map(r=>({...r,kind:'rock'})),exits:EXITS,sites:SITES,caches:CACHES};
export function selectArena(seed:number,mode:string,mapId?:string):Arena{
  if(mode==='Battle Royale')return ROYALE_ARENA;
  if(mapId){const found=EXTRACTION_ARENAS.find(a=>a.id===mapId);if(!found)throw Error('Unknown extraction arena: '+mapId);return found;}
  return EXTRACTION_ARENAS[hash(`${seed}:arena`)%EXTRACTION_ARENAS.length];
}
export function replayArena(record:{engineVersion:string;seed:number;mode:string;mapId?:string}){return record.engineVersion.startsWith('2.0.')?LEGACY_ARENA:selectArena(record.seed,record.mode,record.mapId);}
const finals=new Map<string,Point>();
export function zoneAt(arena:Arena,seed:number,time:number,duration=600):ZoneState{
  const nav=navigation(arena),cacheKey=arena.id+':'+seed;
  let final=finals.get(cacheKey);if(!final){const r=random(hash(`${seed}:zone`));final=nav.nearest({x:arena.width*(.18+r()*.64),y:arena.height*(.18+r()*.64)});finals.set(cacheKey,final);}
  const middle={x:arena.width/2,y:arena.height/2},initial=Math.hypot(arena.width,arena.height)/2;
  const fractions=[1,.78,.56,.36,.20,.08,0],span=Math.max(1,(duration-60)/6),phase=clamp(Math.floor(Math.max(0,time-60)/span),0,5);
  const blend=clamp((time-60-phase*span-span*.5)/(span*.5),0,1),f=fractions[phase]+(fractions[phase+1]-fractions[phase])*blend;
  const center=(fraction:number)=>({x:middle.x+(final!.x-middle.x)*(1-fraction),y:middle.y+(final!.y-middle.y)*(1-fraction)});
  return {center:center(f),nextCenter:center(fractions[phase+1]),finalCenter:final,radius:initial*f,nextRadius:initial*fractions[phase+1],closesAt:60+(phase+1)*span,phase:phase+1};
}

const navigationCache=new Map<string,ReturnType<typeof buildNavigation>>();
export function navigation(arena:Arena){let n=navigationCache.get(arena.id);if(!n){n=buildNavigation(arena);navigationCache.set(arena.id,n);}return n;}
function buildNavigation(arena:Arena){
  const cell=20,cols=Math.ceil(arena.width/cell),rows=Math.ceil(arena.height/cell),bucket=160;
  const buckets=new Map<string,Obstacle[]>();
  for(const r of arena.obstacles)for(let x=Math.floor((r.x-8)/bucket);x<=Math.floor((r.x+r.w+8)/bucket);x++)for(let y=Math.floor((r.y-8)/bucket);y<=Math.floor((r.y+r.h+8)/bucket);y++){const k=x+','+y;buckets.set(k,[...(buckets.get(k)??[]),r]);}
  const candidates=(a:Point,b=a)=>{const out=new Set<Obstacle>();for(let x=Math.floor((Math.min(a.x,b.x)-8)/bucket);x<=Math.floor((Math.max(a.x,b.x)+8)/bucket);x++)for(let y=Math.floor((Math.min(a.y,b.y)-8)/bucket);y<=Math.floor((Math.max(a.y,b.y)+8)/bucket);y++)for(const r of buckets.get(x+','+y)??[])out.add(r);return out;};
  const blocked=(p:Point,pad=5)=>p.x<10||p.y<10||p.x>arena.width-10||p.y>arena.height-10||[...candidates(p)].some(r=>p.x>r.x-pad&&p.x<r.x+r.w+pad&&p.y>r.y-pad&&p.y<r.y+r.h+pad);
  const visible=(a:Point,b:Point,pad=0)=>{for(const r of candidates(a,b)){let lo=0,hi=1;const dx=b.x-a.x,dy=b.y-a.y;let hit=true;for(const [p,q] of [[-dx,a.x-r.x+pad],[dx,r.x+r.w+pad-a.x],[-dy,a.y-r.y+pad],[dy,r.y+r.h+pad-a.y]]){if(p===0){if(q<0){hit=false;break;}}else{const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi){hit=false;break;}}}if(hit)return false;}return true;};
  const point=(id:number)=>({x:(id%cols)*cell+cell/2,y:Math.floor(id/cols)*cell+cell/2});
  const walk=new Uint8Array(cols*rows);for(let i=0;i<walk.length;i++)walk[i]=blocked(point(i))?0:1;
  const nearest=(p:Point):Point=>{p={x:clamp(p.x,20,arena.width-20),y:clamp(p.y,20,arena.height-20)};if(!blocked(p))return p;for(let r=10;r<500;r+=10)for(let k=0;k<16;k++){const q={x:p.x+Math.cos(k*Math.PI/8)*r,y:p.y+Math.sin(k*Math.PI/8)*r};if(!blocked(q))return q;}throw Error('No walkable location');};
  const anchor=(p:Point)=>{const x=Math.floor(p.x/cell),y=Math.floor(p.y/cell);let best=-1,d=Infinity;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(x+dx<0||x+dx>=cols||y+dy<0||y+dy>=rows)continue;const id=(y+dy)*cols+x+dx,q=point(id),cost=Math.hypot(p.x-q.x,p.y-q.y);if(walk[id]&&cost<d&&visible(p,q,5)){best=id;d=cost;}}return best;};
  const route=(a:Point,b:Point):Point[]=>{
    const goal=nearest(b);if(visible(a,goal,5))return [goal];const start=anchor(a),end=anchor(goal);if(start<0||end<0)return [];
    const costs=new Float64Array(walk.length).fill(Infinity),prev=new Int32Array(walk.length).fill(-1),heap:{id:number;f:number}[]=[];costs[start]=0;
    const push=(v:{id:number;f:number})=>{heap.push(v);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p].f<=v.f)break;heap[i]=heap[p];i=p;}heap[i]=v;};
    const pop=()=>{const first=heap[0],last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=last.f)break;heap[i]=heap[j];i=j;}heap[i]=last;}return first.id;};
    const closed=new Uint8Array(walk.length);push({id:start,f:0});
    while(heap.length){const id=pop();if(closed[id])continue;if(id===end)break;closed[id]=1;const x=id%cols,y=Math.floor(id/cols),p=point(id);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){if(x+dx<0||x+dx>=cols||y+dy<0||y+dy>=rows)continue;const n=(y+dy)*cols+x+dx;if(!walk[n]||closed[n])continue;const q=point(n),cost=costs[id]+Math.hypot(dx,dy)*cell;if(cost>=costs[n]||!visible(p,q,5))continue;costs[n]=cost;prev[n]=id;push({id:n,f:cost+Math.hypot(q.x-goal.x,q.y-goal.y)});}
    }
    if(start!==end&&prev[end]<0)return [];
    const raw:Point[]=[goal];for(let n=end;n!==start;n=prev[n]){if(n<0)return [];raw.unshift(point(n));}raw.unshift(point(start));
    const out:Point[]=[];let from=a;for(let i=0;i<raw.length;){let j=raw.length-1;while(j>i&&!visible(from,raw[j],5))j--;out.push(raw[j]);from=raw[j];i=j+1;}return out;
  };
  return {blocked,visible,route,nearest};
}
