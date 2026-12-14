import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,setup} from '../src/v2/league';
import {tacticalProfile,callingRating} from '../src/v2/leadership';
import {createTacticalDirector,fightAssessment,shouldRotate,canOpenFire,type Contact} from '../src/v2/tactics';
import fs from 'node:fs';
import {emptyStats,type Agent,type WorldItem} from '../src/v2/model';
import {type Arena} from '../src/v2/arenas';
import {simulate} from '../src/v2/match';
import {simulate as oldEngine} from '../src/v2/match-v210';
import {reconstructMatch} from '../src/v2/replay';

const world=newWorld(1222);
function scenario(wall=false){
  const input=setup(world,Object.values(world.game.proTeams).slice(0,2),'tactical-fixture');
  input.teams.forEach(t=>{t.iglId=t.roster[0];t.teamChemistry=95;for(const id of t.roster){Object.assign(input.players[id],{aim:75,decision_making:90,teamwork:95,leadershipStyle:'Adaptive'});}});
  const agents:Agent[]=input.teams.flatMap((t,i)=>t.roster.map((id,j)=>({id,teamId:t.id,name:input.players[id].name,role:j===2?'Bandage':j===1?'Assassin':'Assault',x:200+i*160,y:200+j*22,hp:100,shield:60,status:'active',aim:75,movement:70,decision:90,teamwork:95,aggression:.5,items:[],action:'',path:[],fireAt:0,abilityAt:25,lastHit:-100,bleedAt:40,reviveProgress:0,exfilProgress:0,attackers:{},stats:emptyStats()})));
  const arena:Arena={id:wall?'test-tactical-wall':'test-tactical-open',name:'Test',width:1000,height:700,accent:'#fff',ground:'#000',description:'Test',buildings:[],obstacles:wall?[{x:275,y:40,w:20,h:500,name:'Wall',kind:'wall'}]:[],exits:[{x:80,y:350,name:'Exit',opens:70}],sites:[{x:500,y:500,name:'Core'}],caches:[{x:480,y:480},{x:700,y:500}]};
  const items:WorldItem[]=[{id:'objective',kind:'objective',name:'Core',state:'ground',value:5,x:500,y:500}];
  return {input,agents,arena,items};
}
const report=()=>{};
test('calling quality scales decision pace and coordination; styles change fight commitments at equal strength',()=>{
  const {input,agents}=scenario(),team=input.teams[0],leader=input.players[team.iglId!];
  leader.leadershipStyle='Aggressor';const strong=tacticalProfile(team,input.players);
  leader.leadershipStyle='Protector';const protective=tacticalProfile(team,input.players);
  const contacts:Contact[]=agents.slice(3).map(u=>({...u,seenAt:0,sharedAt:0,underFire:false}));
  assert.equal(fightAssessment(strong,agents.slice(0,3),contacts).attack,true);
  assert.equal(fightAssessment(protective,agents.slice(0,3),contacts).attack,false);
  for(const id of team.roster)Object.assign(input.players[id],{decision_making:20,teamwork:20});team.teamChemistry=20;
  const weak=tacticalProfile(team,input.players);
  assert.ok(strong.calling>weak.calling+40);assert.ok(strong.coordination>weak.coordination+.4);assert.ok(strong.decisionInterval<weak.decisionInterval);
  assert.ok(fightAssessment(strong,agents.slice(0,1).map(a=>({...a,hp:25,shield:0})),contacts).retreat);
});
test('squad intelligence cannot see through walls and retains only a last-seen position',()=>{
  const hidden=scenario(true),director=createTacticalDirector(hidden.input,hidden.arena,hidden.agents,hidden.items,report,undefined,{survivalCaution:false});
  director.update(0);assert.equal(director.contacts(hidden.input.teams[0].id).length,0);
  const visible=scenario(),d=createTacticalDirector(visible.input,visible.arena,visible.agents,visible.items,report,undefined,{survivalCaution:false});
  d.update(0);const before=structuredClone(d.contacts(visible.input.teams[0].id));assert.equal(before.length,3);
  visible.agents.slice(3).forEach(u=>{u.x=900;});d.update(4);
  assert.deepEqual(d.contacts(visible.input.teams[0].id),before);
  d.update(30);assert.equal(d.contacts(visible.input.teams[0].id).length,0);
});
test('coordinated squads focus a reported target and replace an unavailable captain',()=>{
  const {input,agents,arena,items}=scenario();input.players[input.teams[0].iglId!].leadershipStyle='Aggressor';
  agents[3].hp=42;agents[3].shield=0;
  const d=createTacticalDirector(input,arena,agents,items,report,undefined,{survivalCaution:false});d.update(0);d.update(4);
  const friendly=agents.slice(0,3),orders=friendly.map(u=>d.orders.get(u.id)!);
  assert.ok(orders.every(o=>o.fight));assert.ok(orders.every(o=>o.focusId===agents[3].id));
  assert.ok(new Set(orders.map(o=>`${o.goal.x},${o.goal.y}`)).size>1,'Distinct firing positions');
  const captain=input.teams[0].iglId!;agents.find(u=>u.id===captain)!.status='downed';d.update(4.5);
  const frame=d.frames().find(f=>f.teamId===input.teams[0].id)!;
  assert.notEqual(frame.leaderId,captain);assert.match(frame.reason,/Backup caller/);
});
test('rescue assigns one medic and guards; objectives assign one runner',()=>{
  const {input,agents,arena,items}=scenario();agents.slice(3).forEach(a=>a.x=900);
  const d=createTacticalDirector(input,arena,agents,items,report,undefined,{survivalCaution:false});d.update(30);
  assert.equal(agents.slice(0,3).filter(u=>d.orders.get(u.id)?.itemId==='objective').length,1);
  agents[0].status='downed';d.update(35);
  const rescuers=agents.slice(1,3).filter(u=>d.orders.get(u.id)?.reviveId===agents[0].id);
  assert.equal(rescuers.length,1);assert.equal(rescuers[0].role,'Bandage');
  assert.equal(d.orders.get(agents[1].id)?.assignment,'Cover revive');
});
test('rotation timing accounts for travel and leader preference instead of waiting for zone damage',()=>{
  const {input,agents}=scenario(),team=input.teams[0],p=input.players[team.iglId!];
  const zone={center:{x:500,y:350},nextCenter:{x:700,y:350},finalCenter:{x:700,y:350},radius:900,nextRadius:250,closesAt:40,phase:1};
  p.leadershipStyle='Pathfinder';const early=tacticalProfile(team,input.players);
  p.leadershipStyle='Aggressor';const late=tacticalProfile(team,input.players);
  assert.equal(shouldRotate(early,agents.slice(0,3),zone,5),true);
  assert.equal(shouldRotate(late,agents.slice(0,3),zone,5),false);
});
test('automatic captain fallback survives transfers and leadership choices are reproducible',()=>{
  const {input}=scenario(),team=input.teams[0];team.iglId='departed-player';
  const p=tacticalProfile(team,input.players);
  assert.equal(callingRating(input.players[p.leaderId]),Math.max(...team.roster.map(id=>callingRating(input.players[id]))));
  assert.deepEqual(tacticalProfile(team,input.players),p);
});
test('weaker teamwork produces looser movement and less shared target discipline',()=>{
  const strong=scenario(),weak=scenario();
  for(const id of weak.input.teams[0].roster)Object.assign(weak.input.players[id],{decision_making:20,teamwork:20});
  weak.input.teams[0].teamChemistry=20;
  const a=createTacticalDirector(strong.input,strong.arena,strong.agents,strong.items,report,undefined,{survivalCaution:false});
  const b=createTacticalDirector(weak.input,weak.arena,weak.agents,weak.items,report,undefined,{survivalCaution:false});
  a.update(0);b.update(0);a.update(8);b.update(8);
  assert.ok(strong.agents.slice(0,3).every(u=>!!a.orders.get(u.id)?.focusId));
  assert.ok(weak.agents.slice(0,3).every(u=>!b.orders.get(u.id)?.focusId));
  strong.agents.slice(3).forEach(u=>u.x=900);weak.agents.slice(3).forEach(u=>u.x=900);
  a.update(35);b.update(35);
  const spread=(s:ReturnType<typeof scenario>,d:ReturnType<typeof createTacticalDirector>)=>{
    const goals=s.agents.slice(0,3).map(u=>d.orders.get(u.id)!.goal);
    return Math.max(...goals.flatMap(p=>goals.map(q=>Math.hypot(p.x-q.x,p.y-q.y))));
  };
  assert.ok(spread(weak,b)>spread(strong,a));
});
test('2.1.0 archives still reconstruct with their original engine; new records snapshot leadership',()=>{
  const input=setup(world,Object.values(world.game.proTeams).slice(0,6),'legacy-tactics-check');
  const old=oldEngine(input,false);assert.equal(old.engineVersion,'2.1.0');assert.equal(reconstructMatch(old,false).checksum,old.checksum);
  const current=simulate(input,true);assert.equal(current.engineVersion,'2.7.0');
  assert.equal(reconstructMatch(current,false).checksum,current.checksum);
  assert.equal(Object.keys(current.tactics!).length,6);assert.ok(current.frames.every(f=>f.squads?.length===6));
  const saved=JSON.stringify(current.tactics);input.players[input.teams[0].roster[0]].leadershipStyle='Aggressor';assert.equal(JSON.stringify(current.tactics),saved);
});

