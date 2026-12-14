import {createTacticalDirector,canOpenFire} from './tactics';
import type { ItemState, TeamMatchResult, ClassType } from '../types';
import { random, hash, emptyStats, ENGINE_VERSION, type MatchInput, type MatchRecord, type Agent, type Point, type WorldItem, type MatchEventV2, type Frame } from './model';
import {distance,clamp} from './map';
import {selectArena,navigation} from './arenas';
import {zonePlan,zoneAtV27,teamZone} from './zone';
import {awarenessRating,updateLook,perceive,inView,facePoint,visionRange,hearingRange} from './perception';
import {createExtractionSystem,EXTRACTION_SECONDS} from './extraction';
import {HEALS,HEAL_ORDER,applyHeal,canHealShield,chooseHeal,healCapacity,kitSize,maxShield,maxShieldForArmor,startingHeals,weaponProfile} from './health';

const STEP=.5;
export function simulate(input:MatchInput, recordFrames=true):MatchRecord {
  input={...input,extractionRule:'limited'};
  const MAP=selectArena(input.seed,input.mode,input.mapId),{blocked,visible,route,nearest}=navigation(MAP),SITES=MAP.sites,CACHES=MAP.caches;
  const extraction=createExtractionSystem(MAP,input.seed);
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
      unit.awareness=awarenessRating(p);unit.facing=a+Math.PI;unit.heading=unit.facing;
      for(const category of ['weapon','armor','backpack'] as const){
        const preferred=category==='weapon'?p.equippedWeapon1Id:category==='armor'?p.equippedArmorId:p.equippedBackpackId;
        const available=team.inventoryVault.filter(i=>i.category===category&&!used.has(i.id)&&(!i.isLegendary||(i.durability??0)>0));
        // Playoffs use standardized equipment; regular-season loot remains a separate league resource.
        const gear=br?slotGear(team.id,p.id,category,category):structuredClone(available.find(i=>i.id===preferred)??available.sort((a,b)=>b.tier-a.tier)[0]??slotGear(team.id,p.id,category,category));
        used.add(gear.id);if(!br)removedFromVault.add(gear.id);
        items.push({id:gear.id,kind:'equipment',name:gear.name,owner:team.id,carrier:p.id,state:'carried',value:gear.tier*1200,item:gear,...pos});unit.items.push(gear.id);
        if(category==='armor'){unit.maxShield=maxShieldForArmor(gear);unit.shield=unit.maxShield;}
        if(category==='backpack'){unit.heals=startingHeals(gear);unit.healCapacity=healCapacity(gear);}
      }
      agents.push(unit);
    }
  });
  if(!br){
    SITES.forEach((p,i)=>items.push({id:`${input.id}:objective${i}`,kind:'objective',name:p.name,state:'ground',value:5,...p}));
    CACHES.forEach((p,i)=>{const tier=2+Math.floor(rng()*3);const category=i%2===0?'weapon':'armor';const item:ItemState={id:`${input.id}:cache${i}`,name:`${['Precision rifle','Composite armor'][i%2]} · T${tier}`,tier,category,modifier:tier*6};items.push({id:item.id,kind:'equipment',name:item.name,state:'ground',value:tier*1200,item,...p});
      items.push({id:`${input.id}:supply${i}`,kind:'supply',name:'Medical supplies',state:'ground',value:0,supply:{cell:2,battery:i%2,syringe:1,medkit:i%3===2?1:0},...nearest({x:p.x+14,y:p.y+10})});});
  }
  const ZONE=br?zonePlan(MAP,input.seed):undefined;
  const zoneAt=(t:number)=>zoneAtV27(ZONE!,t);
  // Broadcast moments: short, bold feed lines the director camera can cut to.
  const lastCall=new Map<string,number>();
  const callout=(text:string,extra:Partial<MatchEventV2>={})=>{
    // Pushes happen constantly; only the notable ones reach the broadcast.
    if(text.startsWith('PUSH')){const k='push:'+(extra.teamId??'');if(now-(lastCall.get(k)??-99)<25||now-(lastCall.get('push')??-99)<10)return;lastCall.set(k,now);lastCall.set('push',now);}
    emit('callout',text,extra);
  };
  const director=createTacticalDirector(input,MAP,agents,items,s=>emit('decision',`${teamNames[s.teamId]} · ${s.plan}: ${s.reason}`,{actor:s.leaderId,teamId:s.teamId,position:{...s.goal}}),extraction.sites,{zone:ZONE,callout});
  const recentDowns=new Map<string,number[]>();
  const announced=new Set<string>();
  const getItem=(id:string)=>items.find(i=>i.id===id)!;
  const setGoal=(u:Agent,p:Point)=>{if(!u.destination||distance(u.destination,p)>18||(!u.path.length&&distance(u,p)>12)){u.destination={x:p.x,y:p.y};u.path=route(u,p);}};
  const activeTeams=()=>input.teams.filter(t=>agents.some(a=>a.teamId===t.id&&alive(a)));
  function drop(u:Agent){
    for(const item of items.filter(i=>i.carrier===u.id&&i.state==='carried')){item.state='ground';item.carrier=undefined;item.x=u.x;item.y=u.y;}
    u.items=[];u.objective=undefined;u.pack=undefined;
  }
  function noteKnock(k:Agent,victim:Agent){
    const times=(recentDowns.get(k.id)??[]).filter(t=>now-t<5);times.push(now);recentDowns.set(k.id,times);
    if(times.length>=2&&!announced.has(`multi:${k.id}:${Math.floor(times[0])}:${times.length}`)){announced.add(`multi:${k.id}:${Math.floor(times[0])}:${times.length}`);
      callout(`${times.length>=3?'TRIPLE':'DOUBLE'} · ${k.name} drops ${times.length} in ${Math.round(now-times[0])||1}s`,{actor:k.id,teamId:k.teamId,position:{x:victim.x,y:victim.y}});}
  }
  // Ring calls for the broadcast: reveal, 20-second warning, standoffs, final ring.
  function announceRing(z:ReturnType<typeof zoneAt>){
    const squadsLeft=activeTeams(),players=agents.filter(a=>a.status==='active').length;
    const key=(t:string)=>{if(announced.has(t))return false;announced.add(t);return true;};
    const r=ZONE!.rings[z.ring];
    if(!z.closing&&r.closeStart-now<=20&&r.closeStart>now&&key(`warn:${z.ring}`))callout(`${z.ring>=ZONE!.rings.length-1?'FINAL CLOSE':`RING ${z.ring}`} closes in 20s · ${squadsLeft.length} squads · ${players} players alive`,{position:{x:r.x,y:r.y},amount:r.radius});
    if(z.ring===ZONE!.rings.length-1&&!z.closing&&key('final-ring'))callout(`FINAL RING · ${squadsLeft.length} squads and ${players} players left in the last circle`,{position:{...z.center},amount:z.radius});
    if(z.ring>=5&&squadsLeft.length>=3&&now%10===0&&!events.some(e=>e.type==='damage'&&now-e.time<6)&&key(`standoff:${z.ring}`))
      callout(`STANDOFF · ${squadsLeft.length} squads hold their ground; the ring will decide who moves first`,{position:{...z.center}});
  }
  function eliminate(u:Agent,killerId?:string,reason='eliminated'){
    if(!alive(u))return;
    u.status='dead';u.hp=0;u.shield=0;u.stats.deaths=1;u.eliminatedAt=now;u.action='Eliminated';u.exfilProgress=0;u.healing=undefined;u.fallback=undefined;drop(u);
    // Like an Apex death box, unused healing items stay where the athlete fell.
    if(kitSize(u.heals)>0){items.push({id:`${input.id}:supply:${u.id}`,kind:'supply',name:`${u.name}'s supplies`,state:'ground',value:0,supply:{...u.heals!},x:u.x,y:u.y});u.heals={cell:0,battery:0,syringe:0,medkit:0};}
    const k=agents.find(a=>a.id===killerId&&a.teamId!==u.teamId);
    if(k){k.stats.kills++;for(const [id,t] of Object.entries(u.attackers)){const assist=agents.find(a=>a.id===id);if(id!==k.id&&now-t<15&&assist)assist.stats.assists++;}}
    emit('kill',k?`${k.name} eliminated ${u.name}`:`${u.name} ${reason}`,{actor:k?.id,target:u.id,teamId:k?.teamId??u.teamId,position:{x:u.x,y:u.y}});
    // A squad without anyone able to revive is eliminated immediately.
    if(!agents.some(a=>a.teamId===u.teamId&&a.status==='active'))for(const other of agents.filter(a=>a.teamId===u.teamId&&a.status==='downed'))eliminate(other,other.downedBy,'was lost with their squad');
    if(k)noteKnock(k,u);
    const squad=agents.filter(a=>a.teamId===u.teamId);
    if(k&&!squad.some(alive)&&!squad.some(a=>a.status==='extracted')&&!announced.has('wipe:'+u.teamId)){
      announced.add('wipe:'+u.teamId);const left=activeTeams().length;
      callout(`SQUAD WIPED · ${teamNames[k.teamId]} eliminate ${teamNames[u.teamId]}${br?` · ${left} squads remain`:''}`,{actor:k.id,teamId:k.teamId,position:{x:u.x,y:u.y}});
    }
  }
  // Shields absorb first; overflow reaches health. Weapon multipliers apply per pool.
  function damage(u:Agent,amount:number,attacker?:Agent,weapon?:ItemState){
    if(u.status!=='active')return;
    const profile=weaponProfile(weapon),shieldBefore=u.shield;
    const shieldHit=Math.min(u.shield,amount*profile.shield),overflow=Math.max(0,amount-shieldHit/profile.shield),healthHit=Math.min(u.hp,overflow*profile.health);
    const actual=shieldHit+healthHit;u.shield-=shieldHit;u.hp-=healthHit;u.lastHit=now;
    if(attacker){attacker.stats.damage+=actual;u.attackers[attacker.id]=now;}
    emit('damage',`${u.name} took ${actual} damage`,{actor:attacker?.id,target:u.id,teamId:attacker?.teamId,amount:actual,position:{x:u.x,y:u.y}});
    if(attacker&&shieldBefore>0&&u.shield<=0&&u.hp>0){u.crackedAt=now;emit('crack',`${attacker.name} cracked ${u.name}'s shield`,{actor:attacker.id,target:u.id,teamId:attacker.teamId,position:{x:u.x,y:u.y}});}
    if(u.hp<=0){
      u.healing=undefined;u.fallback=undefined;
      const support=agents.some(a=>a.teamId===u.teamId&&a.id!==u.id&&a.status==='active');
      if(attacker&&support){u.status='downed';u.bleedAt=now+18;u.downedBy=attacker.id;u.action='Downed';u.exfilProgress=0;emit('down',`${attacker.name} downed ${u.name}`,{actor:attacker.id,target:u.id,position:{x:u.x,y:u.y}});noteKnock(attacker,u);}
      else eliminate(u,attacker?.id,'was caught outside the safe zone');
    }
  }
  const snapshot=(ring:number)=>{if(recordFrames)frames.push({time:now,ring,squads:director.frames(),exits:br?undefined:extraction.snapshot(),extractionAlerts:br?undefined:director.alerts(now),zone:br?{...zoneAt(now),rings:ZONE!.rings.map(r=>({x:r.x,y:r.y,radius:r.radius}))}:undefined,agents:agents.map(a=>({id:a.id,x:a.x,y:a.y,hp:a.hp,shield:a.shield,status:a.status,action:a.action,objective:a.objective,pack:a.pack,progress:a.exfilProgress,destination:a.destination?{...a.destination}:undefined,maxShield:a.maxShield,heals:a.heals?{...a.heals}:undefined,healing:a.healing?.kind,facing:a.facing,vision:visionRange(a),hearing:hearingRange(a),perceivedIds:a.status==='active'?agents.filter(e=>e.teamId!==a.teamId&&e.status==='active'&&perceive(a,e,visible,now)).map(e=>e.id):[]})),items:items.map(i=>({id:i.id,x:i.x,y:i.y,state:i.state,carrier:i.carrier}))});};
  emit('zone',`${MAP.name} · ${input.teams.length} squads deployed. ${br?'Battle royale — last squad standing.':'Three seats per exit. Main exits open at 1:10, 1:45 and 2:20. A final central exit opens when all three fill.'}`);
  if(br){const z=zoneAt(0);emit('zone',`Ring 1 revealed · closes at 1:00 · squads see only the next ring; Recon beacons reveal the one after`,{position:z.nextCenter,amount:z.nextRadius});}
  snapshot(br?zoneAt(0).radius:650);
  const shuffled=[...agents].sort((a,b)=>hash(`${input.seed}:${a.id}`)-hash(`${input.seed}:${b.id}`));
  const matchLimit=br?duration+120:duration;
  for(now=STEP;now<=matchLimit;now+=STEP){
    const zone=br?zoneAt(now):undefined;
    const ring=zone?.radius??650;
    if(br&&zone)announceRing(zone);
    for(const u of agents)if(u.status==='active')updateLook(u,now,STEP);
    director.update(now,zone?teamZone(zone):undefined);
    for(const u of shuffled){
      if(u.status==='downed'){if(now>=u.bleedAt)eliminate(u,u.downedBy,'bled out');continue;}
      if(u.status!=='active')continue;
      if(br&&distance(u,zone!.center)>ring){damage(u,zone!.damage*STEP);if(u.status!=='active')continue;}
      const mates=agents.filter(a=>a.teamId===u.teamId&&a.status==='active');
      const order=director.orders.get(u.id);
      // A cracked athlete keeps facing the threat while backing into cover (Halo's
      // move-away-while-facing), then recharges once no opponent has line of sight.
      if(u.fallback&&(now>=u.fallback.until||u.shield>0&&!u.healing||!canHealShield(u)))u.fallback=undefined;
      if(u.fallback){setGoal(u,u.fallback.point);u.action='Shield cracked · falling back to recharge';}
      else if(order){setGoal(u,u.microGoal&&now<(u.microUntil??0)?u.microGoal:order.goal);u.action=order.action;}
      const perceived=agents.filter(a=>a.teamId!==u.teamId&&a.status==='active'&&perceive(u,a,visible,now));
      const enemies=perceived.filter(a=>visible(a,u));
      const target=enemies.find(a=>a.id===order?.focusId)??enemies.sort((a,b)=>distance(a,u)-distance(b,u))[0];
      const lookedAt=target??perceived[0];
      if(lookedAt){facePoint(u,lookedAt,STEP);if(target)u.heading=Math.atan2(target.y-u.y,target.x-u.x);}
      if(target?.id!==u.targetId){u.targetId=target?.id;u.reactAt=now+.3+(100-u.decision)/80;}
      if(!u.fallback&&u.shield<=0&&enemies.length&&now-(u.crackedAt??-100)<2&&canHealShield(u)&&!u.exfilProgress&&!order?.reviveId&&
        !(target&&target.shield<=0&&u.hp>=60)){
        const cover=director.coverFrom(u,enemies);
        if(cover){u.fallback={point:cover,until:now+6};u.healing=undefined;setGoal(u,cover);u.action='Shield cracked · falling back to recharge';}
      }
      const downedMate=agents.find(a=>a.id===order?.reviveId&&a.status==='downed');
      if(downedMate&&distance(u,downedMate)<22&&now-u.lastHit>1.5){
        u.path=[];u.action=`Reviving ${downedMate.name}`;downedMate.reviveProgress+=STEP*(u.role==='Bandage'?2:1);
        if(downedMate.reviveProgress>=6){downedMate.status='active';downedMate.hp=40;downedMate.shield=0;downedMate.reviveProgress=0;downedMate.lastHit=now;u.stats.revives++;emit('revive',`${u.name} revived ${downedMate.name}`,{actor:u.id,target:downedMate.id,teamId:u.teamId,position:{x:u.x,y:u.y}});}
        continue;
      }
      // A medic can recover the squad during a withdrawal or quiet rotation.
      if(u.role==='Bandage'&&now>=u.abilityAt){
        const wounded=mates.filter(a=>a.hp<=80&&distance(a,u)<100).sort((a,b)=>a.hp-b.hp)[0];
        if(wounded){const n=Math.min(30,100-wounded.hp);wounded.hp+=n;u.stats.healing+=n;u.abilityAt=now+25;emit('heal',`${u.name} restored ${wounded.name}'s health`,{actor:u.id,target:wounded.id,amount:n});}
      }
      // Firing ends a heal; a healing athlete only breaks off for a point-blank threat.
      if(u.healing&&target&&inView(u,target,visible)&&distance(u,target)<70){u.healing=undefined;}
      if(!u.healing&&target&&inView(u,target,visible)&&canOpenFire(order,u,target,now)){
        if(u.exfilProgress){u.exfilProgress=0;emit('extraction_cancel',`${u.name}'s departure was interrupted`,{actor:u.id,teamId:u.teamId});}
        if(now>=u.fireAt&&now>=(u.reactAt??0)){
          // Range sets the tempo: long trades are slow and forgiving, a closed
          // push is fast and violent. Stationary targets hugging cover are harder to hit.
          const d=distance(u,target),far=clamp((d-35)/90,0,1);
          u.fireAt=now+(.55+far*.95)*(1+(100-u.aim)/220)*(u.role==='Assault'?.85:1);
          u.lastShotAt=now;u.lastShotTarget=target.id;
          emit('shot',`${u.name} fires on ${target.name}`,{actor:u.id,target:target.id,teamId:u.teamId,position:{x:u.x,y:u.y}});
          const moving=now-(target.lastMovedAt??-100)<=.5,inCover=!moving&&blocked(target,18);
          const chance=clamp(.8-far*.5+(u.aim-50)*.004-(moving?.05+target.movement*.0008:0)-(inCover?.16:0),.1,.92);
          if(rng()<chance){const weapon=items.find(i=>i.carrier===u.id&&i.item?.category==='weapon');const hit=Math.round((11+Math.min(weapon?.item?.tier??1,5)*2+(u.role==='Assault'?2:0))*(1.25-far*.35));damage(target,hit,u,weapon?.item);}
        }
        if(u.role!=='Bandage'&&now>=u.abilityAt){
          u.abilityAt=now+25;
          if(u.role==='Sentinel'){for(const m of mates.filter(m=>distance(m,u)<90))m.shield=Math.min(maxShield(m),m.shield+20);emit('ability',`${u.name} reinforced nearby shields`,{actor:u.id,teamId:u.teamId,position:{x:u.x,y:u.y}});}
          else if(u.role==='Glitch'){target.fireAt=Math.max(target.fireAt,now+3);emit('ability',`${u.name} disrupted ${target.name}'s weapon`,{actor:u.id,target:target.id,position:{x:u.x,y:u.y}});}
          else if(u.role==='Recon')emit('ability',`${u.name} located ${enemies.length} nearby opponent${enemies.length===1?'':'s'}`,{actor:u.id,teamId:u.teamId,position:{x:u.x,y:u.y}});
        }
      }
      // No passive regeneration: shields and health return only through items,
      // a medic or a Sentinel. Items are spent when the use completes.
      if(u.healing&&now>=u.healing.until){
        const kind=u.healing.kind;u.healing=undefined;
        if(u.heals&&u.heals[kind]>0){u.heals[kind]--;const n=applyHeal(u,kind);emit('heal',`${u.name} used a ${HEALS[kind].label} (+${Math.round(n)} ${HEALS[kind].restores})`,{actor:u.id,target:u.id,teamId:u.teamId,amount:n,position:{x:u.x,y:u.y}});}
      }else if(!u.healing&&now-(u.lastShotAt??-100)>1){
        const kind=chooseHeal(u);
        // Disciplined players heal only out of sight; careless ones risk it at range.
        const safe=!enemies.length||u.decision<45&&enemies.every(e=>distance(e,u)>140);
        if(kind&&safe){u.healing={kind,until:now+HEALS[kind].seconds};}
      }
      if(u.healing)u.action=`Using ${HEALS[u.healing.kind].label} · ${Math.max(0,Math.ceil(u.healing.until-now))}s`;
      // Survey beacon: a Recon holds still beside it for three seconds.
      if(br&&order?.beacon!==undefined&&ZONE&&!enemies.length){
        const b=ZONE.beacons[order.beacon];
        if(distance(u,b)<26){u.path=[];u.beaconProgress=(u.beaconProgress??0)+STEP;u.action=`Scanning survey beacon · ${Math.max(0,Math.ceil(3-u.beaconProgress))}s`;
          if(u.beaconProgress>=3){u.beaconProgress=0;if(director.revealRing(u.teamId,order.beacon,zone!.phase,now))callout(`BEACON · ${u.name} reads the ring for ${teamNames[u.teamId]}: they know where ring ${zone!.phase+1} lands`,{actor:u.id,teamId:u.teamId,position:{x:b.x,y:b.y}});}}
      }else u.beaconProgress=0;
      // Fight movement: never stand still in a gunfight. Pushers sprint in on a
      // strafing line; everyone else peeks from cover, ducks when hurt and hops
      // to a fresh angle every second or two.
      const foe=target??lookedAt;
      if(foe&&order&&!u.fallback&&!u.exfilProgress&&!order.reviveId&&order.beacon===undefined&&(order.fight||now-u.lastHit<3)&&now>=(u.moveAt??0)){
        if(order.push){
          u.moveAt=now+.8;
          const d=Math.max(1,distance(u,foe)),side=(Math.floor(now/1.2)%2?1:-1)*14,close=Math.min(d,28);
          u.microGoal=nearest({x:foe.x-(foe.x-u.x)/d*close-(foe.y-u.y)/d*side,y:foe.y-(foe.y-u.y)/d*close+(foe.x-u.x)/d*side});
        }else{
          u.moveAt=now+1.3+(hash(`${u.id}:${Math.floor(now)}`)%9)/10;
          const anchor=order.goal,hurt=u.shield<maxShield(u)*.35||now-u.lastHit<1.2&&u.shield<maxShield(u)*.6;
          const ring=(c:Point,r:number)=>Array.from({length:8},(_,i)=>({x:c.x+Math.cos(i*Math.PI/4)*r,y:c.y+Math.sin(i*Math.PI/4)*r}));
          const options=[{x:u.x,y:u.y},anchor,...ring(anchor,32),...ring(u,26)].filter(p=>!blocked(p,6)&&distance(p,anchor)<75&&visible(u,p,4));
          const score=(p:Point,i:number)=>{
            const los=visible(p,foe),exposed=enemies.filter(e=>visible(e,p)).length,hugging=blocked(p,20)?1:0;
            const stance=hurt?(los?40:0)+exposed*35-hugging*20:(los?0:60)+Math.max(0,exposed-1)*25-hugging*25;
            return stance+distance(p,anchor)*.35+(distance(p,u)<6?14:0)+(hash(`${u.id}:${i}:${Math.floor(now/3)}`)%10);
          };
          u.microGoal=options.map((p,i)=>({p,c:score(p,i)})).sort((a,b)=>a.c-b.c)[0]?.p;
        }
        u.microUntil=now+1.6;
        if(u.microGoal)setGoal(u,u.microGoal);
      }
      if(zone&&(distance(u,zone.center)>zone.radius-12||zone.closing&&distance(u,zone.center)>zone.radius-35&&distance(u,zone.nextCenter)>zone.nextRadius-10)){u.microGoal=undefined;setGoal(u,nearest(zone.nextCenter));u.action='Escaping the closing zone';}
      if(u.path.length&&!visible(u,u.path[0],5))u.path=route(u,u.destination??u.path[0]);
      // Paths are produced by obstacle-aware routing; rendering never invents positions.
      let remaining=(u.healing?.45:1)*(28+u.movement*.2)*(target?.status==='active'?(order?.push?1:u.action.startsWith('Disengage')||u.action.startsWith('Rotate')||u.action.startsWith('Extract')||u.action==='Escaping the closing zone'?.95:.55):1)*STEP;
      const previous={x:u.x,y:u.y};
      while(u.path.length&&remaining>0){const next=u.path[0],d=distance(u,next);if(d<=remaining){u.x=next.x;u.y=next.y;u.path.shift();remaining-=d;}else{u.x+=(next.x-u.x)/d*remaining;u.y+=(next.y-u.y)/d*remaining;remaining=0;}}
      if(u.status!=='active')continue;
      // Opposing players have bodies too: do not let squads walk through each
      // other while their callers wait. Near, unobstructed contacts force defense.
      for(const other of agents){if(other.id===u.id||!alive(other))continue;const d=distance(u,other);if(d<16&&visible(u,other,0)){
        const angle=d>0?Math.atan2(u.y-other.y,u.x-other.x):(hash(u.id+other.id)%360)*Math.PI/180;
        const p={x:other.x+Math.cos(angle)*16.1,y:other.y+Math.sin(angle)*16.1};
        if(!blocked(p,5)&&visible(u,p,5)){u.x=clamp(p.x,20,MAP.width-20);u.y=clamp(p.y,20,MAP.height-20);}else{u.x=previous.x;u.y=previous.y;}
      }}
      if(distance(previous,u)>.5)u.lastMovedAt=now;
      for(const item of items){
        if(item.state!=='ground'||distance(u,item)>23)continue;
        if(item.kind==='supply'){
          if(!u.heals||!item.supply)continue;
          let room=(u.healCapacity??6)-kitSize(u.heals),took=0;
          for(const k of HEAL_ORDER)while(room>0&&item.supply[k]>0){item.supply[k]--;u.heals[k]++;room--;took++;}
          if(!took)continue;
          if(kitSize(item.supply)===0)item.state='consumed';
          emit('loot',`${u.name} took ${took} healing item${took===1?'':'s'} from ${item.name}`,{actor:u.id,teamId:u.teamId,itemId:item.id,position:{x:u.x,y:u.y}});
          continue;
        }
        if((item.kind==='objective'||item.kind==='pack')&&mates.some(m=>m.id!==u.id&&director.orders.get(m.id)?.itemId===item.id&&distance(m,item)<180))continue;
        if(item.kind==='objective'){if(u.objective)continue;u.objective=item.id;}
        else if(item.kind==='pack'){if(u.pack)continue;u.pack=item.id;}
        else {const same=u.items.map(getItem).find(i=>i.item?.category===item.item?.category);if(same&&(same.item?.tier??0)>=(item.item?.tier??0))continue;if(same){same.state='ground';same.carrier=undefined;same.x=u.x;same.y=u.y;u.items=u.items.filter(id=>id!==same.id);}u.items.push(item.id);
          if(item.item?.category==='armor'){u.maxShield=maxShieldForArmor(item.item);u.shield=Math.min(u.shield,u.maxShield);}
          if(item.item?.category==='backpack')u.healCapacity=healCapacity(item.item);}
        item.state='carried';item.carrier=u.id;emit('loot',`${u.name} picked up ${item.name}`,{actor:u.id,teamId:u.teamId,itemId:item.id,position:{x:u.x,y:u.y}});
      }
      for(const item of items.filter(i=>i.carrier===u.id&&i.state==='carried')){item.x=u.x;item.y=u.y;}
      if(!br){
        const exit=extraction.sites.find(e=>now>=e.opens&&e.used<e.capacity&&distance(u,e)<35);
        const blockedByEnemy=perceived.some(a=>distance(a,u)<120&&visible(a,u));
        if(exit&&(order?.action.startsWith('Extract')||now>duration-15)&&!blockedByEnemy&&now-u.lastHit>2){
          if(u.exfilSiteId!==exit.id){u.exfilProgress=0;u.exfilSiteId=exit.id;}
          if(!u.exfilProgress){director.hearExtraction(exit,u,now);emit('extraction_start',`${u.name} called ${exit.name} · alarm heard throughout the ${MAP.exits[exit.region].name} region`,{actor:u.id,teamId:u.teamId,position:{x:exit.x,y:exit.y}});}
          u.path=[];u.exfilProgress+=STEP;u.action=`Departing · ${Math.ceil(EXTRACTION_SECONDS-u.exfilProgress)}s`;
          if(u.exfilProgress>=EXTRACTION_SECONDS&&extraction.complete(exit.id,now)){
            u.status='extracted';u.stats.extractions=1;u.action='Extracted';
            for(const item of items.filter(i=>i.carrier===u.id&&i.state==='carried')){item.state='secured';if(item.kind==='objective'){u.stats.objectives++;emit('objective',`${u.name} secured ${item.name} · +5 points`,{actor:u.id,teamId:u.teamId,itemId:item.id,amount:5});}}
            emit('extracted',`${u.name} extracted at ${exit.name} · ${exit.capacity-exit.used}/3 seats remain · +3 points`,{actor:u.id,teamId:u.teamId,amount:3,position:{x:exit.x,y:exit.y}});
            if(exit.used===exit.capacity){emit('zone',`${exit.name} CLOSED · all three seats used`,{position:{x:exit.x,y:exit.y}});director.sitesChanged();}
            const final=extraction.sites.find(e=>e.final&&e.opens===now&&e.used===0);
            if(final){emit('zone','FINAL EXTRACTION OPEN · three last seats · coordinates broadcast to every squad',{position:{x:final.x,y:final.y}});director.sitesChanged();}
            if(extraction.ended){emit('zone','Final extraction full. The match ends now; everyone left behind is eliminated and their loot is lost.');break;}
          }
        }else if(u.exfilProgress){u.exfilProgress=0;emit('extraction_cancel',`${u.name}'s extraction was interrupted`,{actor:u.id,teamId:u.teamId});}
      }
    }
    for(const down of agents.filter(a=>a.status==='downed'))if(!agents.some(u=>u.status==='active'&&director.orders.get(u.id)?.reviveId===down.id&&distance(u,down)<22&&now-u.lastHit>1.5))down.reviveProgress=0;
    snapshot(ring);
    if(!br&&extraction.ended)break;
    if(br&&activeTeams().length<=1)break;
    if(!br&&!agents.some(alive))break;
  }
  now=Math.min(now,matchLimit);
  if(!br)for(const u of agents.filter(alive))eliminate(u,undefined,extraction.ended?'was left behind when the final extraction closed':'missed the final extraction window');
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
  if(br){const alive=agents.filter(a=>a.teamId===ranked[0].teamId&&a.status==='active').length;callout(`CHAMPIONS · ${ranked[0].teamName}${alive===1?' · a 1-player clutch':` · ${alive} standing`}`,{teamId:ranked[0].teamId});}
  emit('end',`${ranked[0].teamName} ${br?'wins the battle royale':'leads this deployment'} · ${ranked[0].pointsEarned} points`,{teamId:ranked[0].teamId});
  for(const item of items)if(item.state==='ground'||item.state==='carried')item.state='lost';
  snapshot(br?0:650);
  const stats=Object.fromEntries(agents.map(a=>[a.id,a.stats]));
  const checksum=hash(JSON.stringify({stats,ranked,items})).toString(16);
  return {tactics:director.initialProfiles,mapId:MAP.id,inputSnapshot,id:input.id,engineVersion:ENGINE_VERSION,seed:input.seed,season:input.season,split:input.split,week:input.week,competition:input.competition??'exhibition',mode:input.mode,extractionRule:input.extractionRule,duration:now,teams:input.teams.map(t=>({id:t.id,name:t.name,abbreviation:t.abbreviation,roster:[...t.roster],circuit:t.circuit})),players:Object.fromEntries(agents.map(a=>[a.id,{id:a.id,name:a.name,teamId:a.teamId,role:a.role}])),stats,events,items,frames,winnerId:ranked[0].teamId,checksum,equipmentAfter,eliminatedAt,result:{matchId:input.id,mode:input.mode,teamsIncluded:input.teams.map(t=>t.id),events:events.filter(e=>!['shot','damage','decision'].includes(e.type)).map(e=>({timeOffset:`${Math.floor(e.time/60).toString().padStart(2,'0')}:${Math.floor(e.time%60).toString().padStart(2,'0')}`,type:e.type==='kill'?'death':e.type==='extracted'?'extraction':e.type==='revive'?'revive':e.type==='loot'?'loot':'encounter',message:e.text})),teamResults,keyMoment:events.find(e=>e.type==='objective')?.text??events.find(e=>e.type==='revive')?.text??`${ranked[0].teamName} led the deployment.`}};
}

