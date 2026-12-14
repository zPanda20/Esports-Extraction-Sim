import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTRACTION_ARENAS,ROYALE_ARENA,navigation,zoneAt,selectArena} from '../src/v2/arenas';
import {newWorld,setup} from '../src/v2/league';
import {simulate} from '../src/v2/match';
import {simulate as legacy} from '../src/v2/match-v201';
test('all buildings have reachable interiors, blocking walls and usable exits',()=>{
  for(const map of [...EXTRACTION_ARENAS,ROYALE_ARENA]){const n=navigation(map);for(const b of map.buildings){
    const inside={x:b.x+b.w/2,y:b.y+b.h/2},outside={x:b.x+b.w/2,y:b.y-50};
    assert.ok(!n.blocked(inside));assert.ok(n.visible(outside,inside,5));
    assert.ok(!n.visible({x:b.x+20,y:b.y-40},{x:b.x+20,y:b.y+50}));
    for(const [from,to] of [[{x:80,y:80},inside],[inside,{x:map.width-80,y:map.height-80}]]){const path=n.route(from,to);assert.ok(path.length,map.name+' '+b.name);let prev=from;for(const next of path){assert.ok(n.visible(prev,next,5));prev=next;}assert.deepEqual(path.at(-1),to);}
  }}
});
test('royale zones are seeded, random, nested, publicly forecast and end on walkable ground',()=>{
  assert.equal(ROYALE_ARENA.width*ROYALE_ARENA.height/(1200*800),16);
  const a=zoneAt(ROYALE_ARENA,123,0),b=zoneAt(ROYALE_ARENA,456,0);
  assert.notDeepEqual(a.finalCenter,b.finalCenter);assert.ok(!navigation(ROYALE_ARENA).blocked(a.finalCenter));
  let prev=a;for(let time=1;time<=600;time++){const z=zoneAt(ROYALE_ARENA,123,time);assert.deepEqual(z.finalCenter,a.finalCenter);assert.ok(Math.hypot(z.center.x-prev.center.x,z.center.y-prev.center.y)+z.radius<=prev.radius+.00001);assert.ok(Math.hypot(z.nextCenter.x-z.center.x,z.nextCenter.y-z.center.y)+z.nextRadius<=z.radius+.00001);prev=z;}
  assert.equal(prev.radius,0);assert.deepEqual(prev.center,a.finalCenter);
});
test('split draws are shared within a week, rotate across weeks, and preserve historical inputs',()=>{
  const w=newWorld(911),teams=Object.values(w.game.proTeams).slice(0,6),maps=new Set<string>();
  for(let week=1;week<=12;week++){w.game.week=week;const a=setup(w,teams,'lobby-a'),b=setup(w,teams,'lobby-b');assert.equal(a.mapId,b.mapId);maps.add(a.mapId!);assert.equal(selectArena(a.seed,'Battle Royale',a.mapId).id,ROYALE_ARENA.id);}
  assert.equal(maps.size,3);
  const oldInput=setup(w,teams,'archived');delete oldInput.mapId;const old=legacy(oldInput,false);assert.equal(old.engineVersion,'2.0.1');assert.equal(legacy(old.inputSnapshot,false).checksum,old.checksum);
});
test('each extraction arena simulates and records its real geometry; royale forecasts appear in frames',()=>{
  const w=newWorld(922),teams=Object.values(w.game.proTeams).slice(0,6);
  for(const arena of EXTRACTION_ARENAS){const input={...setup(w,teams,arena.id),mapId:arena.id};const m=simulate(input,true);assert.equal(m.mapId,arena.id);assert.equal(simulate(m.inputSnapshot,false).checksum,m.checksum);const nav=navigation(arena);assert.ok(m.frames.some(f=>f.agents.some(u=>arena.buildings.some(b=>u.x>b.x+12&&u.x<b.x+b.w-12&&u.y>b.y+12&&u.y<b.y+b.h-12))));for(const f of m.frames)for(const u of f.agents)assert.ok(!nav.blocked(u,0),`${arena.id} ${f.time}`);}
  const m=simulate(setup(w,Object.values(w.game.proTeams).slice(0,20),'royale-map','Battle Royale'),true);
  assert.equal(m.mapId,ROYALE_ARENA.id);assert.ok(m.frames.every(f=>f.zone));assert.ok(m.events.some(e=>e.text.startsWith('Ring 1 revealed')));assert.ok(m.frames.every(f=>f.zone!.rings!.length===8),'the broadcast sees the full ring forecast');
});
