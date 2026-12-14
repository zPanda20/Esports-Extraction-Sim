import type {Arena} from './arenas';
import type {Frame} from './model';
import {extractionRegionPolygon} from './extraction';
export function drawArena(ctx:CanvasRenderingContext2D,map:Arena,frame:Frame,time:number,scale:number,royale:boolean){
  const {width:w,height:h,accent}=map;
  ctx.fillStyle=map.ground;ctx.fillRect(0,0,w,h);
  if(frame.exits&&!royale){
    for(let region=0;region<map.exits.length;region++){
      const polygon=extractionRegionPolygon(map,region),alarm=frame.extractionAlerts?.some(a=>a.region===region&&time-a.time<7);
      ctx.beginPath();polygon.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
      if(alarm){ctx.fillStyle='#ffb95718';ctx.fill();}
      ctx.setLineDash([10/scale,10/scale]);ctx.lineWidth=1/scale;ctx.strokeStyle=alarm?'#ffbe7088':'#b7d6de22';ctx.stroke();ctx.setLineDash([]);
    }
  }
  ctx.strokeStyle='#ffffff09';ctx.lineWidth=1;for(let x=0;x<w;x+=100){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=0;y<h;y+=100){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  // Broad utility corridors and distinct landing pads establish a frontier colony aesthetic.
  ctx.strokeStyle='#ffffff0c';ctx.lineWidth=60;for(const y of [h*.25,h*.5,h*.75]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  for(const x of [w*.25,w*.5,w*.75]){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  ctx.setLineDash([14,22]);ctx.strokeStyle=accent+'44';ctx.lineWidth=2;ctx.strokeRect(65,65,w-130,h-130);ctx.setLineDash([]);
  for(const b of map.buildings){
    ctx.fillStyle='#080d1577';ctx.fillRect(b.x+8,b.y+8,b.w,b.h);ctx.fillStyle='#34434b';ctx.fillRect(b.x,b.y,b.w,b.h);
    ctx.strokeStyle=accent+'24';ctx.lineWidth=1;for(let x=b.x+20;x<b.x+b.w;x+=30){ctx.beginPath();ctx.moveTo(x,b.y+12);ctx.lineTo(x,b.y+b.h-12);ctx.stroke();}
    ctx.fillStyle=accent+'25';ctx.fillRect(b.x+b.w/2-28,b.y-8,56,b.h+16);ctx.fillRect(b.x-8,b.y+b.h/2-28,b.w+16,56);
    ctx.fillStyle=accent;ctx.font=`bold ${Math.max(11,8/scale)}px monospace`;ctx.textAlign='center';ctx.fillText(b.name,b.x+b.w/2,b.y+b.h/2-25);
    ctx.font=`${Math.max(8,6/scale)}px monospace`;ctx.fillStyle='#ccd8dc';ctx.fillText('OPEN ACCESS',b.x+b.w/2,b.y+b.h-30);
  }
  for(const r of map.obstacles){
    ctx.fillStyle='#060e1766';ctx.fillRect(r.x+5,r.y+5,r.w,r.h);
    ctx.fillStyle=r.kind==='wall'?'#81929b':r.kind==='rock'?'#5d636c':'#435d64';ctx.strokeStyle=r.kind==='wall'?accent+'aa':'#a9bab666';ctx.lineWidth=r.kind==='wall'?2:1;
    if(r.kind==='rock'){ctx.beginPath();ctx.moveTo(r.x+r.w*.18,r.y);ctx.lineTo(r.x+r.w,r.y+r.h*.2);ctx.lineTo(r.x+r.w*.86,r.y+r.h);ctx.lineTo(r.x,r.y+r.h*.76);ctx.closePath();ctx.fill();ctx.stroke();}
    else{ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeRect(r.x,r.y,r.w,r.h);if(r.kind==='crate'){ctx.fillStyle=accent+'aa';ctx.fillRect(r.x+4,r.y+4,Math.max(4,r.w-8),3);}}
  }
  if(royale){
    const zone=frame.zone,center=zone?.center??{x:w/2,y:h/2},radius=zone?.radius??frame.ring;
    ctx.fillStyle='#bd386344';ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(center.x,center.y,Math.max(.01,radius),0,Math.PI*2,true);ctx.fill('evenodd');ctx.strokeStyle='#ff7792';ctx.lineWidth=3/scale;ctx.beginPath();ctx.arc(center.x,center.y,radius,0,Math.PI*2);ctx.stroke();
    if(zone){ctx.setLineDash([12/scale,8/scale]);ctx.strokeStyle='#ecf6a9';ctx.lineWidth=1.5/scale;ctx.beginPath();ctx.arc(zone.nextCenter.x,zone.nextCenter.y,Math.max(1,zone.nextRadius),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      const f=zone.finalCenter,d=12/scale;ctx.strokeStyle='#ecf6a9';ctx.beginPath();ctx.moveTo(f.x-d,f.y);ctx.lineTo(f.x+d,f.y);ctx.moveTo(f.x,f.y-d);ctx.lineTo(f.x,f.y+d);ctx.stroke();ctx.fillStyle='#eff8bb';ctx.font=`${10/scale}px monospace`;ctx.textAlign='center';ctx.fillText(zone.rings?'FINAL RING · VIEWERS ONLY':'FINAL ZONE · PUBLIC',f.x,f.y-18/scale);
      // 2.7.0 forecast: squads see only the next ring; the broadcast sees every future ring.
      if(zone.rings){ctx.setLineDash([3/scale,7/scale]);ctx.strokeStyle='#ecf6a955';ctx.lineWidth=1/scale;for(const r of zone.rings.slice(zone.phase+1))if(r.radius>0){ctx.beginPath();ctx.arc(r.x,r.y,r.radius,0,Math.PI*2);ctx.stroke();}ctx.setLineDash([]);}
    }
  }else for(const e of frame.exits??map.exits.map(e=>({...e,id:e.name,used:0,capacity:Infinity}))){
    const limited=!!frame.exits,closed=limited&&e.used>=e.capacity,open=time>=e.opens&&!closed;
    const alarm=limited&&frame.extractionAlerts?.some(a=>a.siteId===e.id&&time-a.time<7);
    ctx.strokeStyle=closed?'#d47b7b':alarm?'#ffbe70':open?'#caee8b':'#7b969f';ctx.fillStyle=open?'#b9e27819':'#71828b0b';ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,35,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(alarm){ctx.beginPath();ctx.arc(e.x,e.y,45+(time%1)*30,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle=closed?'#d47b7b':open?'#cce998':'#a4b9bd';ctx.font=`${Math.max(12,9/scale)}px monospace`;ctx.textAlign='center';ctx.fillText(e.name.toUpperCase(),e.x,e.y+50);
    ctx.fillText(closed?'CLOSED':open?limited?`${e.capacity-e.used}/3 SEATS`:'OPEN':`OPENS ${Math.floor(e.opens/60)}:${String(e.opens%60).padStart(2,'0')}`,e.x,e.y+68);
  }
}
