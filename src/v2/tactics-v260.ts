import {hash, type Agent, type MatchInput, type Point, type SquadFrame, type TacticalProfile, type WorldItem, type ZoneState,type ExtractionSite,type ExtractionAlert} from './model';
import {navigation, type Arena} from './arenas';
import {distance, clamp} from './map';
import {tacticalProfile} from './leadership-v260';
import {perceive} from './perception-v260';
import {extractionRegion} from './extraction-v260';
import {chooseHeal,kitSize} from './health-v260';

export interface Contact extends Point {id:string;teamId:string;hp:number;shield:number;seenAt:number;sharedAt:number;underFire:boolean;status?:Agent['status'];source?:'seen'|'heard';firingAt?:string;fireTime?:number;}
export interface TacticalOrder {goal:Point;action:string;fight:boolean;focusId?:string;reviveId?:string;itemId?:string;assignment:string;recover?:boolean;}
type Plan = 'Loot'|'Recover'|'Extract'|'Rotate'|'Hold'|'Engage'|'Set up'|'Ambush'|'Disengage'|'Regroup'|'Rescue'|'Scout'|'Third-party watch'|'Hide'|'Recover health'|'Contest extraction';
interface Squad {
  profile:TacticalProfile; contacts:Map<string,Contact>; loot:Map<string,WorldItem>;
  plan:Plan; reason:string; goal:Point; focusId?:string; itemId?:string; reviveId?:string;
  nextCall:number; changedAt:number; disruptionUntil:number; visited:Set<string>;
  engagement?:{teamId:string;started:number;anchor:Point;origin:Point;positions:Map<string,Point>;committed:boolean};
  lastThreatAt?:number;
  thirdParty?:{started:number;health:Map<string,number>;cooldownUntil:number;committed:boolean};
}
const centroid=(units:Point[]):Point=>({x:units.reduce((n,u)=>n+u.x,0)/units.length,y:units.reduce((n,u)=>n+u.y,0)/units.length});

// The executor uses the same fire discipline as the caller. Nearby visibility
// alone must not turn a silent flank or a refused fight into an attack.
export function canOpenFire(order:TacticalOrder|undefined,unit:Agent,target:Point,now:number){
  return !!order?.fight||now-unit.lastHit<3||distance(unit,target)<60;
}

// Estimates use the squad's own ability and reported enemy health, never hidden enemy ratings.
export function fightAssessment(profile:TacticalProfile, friends:Agent[], contacts:Contact[], noise=0) {
  const own=friends.reduce((n,u)=>n+(u.hp+u.shield)/170*(.55+u.aim/200),0);
  const opposition=contacts.reduce((n,c)=>n+(c.hp+c.shield)/170*.85,0);
  const ratio=own/Math.max(.2,opposition)*(1+noise*(1-profile.calling/100)*.5);
  const wounded=friends.reduce((n,u)=>n+u.hp,0)/Math.max(1,friends.length)<47;
  const carrying=friends.some(u=>u.objective);
  const thirdParty=new Set(contacts.map(c=>c.teamId)).size>1&&contacts.some(c=>c.underFire);
  const opportunity=thirdParty||contacts.some(c=>c.hp+c.shield<95||c.shield<=0)||contacts.length<friends.length;
  const threshold=1.3-profile.aggression*.5+(carrying?profile.objectivePriority*.35:0);
  const retreat=wounded||ratio<.62+(1-profile.risk)*.3||(carrying&&ratio<1+profile.objectivePriority*.25);
  let attack=!retreat&&(ratio>=threshold||(profile.style==='Opportunist'&&thirdParty&&ratio>.78));
  if(profile.style==='Opportunist')attack=attack&&(opportunity||ratio>1.65);
  return {ratio,retreat,attack,thirdParty,opportunity};
}
export function shouldRotate(profile:TacticalProfile, units:Agent[], zone:ZoneState, now:number) {
  return units.some(u=>{
    const travel=Math.max(0,distance(u,zone.nextCenter)-zone.nextRadius+65)/(28+u.movement*.2)*1.35;
    return distance(u,zone.center)>zone.radius-65 || (travel>0 && zone.closesAt-now<travel+profile.rotationLead*(.5+profile.calling/100));
  });
}