test('a controller moves to separate firing lanes, holds fire, then commits after assembly',()=>{
  const s=scenario();s.input.players[s.input.teams[0].iglId!].leadershipStyle='Controller';s.agents[5].status='dead';
  const d=createTacticalDirector(s.input,s.arena,s.agents,s.items,report,undefined,{survivalCaution:false});d.update(0);d.update(4);
  const friends=s.agents.slice(0,3),orders=friends.map(u=>d.orders.get(u.id)!);
  assert.equal(d.frames()[0].plan,'Set up');assert.ok(orders.every(o=>!o.fight));
  assert.equal(new Set(orders.map(o=>`${o.goal.x}:${o.goal.y}`)).size,3);
  friends.forEach(u=>{const goal=d.orders.get(u.id)!.goal;u.x=goal.x;u.y=goal.y;});
  d.update(9);assert.ok(['Engage','Push'].includes(d.frames()[0].plan));assert.ok(friends.every(u=>d.orders.get(u.id)!.fight));
});

test('opportunists keep their distance until observed enemy damage offers an opening',()=>{
  const s=scenario();s.input.players[s.input.teams[0].iglId!].leadershipStyle='Opportunist';
  const d=createTacticalDirector(s.input,s.arena,s.agents,s.items,report,undefined,{survivalCaution:false});d.update(0);d.update(4);
  assert.equal(d.frames()[0].plan,'Hold');
  for(const u of s.agents.slice(0,3)){const o=d.orders.get(u.id)!;assert.equal(o.fight,false);assert.ok(o.goal.x<u.x,'Pull away from a healthy enemy line');}
  s.agents[3].hp=30;s.agents[3].shield=0;d.update(8);
  assert.equal(d.frames()[0].plan,'Set up');assert.ok(s.agents.slice(0,3).every(u=>d.orders.get(u.id)?.focusId===s.agents[3].id));
});

