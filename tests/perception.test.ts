import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newWorld,setup} from '../src/v2/league';
import {emptyStats,type Agent,type WorldItem} from '../src/v2/model';
import {navigation,replayArena,type Arena} from '../src/v2/arenas';
import {perceive,inView,updateLook,hearingRange,visionRange} from '../src/v2/perception';
import {createTacticalDirector,canOpenFire} from '../src/v2/tactics';
import {simulate} from '../src/v2/match';
import {reconstructMatch} from '../src/v2/replay';

const world=newWorld(909);
function scene(count=2,cover=false){
  const input=setup(world,Object.values(world.game.proTeams).slice(0,count),'senses');input.extractionRule='open';
  for(const t of input.teams){t.iglId=t.roster[0];t.teamChemistry=95;for(const id of t.roster)Object.assign(input.players[id],{decision_making:95,teamwork:95,leadershipStyle:'Controller'});}
  const agents:Agent[]=input.teams.flatMap((t,i)=>t.roster.map((id,j)=>({id,teamId:t.id,name:id,role:'Assault',x:i?350:200,y:280+j*15+(i===2?45:0),facing:i?Math.PI:0,heading:i?Math.PI:0,awareness:90,hp:100,shield:60,status:'active',aim:75,movement:70,decision:95,teamwork:95,aggression:.5,items:[],action:'',path:[],fireAt:0,abilityAt:25,lastHit:-100,bleedAt:50,reviveProgress:0,exfilProgress:0,attackers:{},stats:emptyStats()})));
  const arena:Arena={id:`senses-${cover}`,name:'Senses',width:1000,height:700,accent:'#fff',ground:'#000',description:'Fixture',buildings:[],obstacles:cover?[{x:150,y:350,w:100,h:15,name:'Screen',kind:'wall'}]:[],exits:[{x:80,y:350,name:'Exit',opens:70}],sites:[{x:700,y:500,name:'Core'}],caches:[{x:700,y:500}]};
  const items:WorldItem[]=[{id:'core',kind:'objective',name:'Core',state:'ground',value:5,x:700,y:500}];
  const director=createTacticalDirector(input,arena,agents,items,()=>{},undefined,{survivalCaution:false});
  return {input,agents,arena,items,director};
}
test('sight has a front cone and hard range; hearing is shorter, all-directional and ignores cover',()=>{
  const {agents}=scene(),u=agents[0],clear=()=>true,wall=()=>false;
  assert.equal(perceive(u,{x:u.x+150,y:u.y},clear),'seen');
  assert.equal(perceive(u,{x:u.x-150,y:u.y},clear),undefined);
  assert.equal(perceive(u,{x:u.x+150,y:u.y},wall),undefined);
  assert.equal(perceive(u,{x:u.x-40,y:u.y,lastMovedAt:0},wall),'heard');
  assert.equal(inView(u,{x:u.x-40,y:u.y},wall),false,'Hearing does not allow firing through walls');
  assert.equal(perceive(u,{x:u.x+visionRange(u)+1,y:u.y},clear),undefined);
  assert.ok(hearingRange(u)<visionRange(u)/3);
});
test('awareness makes actual scans more frequent and discovers a distant opponent behind the player',()=>{
  const {agents}=scene(),strong={...agents[0],awareness:100},weak={...agents[0],awareness:0};
  const target={x:strong.x-150,y:strong.y};let strongDetected=false,weakDetected=false;
  for(let now=0;now<=8;now+=.5){updateLook(strong,now);updateLook(weak,now);strongDetected||=!!perceive(strong,target,()=>true);weakDetected||=!!perceive(weak,target,()=>true);}
  assert.ok((strong.scanIndex??0)>(weak.scanIndex??0));assert.equal(strongDetected,true);assert.equal(weakDetected,false);
});
test('unobserved position, health and combat changes never update a squad contact',()=>{
  const s=scene();s.director.update(0);const before=structuredClone(s.director.contacts(s.input.teams[0].id));
  s.agents.slice(3).forEach(u=>{u.x=900;u.hp=1;u.lastShotAt=2;});s.director.update(3);
  assert.deepEqual(s.director.contacts(s.input.teams[0].id),before);
});
test('third-party squads wait outside an intact rival fight and commit after an observed down',()=>{
  const s=scene(3);s.director.update(0);s.director.update(4);
  assert.equal(s.director.frames()[0].plan,'Third-party watch');assert.ok(s.agents.slice(0,3).every(u=>!s.director.orders.get(u.id)!.fight));
  s.agents[3].status='downed';s.agents[3].hp=0;s.agents[3].shield=0;s.director.update(8);
  assert.ok(['Engage','Push'].includes(s.director.frames()[0].plan));assert.match(s.director.frames()[0].reason,/casualties/);
  assert.ok(s.agents.slice(0,3).every(u=>s.director.orders.get(u.id)!.fight));
  s.agents[0].lastShotAt=11.5;s.agents[0].lastShotTarget=s.agents[4].id;s.director.update(12);
  assert.ok(['Engage','Push'].includes(s.director.frames()[0].plan),'The third party follows through after joining');
});
test('aggressors prioritize a nearby fight; passive squads fight unobstructed close contacts',()=>{
  const s=scene();s.input.players[s.input.teams[0].iglId!].leadershipStyle='Aggressor';
  const d=createTacticalDirector(s.input,s.arena,s.agents,s.items,()=>{},undefined,{survivalCaution:false});d.update(0);d.update(4);
  assert.ok(['Engage','Push'].includes(d.frames()[0].plan));assert.ok(s.agents.slice(0,3).every(u=>d.orders.get(u.id)!.fight));
  const passive=scene();passive.input.players[passive.input.teams[0].iglId!].leadershipStyle='Protector';passive.agents.slice(3).forEach(u=>u.x=235);
  const p=createTacticalDirector(passive.input,passive.arena,passive.agents,passive.items,()=>{},undefined,{survivalCaution:false});p.update(0);p.update(4);
  assert.ok(['Engage','Push'].includes(p.frames()[0].plan));assert.equal(canOpenFire({goal:{x:0,y:0},action:'Hold',assignment:'Watch',fight:false},passive.agents[0],passive.agents[3],4),true);
});
test('a solo survivor hides from a squad, waits for pursuit to clear, heals, then revives',()=>{
  const s=scene(2,true),u=s.agents[0];s.agents[1].status=s.agents[2].status='downed';u.hp=20;u.heals={cell:1,battery:0,syringe:2,medkit:0};
  s.director.update(0);s.director.update(4);assert.equal(s.director.frames()[0].plan,'Hide');
  const goal=s.director.orders.get(u.id)!.goal;assert.ok(s.agents.slice(3).every(e=>!navigation(s.arena).visible(e,goal)));
  Object.assign(u,goal);s.director.update(8);assert.equal(s.director.frames()[0].plan,'Hide');
  s.director.update(12);assert.equal(s.director.frames()[0].plan,'Recover health');assert.equal(s.director.orders.get(u.id)!.recover,true);
  u.hp=50;s.director.update(16);assert.equal(s.director.frames()[0].plan,'Rescue');assert.ok(s.director.orders.get(u.id)?.reviveId);
  // Without healing items there is nothing to wait for: no passive regeneration in 2.6.0.
  const t=scene(2,true),v=t.agents[0];t.agents[1].status=t.agents[2].status='downed';v.hp=20;
  t.director.update(0);t.director.update(4);Object.assign(v,t.director.orders.get(v.id)!.goal);t.director.update(8);t.director.update(12);
  assert.notEqual(t.director.frames()[0].plan,'Recover health');
});
test('a solo takes a feasible duel or forced fight instead of hiding indefinitely',()=>{
  const duel=scene(2,true);duel.agents[1].status=duel.agents[2].status='dead';duel.agents[4].status=duel.agents[5].status='dead';duel.director.update(0);duel.director.update(4);
  assert.ok(['Engage','Push'].includes(duel.director.frames()[0].plan));assert.match(duel.director.frames()[0].reason,/duel/);
  const trapped=scene();trapped.agents[1].status=trapped.agents[2].status='dead';trapped.director.update(0);trapped.director.update(4);assert.ok(['Engage','Push'].includes(trapped.director.frames()[0].plan));assert.match(trapped.director.frames()[0].reason,/forced/);
  const final=scene(2,true);final.agents[1].status=final.agents[2].status='dead';const zone={center:{x:250,y:300},nextCenter:{x:250,y:300},finalCenter:{x:250,y:300},radius:140,nextRadius:70,closesAt:20,phase:6};final.director.update(0,zone);final.director.update(4,zone);assert.ok(['Engage','Push'].includes(final.director.frames()[0].plan));
});
test('new replays record facing and local knowledge, preserve old results, and never place rivals on top of one another',()=>{
  const fixture=JSON.parse(fs.readFileSync('tests/replay-v230-fixture.json','utf8'));assert.equal(reconstructMatch(fixture,false).checksum,fixture.checksum);
  const input=structuredClone(fixture.inputSnapshot);input.seed=17;
  for(const t of input.teams){t.iglId=t.roster[0];for(const id of t.roster)input.players[id].leadershipStyle='Aggressor';}
  const m=simulate(input,true);assert.equal(m.engineVersion,'2.7.0');assert.equal(simulate(input,false).checksum,m.checksum);
  const nav=navigation(replayArena(m));
  for(const f of m.frames){
    for(const u of f.agents){assert.ok(Number.isFinite(u.facing));for(const id of u.perceivedIds??[]){const e=f.agents.find(a=>a.id===id)!;assert.ok(Math.hypot(u.x-e.x,u.y-e.y)<=u.vision!+.01);}}
    const active=f.agents.filter(a=>a.status==='active');for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){const a=active[i],b=active[j];if(m.players[a.id].teamId!==m.players[b.id].teamId&&nav.visible(a,b))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>7,'Rivals retain physical separation');}
  }
});