export function createTacticalDirector(input:MatchInput, arena:Arena, agents:Agent[], items:WorldItem[], report:(frame:SquadFrame)=>void,sites?:ExtractionSite[]) {
  const nav=navigation(arena),br=input.mode==='Battle Royale',squads=new Map<string,Squad>();
  const orders=new Map<string,TacticalOrder>();
  let clock=0;
  const alarms:ExtractionAlert[]=[],heard=new Map<string,ExtractionAlert[]>();
  const extractionSites=sites??arena.exits.map((e,i)=>({...e,id:`main-${i}`,used:0,capacity:3,final:false,region:i}));
  function hearExtraction(site:ExtractionSite,caller:Agent,now:number){
    const alert:ExtractionAlert={siteId:site.id,teamId:caller.teamId,actorId:caller.id,time:now,region:site.region,x:site.x,y:site.y};
    alarms.push(alert);
    for(const [id,s] of squads){
      if(id===caller.teamId||!agents.some(u=>u.teamId===id&&u.status==='active'&&extractionRegion(arena,u)===site.region))continue;
      heard.set(id,[...(heard.get(id)??[]).filter(a=>now-a.time<12&&a.siteId!==site.id),alert]);
      s.nextCall=Math.min(s.nextCall,now+.5+(1-s.profile.coordination)*2);
    }
  }
  const initialProfiles:Record<string,TacticalProfile>={};
  const covers=arena.obstacles.flatMap(o=>[
    {x:o.x-16,y:o.y-16},{x:o.x+o.w+16,y:o.y-16},
    {x:o.x-16,y:o.y+o.h+16},{x:o.x+o.w+16,y:o.y+o.h+16},
  ]).filter(p=>!nav.blocked(p));
  for(const team of input.teams){
    const profile=tacticalProfile(team,input.players);initialProfiles[team.id]={...profile};
    squads.set(team.id,{profile,contacts:new Map(),loot:new Map(items.filter(i=>i.state==='ground').map(i=>[i.id,structuredClone(i)])),plan:'Loot',reason:'Opening deployment',goal:centroid(agents.filter(a=>a.teamId===team.id)),nextCall:0,changedAt:-20,disruptionUntil:0,visited:new Set()});
  }
  const threat=(p:Point,contacts:Contact[])=>contacts.reduce((n,c)=>n+Math.max(0,1-distance(c,p)/260)*(nav.visible(c,p)?1:.25),0);
  function coverPoint(unit:Agent,desired:Point,contacts:Contact[],fighting:boolean,coordination:number):Point {
    const safe=nav.nearest(desired);
    if(!contacts.length)return safe;
    const candidates=[safe,...covers.filter(p=>distance(p,safe)<105&&distance(p,unit)<170&&nav.visible(unit,p,5))];
    return candidates.map(p=>({p,cost:score(p)})).sort((a,b)=>a.cost-b.cost)[0].p;
    function score(p:Point){
      const cover=contacts.reduce((n,c)=>n+(nav.visible(c,p)?0:1),0);
      const canShoot=contacts.some(c=>nav.visible(p,c)&&distance(p,c)<180);
      return distance(p,safe)*.55+distance(p,unit)*.18-cover*coordination*65+(fighting&&!canShoot?95:0);
    }
  }
  function safeTransit(from:Point,to:Point,contacts:Contact[],profile:TacticalProfile):Point {
    if(!contacts.length||distance(from,to)<100)return to;
    const d=distance(from,to),dx=(to.x-from.x)/d,dy=(to.y-from.y)/d;
    const awareness=70+profile.calling*1.2,clearance=80+profile.flank*120+profile.calling*.5;
    const ahead=contacts.filter(c=>{const along=(c.x-from.x)*dx+(c.y-from.y)*dy;return along>20&&along<Math.min(d,300)&&Math.abs((c.x-from.x)*dy-(c.y-from.y)*dx)<awareness;})[0];
    if(!ahead)return to;
    const candidates=[-1,1].map(side=>nav.nearest({x:from.x+dx*130-dy*side*clearance,y:from.y+dy*130+dx*side*clearance}));
    return candidates.sort((a,b)=>threat(a,contacts)*300+distance(a,to)-threat(b,contacts)*300-distance(b,to))[0];
  }
  function frame(teamId:string,s:Squad):SquadFrame {const members=agents.filter(a=>a.teamId===teamId),finished=!members.some(a=>a.status==='active'||a.status==='downed');return {teamId,leaderId:s.profile.leaderId,style:s.profile.style,plan:finished?(members.some(a=>a.status==='extracted')?'Extracted':'Eliminated'):s.plan,reason:s.reason,goal:{...s.goal},focusId:s.focusId,coordination:Math.round(s.profile.coordination*(clock<s.disruptionUntil?.72:1)*100)};}

  function update(now:number,zone?:ZoneState){
    clock=now;
    for(const team of input.teams){
      const s=squads.get(team.id)!,members=agents.filter(a=>a.teamId===team.id&&a.status==='active');
      if(!members.length){for(const id of team.roster)orders.delete(id);continue;}
      if(!members.some(a=>a.id===s.profile.leaderId)){
        s.profile=tacticalProfile({...team,iglId:undefined},input.players,members.map(a=>a.id));
        s.disruptionUntil=now+8;s.nextCall=now;s.engagement=undefined;s.reason='Backup caller takes command';
      }
      // Only movement and recent shots emit sound; sight requires facing and LOS.
      // Neither shared reports nor old contacts grant live tracking outside senses.
      for(const enemy of agents.filter(a=>a.teamId!==team.id&&a.status!=='extracted')){
        const source=members.map(u=>perceive(u,enemy,nav.visible,now)).find(Boolean);
        if(source){
          const old=s.contacts.get(enemy.id);
          s.contacts.set(enemy.id,{id:enemy.id,teamId:enemy.teamId,x:enemy.x,y:enemy.y,hp:enemy.hp,shield:enemy.shield,seenAt:now,sharedAt:old?.sharedAt??now+.5+(1-s.profile.coordination)*2,underFire:now-enemy.lastHit<3,status:enemy.status,source,firingAt:enemy.lastShotTarget,fireTime:enemy.lastShotAt});
          if(enemy.status==='active')s.lastThreatAt=now;
        }
      }
      for(const [id,c] of s.contacts)if(now-c.seenAt>7+s.profile.calling*.1)s.contacts.delete(id);
      if(now<s.nextCall)continue;
      const profile={...s.profile,coordination:s.profile.coordination*(now<s.disruptionUntil?.72:1)};
      s.nextCall=now+profile.decisionInterval;
      const here=centroid(members),allContacts=[...s.contacts.values()].filter(c=>c.sharedAt<=now),contacts=allContacts.filter(c=>!c.status||c.status==='active');
      // Public opening caches/objective sites are known; pickups and drops need observation.
      for(const [id,item] of s.loot)if(members.some(u=>distance(u,item)<105&&nav.visible(u,item))){
        const live=items.find(i=>i.id===id);
        if(!live||live.state!=='ground'||distance(live,item)>24)s.loot.delete(id);
      }
      for(const item of items)if(item.state==='ground'&&members.some(u=>distance(u,item)<105&&nav.visible(u,item)))s.loot.set(item.id,structuredClone(item));
      for(const [i,p] of arena.caches.entries())if(distance(here,p)<65)s.visited.add(String(i));
      const battleContacts=allContacts.filter(c=>now-c.seenAt<4&&members.some(u=>distance(u,c)<285));
      const nearby=battleContacts.filter(c=>!c.status||c.status==='active');
      const ready=members.filter(u=>distance(u,here)<190),noise=(hash(`${input.seed}:${team.id}:${Math.floor(now/5)}`)%2001)/1000-1;
      const assessment=fightAssessment(profile,ready,nearby,noise);
      const focusCost=(c:Contact)=>(c.hp+c.shield)*.8+distance(here,c)*.25-(c.shield<=0?35+profile.calling*.3:0);
      const focus=[...nearby].sort((a,b)=>focusCost(a)-focusCost(b))[0];
      const down=agents.filter(a=>a.teamId===team.id&&a.status==='downed').sort((a,b)=>distance(here,a)-distance(here,b))[0];
      const hasCargo=members.some(u=>u.objective||u.items.some(id=>items.find(i=>i.id===id)?.owner!==team.id));
      const averageHP=members.reduce((n,u)=>n+u.hp,0)/members.length;
      const exits=extractionSites.filter(e=>e.used<e.capacity).sort((a,b)=>exitCost(a)-exitCost(b));
      function exitCost(p:ExtractionSite){return distance(here,p)+Math.max(0,p.opens-now)*35+threat(p,contacts)*profile.calling*8+Math.max(0,members.length-(p.capacity-p.used))*260;}
      const exit=exits[0]??here,leaveBy=(input.duration??360)-distance(here,exit)/32-25;
      const finalOpen=exits.some(e=>e.final);
      const bank=!br&&((hasCargo&&(now>65+(1-profile.objectivePriority)*45||profile.style==='Protector'&&members.some(u=>u.objective)))||now>leaveBy||averageHP<48||members.length===1&&now>65);
      const alert=(heard.get(team.id)??[]).filter(a=>now-a.time<12&&extractionSites.some(e=>e.id===a.siteId&&e.used<e.capacity)).sort((a,b)=>distance(here,a)-distance(here,b))[0];
      const raid=alert&&members.length>1&&averageHP>55&&(!nearby.length||assessment.ratio>.85)&&(!hasCargo||profile.style==='Aggressor'||profile.style==='Opportunist')&&
        (profile.style==='Aggressor'||hash(`${input.seed}:${team.id}:${alert.siteId}:${alert.time}`)%100<55+profile.aggression*40);
      let plan:Plan='Scout',reason='Search remaining sites together',goal:Point|undefined,itemId:string|undefined,reviveId:string|undefined;
      const emergency=!!zone&&shouldRotate(profile,members,zone,now);
      const hit=members.some(u=>now-u.lastHit<3);
      const closeContact=nearby.some(c=>members.some(u=>distance(u,c)<60&&nav.visible(u,c)));
      const solo=members.length===1;
      const hideCandidates=solo&&nearby.length?covers.filter(p=>distance(p,here)<240&&nearby.every(c=>!nav.visible(c,p))).sort((a,b)=>distance(here,a)-distance(here,b)):[];
      const hidingPlace=hideCandidates.find(p=>{const path=nav.route(here,p);return path.length>0&&distance(path.at(-1)!,p)<20;});
      const soloDuel=solo&&nearby.length===1&&assessment.ratio>=.8&&averageHP>=30;
      const soloForced=solo&&nearby.length>0&&((zone?.radius??Infinity)<160||!hidingPlace);
      if(closeContact||soloDuel||soloForced||profile.style==='Aggressor'&&!solo&&nearby.length){assessment.attack=true;assessment.retreat=false;}
      if(raid&&nearby.some(c=>distance(c,alert)<160)&&assessment.ratio>.85){assessment.attack=true;assessment.retreat=false;}
      // Track a fight only from reported participants and observed shots. Missing
      // opponents are not counted as casualties or damage.
      const rivalFight=nearby.some(a=>nearby.some(b=>a.teamId!==b.teamId&&distance(a,b)<180&&nav.visible(a,b)))||!!s.thirdParty&&nearby.length>0&&new Set(battleContacts.map(c=>c.teamId)).size>1&&battleContacts.some(c=>c.status==='downed'||c.status==='dead');
      const involved=hit||members.some(u=>now-(u.lastShotAt??-100)<3)||nearby.some(c=>members.some(u=>u.id===c.firingAt)&&now-(c.fireTime??-100)<3);
      let thirdPartyWatch=false,thirdPartyReady=false;
      if(!solo&&!closeContact&&!involved&&rivalFight){
        if(!s.thirdParty)s.thirdParty={started:now,health:new Map(battleContacts.map(c=>[c.id,c.hp+c.shield])),cooldownUntil:0,committed:false};
        const encounter=s.thirdParty;
        const observed=battleContacts.filter(c=>encounter.health.has(c.id));
        const baseline=observed.reduce((n,c)=>n+encounter.health.get(c.id)!,0);
        const damage=observed.reduce((n,c)=>n+Math.max(0,encounter.health.get(c.id)!-(c.hp+c.shield)),0);
        const casualties=observed.filter(c=>c.status==='downed'||c.status==='dead').length;
        thirdPartyReady=casualties>0||damage>baseline*(profile.style==='Aggressor'?.1:.25);
        const patience=profile.style==='Aggressor'?4:20;
        thirdPartyWatch=!thirdPartyReady&&now-encounter.started<patience&&now>=encounter.cooldownUntil;
        if(!thirdPartyWatch&&!thirdPartyReady)encounter.cooldownUntil=now+15;
        if(thirdPartyReady&&assessment.ratio>.55)encounter.committed=true;
      }else if(!rivalFight&&!s.thirdParty?.committed)s.thirdParty=undefined;
      if(s.thirdParty?.committed){
        if(!solo&&nearby.length&&averageHP>45&&assessment.ratio>.5){thirdPartyReady=true;thirdPartyWatch=false;assessment.attack=true;assessment.retreat=false;}
        else s.thirdParty=undefined;
      }
      // Refusing contact still pursues the squad's objective. It must not become a
      // generic Hold order pointing straight at the enemy.
      const bypass=nearby.length>0&&!raid&&!hit&&!closeContact&&!soloDuel&&!soloForced&&!thirdPartyReady&&(
        profile.style==='Pathfinder'&&assessment.ratio<1.65||
        profile.style==='Protector'&&bank&&nearby.every(c=>distance(here,c)>100));
      if(emergency&&!soloForced){plan='Rotate';reason='Rotate to announced zone before the closing edge';goal=zoneGoal();}
      else if(solo&&nearby.length&&!soloDuel&&!soloForced&&!closeContact){
        plan='Hide';reason='Last survivor: break sight and stay concealed until the area clears';goal=hidingPlace!;
      }else if(solo&&!nearby.length&&now-(s.lastThreatAt??-100)<5){
        plan='Hide';reason='Stay concealed and check that pursuit has passed';goal=s.plan==='Hide'?s.goal:here;
      }else if(solo&&!nearby.length&&!!chooseHeal(members[0])&&(averageHP<30||!down&&(averageHP<85||members[0].shield<50))){
        plan='Recover health';reason='No nearby opponents perceived; heal before moving';goal=s.plan==='Hide'?s.goal:here;
      }else if(thirdPartyWatch){
        plan='Third-party watch';reason='Let the rival squads weaken each other; wait for damage or a casualty';
        const rivals=centroid(nearby),d=Math.max(1,distance(here,rivals));
        goal=nav.nearest({x:rivals.x+(here.x-rivals.x)/d*Math.max(d,195),y:rivals.y+(here.y-rivals.y)/d*Math.max(d,195)});
      }
      else if(nearby.length&&assessment.retreat){
        plan='Disengage';reason=hasCargo?'Protect the cargo; refuse a costly fight':'Outmatched or wounded; break contact and recover';
        const enemy=centroid(nearby),d=Math.max(1,distance(here,enemy));
        goal=nav.nearest({x:here.x+(here.x-enemy.x)/d*180,y:here.y+(here.y-enemy.y)/d*180});
      } else if(down&&(!nearby.length||!solo&&assessment.ratio>1.05&&!closeContact&&profile.style!=='Aggressor')){
        plan='Rescue';reason='Medic revives while the squad covers the approach';goal={x:down.x,y:down.y};reviveId=down.id;
      } else if(nearby.length&&!bypass){
        if(assessment.attack){
          const old=s.engagement;
          if(!old||old.teamId!==focus.teamId||distance(old.anchor,focus)>95){
            s.engagement={teamId:focus.teamId,started:now,anchor:{x:focus.x,y:focus.y},origin:here,positions:new Map(),committed:false};
          }
          const engagement=s.engagement!;
          for(const [index,u] of members.entries())if(!engagement.positions.has(u.id)){
            const baseRange=profile.style==='Aggressor'?82:profile.style==='Controller'?158:profile.style==='Opportunist'?112:profile.style==='Pathfinder'?145:profile.style==='Protector'?170:assessment.ratio>1.5?100:142;
            const range=baseRange+(u.role==='Bandage'?30:0);
            const flank=u.role==='Assassin'||u.role==='Recon'&&profile.style==='Pathfinder';
            const arc=(flank?.35+profile.flank*.85:(index-(members.length-1)/2)*(.2+profile.coordination*.4));
            const theta=Math.atan2(engagement.origin.y-engagement.anchor.y,engagement.origin.x-engagement.anchor.x)+(flank?(hash(u.id)%2?1:-1)*arc:arc);
            engagement.positions.set(u.id,coverPoint(u,{x:engagement.anchor.x+Math.cos(theta)*range,y:engagement.anchor.y+Math.sin(theta)*range},nearby,true,profile.coordination));
          }
          const positioned=members.filter(u=>distance(u,engagement.positions.get(u.id)!)<28).length;
          const wait=profile.style==='Aggressor'?0:profile.style==='Opportunist'&&assessment.opportunity?1:2+profile.coordination*3;
          const assembled=positioned>=Math.ceil(members.length*(.35+profile.coordination*.6));
          if(hit||closeContact||soloForced||soloDuel||thirdPartyReady||now-engagement.started>=wait&&(assembled||profile.style==='Aggressor'||now-engagement.started>8+profile.coordination*8))engagement.committed=true;
          plan=engagement.committed?'Engage':'Set up';
          reason=plan==='Set up'?'Take firing lanes together before revealing the squad':soloForced?'Last survivor: no safe escape; take the forced fight':soloDuel?'Last survivor: take the close duel':thirdPartyReady?'Rival casualties observed; collapse on the weakened fight':raid?'Extraction alarm: eliminate the departing squad before it escapes':profile.style==='Aggressor'?'Close the gap and overwhelm the front line':'Positions ready; commit to the called target';
          goal=engagement.anchor;
        } else {
          s.engagement=undefined;
          plan=profile.style==='Controller'?'Ambush':'Hold';
          reason=profile.style==='Opportunist'?'Wait for damage, isolation, or another squad to engage':'Keep distance and cover; do not initiate an unfavorable fight';
          const d=Math.max(1,distance(here,focus)),standoff=profile.style==='Opportunist'?205:175;
          goal=nav.nearest({x:focus.x+(here.x-focus.x)/d*Math.max(d,standoff),y:focus.y+(here.y-focus.y)/d*Math.max(d,standoff)});
        }
      } else if(raid){
        plan='Contest extraction';reason='Extraction alarm heard in our region; intercept the departure and deny its seats';goal=alert;
      } else if(distanceSpread()>110+(1-profile.coordination)*110&&!bank&&!finalOpen){
        plan='Regroup';reason='Close the gaps before taking another fight';goal=here;
      } else if(br){plan='Rotate';reason='Secure cover inside the announced zone';goal=zoneGoal();if(distance(here,goal)<45){plan='Hold';reason='Hold safe ground and watch the approaches';}}
      else {
        const available=[...s.loot.values()];
        const missingPermit=false;
        const score=(i:WorldItem)=>distance(here,i)+threat(i,contacts)*(180+profile.calling*4);
        const choose=(kind:WorldItem['kind'])=>available.filter(i=>i.kind===kind).sort((a,b)=>score(a)-score(b))[0];
        const permit=choose('pack'),objective=choose('objective');
        const lowOnHeals=members.reduce((n,u)=>n+kitSize(u.heals),0)<members.length*2;
        const supply=lowOnHeals?choose('supply'):undefined;
        const gear=available.filter(i=>i.kind==='equipment'&&members.some(u=>!u.items.some(id=>{const own=items.find(g=>g.id===id);return own?.item?.category===i.item?.category&&(own.item.tier>= (i.item?.tier??0));}))).sort((a,b)=>score(a)-score(b))[0];
        if(finalOpen||bank&&(!missingPermit||!permit&&members.some(u=>u.pack))){plan='Extract';reason=finalOpen?'Final three seats: reach the emergency exit before it closes':'Bank cargo at an available exit with room for the squad';goal=exit;}
        else if(missingPermit&&permit&&(bank||now>70)){plan='Recover';reason='Secure extraction access before committing more loot';goal=permit;itemId=permit.id;}
        else if(gear&&now<26){plan='Loot';reason='Equip the squad before contesting objectives';goal=gear;itemId=gear.id;}
        else if(supply&&distance(here,supply)<260){plan='Loot';reason='Restock healing before the next fight';goal=supply;itemId=supply.id;}
        else if(objective&&!members.every(u=>u.objective)){plan='Recover';reason='Recover a public objective with escorts';goal=objective;itemId=objective.id;}
        else if(gear){plan='Loot';reason='Recover useful equipment along a safer route';goal=gear;itemId=gear.id;}
        else if(!missingPermit&&now>90){plan='Extract';reason='Secure survival points and preserve equipment';goal=exit;}
      }
      if(!goal){
        const sites=arena.caches.map((p,i)=>({p,i})).filter(p=>!s.visited.has(String(p.i))).sort((a,b)=>distance(here,a.p)-distance(here,b.p));
        goal=sites[0]?.p??nav.nearest({x:arena.width/2+Math.cos(now/25+hash(team.id))*180,y:arena.height/2+Math.sin(now/25+hash(team.id))*180});
      }
      // Keep a retreat long enough to break line of sight instead of oscillating each call.
      if(!emergency&&!closeContact&&!soloForced&&!soloDuel&&!thirdPartyReady&&s.plan==='Disengage'&&now-s.changedAt<7&&plan!=='Disengage'){plan=s.plan;goal=s.goal;reason=s.reason;itemId=undefined;reviveId=undefined;}
      const changed=plan!==s.plan||itemId!==s.itemId||reviveId!==s.reviveId;
      if(changed)s.changedAt=now;
      s.plan=plan;s.reason=now<s.disruptionUntil?`Backup caller: ${reason.toLowerCase()}`:reason;s.goal=nav.nearest(goal);s.itemId=itemId;s.reviveId=reviveId;s.focusId=focus?.id;
      if(changed||now<s.disruptionUntil&&now===s.disruptionUntil-8)report(frame(team.id,s));
      assign();

      function distanceSpread(){return Math.max(...members.map(u=>distance(u,here)));}
      function zoneGoal():Point {
        if(!zone)return here;
        const radius=Math.max(0,zone.nextRadius-75),desired=radius*(profile.style==='Aggressor'?.78:profile.style==='Opportunist'?.65:profile.style==='Pathfinder'?.15:profile.style==='Protector'?.2:.35);
        const candidates=arena.caches.filter(p=>distance(p,zone.nextCenter)<radius);
        if(!candidates.length)return nav.nearest(zone.nextCenter);
        return candidates.map(p=>({p,cost:zoneCost(p)})).sort((a,b)=>a.cost-b.cost)[0].p;
        function zoneCost(p:Point){return distance(here,p)*.5+Math.abs(distance(p,zone!.nextCenter)-desired)*.65+threat(p,contacts)*300;}
      }
      function assign(){
        const combat=['Engage','Set up','Ambush','Hold'].includes(s.plan)&&!!focus;
        const runner=itemId?[...members].filter(u=>{const item=s.loot.get(itemId!);return item?.kind==='pack'?!u.pack:item?.kind==='objective'?!u.objective:true;}).sort((a,b)=>distance(a,s.goal)-a.movement*.3-distance(b,s.goal)+b.movement*.3)[0]:undefined;
        const medic=reviveId?[...members].sort((a,b)=>(a.role==='Bandage'?-1000:0)+distance(a,s.goal)-(b.role==='Bandage'?-1000:0)-distance(b,s.goal))[0]:undefined;
        const angle=Math.atan2(s.goal.y-here.y,s.goal.x-here.x),forward={x:Math.cos(angle),y:Math.sin(angle)};
        members.forEach((u,index)=>{
          let point={...s.goal},assignment='Escort',fight=s.plan==='Engage'||s.plan==='Contest extraction'||s.plan==='Rescue'&&u.id!==medic?.id;
          if(combat){
            const flank=u.role==='Assassin'||u.role==='Recon'&&profile.style==='Pathfinder';
            if(s.engagement&&['Engage','Set up'].includes(s.plan)){
              point=s.engagement.positions.get(u.id)??s.goal;
              // Once contact moves, pursue at the style's range instead of camping
              // a stale firing position. A new setup is created after a large move.
              if(s.engagement.committed){point={x:point.x+focus.x-s.engagement.anchor.x,y:point.y+focus.y-s.engagement.anchor.y};}
              assignment=flank?'Flank':u.role==='Bandage'?'Support':profile.style==='Aggressor'?'Pressure':'Crossfire';
              // Weak communication produces staggered openings, not a damage debuff.
              const delay=Math.max(0,.8-profile.coordination)*index*profile.decisionInterval;
              fight=s.engagement.committed&&(hit||now-s.engagement.started>=delay);
            }else{
              const side=(index-(members.length-1)/2)*(25+profile.coordination*25);
              const facing=Math.atan2(focus.y-s.goal.y,focus.x-s.goal.x);
              point=coverPoint(u,{x:s.goal.x-Math.sin(facing)*side,y:s.goal.y+Math.cos(facing)*side},nearby,false,profile.coordination);
              assignment='Watch approach';fight=hit;
            }
          } else if(s.plan==='Hide'||s.plan==='Recover health'){
            point={...s.goal};assignment=s.plan==='Hide'?'Stay concealed':'Heal and recharge';fight=false;
          } else if(s.plan==='Third-party watch'){
            point=coverPoint(u,{x:s.goal.x+(index-1)*25,y:s.goal.y},nearby,false,profile.coordination);assignment='Wait for rival casualties';fight=false;
          } else if(s.plan==='Disengage'){
            point=coverPoint(u,s.goal,contacts,false,profile.coordination);assignment=u.objective?'Carrier retreat':'Covering retreat';
          } else if(u.id===medic?.id){assignment='Revive';}
          else if(u.id===runner?.id){assignment=s.loot.get(itemId!)?.kind==='pack'?'Permit runner':s.loot.get(itemId!)?.kind==='supply'?'Supply runner':'Objective runner';}
          else if(s.plan==='Extract'){
            const carrier=members.find(m=>m.objective);
            assignment=u.objective?'Bank objective':carrier?'Screen carrier':'Extract';
            if(carrier&&u.id!==carrier.id&&distance(carrier,s.goal)>85){
              const d=Math.max(1,distance(carrier,s.goal)),dx=(s.goal.x-carrier.x)/d,dy=(s.goal.y-carrier.y)/d;
              point={x:carrier.x+dx*40-dy*(index%2?32:-32),y:carrier.y+dy*40+dx*(index%2?32:-32)};
              point=coverPoint(u,point,contacts,false,profile.coordination);
            }
          }
          else {
            const spread=22+(1-profile.coordination)*40;
            const side=(index-1)*spread,back=u.role==='Bandage'?45:u.role==='Recon'?-25:18;
            point={x:s.goal.x-forward.x*back-forward.y*side,y:s.goal.y-forward.y*back+forward.x*side};
            assignment=u.role==='Recon'?'Scout':u.role==='Bandage'?'Rear support':reviveId?'Cover revive':'Escort';
            if(s.plan==='Regroup')point={x:s.goal.x+(index-1)*20,y:s.goal.y};
            point=coverPoint(u,point,contacts,false,profile.coordination);
          }
          if(!combat&&!['Disengage','Regroup','Hide','Recover health','Third-party watch'].includes(s.plan))point=safeTransit(u,point,nearby,profile);
          // Keep fast forward players in supporting distance on long transits.
          // The pickup runner can finish the last approach; emergency rotations
          // never wait for a straggler outside the ring.
          const ahead=(u.x-here.x)*forward.x+(u.y-here.y)*forward.y;
          if(!combat&&!emergency&&!['Disengage','Rescue','Regroup','Extract'].includes(s.plan)&&distance(here,s.goal)>150&&ahead>65+(1-profile.coordination)*125){point={x:u.x,y:u.y};assignment='Wait for support';}
          orders.set(u.id,{goal:nav.nearest(point),action:`${s.plan} · ${assignment.toLowerCase()}`,assignment,fight,
            focusId:profile.coordination>.45?focus?.id:undefined,reviveId:u.id===medic?.id?reviveId:undefined,itemId:u.id===runner?.id?itemId:undefined,recover:s.plan==='Recover health'});
        });
      }
      if(!['Engage','Set up'].includes(s.plan))s.engagement=undefined;
    }
  }
  function coverFrom(unit:Agent,threats:Point[]):Point|undefined{
    return covers.filter(p=>distance(p,unit)<150&&threats.every(t=>!nav.visible(t,p))).sort((a,b)=>distance(a,unit)-distance(b,unit))[0];
  }
  return {update,orders,initialProfiles,hearExtraction,coverFrom,sitesChanged:()=>{for(const s of squads.values())s.nextCall=0;},alerts:(now:number)=>alarms.filter(a=>now-a.time<7).map(a=>({...a})),frames:()=>[...squads].map(([id,s])=>frame(id,s)),
    contacts:(teamId:string)=>[...(squads.get(teamId)?.contacts.values()??[])]};
}
