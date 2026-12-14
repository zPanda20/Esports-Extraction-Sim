import type { Point } from './model';
export const MAP = { width:1200, height:800, name:'Meridian Station', version:1 };
export const COVER = [
  {x:255,y:155,w:125,h:100,name:'WEST RELAY'}, {x:755,y:140,w:165,h:85,name:'COOLING ARRAY'},
  {x:480,y:320,w:100,h:160,name:'CENTRAL CORE'}, {x:710,y:390,w:150,h:90,name:'CARGO HALL'},
  {x:230,y:540,w:160,h:70,name:'LOWER DEPOT'}, {x:875,y:585,w:100,h:90,name:'EAST RELAY'}
];
export const EXITS = [{x:100,y:400,name:'West gate',opens:70},{x:1090,y:350,name:'East lift',opens:105},{x:600,y:725,name:'South dock',opens:140}];
export const SITES = [{x:430,y:235,name:'Relay data core'},{x:665,y:535,name:'Research capsule'}];
export const CACHES = [{x:170,y:220},{x:600,y:140},{x:1000,y:240},{x:420,y:660},{x:980,y:520},{x:660,y:320}];
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function blocked(p:Point,pad=4) { return COVER.some(r=>p.x>r.x-pad&&p.x<r.x+r.w+pad&&p.y>r.y-pad&&p.y<r.y+r.h+pad); }
function intersects(a:Point,b:Point,r:{x:number;y:number;w:number;h:number},pad:number) {
  let lo=0,hi=1;const dx=b.x-a.x,dy=b.y-a.y;
  for(const [p,q] of [[-dx,a.x-r.x+pad],[dx,r.x+r.w+pad-a.x],[-dy,a.y-r.y+pad],[dy,r.y+r.h+pad-a.y]]) {
    if(p===0){if(q<0)return false;}else {const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}
  } return true;
}
export function visible(a:Point,b:Point,pad=0) {return !COVER.some(r=>intersects(a,b,r,pad));}
const corners=COVER.flatMap(r=>[{x:r.x-10,y:r.y-10},{x:r.x+r.w+10,y:r.y-10},{x:r.x-10,y:r.y+r.h+10},{x:r.x+r.w+10,y:r.y+r.h+10}]);
const edges=corners.map((a,i)=>corners.map((b,j)=>i!==j&&visible(a,b,5)?distance(a,b):Infinity));
export function route(a:Point,b:Point):Point[] {
  const goal={x:clamp(b.x,20,1180),y:clamp(b.y,20,780)};
  if(blocked(goal)) return [];
  if(visible(a,goal,5))return [goal];
  const nodes=[...corners,a,goal],start=nodes.length-2,end=start+1;
  const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),done=new Set<number>();dist[start]=0;
  for(let step=0;step<nodes.length;step++) {
    let u=-1;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&(u<0||dist[i]<dist[u]))u=i;
    if(u<0||!Number.isFinite(dist[u])||u===end)break;done.add(u);
    for(let v=0;v<nodes.length;v++){
      const w=u<corners.length&&v<corners.length?edges[u][v]:visible(nodes[u],nodes[v],5)?distance(nodes[u],nodes[v]):Infinity;
      if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}
    }
  }
  if(prev[end]<0)return [];
  const out:Point[]=[];for(let n=end;n!==start;n=prev[n]){if(n<0)return [];out.unshift(nodes[n]);}return out;
}
