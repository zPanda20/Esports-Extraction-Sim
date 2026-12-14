import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createExtractionSystem,extractionRegion,extractionRegionPolygon} from '../src/v2/extraction';
import {EXTRACTION_ARENAS,navigation,type Arena} from '../src/v2/arenas';
import {newWorld,setup,validateWorld} from '../src/v2/league';
import {emptyStats,type Agent,type ExtractionSite} from '../src/v2/model';
import {perceive,visionRange,hearingRange} from '../src/v2/perception';
import {createTacticalDirector} from '../src/v2/tactics';
import {reconstructMatch} from '../src/v2/replay';
import {simulate} from '../src/v2/match';
import {simulate as simulate250} from '../src/v2/match-v250';
import {simulate as simulate260} from '../src/v2/match-v260';
import {ENGINE_VERSION} from '../src/v2/model';

const world=newWorld(1203);
const input=setup(world,Object.values(world.game.proTeams).slice(0,3),'extraction-rules');
function actors():Agent[]{return input.teams.flatMap((t,i)=>t.roster.map((id,j)=>({id,teamId:t.id,name:id,role:'Assault',x:100+i*700,y:150+j*20,hp:100,shield:60,status:'active',aim:80,movement:80,decision:90,teamwork:90,aggression:.7,facing:Math.PI,items:[],path:[],action:'',fireAt:0,abilityAt:0,lastHit:-100,bleedAt:0,reviveProgress:0,exfilProgress:0,attackers:{},stats:emptyStats()})));}
test('stationary players are silent; footsteps and gunshots have distinct ranges through cover',()=>{
  const observer=actors()[0],target={...actors()[3],x:observer.x+40,y:observer.y};
  const wall=()=>false;
  assert.equal(perceive(observer,target,wall,10),undefined);
  target.lastMovedAt=10;assert.equal(perceive(observer,target,wall,10),'heard');
  assert.equal(perceive(observer,target,wall,11),undefined,'Footsteps stop when movement stops');
  target.x=observer.x+hearingRange(observer)+1;assert.equal(perceive(observer,target,wall,10),undefined);
  target.lastShotAt=10;target.x=observer.x+visionRange(observer);assert.equal(perceive(observer,target,wall,10),'heard');
  target.x++;assert.equal(perceive(observer,target,wall,10),undefined);
  target.x--;assert.equal(perceive(observer,target,wall,11),undefined,'No ongoing tracking from an old shot');
});
test('each site admits only three; final site appears only after all main seats fill and ends on its third departure',()=>{
  const arena=EXTRACTION_ARENAS[0],e=createExtractionSystem(arena,42);
  assert.equal(e.complete('main-0',0),false);
  for(let site=0;site<3;site++){
    for(let seat=0;seat<3;seat++)assert.equal(e.complete(`main-${site}`,150),true);
    assert.equal(e.complete(`main-${site}`,150),false);
    assert.equal(e.sites.length,site<2?3:4);
  }
  const final=e.sites[3];assert.equal(final.opens,150);assert.ok(final.final);
  assert.ok(!navigation(arena).blocked(final,38));
  for(const main of arena.exits)assert.ok(navigation(arena).route(main,final).length);
  assert.equal(e.complete('final',149),false);
  e.complete('final',157);e.complete('final',157);assert.equal(e.ended,false);
  assert.equal(e.complete('final',157),true);assert.equal(e.ended,true);assert.equal(e.complete('final',157),false);
  assert.equal(e.sites.reduce((n,s)=>n+s.used,0),12);
});
test('emergency positions are reproducible, varied, central and reachable on every arena',()=>{
  for(const arena of EXTRACTION_ARENAS){
    const positions=new Set<string>();
    for(let seed=0;seed<6;seed++){
      const e=createExtractionSystem(arena,seed),other=createExtractionSystem(arena,seed);
      for(const system of [e,other])for(let i=0;i<9;i++)system.complete(`main-${Math.floor(i/3)}`,150);
      const final=e.sites[3];assert.deepEqual(final,other.sites[3]);positions.add(`${final.x}:${final.y}`);
      assert.ok(final.x>arena.width*.3&&final.x<arena.width*.7&&final.y>arena.height*.3&&final.y<arena.height*.7);
      assert.ok(!navigation(arena).blocked(final,38));
    }
    assert.ok(positions.size>1);
  }
});
test('regional extraction alarms prompt interception without revealing enemies outside senses; closed sites trigger rerouting',()=>{
  const data=structuredClone(input);
  for(const t of data.teams){t.iglId=t.roster[0];for(const id of t.roster)data.players[id].leadershipStyle='Aggressor';}
  const arena:Arena={id:'alarm-fixture',name:'Alarm',width:2400,height:1200,accent:'#fff',ground:'#000',description:'Fixture',buildings:[],obstacles:[],sites:[],caches:[],exits:[{x:50,y:600,name:'West',opens:0},{x:2350,y:600,name:'East',opens:0},{x:1200,y:1150,name:'South',opens:0}]};
  const units=actors();units.slice(3,6).forEach(u=>{u.x=200;u.y=800;});units.slice(6).forEach(u=>{u.x=2200;u.y=150;});
  const exits=createExtractionSystem(arena,4),d=createTacticalDirector(data,arena,units,[],()=>{},exits.sites);
  d.update(0);d.hearExtraction(exits.sites[0],units[3],1);d.update(4);
  assert.equal(d.frames()[0].plan,'Contest extraction');assert.equal(d.contacts(data.teams[0].id).length,0);
  assert.notEqual(d.frames()[2].plan,'Contest extraction','Other thirds do not hear this alarm');
  for(let i=0;i<3;i++)exits.complete('main-0',5);
  d.sitesChanged();d.update(5);assert.notEqual(d.frames()[0].plan,'Contest extraction');
  assert.notDeepEqual(d.frames()[0].goal,{x:50,y:600});
  assert.equal(extractionRegion(arena,units[0]),0);assert.equal(extractionRegion(arena,units[6]),1);
  assert.ok(extractionRegionPolygon(arena,0).length>=3);
});
test('old league rules migrate for future matches while archived 2.4 replays stay exact',()=>{
  const fixture=JSON.parse(fs.readFileSync('tests/replay-v240-fixture.json','utf8'));
  assert.equal(reconstructMatch(fixture,false).checksum,fixture.checksum);
  const saved=structuredClone(world);saved.rule='scarce';validateWorld(saved);assert.equal(saved.rule,'limited');
  assert.equal(setup(saved,input.teams,'next').extractionRule,'limited');
  const match=simulate({...input,seed:42},true);
  assert.equal(match.engineVersion,ENGINE_VERSION);assert.equal(match.extractionRule,'limited');
  assert.ok(match.frames.every(f=>f.exits?.every(e=>e.used<=3)));
  assert.ok(Object.values(match.stats).reduce((n,s)=>n+s.extractions,0)<=12);
  assert.equal(match.items.some(i=>i.kind==='pack'),false);
  assert.ok(match.frames.at(-1)!.items.every(i=>['lost','secured'].includes(i.state)||i.state==='consumed'&&match.items.find(x=>x.id===i.id)?.kind==='supply'));
});
// The preserved 2.5.0 fixture keeps its frozen engine; 2.6.0 exercises the same lifecycle with its own seed.
for(const [label,engine,seed] of [['2.5.0 fixture',simulate250,undefined],['2.6.0 engine',simulate260,7],['current engine',simulate,8]] as const)
test(`a complete match ends on the twelfth departure and loses every stranded carrier and item immediately (${label})`,()=>{
  const data=JSON.parse(fs.readFileSync('tests/final-extraction-fixture.json','utf8'));if(seed!==undefined)data.seed=seed;
  const simulate=engine;
  const match=simulate(data,true),fast=simulate(data,false);
  assert.equal(match.checksum,fast.checksum);
  const departures=match.events.filter(e=>e.type==='extracted');assert.equal(departures.length,12);
  assert.equal(match.duration,departures.at(-1)!.time);assert.ok(match.duration<360);
  assert.ok(match.events.some(e=>e.text.startsWith('FINAL EXTRACTION OPEN')));
  const final=match.frames.at(-1)!;
  assert.equal(final.exits!.length,4);assert.ok(final.exits!.every(e=>e.used===3));
  assert.ok(final.agents.every(a=>a.status==='dead'||a.status==='extracted'));
  const stranded=match.events.filter(e=>e.type==='kill'&&e.text.includes('left behind'));
  assert.ok(stranded.length>0,'Exercise actual surviving players at final closure');
  for(const event of stranded){assert.equal(event.time,match.duration);assert.equal(match.stats[event.target!].extractions,0);}
  for(const item of match.items){
    if(item.kind==='supply'){assert.ok(['lost','consumed'].includes(item.state));continue;}
    assert.ok(['secured','lost'].includes(item.state));
    if(item.state==='secured')assert.equal(match.stats[item.carrier!].extractions,1);
  }
  assert.equal(match.events.some(e=>e.time>match.duration),false);
});
