import {hash, type Agent, type MatchInput, type Point, type SquadFrame, type TacticalProfile, type WorldItem, type ZoneState} from './model';
import {navigation, type Arena} from './arenas';
import {distance, clamp} from './map';
import {tacticalProfile} from './leadership-v220';

export interface Contact extends Point {id:string;teamId:string;hp:number;shield:number;seenAt:number;sharedAt:number;underFire:boolean;}
export interface TacticalOrder {goal:Point;action:string;fight:boolean;focusId?:string;reviveId?:string;itemId?:string;assignment:string;}
type Plan = 'Loot'|'Recover'|'Extract'|'Rotate'|'Hold'|'Engage'|'Ambush'|'Disengage'|'Regroup'|'Rescue'|'Scout';
interface Squad {
  profile:TacticalProfile; contacts:Map<string,Contact>; loot:Map<string,WorldItem>;
  plan:Plan; reason:string; goal:Point; focusId?:string; itemId?:string; reviveId?:string;
  nextCall:number; changedAt:number; disruptionUntil:number; visited:Set<string>;
}
const centroid=(units:Point[]):Point=>({x:units.reduce((n,u)=>n+u.x,0)/units.length,y:units.reduce((n,u)=>n+u.y,0)/units.length});

// Estimates use the squad's own ability and reported enemy health, never hidden enemy ratings.
export function fightAssessment(profile:TacticalProfile, friends:Agent[], contacts:Contact[], noise=0) {
  const own=friends.reduce((n,u)=>n+(u.hp+u.shield)/170*(.55+u.aim/200),0);
  const opposition=contacts.reduce((n,c)=>n+(c.hp+c.shield)/170*.85,0);
  const ratio=own/Math.max(.2,opposition)*(1+noise*(1-profile.calling/100)*.5);
  const wounded=friends.reduce((n,u)=>n+u.hp,0)/Math.max(1,friends.length)<47;
  const carrying=friends.some(u=>u.objective);
  const thirdParty=new Set(contacts.map(c=>c.teamId)).size>1&&contacts.some(c=>c.underFire);
  const threshold=1.3-profile.aggression*.5+(carrying?profile.objectivePriority*.35:0);
  const retreat=wounded||ratio<.62+(1-profile.risk)*.3||(carrying&&ratio<1+profile.objectivePriority*.25);
  const attack=!retreat&&(ratio>=threshold||(profile.style==='Opportunist'&&thirdParty&&ratio>.78));
  return {ratio,retreat,attack,thirdParty};
}
export function shouldRotate(profile:TacticalProfile, units:Agent[], zone:ZoneState, now:number) {
  return units.some(u=>{
    const travel=Math.max(0,distance(u,zone.nextCenter)-zone.nextRadius+65)/(28+u.movement*.2)*1.35;
    return distance(u,zone.center)>zone.radius-65 || (travel>0 && zone.closesAt-now<travel+profile.rotationLead*(.5+profile.calling/100));
  });
}

