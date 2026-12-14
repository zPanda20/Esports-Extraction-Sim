import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,setup,commitMatch,advanceWeek,offseason,validateWorld} from '../src/v2/league';
import {simulate} from '../src/v2/match';
import {route,visible} from '../src/v2/map';
import {navigation,replayArena} from '../src/v2/arenas';
const w=newWorld(91234);
const input=setup(w,Object.values(w.game.proTeams).slice(0,6),'test-match','Extraction','regular');
test('render collection does not change outcomes; match inputs remain immutable',()=>{
  const before=JSON.stringify(input),a=simulate(input,true),b=simulate(input,false);
  assert.equal(a.checksum,b.checksum);assert.deepEqual(a.stats,b.stats);assert.equal(JSON.stringify(input),before);assert.ok(a.frames.length>20);assert.equal(b.frames.length,0);
});
test('damage, kills, extraction, objective points and terminal actors reconcile across seeds',()=>{
  for(let seed=1;seed<=12;seed++){
    const m=simulate({...input,seed,extractionRule:seed%2?'scarce':'open'},true);
    for(const t of m.teams){const ss=t.roster.map(id=>m.stats[id]),r=m.result.teamResults[t.id];for(const [key,field] of [['kills','kills'],['damage','damageDealt'],['deaths','deaths'],['extractions','extractedPlayers']] as const)assert.equal(ss.reduce((n,s)=>n+s[key],0),r[field]);assert.equal(r.pointsEarned,r.kills+3*r.extractedPlayers+5*ss.reduce((n,s)=>n+s.objectives,0));}
    const departed=new Set<string>();for(const e of m.events){if(e.actor&&departed.has(e.actor))assert.ok(['objective','extracted','kill'].includes(e.type),`Departed actor ${e.actor}: ${e.type}`);if(e.type==='extracted')departed.add(e.actor!);}
    if(m.extractionRule==='scarce')assert.ok(Object.values(m.stats).reduce((n,s)=>n+s.extractions,0)<=4);
    assert.equal(new Set(m.items.map(i=>i.id)).size,m.items.length);
    for(const [teamId,gear] of Object.entries(m.equipmentAfter)){assert.equal(new Set(gear.map(g=>g.id)).size,gear.length,teamId);}
    for(const f of m.frames)for(const a of f.agents)assert.ok(!navigation(replayArena(m)).blocked(a,0),`Agent in building at ${f.time}: ${a.id}`);
  }
});
test('physical cover blocks sight and routing navigates around it',()=>{
  const a={x:450,y:400},b={x:630,y:400};assert.equal(visible(a,b),false);const path=route(a,b);assert.ok(path.length>1);let previous=a;for(const next of path){assert.ok(visible(previous,next,4));previous=next;}assert.deepEqual(path.at(-1),b);
});
test('league commits are idempotent and historic roster snapshots survive edits',()=>{
  const world=structuredClone(w),m=simulate(input,false);assert.equal(commitMatch(world,m),true);const totals=JSON.stringify(world.game.players);assert.equal(commitMatch(world,m),false);assert.equal(JSON.stringify(world.game.players),totals);const first=m.teams[0].roster[0],name=m.players[first].name;world.game.players[first].name='Renamed';assert.equal(world.archive[0].players[first].name,name);assert.equal(simulate(world.archive[0].inputSnapshot,false).checksum,m.checksum);
});
test('a full weekly schedule gives every team exactly one match',()=>{
  const world=structuredClone(w);const matches=advanceWeek(world);assert.equal(matches.length,27);assert.equal(matches.flatMap(m=>m.teams).length,160);assert.equal(new Set(matches.flatMap(m=>m.teams.map(t=>t.id))).size,160);validateWorld(world);
});
test('offseason preserves archive and replaces retirees with valid rosters',()=>{
  const world=structuredClone(w);commitMatch(world,simulate(input,false));const archived=JSON.stringify(world.archive);world.game.phase='off_season';for(const p of Object.values(world.game.players))p.age=35;offseason(world);validateWorld(world);assert.equal(JSON.stringify(world.archive),archived);assert.equal(world.game.season,2);assert.ok(Object.values(world.game.players).some(p=>p.isRetired));
});

test('championship matches rank survival and preserve regular-season equipment',()=>{
  const data=setup(w,Object.values(w.game.proTeams).slice(0,20),'championship-test','Battle Royale','playoffs');
  const m=simulate(data,false),results=Object.values(m.result.teamResults);
  assert.equal(new Set(results.map(r=>r.placement)).size,20);
  assert.equal(results.find(r=>r.teamId===m.winnerId)!.placement,1);
  assert.equal(m.eliminatedAt[m.winnerId],Math.max(...Object.values(m.eliminatedAt)));
  assert.equal(results.reduce((n,r)=>n+r.extractedPlayers,0),0);
  for(const team of data.teams){assert.deepEqual(m.equipmentAfter[team.id],team.inventoryVault);assert.equal(m.result.teamResults[team.id].gearLost.length,0);}
});

test('every recovered item has a surviving carrier and a single final owner',()=>{
  const m=simulate({...input,extractionRule:'open'},false),all=Object.values(m.equipmentAfter).flat();
  assert.equal(new Set(all.map(i=>i.id)).size,all.length);
  for(const team of m.teams)for(const item of m.equipmentAfter[team.id]){
    const field=m.items.find(i=>i.id===item.id);
    if(field){assert.equal(field.state,'secured');assert.equal(m.players[field.carrier!].teamId,team.id);assert.equal(m.stats[field.carrier!].extractions,1);}
    else assert.ok(input.teams.find(t=>t.id===team.id)!.inventoryVault.some(i=>i.id===item.id));
  }
});