test('pathfinders bypass an even fight; protectors screen cargo on the way to extraction',()=>{
  const s=scenario();s.input.players[s.input.teams[0].iglId!].leadershipStyle='Pathfinder';
  const d=createTacticalDirector(s.input,s.arena,s.agents,s.items,report,undefined,{survivalCaution:false});d.update(30);d.update(34);
  assert.equal(d.frames()[0].plan,'Recover');assert.ok(s.agents.slice(0,3).every(u=>!d.orders.get(u.id)!.fight));
  assert.ok(s.agents.slice(0,3).some(u=>d.orders.get(u.id)?.itemId==='objective'));
  const p=scenario();p.input.extractionRule='open';p.input.players[p.input.teams[0].iglId!].leadershipStyle='Protector';
  p.agents[0].objective='carried-core';p.agents[4].status=p.agents[5].status='dead';
  const pd=createTacticalDirector(p.input,p.arena,p.agents,p.items,report,undefined,{survivalCaution:false});pd.update(30);pd.update(34);
  assert.equal(pd.frames()[0].plan,'Extract');assert.equal(pd.orders.get(p.agents[0].id)?.assignment,'Bank objective');
  assert.ok(p.agents.slice(1,3).every(u=>pd.orders.get(u.id)?.assignment==='Screen carrier'));
  assert.ok(p.agents.slice(1,3).every(u=>Math.hypot(pd.orders.get(u.id)!.goal.x-p.agents[0].x,pd.orders.get(u.id)!.goal.y-p.agents[0].y)<100));
});