export function createTacticalDirector(input:MatchInput, arena:Arena, agents:Agent[], items:WorldItem[], report:(frame:SquadFrame)=>void) {
  const nav=navigation(arena),br=input.mode==='Battle Royale',squads=new Map<string,Squad>();
  const orders=new Map<string,TacticalOrder>();
  let clock=0;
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
    if(coordination<.42||!contacts.length)return safe;
    const candidates=[safe,...covers.filter(p=>distance(p,safe)<105&&distance(p,unit)<170&&nav.visible(unit,p,5))];
    return candidates.map(p=>({p,cost:score(p)})).sort((a,b)=>a.cost-b.cost)[0].p;
    function score(p:Point){
      const cover=contacts.reduce((n,c)=>n+(nav.visible(c,p)?0:1),0);
      const canShoot=contacts.some(c=>nav.visible(p,c)&&distance(p,c)<180);
      return distance(p,safe)*.55+distance(p,unit)*.18-cover*coordination*65+(fighting&&!canShoot?95:0);
    }
  }
  function safeTransit(from:Point,to:Point,contacts:Contact[],profile:TacticalProfile):Point {
    if(profile.calling<50||!contacts.length||distance(from,to)<100)return to;
    const d=distance(from,to),dx=(to.x-from.x)/d,dy=(to.y-from.y)/d;
    const ahead=contacts.filter(c=>{const along=(c.x-from.x)*dx+(c.y-from.y)*dy;return along>20&&along<Math.min(d,300)&&Math.abs((c.x-from.x)*dy-(c.y-from.y)*dx)<130;})[0];
    if(!ahead)return to;
    const candidates=[-1,1].map(side=>nav.nearest({x:from.x+dx*130-dy*side*180,y:from.y+dy*130+dx*side*180}));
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
        s.disruptionUntil=now+8;s.nextCall=now;s.reason='Backup caller takes command';
      }
      // Only direct line-of-sight sightings enter shared intelligence. Old positions expire.
      for(const enemy of agents.filter(a=>a.teamId!==team.id&&a.status==='active')){
        if(members.some(u=>distance(u,enemy)<(u.role==='Recon'?260:205)&&nav.visible(u,enemy))){
          const old=s.contacts.get(enemy.id);
          s.contacts.set(enemy.id,{id:enemy.id,teamId:enemy.teamId,x:enemy.x,y:enemy.y,hp:enemy.hp,shield:enemy.shield,seenAt:now,sharedAt:old?.sharedAt??now+.5+(1-s.profile.coordination)*2,underFire:now-enemy.lastHit<3});
        }
      }
      for(const [id,c] of s.contacts){const enemy=agents.find(a=>a.id===id);if(now-c.seenAt>7+s.profile.calling*.1||(enemy&&enemy.status!=='active'&&members.some(u=>distance(u,enemy)<205&&nav.visible(u,enemy))))s.contacts.delete(id);}
      if(now<s.nextCall)continue;
      const profile={...s.profile,coordination:s.profile.coordination*(now<s.disruptionUntil?.72:1)};
      s.nextCall=now+profile.decisionInterval;
      const here=centroid(members),contacts=[...s.contacts.values()].filter(c=>c.sharedAt<=now);
      // Public opening caches/objective sites are known; pickups and drops need observation.
      for(const [id,item] of s.loot)if(members.some(u=>distance(u,item)<105&&nav.visible(u,item))){
        const live=items.find(i=>i.id===id);
        if(!live||live.state!=='ground'||distance(live,item)>24)s.loot.delete(id);
      }
      for(const item of items)if(item.state==='ground'&&members.some(u=>distance(u,item)<105&&nav.visible(u,item)))s.loot.set(item.id,structuredClone(item));
      for(const [i,p] of arena.caches.entries())if(distance(here,p)<65)s.visited.add(String(i));
      const nearby=contacts.filter(c=>now-c.seenAt<4&&members.some(u=>distance(u,c)<245));
      const ready=members.filter(u=>distance(u,here)<190),noise=(hash(`${input.seed}:${team.id}:${Math.floor(now/5)}`)%2001)/1000-1;
      const assessment=fightAssessment(profile,ready,nearby,noise);
      const focus=[...nearby].sort((a,b)=>(a.hp+a.shield)*.8+distance(here,a)*.25-(b.hp+b.shield)*.8-distance(here,b)*.25)[0];
      const down=agents.filter(a=>a.teamId===team.id&&a.status==='downed').sort((a,b)=>distance(here,a)-distance(here,b))[0];
      const hasCargo=members.some(u=>u.objective||u.items.some(id=>items.find(i=>i.id===id)?.owner!==team.id));
      const averageHP=members.reduce((n,u)=>n+u.hp,0)/members.length;
      const exits=[...arena.exits].sort((a,b)=>exitCost(a)-exitCost(b));
      function exitCost(p:Point&{opens:number}){return distance(here,p)+Math.max(0,p.opens-now)*35+threat(p,contacts)*profile.calling*8;}
      const exit=exits[0],leaveBy=(input.duration??360)-distance(here,exit)/32-25;
      const bank=!br&&((hasCargo&&now>65+(1-profile.objectivePriority)*45)||now>leaveBy||averageHP<48||members.length===1&&now>65);
      let plan:Plan='Scout',reason='Search remaining sites together',goal:Point|undefined,itemId:string|undefined,reviveId:string|undefined;
      const emergency=!!zone&&shouldRotate(profile,members,zone,now);
      if(emergency){plan='Rotate';reason='Rotate to announced zone before the closing edge';goal=zoneGoal();}
      else if(nearby.length&&assessment.retreat){
        plan='Disengage';reason=hasCargo?'Protect the cargo; refuse a costly fight':'Outmatched or wounded; break contact and recover';
        const enemy=centroid(nearby),d=Math.max(1,distance(here,enemy));
        goal=nav.nearest({x:here.x+(here.x-enemy.x)/d*180,y:here.y+(here.y-enemy.y)/d*180});
      } else if(down&&(!nearby.length||assessment.ratio>1.05)){
        plan='Rescue';reason='Medic revives while the squad covers the approach';goal={x:down.x,y:down.y};reviveId=down.id;
      } else if(nearby.length){
        if(assessment.attack){plan=profile.style==='Controller'&&now-s.changedAt<5&&s.plan!=='Engage'?'Ambush':'Engage';reason=assessment.thirdParty?'Exploit the fight between rival squads':'Commit together and focus an exposed opponent';}
        else {plan=profile.style==='Controller'?'Ambush':'Hold';reason='Hold cover; wait for a favorable opening';}
        goal={x:focus.x,y:focus.y};
      } else if(distanceSpread()>110+(1-profile.coordination)*110&&!bank){
        plan='Regroup';reason='Close the gaps before taking another fight';goal=here;
      } else if(br){plan='Rotate';reason='Secure cover inside the announced zone';goal=zoneGoal();if(distance(here,goal)<45){plan='Hold';reason='Hold safe ground and watch the approaches';}}
      else {
        const available=[...s.loot.values()];
        const missingPermit=input.extractionRule==='scarce'&&members.some(u=>!u.pack);
        const score=(i:WorldItem)=>distance(here,i)+threat(i,contacts)*(180+profile.calling*4);
        const choose=(kind:WorldItem['kind'])=>available.filter(i=>i.kind===kind).sort((a,b)=>score(a)-score(b))[0];
        const permit=choose('pack'),objective=choose('objective');
        const gear=available.filter(i=>i.kind==='equipment'&&members.some(u=>!u.items.some(id=>{const own=items.find(g=>g.id===id);return own?.item?.category===i.item?.category&&(own.item.tier>= (i.item?.tier??0));}))).sort((a,b)=>score(a)-score(b))[0];
        if(bank&&(!missingPermit||!permit&&members.some(u=>u.pack))){plan='Extract';reason='Bank the squad’s cargo at the safest available exit';goal=exit;}
        else if(missingPermit&&permit&&(bank||now>70)){plan='Recover';reason='Secure extraction access before committing more loot';goal=permit;itemId=permit.id;}
        else if(gear&&now<26){plan='Loot';reason='Equip the squad before contesting objectives';goal=gear;itemId=gear.id;}
        else if(objective&&!members.every(u=>u.objective)){plan='Recover';reason='Recover a public objective with escorts';goal=objective;itemId=objective.id;}
        else if(gear){plan='Loot';reason='Recover useful equipment along a safer route';goal=gear;itemId=gear.id;}
        else if(!missingPermit&&now>90){plan='Extract';reason='Secure survival points and preserve equipment';goal=exit;}
      }
      if(!goal){
        const sites=arena.caches.map((p,i)=>({p,i})).filter(p=>!s.visited.has(String(p.i))).sort((a,b)=>distance(here,a.p)-distance(here,b.p));
        goal=sites[0]?.p??nav.nearest({x:arena.width/2+Math.cos(now/25+hash(team.id))*180,y:arena.height/2+Math.sin(now/25+hash(team.id))*180});
      }
      // Keep a retreat long enough to break line of sight instead of oscillating each call.
      if(!emergency&&s.plan==='Disengage'&&now-s.changedAt<7&&plan!=='Disengage'){plan=s.plan;goal=s.goal;reason=s.reason;itemId=undefined;reviveId=undefined;}
      const changed=plan!==s.plan||itemId!==s.itemId||reviveId!==s.reviveId;
      if(changed)s.changedAt=now;
      s.plan=plan;s.reason=now<s.disruptionUntil?`Backup caller: ${reason.toLowerCase()}`:reason;s.goal=nav.nearest(goal);s.itemId=itemId;s.reviveId=reviveId;s.focusId=focus?.id;
      if(changed||now<s.disruptionUntil&&now===s.disruptionUntil-8)report(frame(team.id,s));
      assign();

      function distanceSpread(){return Math.max(...members.map(u=>distance(u,here)));}
      function zoneGoal():Point {
        if(!zone)return here;
        const radius=Math.max(0,zone.nextRadius-75),desired=radius*(profile.style==='Aggressor'?.65:.3);
        const candidates=arena.caches.filter(p=>distance(p,zone.nextCenter)<radius);
        if(!candidates.length)return nav.nearest(zone.nextCenter);
        return candidates.map(p=>({p,cost:zoneCost(p)})).sort((a,b)=>a.cost-b.cost)[0].p;
        function zoneCost(p:Point){return distance(here,p)*.5+Math.abs(distance(p,zone!.nextCenter)-desired)*.65+threat(p,contacts)*300;}
      }
      function assign(){
        const combat=['Engage','Ambush','Hold'].includes(s.plan)&&!!focus;
        const runner=itemId?[...members].filter(u=>{const item=s.loot.get(itemId!);return item?.kind==='pack'?!u.pack:item?.kind==='objective'?!u.objective:true;}).sort((a,b)=>distance(a,s.goal)-a.movement*.3-distance(b,s.goal)+b.movement*.3)[0]:undefined;
        const medic=reviveId?[...members].sort((a,b)=>(a.role==='Bandage'?-1000:0)+distance(a,s.goal)-(b.role==='Bandage'?-1000:0)-distance(b,s.goal))[0]:undefined;
        const angle=Math.atan2(s.goal.y-here.y,s.goal.x-here.x),forward={x:Math.cos(angle),y:Math.sin(angle)};
        members.forEach((u,index)=>{
          let point={...s.goal},assignment='Escort',fight=s.plan==='Engage'||s.plan==='Rescue'&&u.id!==medic?.id;
          if(combat){
            const range=u.role==='Bandage'?145:u.role==='Assault'?95:120;
            const flank=u.role==='Assassin'&&profile.coordination>.5&&profile.flank>.4;
            const theta=Math.atan2(here.y-s.goal.y,here.x-s.goal.x)+(flank?(index%2?1:-1)*.85:(index-1)*.25);
            point={x:s.goal.x+Math.cos(theta)*range,y:s.goal.y+Math.sin(theta)*range};
            assignment=flank?'Flank':u.role==='Bandage'?'Support':'Crossfire';
            if(s.plan==='Ambush')fight=now-s.changedAt>=3||members.some(m=>now-m.lastHit<3);
            if(s.plan==='Hold')fight=assessment.ratio>.85||members.some(m=>now-m.lastHit<3);
            point=coverPoint(u,point,nearby,fight,profile.coordination);
          } else if(s.plan==='Disengage'){
            point=coverPoint(u,s.goal,contacts,false,profile.coordination);assignment=u.objective?'Carrier retreat':'Covering retreat';
          } else if(u.id===medic?.id){assignment='Revive';}
          else if(u.id===runner?.id){assignment=s.loot.get(itemId!)?.kind==='pack'?'Permit runner':'Objective runner';}
          else if(s.plan==='Extract'){assignment=u.objective?'Bank objective':'Extract';}
          else {
            const spread=22+(1-profile.coordination)*40;
            const side=(index-1)*spread,back=u.role==='Bandage'?45:u.role==='Recon'?-25:18;
            point={x:s.goal.x-forward.x*back-forward.y*side,y:s.goal.y-forward.y*back+forward.x*side};
            assignment=u.role==='Recon'?'Scout':u.role==='Bandage'?'Rear support':reviveId?'Cover revive':'Escort';
            if(s.plan==='Regroup')point={x:s.goal.x+(index-1)*20,y:s.goal.y};
            point=coverPoint(u,point,contacts,false,profile.coordination);
          }
          if(!combat&&s.plan!=='Disengage'&&s.plan!=='Regroup')point=safeTransit(u,point,contacts,profile);
          orders.set(u.id,{goal:nav.nearest(point),action:`${s.plan} · ${assignment.toLowerCase()}`,assignment,fight,
            focusId:profile.coordination>.45?focus?.id:undefined,reviveId:u.id===medic?.id?reviveId:undefined,itemId:u.id===runner?.id?itemId:undefined});
        });
      }
    }
  }
  return {update,orders,initialProfiles,frames:()=>[...squads].map(([id,s])=>frame(id,s)),
    contacts:(teamId:string)=>[...(squads.get(teamId)?.contacts.values()??[])]};
}
