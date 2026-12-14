import type { ItemState, TeamMatchResult, ClassType } from '../types';
import { random, hash, emptyStats, ENGINE_VERSION, type MatchInput, type MatchRecord, type Agent, type Point, type WorldItem, type MatchEventV2, type Frame } from './model';
import {distance,clamp} from './map';
import {selectArena,navigation,zoneAt} from './arenas';

const STEP=.5;
export function simulate(input:MatchInput, recordFrames=true):MatchRecord {
  const MAP=selectArena(input.seed,input.mode,input.mapId),{blocked,visible,route,nearest}=navigation(MAP),EXITS=MAP.exits,SITES=MAP.sites,CACHES=MAP.caches;
  const inputSnapshot={...structuredClone(input),mapId:MAP.id};
  const br=input.mode==='Battle Royale',rng=random(input.seed),duration=input.duration??(br?600:360);
  const center={x:MAP.width/2,y:MAP.height/2};
  const agents:Agent[]=[],items:WorldItem[]=[],events:MatchEventV2[]=[],frames:Frame[]=[];
  const teamNames=Object.fromEntries(input.teams.map(t=>[t.id,t.name]));
  const originalGear:Record<string,ItemState[]>={};
  const removedFromVault=new Set<string>();
  let now=0, serial=0;
  const emit=(type:MatchEventV2['type'],text:string,extra:Partial<MatchEventV2>={})=>events.push({id:`${input.id}:e${serial++}`,time:now,type,text,...extra});
  const alive=(a:Agent)=>a.status==='active'||a.status==='downed';
  const slotGear=(teamId:string,playerId:string,slot:string,category:ItemState['category']):ItemState=>({id:`${input.id}:${playerId}:${slot}`,name:category==='weapon'?'Service rifle':category==='armor'?'Field armor':'Utility pack',tier:1,category,modifier:5});
  input.teams.forEach((team,index)=>{
    originalGear[team.id]=structuredClone(team.inventoryVault);
    const used=new Set<string>();
    const a=index*Math.PI*2/input.teams.length;
    for(let slot=0;slot<team.roster.length;slot++) {
      const p=input.players[team.roster[slot]];if(!p)throw Error(`Missing athlete ${team.roster[slot]}`);
      const pos=nearest({x:center.x+Math.cos(a)*(center.x-100)+(slot-1)*18,y:center.y+Math.sin(a)*(center.y-100)+(slot-1)*18});
      const unit:Agent={id:p.id,teamId:team.id,name:p.name,role:p.activeClass,...pos,hp:100,shield:60,status:'active',aim:p.aim,movement:p.movement,decision:p.decision_making,teamwork:p.teamwork,aggression:p.aggression,items:[],action:'Deploying',path:[],fireAt:rng()*2,abilityAt:15+rng()*15,lastHit:-100,bleedAt:0,reviveProgress:0,exfilProgress:0,attackers:{},stats:emptyStats()};
      for(const category of ['weapon','armor','backpack'] as const){
        const preferred=category==='weapon'?p.equippedWeapon1Id:category==='armor'?p.equippedArmorId:p.equippedBackpackId;
        const available=team.inventoryVault.filter(i=>i.category===category&&!used.has(i.id)&&(!i.isLegendary||(i.durability??0)>0));
        // Playoffs use standardized equipment; regular-season loot remains a separate league resource.
        const gear=br?slotGear(team.id,p.id,category,category):structuredClone(available.find(i=>i.id===preferred)??available.sort((a,b)=>b.tier-a.tier)[0]??slotGear(team.id,p.id,category,category));
        used.add(gear.id);if(!br)removedFromVault.add(gear.id);
        items.push({id:gear.id,kind:'equipment',name:gear.name,owner:team.id,carrier:p.id,state:'carried',value:gear.tier*1200,item:gear,...pos});unit.items.push(gear.id);
        if(category==='armor')unit.shield=50+Math.min(gear.tier,5)*10;
      }
      agents.push(unit);
    }
  });
  if(!br){
    SITES.forEach((p,i)=>items.push({id:`${input.id}:objective${i}`,kind:'objective',name:p.name,state:'ground',value:5,...p}));
    CACHES.forEach((p,i)=>{const tier=2+Math.floor(rng()*3);const category=i%2===0?'weapon':'armor';const item:ItemState={id:`${input.id}:cache${i}`,name:`${['Precision rifle','Composite armor'][i%2]} · T${tier}`,tier,category,modifier:tier*6};items.push({id:item.id,kind:'equipment',name:item.name,state:'ground',value:tier*1200,item,...p});});
    if(input.extractionRule==='scarce')for(let i=0;i<Math.floor(agents.length/4);i++){const p=CACHES[i%CACHES.length];items.push({id:`${input.id}:pack${i}`,kind:'pack',name:'Extraction permit',state:'ground',value:0,x:p.x+18,y:p.y+18});}
  }
  const getItem=(id:string)=>items.find(i=>i.id===id)!;
  const setGoal=(u:Agent,p:Point)=>{if(!u.destination||distance(u.destination,p)>18||(!u.path.length&&distance(u,p)>12)){u.destination={x:p.x,y:p.y};u.path=route(u,p);}};
  const activeTeams=()=>input.teams.filter(t=>agents.some(a=>a.teamId===t.id&&alive(a)));
  function drop(u:Agent){
    for(const item of items.filter(i=>i.carrier===u.id&&i.state==='carried')){item.state='ground';item.carrier=undefined;item.x=u.x;item.y=u.y;}
    u.items=[];u.objective=undefined;u.pack=undefined;
  }
  function eliminate(u:Agent,killerId?:string,reason='eliminated'){
    if(!alive(u))return;
    u.status='dead';u.hp=0;u.shield=0;u.stats.deaths=1;u.eliminatedAt=now;u.action='Eliminated';u.exfilProgress=0;drop(u);
    const k=agents.find(a=>a.id===killerId&&a.teamId!==u.teamId);
    if(k){k.stats.kills++;for(const [id,t] of Object.entries(u.attackers)){const assist=agents.find(a=>a.id===id);if(id!==k.id&&now-t<15&&assist)assist.stats.assists++;}}
    emit('kill',k?`${k.name} eliminated ${u.name}`:`${u.name} ${reason}`,{actor:k?.id,target:u.id,teamId:k?.teamId??u.teamId,position:{x:u.x,y:u.y}});
    // A squad without anyone able to revive is eliminated immediately.
    if(!agents.some(a=>a.teamId===u.teamId&&a.status==='active'))for(const other of agents.filter(a=>a.teamId===u.teamId&&a.status==='downed'))eliminate(other,other.downedBy,'was lost with their squad');
  }
  function damage(u:Agent,amount:number,attacker?:Agent){
    if(u.status!=='active')return;
    const actual=Math.min(u.hp+u.shield,amount);const shieldHit=Math.min(u.shield,actual);u.shield-=shieldHit;u.hp-=actual-shieldHit;u.lastHit=now;
    if(attacker){attacker.stats.damage+=actual;u.attackers[attacker.id]=now;}
    emit('damage',`${u.name} took ${actual} damage`,{actor:attacker?.id,target:u.id,teamId:attacker?.teamId,amount:actual,position:{x:u.x,y:u.y}});
    if(u.hp<=0){
      const support=agents.some(a=>a.teamId===u.teamId&&a.id!==u.id&&a.status==='active');
      if(attacker&&support){u.status='downed';u.bleedAt=now+18;u.downedBy=attacker.id;u.action='Downed';u.exfilProgress=0;emit('down',`${attacker.name} downed ${u.name}`,{actor:attacker.id,target:u.id,position:{x:u.x,y:u.y}});}
      else eliminate(u,attacker?.id,'was caught outside the safe zone');
    }
  }
  const snapshot=(ring:number)=>{if(recordFrames)frames.push({time:now,ring,zone:br?zoneAt(MAP,input.seed,now,duration):undefined,agents:agents.map(a=>({id:a.id,x:a.x,y:a.y,hp:a.hp,shield:a.shield,status:a.status,action:a.action,objective:a.objective,pack:a.pack,progress:a.exfilProgress,destination:a.destination?{...a.destination}:undefined})),items:items.map(i=>({id:i.id,x:i.x,y:i.y,state:i.state,carrier:i.carrier}))});};
  emit('zone',`${MAP.name} · ${input.teams.length} squads deployed. ${br?'Battle royale — last squad standing.':input.extractionRule==='scarce'?'Extraction permits are limited.':'Extraction windows open at 1:10, 1:45 and 2:20.'}`);
  if(br){const z=zoneAt(MAP,input.seed,0,duration);emit('zone',`Final zone broadcast to all squads · ${Math.round(z.finalCenter.x)}, ${Math.round(z.finalCenter.y)}`,{position:z.finalCenter});}
  snapshot(br?zoneAt(MAP,input.seed,0,duration).radius:650);
  const shuffled=[...agents].sort((a,b)=>hash(`${input.seed}:${a.id}`)-hash(`${input.seed}:${b.id}`));
  const matchLimit=br?duration+120:duration;
  for(now=STEP;now<=matchLimit;now+=STEP){
    const zone=br?zoneAt(MAP,input.seed,now,duration):undefined;
    const ring=zone?.radius??650;
    if(br&&now%45===0)emit('zone',`Zone ${zone!.phase} forecast · next closure in ${Math.max(0,Math.ceil(zone!.closesAt-now))}s · ${activeTeams().length} squads remain`,{amount:zone!.nextRadius,position:zone!.nextCenter});
    for(const u of shuffled){
      if(u.status==='downed'){if(now>=u.bleedAt)eliminate(u,u.downedBy,'bled out');continue;}
      if(u.status!=='active')continue;
      if(br&&distance(u,zone!.center)>ring){damage(u,now>duration?20:4);if(u.status!=='active')continue;}
      const mates=agents.filter(a=>a.teamId===u.teamId&&a.status==='active');
      const enemies=agents.filter(a=>a.teamId!==u.teamId&&a.status==='active'&&distance(a,u)<(u.role==='Recon'?240:185)&&visible(a,u));
      const target=enemies.sort((a,b)=>distance(a,u)-distance(b,u))[0];
      const downedMate=agents.find(a=>a.teamId===u.teamId&&a.status==='downed'&&distance(a,u)<110);
      if(downedMate&&(!target||u.role==='Bandage')){
        setGoal(u,downedMate);u.action=`Reviving ${downedMate.name}`;
        if(distance(u,downedMate)<22){u.path=[];downedMate.reviveProgress+=STEP*(u.role==='Bandage'?2:1);if(downedMate.reviveProgress>=6){downedMate.status='active';downedMate.hp=40;downedMate.shield=0;downedMate.reviveProgress=0;downedMate.lastHit=now;u.stats.revives++;emit('revive',`${u.name} revived ${downedMate.name}`,{actor:u.id,target:downedMate.id,teamId:u.teamId,position:{x:u.x,y:u.y}});}continue;}
      } else if(target){
        const retreat=!br&&(u.hp<45||((!!u.objective||u.pack)&&now>65)||(enemies.length>mates.length&&u.decision>65)||u.aggression<.3);
        u.action=retreat?'Disengaging':`Engaging ${target.name}`;
        if(u.exfilProgress){u.exfilProgress=0;emit('extraction_cancel',`${u.name}'s departure was interrupted`,{actor:u.id,teamId:u.teamId});}
        if(retreat){const exit=[...EXITS].sort((a,b)=>distance(u,a)-distance(u,b))[0];setGoal(u,exit);}
        else if(distance(u,target)>110||u.role==='Assassin'){const flank=u.role==='Assassin'?{x:target.x+45,y:target.y+40}:target;setGoal(u,blocked(flank)?target:flank);}
        else u.path=[];
        if(now>=u.fireAt){
          u.fireAt=now+(u.role==='Assault'?1.2:1.6)+(100-u.aim)/150;
          emit('shot',`${u.name} fires on ${target.name}`,{actor:u.id,target:target.id,teamId:u.teamId,position:{x:u.x,y:u.y}});
          const chance=clamp(.28+u.aim*.005-distance(u,target)*.001-(target.movement*.001),.15,.85);
          if(rng()<chance){const weapon=items.find(i=>i.carrier===u.id&&i.item?.category==='weapon');const hit=11+Math.min(weapon?.item?.tier??1,5)*2+(u.role==='Assault'?2:0);damage(target,hit,u);}
        }
        if(now>=u.abilityAt){
          u.abilityAt=now+25;
          if(u.role==='Bandage'){const wounded=mates.filter(a=>a.hp<100&&distance(a,u)<100).sort((a,b)=>a.hp-b.hp)[0];if(wounded){const n=Math.min(30,100-wounded.hp);wounded.hp+=n;u.stats.healing+=n;emit('heal',`${u.name} restored ${wounded.name}'s health`,{actor:u.id,target:wounded.id,amount:n});}}
          else if(u.role==='Sentinel'){for(const m of mates.filter(m=>distance(m,u)<90))m.shield=Math.min(100,m.shield+20);emit('ability',`${u.name} reinforced nearby shields`,{actor:u.id,teamId:u.teamId,position:{x:u.x,y:u.y}});}
          else if(u.role==='Glitch'){target.fireAt=Math.max(target.fireAt,now+3);emit('ability',`${u.name} disrupted ${target.name}'s weapon`,{actor:u.id,target:target.id,position:{x:u.x,y:u.y}});}
          else if(u.role==='Recon')emit('ability',`${u.name} located ${enemies.length} nearby opponent${enemies.length===1?'':'s'}`,{actor:u.id,teamId:u.teamId,position:{x:u.x,y:u.y}});
        }
      } else if(!downedMate){
        if(now-u.lastHit>10){u.shield=Math.min(70,u.shield+STEP*3);if(u.hp<100&&now%3===0)u.hp=Math.min(100,u.hp+2);}
        if(now%4===0||!u.destination||distance(u,u.destination)<15||u.path.length===0){
          let goal:Point|undefined,reason='Rotating';
          if(br){const angle=(hash(u.teamId)%628)/100,radius=zone!.nextRadius*.58;goal=now<55?[...CACHES].sort((a,b)=>distance(u,a)-distance(u,b))[0]:nearest({x:zone!.nextCenter.x+Math.cos(angle)*radius,y:zone!.nextCenter.y+Math.sin(angle)*radius});reason=now<55?'Securing a structure':'Rotating to announced zone';}
          else {
            const permitNeeded=input.extractionRule==='scarce'&&!u.pack;
            const cargo=!!u.objective||u.items.some(id=>getItem(id)?.owner!==u.teamId);
            const carrier=mates.find(a=>a.objective&&a.id!==u.id);
            const shouldLeave=(cargo&&now>85)||(u.hp<45)||(now>duration-65)||mates.length===1;
            if(carrier&&!shouldLeave&&u.teamwork>45){goal={x:carrier.x+((hash(u.id)%3)-1)*22,y:carrier.y+24};if(blocked(goal))goal=carrier;reason='Escorting carrier';}
            if(!goal&&now<25){const teamIndex=input.teams.findIndex(t=>t.id===u.teamId);goal=CACHES[teamIndex%CACHES.length];reason='Securing opening equipment';}
            if(!goal&&permitNeeded&&(shouldLeave||now>80)){const packs=items.filter(i=>i.kind==='pack'&&i.state==='ground').sort((a,b)=>distance(u,a)-distance(u,b));if(packs[0]){goal=packs[0];reason='Seeking extraction permit';}}
            if(!goal&&shouldLeave&&!permitNeeded){goal=[...EXITS].sort((a,b)=>distance(u,a)+Math.max(0,a.opens-now)*15-distance(u,b)-Math.max(0,b.opens-now)*15)[0];reason=u.objective?'Extracting objective':'Heading to extraction';}
            if(!goal&&!u.objective){const targets=items.filter(i=>i.state==='ground'&&i.kind==='objective').sort((a,b)=>distance(u,a)-distance(u,b));if(targets[0]){goal=targets[0];reason='Recovering objective';}}
            if(!goal){const gear=items.filter(i=>i.state==='ground'&&i.kind==='equipment'&&!u.items.some(id=>getItem(id)?.item?.category===i.item?.category&&(getItem(id)?.item?.tier??0)>=(i.item?.tier??0))).sort((a,b)=>distance(u,a)-distance(u,b));if(gear[0]){goal=gear[0];reason='Searching for equipment';}}
            if(!goal){const leader=mates.find(a=>a.objective||a.pack);goal=leader&&leader.id!==u.id?leader:{x:center.x+Math.sin(now/30+hash(u.teamId))*240,y:center.y+Math.cos(now/30+hash(u.teamId))*200};reason=leader?'Escorting carrier':'Scouting';}
          }
          if(goal){const changed=u.action!==reason;setGoal(u,goal);u.action=reason;if(changed)emit('decision',`${u.name}: ${reason.toLowerCase()}`,{actor:u.id,teamId:u.teamId,position:{x:u.x,y:u.y}});}
        }
      }
      if(zone&&distance(u,zone.center)>Math.max(0,zone.radius-100)){setGoal(u,nearest(zone.nextCenter));u.action='Escaping the closing zone';}
      if(u.path.length&&!visible(u,u.path[0],5))u.path=route(u,u.destination??u.path[0]);
      // Paths are produced by obstacle-aware routing; rendering never invents positions.
      let remaining=(28+u.movement*.2)*(target?.status==='active'?(u.action==='Disengaging'||u.action==='Escaping the closing zone'?.95:.55):1)*STEP;
      while(u.path.length&&remaining>0){const next=u.path[0],d=distance(u,next);if(d<=remaining){u.x=next.x;u.y=next.y;u.path.shift();remaining-=d;}else{u.x+=(next.x-u.x)/d*remaining;u.y+=(next.y-u.y)/d*remaining;remaining=0;}}
      if(u.status!=='active')continue;
      // Small, collision-safe separation keeps squad members physically distinct.
      for(const mate of mates){if(mate.id===u.id)continue;const d=distance(u,mate);if(d>0&&d<15){const p={x:u.x+(u.x-mate.x)/d*2,y:u.y+(u.y-mate.y)/d*2};if(!blocked(p,5)&&visible(u,p,5)){u.x=clamp(p.x,20,MAP.width-20);u.y=clamp(p.y,20,MAP.height-20);}}}
      for(const item of items){
        if(item.state!=='ground'||distance(u,item)>23)continue;
        if(item.kind==='objective'){if(u.objective)continue;u.objective=item.id;}
        else if(item.kind==='pack'){if(u.pack)continue;u.pack=item.id;}
        else {const same=u.items.map(getItem).find(i=>i.item?.category===item.item?.category);if(same&&(same.item?.tier??0)>=(item.item?.tier??0))continue;if(same){same.state='ground';same.carrier=undefined;same.x=u.x;same.y=u.y;u.items=u.items.filter(id=>id!==same.id);}u.items.push(item.id);}
        item.state='carried';item.carrier=u.id;emit('loot',`${u.name} picked up ${item.name}`,{actor:u.id,teamId:u.teamId,itemId:item.id,position:{x:u.x,y:u.y}});
      }
      for(const item of items.filter(i=>i.carrier===u.id&&i.state==='carried')){item.x=u.x;item.y=u.y;}
      if(!br){
        const exit=EXITS.find(e=>now>=e.opens&&distance(u,e)<35);
        const hasAccess=input.extractionRule==='open'||!!u.pack;
        const blockedByEnemy=agents.some(a=>a.teamId!==u.teamId&&a.status==='active'&&distance(a,u)<120&&visible(a,u));
        if(exit&&hasAccess&&!blockedByEnemy&&now-u.lastHit>2){
          if(!u.exfilProgress)emit('extraction_start',`${u.name} called extraction at ${exit.name}`,{actor:u.id,teamId:u.teamId,position:{x:u.x,y:u.y}});
          u.path=[];u.exfilProgress+=STEP;u.action=`Departing · ${Math.ceil(7-u.exfilProgress)}s`;
          if(u.exfilProgress>=7){u.status='extracted';u.stats.extractions=1;u.action='Extracted';for(const item of items.filter(i=>i.carrier===u.id&&i.state==='carried')){item.state=item.kind==='pack'?'consumed':'secured';if(item.kind==='objective'){u.stats.objectives++;emit('objective',`${u.name} secured ${item.name} · +5 points`,{actor:u.id,teamId:u.teamId,itemId:item.id,amount:5});}}emit('extracted',`${u.name} extracted at ${exit.name} · +3 points`,{actor:u.id,teamId:u.teamId,amount:3,position:{x:u.x,y:u.y}});}
        }else if(u.exfilProgress){u.exfilProgress=0;emit('extraction_cancel',`${u.name}'s extraction was interrupted`,{actor:u.id,teamId:u.teamId});}
      }
    }
    snapshot(ring);
    if(br&&activeTeams().length<=1)break;
    if(!br&&!agents.some(alive))break;
  }
  now=Math.min(now,matchLimit);
  if(!br)for(const u of agents.filter(alive))eliminate(u,undefined,'missed the final extraction window');
  const teamResults:Record<string,TeamMatchResult>={},equipmentAfter:Record<string,ItemState[]>={};
  const eliminatedAt:Record<string,number>={};
  for(const team of input.teams){
    const members=agents.filter(a=>a.teamId===team.id);
    eliminatedAt[team.id]=members.some(a=>a.status==='active')?now+1:Math.max(...members.map(a=>a.eliminatedAt??now));
    if(br)for(const item of items.filter(i=>members.some(a=>a.id===i.carrier&&a.status==='active')))item.state='secured';
    const gained=items.filter(i=>i.kind==='equipment'&&i.state==='secured'&&members.some(a=>a.id===i.carrier)&&!originalGear[team.id].some(g=>g.id===i.id)).map(i=>i.item!);
    const retained=items.filter(i=>i.kind==='equipment'&&i.state==='secured'&&members.some(a=>a.id===i.carrier)).map(i=>i.item!);
    const untouched=originalGear[team.id].filter(i=>!removedFromVault.has(i.id));
    const lost=originalGear[team.id].filter(i=>removedFromVault.has(i.id)&&!retained.some(g=>g.id===i.id));
    equipmentAfter[team.id]=br?originalGear[team.id]:[...untouched,...retained].map(i=>({...i,...(i.isLegendary?{durability:Math.max(0,(i.durability??1)-1)}:{})})).filter(i=>!i.isLegendary||(i.durability??0)>0);
    const sum=(key:keyof Agent['stats'])=>members.reduce((n,a)=>n+a.stats[key],0);
    teamResults[team.id]={teamId:team.id,teamName:team.name,kills:sum('kills'),damageDealt:sum('damage'),deaths:sum('deaths'),extractedPlayers:sum('extractions'),pointsEarned:sum('kills')+sum('extractions')*3+sum('objectives')*5,isExtracted:sum('extractions')>0,gearLooted:br?[]:gained,gearLost:br?[]:lost};
  }
  const ranked=Object.values(teamResults).sort((a,b)=>br?(eliminatedAt[b.teamId]-eliminatedAt[a.teamId]||b.kills-a.kills||b.damageDealt-a.damageDealt||a.teamId.localeCompare(b.teamId)):(b.pointsEarned-a.pointsEarned||b.kills-a.kills||b.damageDealt-a.damageDealt||a.teamId.localeCompare(b.teamId)));
  ranked.forEach((r,i)=>{r.placement=i+1;if(br)r.pointsEarned=r.kills+([12,9,7,5,4][i]??(i<10?2:i<15?1:0));});
  emit('end',`${ranked[0].teamName} ${br?'wins the battle royale':'leads this deployment'} · ${ranked[0].pointsEarned} points`,{teamId:ranked[0].teamId});
  snapshot(br?0:650);
  for(const item of items)if(item.state==='ground'||item.state==='carried')item.state='lost';
  const stats=Object.fromEntries(agents.map(a=>[a.id,a.stats]));
  const checksum=hash(JSON.stringify({stats,ranked,items})).toString(16);
  return {mapId:MAP.id,inputSnapshot,id:input.id,engineVersion:'2.1.0',seed:input.seed,season:input.season,split:input.split,week:input.week,competition:input.competition??'exhibition',mode:input.mode,extractionRule:input.extractionRule,duration:now,teams:input.teams.map(t=>({id:t.id,name:t.name,abbreviation:t.abbreviation,roster:[...t.roster],circuit:t.circuit})),players:Object.fromEntries(agents.map(a=>[a.id,{id:a.id,name:a.name,teamId:a.teamId,role:a.role}])),stats,events,items,frames,winnerId:ranked[0].teamId,checksum,equipmentAfter,eliminatedAt,result:{matchId:input.id,mode:input.mode,teamsIncluded:input.teams.map(t=>t.id),events:events.filter(e=>!['shot','damage','decision'].includes(e.type)).map(e=>({timeOffset:`${Math.floor(e.time/60).toString().padStart(2,'0')}:${Math.floor(e.time%60).toString().padStart(2,'0')}`,type:e.type==='kill'?'death':e.type==='extracted'?'extraction':e.type==='revive'?'revive':e.type==='loot'?'loot':'encounter',message:e.text})),teamResults,keyMoment:events.find(e=>e.type==='objective')?.text??events.find(e=>e.type==='revive')?.text??`${ranked[0].teamName} led the deployment.`}};
}