test('quality changes opening synchronization and support distance, without altering damage stats',()=>{
  const make=(quality:number)=>{const s=scenario();for(const id of s.input.teams[0].roster)Object.assign(s.input.players[id],{decision_making:quality,teamwork:quality,leadershipStyle:'Aggressor'});s.input.teams[0].teamChemistry=quality;const d=createTacticalDirector(s.input,s.arena,s.agents,s.items,report,undefined,{survivalCaution:false});d.update(0);d.update(8);return {s,d};};
  const strong=make(95),weak=make(20);
  assert.equal(strong.s.agents.slice(0,3).filter(u=>strong.d.orders.get(u.id)!.fight).length,3);
  assert.equal(weak.s.agents.slice(0,3).filter(u=>weak.d.orders.get(u.id)!.fight).length,1);
  assert.equal(strong.s.agents[0].aim,weak.s.agents[0].aim);
  for(const {s,d} of [strong,weak]){
    s.agents.slice(3).forEach(u=>u.x=950);s.agents[0].x=420;s.agents[0].y=420;s.agents[1].x=s.agents[2].x=300;s.agents[1].y=s.agents[2].y=300;
    s.items[0].x=800;s.items[0].y=600;d.update(35);
  }
  assert.equal(strong.d.orders.get(strong.s.agents[0].id)?.assignment,'Wait for support');
  assert.notEqual(weak.d.orders.get(weak.s.agents[0].id)?.assignment,'Wait for support');
});

test('fire execution obeys a held shot, with only incoming fire or point-blank defense overriding it',()=>{
  const {agents}=scenario(),u=agents[0],order={goal:{x:0,y:0},action:'Set up',assignment:'Flank',fight:false};
  assert.equal(canOpenFire(order,u,{x:u.x+65,y:u.y},10),false);
  assert.equal(canOpenFire(order,u,{x:u.x+30,y:u.y},10),true);
  u.lastHit=9;assert.equal(canOpenFire(order,u,{x:u.x+150,y:u.y},10),true);
});

test('the frozen 2.2 engine reconstructs a checksum captured before the behavior changes',()=>{
  const old=JSON.parse(fs.readFileSync('tests/replay-v220-fixture.json','utf8'));
  assert.equal(reconstructMatch(old,false).checksum,'f0288559');
});

test('style changes actual replay movement and fire timing; setup orders survive the match executor',()=>{
  const base=JSON.parse(fs.readFileSync('tactics-check-input.json','utf8'));
  const runs=['Controller','Aggressor'].map(style=>{
    const input=structuredClone(base);input.seed=3;
    for(const team of input.teams){team.iglId=team.roster[0];team.teamChemistry=95;for(const id of team.roster)Object.assign(input.players[id],{leadershipStyle:style,teamwork:95,decision_making:95});}
    return simulate(input,true);
  });
  const [patient,aggressive]=runs;
  const setupFrames=patient.frames.flatMap(f=>f.agents.filter(a=>a.action.startsWith('Set up')).map(a=>({time:f.time,...a})));
  assert.ok(setupFrames.length>10,'Actual replay contains silent positioning');
  assert.equal(aggressive.frames.flatMap(f=>f.agents).filter(a=>a.action.startsWith('Set up')).length,0);
  assert.notDeepEqual(patient.frames.map(f=>f.agents.map(a=>[a.x,a.y])),aggressive.frames.map(f=>f.agents.map(a=>[a.x,a.y])));
  assert.notDeepEqual(patient.events.filter(e=>e.type==='shot').map(e=>[e.actor,e.time]),aggressive.events.filter(e=>e.type==='shot').map(e=>[e.actor,e.time]));
  let silent=0;
  for(const shot of patient.events.filter(e=>e.type==='shot')){
    const f=patient.frames.find(f=>f.time===shot.time),u=f?.agents.find(a=>a.id===shot.actor),target=f?.agents.find(a=>a.id===shot.target);
    if(!u?.action.startsWith('Set up')||!target)continue;
    const hit=patient.events.some(e=>e.type==='damage'&&e.target===u.id&&e.time<=shot.time&&shot.time-e.time<3);
    assert.ok(hit||Math.hypot(target.x-u.x,target.y-u.y)<75,'No unprovoked long-range fire while setting up');
  }
  for(const f of setupFrames)if(!patient.events.some(e=>e.type==='shot'&&e.actor===f.id&&e.time===f.time))silent++;
  assert.ok(silent>10);
});
