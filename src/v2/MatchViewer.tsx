import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Play, Pause, RotateCcw, Radio, Scan, Volume2, VolumeX, Crosshair, Maximize, Minimize, Eye } from 'lucide-react';
import TeamLogo from '../components/TeamLogo';
import type { MatchRecord, AgentFrame, Point } from './model';
import {clamp} from './map';
import {replayArena,navigation} from './arenas';
import {HALF_FOV,angleDifference} from './perception';
import {drawArena} from './drawArena';
import {assignMatchColors} from '../data/teamColors';
import RoleIcon from '../components/RoleIcon';
import {loadRoleIcons, roleSprite, ROLE_NAMES} from '../data/roleIcons';
import {loadTeamLogoBubbles, drawTeamLogoBubble} from './teamLogoBubbles';
export const clock=(n:number)=>`${Math.floor(n/60).toString().padStart(2,'0')}:${Math.floor(n%60).toString().padStart(2,'0')}`;
export function MatchViewer({match,onClose}:{match:MatchRecord;onClose:()=>void}){
  const MAP=useMemo(()=>replayArena(match),[match]);
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(true),[speed,setSpeed]=useState(1),[broadcast,setBroadcast]=useState(true),[selected,setSelected]=useState<string|undefined>(),[overlay,setOverlay]=useState(true),[sound,setSound]=useState(false);
  const [cameraRevision,setCameraRevision]=useState(0);
  const viewer=useRef<HTMLElement>(null);
  const [nativeFullscreen,setNativeFullscreen]=useState(false),[immersive,setImmersive]=useState(false),[senses,setSenses]=useState(false);
  const fullscreen=nativeFullscreen||immersive;
  useEffect(()=>{
    const changed=()=>{setNativeFullscreen(document.fullscreenElement===viewer.current);setCameraRevision(n=>n+1);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setImmersive(false);};
    document.addEventListener('fullscreenchange',changed);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('fullscreenchange',changed);document.removeEventListener('keydown',escape);};
  },[]);
  useEffect(()=>{if(!immersive)return;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=overflow;};},[immersive]);
  async function toggleFullscreen(){
    if(document.fullscreenElement===viewer.current){await document.exitFullscreen();return;}
    if(immersive){setImmersive(false);return;}
    try{if(!viewer.current?.requestFullscreen)throw Error('Fullscreen unavailable');await viewer.current.requestFullscreen();}
    catch{setImmersive(true);}
  }
  const closeViewer=()=>{if(document.fullscreenElement===viewer.current)void document.exitFullscreen();setImmersive(false);onClose();};
  const canvas=useRef<HTMLCanvasElement>(null),view=useRef({x:MAP.width/2,y:MAP.height/2,zoom:1}),manual=useRef({x:MAP.width/2,y:MAP.height/2,zoom:1});
  const drag=useRef<{x:number;y:number;ox:number;oy:number;dist:number}|null>(null),positions=useRef<AgentFrame[]>([]),lastCamera=useRef(-10),cameraTarget=useRef<Point>({x:MAP.width/2,y:MAP.height/2});
  const audio=useRef<AudioContext|null>(null),lastSound=useRef(-1);
  useEffect(()=>{if(!canvas.current)return;const observer=new ResizeObserver(()=>setCameraRevision(n=>n+1));observer.observe(canvas.current);return()=>observer.disconnect();},[]);
  useEffect(()=>{let active=true;loadRoleIcons().then(()=>{if(active)setCameraRevision(n=>n+1);});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;loadTeamLogoBubbles(match.teams.map(t=>t.name)).then(()=>{if(active)setCameraRevision(n=>n+1);});return()=>{active=false;};},[match]);
  const matchColors=useMemo(()=>assignMatchColors(match.teams),[match]);
  const color=useMemo(()=>Object.fromEntries(Object.entries(matchColors).map(([id,c])=>[id,c.color])),[matchColors]);
  useEffect(()=>{setTime(0);setPlaying(true);setSelected(undefined);view.current={x:MAP.width/2,y:MAP.height/2,zoom:1};lastCamera.current=-10;},[match.id]);
  useEffect(()=>{if(!playing)return;let frame=0,last=performance.now();const tick=(now:number)=>{const dt=Math.min(.1,(now-last)/1000);last=now;setTime(t=>{const next=Math.min(match.duration,t+dt*speed);if(next===match.duration)setPlaying(false);return next;});frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[playing,speed,match.duration]);
  const seen=useMemo(()=>match.events.filter(e=>e.time<=time),[match,time]);
  const feed=seen.filter(e=>['callout','kill','down','crack','revive','objective','extracted','loot','extraction_start','extraction_cancel','ability','zone'].includes(e.type)||(e.type==='decision'&&e.teamId===match.players[selected??'']?.teamId)).slice(-6).reverse();
  const scores=useMemo(()=>{
    const out=Object.fromEntries(match.teams.map(t=>[t.id,{kills:0,extracted:0,objectives:0,points:0}]));
    for(const e of seen){const id=e.type==='kill'?match.players[e.actor??'']?.teamId:e.teamId;if(!id||!out[id])continue;const r=out[id];if(e.type==='kill'){r.kills++;r.points++;}if(e.type==='extracted'){r.extracted++;r.points+=3;}if(e.type==='objective'){r.objectives++;r.points+=5;}}
    if(time>=match.duration)for(const [id,r] of Object.entries(match.result.teamResults))out[id].points=r.pointsEarned;
    return out;
  },[seen,match,time]);
  useEffect(()=>{
    if(!sound)return;const latest=seen.filter(e=>['kill','objective','extracted'].includes(e.type)).at(-1);if(!latest||latest.time<=lastSound.current)return;lastSound.current=latest.time;
    const ctx=audio.current;if(!ctx)return;const o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);o.frequency.value=latest.type==='kill'?220:660;g.gain.setValueAtTime(.025,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.15);o.start();o.stop(ctx.currentTime+.16);
  },[seen,sound]);
  useEffect(()=>()=>{audio.current?.close();},[]);
  useEffect(()=>{
    const c=canvas.current;if(!c)return;const rect=c.getBoundingClientRect();const dpr=window.devicePixelRatio||1;const width=rect.width,height=rect.height;c.width=Math.round(width*dpr);c.height=Math.round(height*dpr);const ctx=c.getContext('2d')!;ctx.scale(dpr,dpr);
    const fs=match.frames;let lo=0,hi=fs.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(fs[mid].time<=time)lo=mid;else hi=mid-1;}
    const a=fs[lo],b=fs[Math.min(lo+1,fs.length-1)];if(!a)return;const f=b.time===a.time?0:(time-a.time)/(b.time-a.time);
    const units=a.agents.map((u,i)=>({...u,x:u.x+(b.agents[i].x-u.x)*f,y:u.y+(b.agents[i].y-u.y)*f,facing:u.facing===undefined?undefined:u.facing+angleDifference(b.agents[i].facing??u.facing,u.facing)*f}));positions.current=units;
    if(time<lastCamera.current)lastCamera.current=-10;
    if(broadcast&&time-lastCamera.current>7){const event=[...seen].reverse().find(e=>e.position&&e.type==='callout'&&time-e.time<5)??[...seen].reverse().find(e=>e.position&&['kill','down','objective','extraction_start','damage'].includes(e.type)&&time-e.time<8);cameraTarget.current=event?.position??{x:MAP.width/2,y:MAP.height/2};lastCamera.current=time;}
    const followed=units.find(u=>u.id===selected);const target=followed?{x:followed.x,y:followed.y,zoom:match.mode==='Battle Royale'?5:1.7}:broadcast?{...cameraTarget.current,zoom:cameraTarget.current.x===MAP.width/2&&cameraTarget.current.y===MAP.height/2?1:match.mode==='Battle Royale'?3:1.35}:manual.current;
    const easing=playing && broadcast ? .08 : 1;
    view.current.x+=(target.x-view.current.x)*easing;view.current.y+=(target.y-view.current.y)*easing;view.current.zoom+=(target.zoom-view.current.zoom)*easing;
    const base=Math.min(width/MAP.width,height/MAP.height),scale=base*view.current.zoom;
    if(broadcast||selected){const hx=width/(2*scale),hy=height/(2*scale);view.current.x=hx>=MAP.width/2?MAP.width/2:clamp(view.current.x,hx,MAP.width-hx);view.current.y=hy>=MAP.height/2?MAP.height/2:clamp(view.current.y,hy,MAP.height-hy);}
    ctx.fillStyle='#0d171e';ctx.fillRect(0,0,width,height);ctx.save();ctx.translate(width/2,height/2);ctx.scale(scale,scale);ctx.translate(-view.current.x,-view.current.y);
    drawArena(ctx,MAP,a,time,scale,match.mode==='Battle Royale');
    if(senses&&followed?.facing!==undefined&&followed.status==='active'){
      const nav=navigation(MAP),radius=followed.vision??225;
      ctx.fillStyle='#a8e8ba18';ctx.strokeStyle='#a8e8ba88';ctx.lineWidth=1/scale;ctx.beginPath();ctx.moveTo(followed.x,followed.y);
      for(let i=0;i<=40;i++){
        const angle=followed.facing-HALF_FOV+HALF_FOV*2*i/40;
        let low=0,high=radius;
        const point=(d:number)=>({x:followed.x+Math.cos(angle)*d,y:followed.y+Math.sin(angle)*d});
        if(nav.visible(followed,point(radius)))low=radius;
        else for(let j=0;j<8;j++){const mid=(low+high)/2;if(nav.visible(followed,point(mid)))low=mid;else high=mid;}
        const p=point(low);ctx.lineTo(p.x,p.y);
      }
      ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.strokeStyle='#9ed6ffaa';ctx.setLineDash([4/scale,4/scale]);ctx.arc(followed.x,followed.y,followed.hearing??55,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      for(const id of followed.perceivedIds??[]){const known=units.find(u=>u.id===id);if(known){ctx.strokeStyle='#fff';ctx.beginPath();ctx.arc(known.x,known.y,22/scale,0,Math.PI*2);ctx.stroke();}}
    }
    for(const state of a.items){if(state.state!=='ground')continue;const item=match.items.find(i=>i.id===state.id)!;ctx.save();ctx.translate(state.x,state.y);ctx.fillStyle=item.kind==='objective'?'#efc774':item.kind==='pack'?'#cde991':item.kind==='supply'?'#7fe0a0':'#779cab';if(item.kind==='objective'){ctx.rotate(Math.PI/4);ctx.fillRect(-7,-7,14,14);}else if(item.kind==='supply'){ctx.fillRect(-6,-2,12,4);ctx.fillRect(-2,-6,4,12);}else ctx.fillRect(-5,-5,10,10);ctx.restore();if(overlay&&item.kind!=='equipment'&&!(item.kind==='supply'&&item.name!=='Medical supplies')){ctx.fillStyle=item.kind==='objective'?'#efc774':'#cde991';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText(item.kind==='objective'?'+5 OBJECTIVE':item.kind==='supply'?'HEALS':'PERMIT',state.x,state.y-15);}}
    if(overlay)for(const u of units.filter(u=>u.status==='active'&&u.destination)){ctx.setLineDash([4,8]);ctx.strokeStyle=`${color[match.players[u.id].teamId]}35`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(u.x,u.y);ctx.lineTo(u.destination!.x,u.destination!.y);ctx.stroke();ctx.setLineDash([]);}
    for(const e of seen.filter(e=>e.type==='shot'&&time-e.time<.25)){const from=units.find(a=>a.id===e.actor),to=units.find(a=>a.id===e.target);if(from&&to){ctx.strokeStyle=`${color[match.players[from.id].teamId]}bb`;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();}}
    if(selected&&overlay){const call=a.squads?.find(s=>s.teamId===match.players[selected]?.teamId);if(call){ctx.strokeStyle=color[call.teamId];ctx.lineWidth=1.5/scale;ctx.setLineDash([4/scale,4/scale]);ctx.beginPath();ctx.arc(call.goal.x,call.goal.y,12/scale,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=color[call.teamId];ctx.font=`bold ${10/scale}px sans-serif`;ctx.textAlign='center';ctx.fillText(call.plan.toUpperCase(),call.goal.x,call.goal.y-18/scale);}}
    for(const u of units){
      if(u.status==='extracted')continue;const teamId=match.players[u.id].teamId;const col=color[teamId];
      if(u.status==='dead'){ctx.strokeStyle=col+'50';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(u.x-4,u.y-4);ctx.lineTo(u.x+4,u.y+4);ctx.moveTo(u.x+4,u.y-4);ctx.lineTo(u.x-4,u.y+4);ctx.stroke();continue;}
      const size=clamp(24*scale,20,32)/scale,r=size/2+2/scale;
      if(u.facing!==undefined&&u.status==='active'){
        ctx.strokeStyle=col;ctx.lineWidth=2/scale;const tip=r+8/scale;
        ctx.beginPath();ctx.moveTo(u.x+Math.cos(u.facing-.22)*r,u.y+Math.sin(u.facing-.22)*r);ctx.lineTo(u.x+Math.cos(u.facing)*tip,u.y+Math.sin(u.facing)*tip);ctx.lineTo(u.x+Math.cos(u.facing+.22)*r,u.y+Math.sin(u.facing+.22)*r);ctx.stroke();
      }
      if(selected===u.id){ctx.strokeStyle='#ffffff';ctx.lineWidth=2/scale;ctx.beginPath();ctx.arc(u.x,u.y,r+6/scale,0,Math.PI*2);ctx.stroke();}
      if(u.objective){ctx.strokeStyle='#f0c776';ctx.lineWidth=2/scale;ctx.beginPath();ctx.arc(u.x,u.y,r+3/scale,0,Math.PI*2);ctx.stroke();}
      ctx.fillStyle='#0b151def';ctx.beginPath();ctx.arc(u.x,u.y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=1/scale;ctx.stroke();
      const sprite=roleSprite(match.players[u.id].role,col);
      ctx.save();ctx.globalAlpha=u.status==='downed'?.5:1;
      if(sprite)ctx.drawImage(sprite,u.x-size/2,u.y-size/2,size,size);
      else{ctx.fillStyle=col;ctx.font=`bold ${10/scale}px monospace`;ctx.textAlign='center';ctx.fillText(match.players[u.id].role.slice(0,2).toUpperCase(),u.x,u.y+3/scale);}
      ctx.restore();
      ctx.textAlign='center';
      if(u.status==='downed'){ctx.fillStyle='#fff';ctx.font=`bold ${13/scale}px monospace`;ctx.fillText('+',u.x-r,u.y+6/scale);}
      const bar=24/scale,by=u.y+r+5/scale;
      ctx.fillStyle='#071115';ctx.fillRect(u.x-bar/2,by,bar,3/scale);ctx.fillStyle=col;ctx.fillRect(u.x-bar/2,by,bar*u.hp/100,3/scale);
      ctx.fillStyle='#a9d3ef';ctx.fillRect(u.x-bar/2,by+5/scale,bar*u.shield/100,2/scale);
      if(u.progress){ctx.strokeStyle='#d6efac';ctx.lineWidth=2/scale;ctx.beginPath();ctx.arc(u.x,u.y,r+9/scale,-Math.PI/2,-Math.PI/2+Math.PI*2*u.progress/7);ctx.stroke();}
      if(selected===u.id||(overlay&&view.current.zoom>1.5)){ctx.fillStyle='#e1e8e9';ctx.font=`${Math.max(10,9/scale)}px sans-serif`;ctx.fillText(match.players[u.id].name,u.x,u.y-r-8/scale);}
      else if(overlay&&match.teams.find(t=>t.id===teamId)?.roster[0]===u.id){ctx.fillStyle=col;ctx.font=`bold ${10/scale}px sans-serif`;ctx.fillText(match.teams.find(t=>t.id===teamId)?.abbreviation??'SQUAD',u.x,u.y-r-8/scale);}
      drawTeamLogoBubble(ctx,match.teams.find(t=>t.id===teamId)!,col,u.x+r+7/scale,u.y-4/scale,9/scale,scale);
    }
    ctx.restore();
    ctx.fillStyle='#708590';ctx.font='10px monospace';ctx.textAlign='left';ctx.fillText(`${MAP.name.toUpperCase()} / ${match.mode.toUpperCase()}`,18,height-18);
  },[time,match,broadcast,selected,overlay,color,seen,cameraRevision,playing,matchColors,MAP,senses,fullscreen]);
  const selectedFrame=positions.current.find(a=>a.id===selected),person=selected?match.players[selected]:undefined;
  const frameAtTime=match.frames.filter(f=>f.time<=time).at(-1);
  const carried=selected?frameAtTime?.items.filter(i=>i.carrier===selected&&['carried','secured'].includes(i.state)).map(i=>match.items.find(x=>x.id===i.id)!).filter(i=>i.kind==='equipment')??[]:[];
  const pointer=(e:PointerEvent)=>{
    const rect=canvas.current!.getBoundingClientRect();const x=e.clientX-rect.left,y=e.clientY-rect.top;const scale=Math.min(rect.width/MAP.width,rect.height/MAP.height)*view.current.zoom;
    return {x:(x-rect.width/2)/scale+view.current.x,y:(y-rect.height/2)/scale+view.current.y};
  };
  return <section ref={viewer} className={`match-view${fullscreen?' is-fullscreen':''}${immersive?' immersive-fallback':''}`}>
    <div className="match-heading"><div><div className="eyebrow"><span className="live-dot"/> MATCH REPLAY · SEASON {match.season} / SPLIT {match.split}</div><h2>{match.mode==='Battle Royale'?'Inside the championship arena':'Inside the extraction zone'}<span className="subtle"> / {MAP.name}</span></h2></div><div className="match-window-controls"><button className="button quiet" onClick={toggleFullscreen} aria-label={fullscreen?"Exit fullscreen":"Watch match fullscreen"}>{fullscreen?<Minimize size={16}/>:<Maximize size={16}/>} {fullscreen?"Exit fullscreen":"Fullscreen"}</button><button className="button quiet" onClick={closeViewer}>Back to league</button></div></div>
    <p className="match-rules">{match.mode==='Battle Royale'?'Last squad standing wins. Placement points + eliminations. Standard equipment keeps the championship field level.':<>◆ Carry an objective out: <b>+5 points</b> · Player extracted: <b>+3</b> · Elimination: <b>+1</b><br/>{match.extractionRule==='limited'?'Three seats per site. All main sites full → one final central site. Its third departure ends the match; remaining players and loot are lost. Starting extraction alerts the entire region.':match.extractionRule==='scarce'?'A permit is required for each player.':'Every player has access to extraction.'} Hold an open exit for 7 seconds without nearby opponents or incoming fire. Carried loot is only yours once you escape.</>}</p><div className="arena-description">{MAP.description}{frameAtTime?.zone&&<p>ZONE {frameAtTime.zone.phase} · Next circle closes in {clock(Math.max(0,frameAtTime.zone.closesAt-time))} · Dashed circle: next safe area{frameAtTime.zone.rings?' (all squads know it) · Dotted circles and crosshair: later rings, visible to viewers only — squads learn them by scanning survey beacons':' · Crosshair: final destination known to every squad'}</p>}</div><div className="broadcast-layout"><div className="arena-main"><div className="arena-bar"><span>{match.mode==='Battle Royale'?'BATTLE ROYALE':match.extractionRule==='limited'?'EXTRACTION · 3 SEATS / SITE':match.extractionRule==='scarce'?'SCARCE EXTRACTION':'OPEN EXTRACTION'}</span><strong>{clock(time)} <small>/ {clock(match.duration)}</small></strong><span>{positions.current.filter(a=>a.status==='active'||a.status==='downed').length} IN PLAY</span></div>
      <div className="map-wrap"><canvas ref={canvas} aria-label="Live tactical match map. Select a player to follow; drag and scroll in free camera mode."
      onPointerDown={e=>{canvas.current!.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,ox:view.current.x,oy:view.current.y,dist:0};}}
      onPointerMove={e=>{if(!drag.current)return;const d=drag.current;d.dist=Math.hypot(e.clientX-d.x,e.clientY-d.y);if(d.dist<4)return;setBroadcast(false);setSelected(undefined);const rect=canvas.current!.getBoundingClientRect();const scale=Math.min(rect.width/MAP.width,rect.height/MAP.height)*view.current.zoom;manual.current={zoom:view.current.zoom,x:clamp(d.ox-(e.clientX-d.x)/scale,0,MAP.width),y:clamp(d.oy-(e.clientY-d.y)/scale,0,MAP.height)};setCameraRevision(n=>n+1);}}
      onPointerCancel={()=>{drag.current=null;}} onPointerUp={e=>{if(drag.current&&drag.current.dist<5){const p=pointer(e);const rect=canvas.current!.getBoundingClientRect(),scale=Math.min(rect.width/MAP.width,rect.height/MAP.height)*view.current.zoom,r=clamp(24*scale,20,32)/scale/2+2/scale;const hits=positions.current.filter(a=>a.status!=='dead'&&a.status!=='extracted').map(a=>({unit:a,d:Math.min(Math.hypot(p.x-a.x,p.y-a.y)/(r+3/scale),Math.hypot(p.x-a.x-r-7/scale,p.y-a.y+4/scale)/(10/scale))})).filter(a=>a.d<=1).sort((a,b)=>a.d-b.d);setSelected(hits[0]?.unit.id);}drag.current=null;}}
      onWheel={e=>{setBroadcast(false);setSelected(undefined);manual.current={...view.current,zoom:clamp(view.current.zoom-e.deltaY*.003,1,8)};setCameraRevision(n=>n+1);}}/>
      <div className="camera-badge">{selected?<Crosshair size={13}/>:broadcast?<Radio size={13}/>:<Scan size={13}/>} {person?`FOLLOWING ${person.name.toUpperCase()}`:broadcast?'DIRECTOR CAMERA':'FREE CAMERA'}</div>{(()=>{const c=[...seen].reverse().find(e=>e.type==='callout'&&time-e.time<4);return c?<div className="callout-banner">{c.text}</div>:null;})()}
      {time>=match.duration&&<div className="finish-banner"><div className="eyebrow">DEPLOYMENT COMPLETE</div><TeamLogo teamName={match.teams.find(t=>t.id===match.winnerId)!.name} size="lg"/><h2>{match.teams.find(t=>t.id===match.winnerId)?.name}</h2><p>{match.result.teamResults[match.winnerId].pointsEarned} points · {match.mode==='Battle Royale'?'Last squad standing':'Top scoring squad'}</p></div>}
      </div><div className="playback"><button aria-label={playing?'Pause replay':'Play replay'} onClick={()=>{if(time>=match.duration)setTime(0);setPlaying(!playing);}}>{playing?<Pause size={20}/>:<Play size={20}/>}</button><button aria-label="Restart replay" onClick={()=>{setTime(0);lastSound.current=-1;}}><RotateCcw size={17}/></button><input aria-label="Match timeline" type="range" min={0} max={match.duration} step={.1} value={time} onChange={e=>{setTime(+e.target.value);setPlaying(false);lastSound.current=+e.target.value;}}/><select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,2,4,8,16].map(n=><option key={n} value={n}>{n}×</option>)}</select></div>
      <div className="viewer-options"><button onClick={()=>{setBroadcast(false);setSelected(undefined);manual.current={x:MAP.width/2,y:MAP.height/2,zoom:1};setCameraRevision(n=>n+1);}}>Whole map</button><button className={broadcast?'selected':''} onClick={()=>{setBroadcast(true);setSelected(undefined);}}>Broadcast</button><button className={!broadcast?'selected':''} onClick={()=>{setBroadcast(false);setSelected(undefined);manual.current={...view.current};}}>Free camera</button><button onClick={()=>setOverlay(!overlay)}>{overlay?'Hide labels & routes':'Show labels & routes'}</button><button disabled={!selected||selectedFrame?.facing===undefined} className={senses?"selected":""} onClick={()=>setSenses(!senses)} title="Select a player to inspect their sight and hearing"><Eye size={13}/> {senses?"Hide perception":"Show perception"}</button><button aria-label="Toggle sound" onClick={()=>{if(!audio.current)audio.current=new AudioContext();audio.current.resume();setSound(!sound);}}>{sound?<Volume2 size={15}/>:<VolumeX size={15}/>}</button></div>
      <div className="role-legend" aria-label="Player role legend">{ROLE_NAMES.map(role=><span key={role}><RoleIcon role={role}/>{role}</span>)}<small>Logo bubble: team · Arrow: facing · + Downed · Gold ring: objective carrier</small></div>
    </div><aside className="match-side">{frameAtTime?.exits&&<div className="exit-board"><div className="section-label">EXTRACTION SITES</div>{frameAtTime.exits.map(e=><div key={e.id} className={e.used>=e.capacity?'exit-closed':''}><strong>{e.name}{e.final?' · FINAL':''}</strong><span>{e.used>=e.capacity?'CLOSED':time<e.opens?`Opens ${clock(e.opens)}`:`${e.capacity-e.used}/3 seats left`}</span></div>)}{!frameAtTime.exits.some(e=>e.final)&&<small>Final site opens when all three main sites fill.</small>}<small>Alarms travel through cover within each site's region.</small></div>}<div className="section-label">FIELD STANDINGS <span>{time>=match.duration?'FINAL':'CURRENT'}</span></div>{[...match.teams].sort((a,b)=>scores[b.id].points-scores[a.id].points).map((t,i)=><div className="live-standing" key={t.id}><span className="rank">{i+1}</span><span className="team-dot" style={{background:color[t.id]}}/><TeamLogo teamName={t.name} abbreviation={t.abbreviation} size="sm"/><div><strong>{t.name}</strong><small>{scores[t.id].kills} K · {scores[t.id].extracted} OUT · {scores[t.id].objectives} OBJ</small><small>{['PRIMARY','SECONDARY','THIRD'][matchColors[t.id].variant]} COLOR{matchColors[t.id].similar?' · IDENTIFY BY CREST':''}</small>{match.tactics?.[t.id]&&<small className="squad-call">IGL: {match.players[frameAtTime?.squads?.find(s=>s.teamId===t.id)?.leaderId??match.tactics[t.id].leaderId]?.name}<br/>{frameAtTime?.squads?.find(s=>s.teamId===t.id)?.plan??'Deploying'}</small>}</div><b>{scores[t.id].points}</b></div>)}
    {person&&<div className="player-inspect"><div className="eyebrow"><RoleIcon role={person.role} color={color[person.teamId]} size={30}/>{person.role} / {selectedFrame?.status}</div><h3>{person.name}</h3><p>{selectedFrame?.action}</p>{frameAtTime?.squads?.find(s=>s.teamId===person.teamId)&&<p className="current-call"><b>IGL call: {frameAtTime.squads.find(s=>s.teamId===person.teamId)!.plan}</b><br/>{frameAtTime.squads.find(s=>s.teamId===person.teamId)!.reason}</p>}<div className="mini-stats"><span>HEALTH <b>{Math.round(selectedFrame?.hp??0)}</b></span><span>SHIELD <b>{Math.round(selectedFrame?.shield??0)}{selectedFrame?.maxShield?` / ${selectedFrame.maxShield}`:''}</b></span></div>{selectedFrame?.heals&&<p className="muted">Cells {selectedFrame.heals.cell} · Batteries {selectedFrame.heals.battery} · Syringes {selectedFrame.heals.syringe} · Med kits {selectedFrame.heals.medkit}{selectedFrame.healing?` · healing now`:''}</p>}<p>{selectedFrame?.objective?'◆ Carrying objective · 5 points at risk':'No objective cargo'}<br/>{selectedFrame?.pack?'● Extraction permit secured':''}</p><div className="cargo-list">{carried.map(i=><span key={i.id}>{i.name}<b>T{i.item?.tier}</b></span>)}</div><small className="muted">{senses&&selectedFrame?.vision!==undefined&&<>Green cone: sight · Blue circle: footsteps · Gunshots: sight range in every direction through cover · Stationary players are silent · White rings: perceived opponents<br/></>}{selectedFrame?.status==='extracted'?'Equipment secured in the team vault.':'Equipment at risk until extraction.'}</small></div>}
    <p className="color-key">The small logo bubble identifies each player’s team. Team colors switch when they clash. Teams without a supplied logo use initials.</p><div className="section-label feed-label">FROM THE FIELD</div><div className="event-feed">{feed.map(e=><div key={e.id} className={e.type==='callout'?'callout':undefined}><time>{clock(e.time)}</time><p>{e.text}</p></div>)}</div></aside></div>
    {time>=match.duration&&<div className="card ledger"><div className="section-label">EQUIPMENT & SCORING LEDGER</div><table><thead><tr><th>Squad</th><th>Kills</th><th>Extracted</th><th>Objectives</th><th>Gear recovered</th><th>Gear lost</th><th>Points</th></tr></thead><tbody>{Object.values(match.result.teamResults).sort((a,b)=>a.placement!-b.placement!).map(r=><tr key={r.teamId}><td><span className="team-with-crest"><TeamLogo teamName={r.teamName} size="sm"/>{r.teamName}</span></td><td>{r.kills}</td><td>{r.extractedPlayers}</td><td>{Object.entries(match.stats).filter(([id])=>match.players[id].teamId===r.teamId).reduce((n,[,s])=>n+s.objectives,0)}</td><td>{r.gearLooted.length}</td><td>{r.gearLost.length}</td><td>{r.pointsEarned}</td></tr>)}</tbody></table><p className="muted">Only equipment carried through a completed extraction returns to a vault. Playoff loadouts are standardized. Every replay is verified against its original result.</p></div>}
  </section>;
}



