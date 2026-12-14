import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {simulate} from '../src/v2/match';
import {reconstructMatch} from '../src/v2/replay';
import {ROYALE_ARENA,navigation} from '../src/v2/arenas';
import {zonePlan,zoneAtV27,teamZone,ringIndex} from '../src/v2/zone';
import {strongholds} from '../src/v2/tactics';
import {distance} from '../src/v2/map';
import type {MatchInput, MatchRecord} from '../src/v2/model';

const fixtures=JSON.parse(fs.readFileSync('tests/replay-v260-fixture.json','utf8')) as {engineVersion:string;inputSnapshot:MatchInput;checksum:string}[];
const royaleInput=fixtures.find(f=>f.inputSnapshot.mode==='Battle Royale')!.inputSnapshot;
const royales:MatchRecord[]=[11,22,33].map(seed=>simulate({...royaleInput,seed},true));

test('archived 2.6.0 extraction and royale matches reconstruct exactly with their frozen engine',()=>{
  assert.equal(fixtures.length,2);
  for(const f of fixtures){assert.equal(f.engineVersion,'2.6.0');assert.equal(reconstructMatch(f,false).checksum,f.checksum);}
});

test('rings are nested, seeded, escalate in damage and end with a final close',()=>{
  const a=zonePlan(ROYALE_ARENA,101),b=zonePlan(ROYALE_ARENA,202),nav=navigation(ROYALE_ARENA);
  assert.notDeepEqual(a.rings.map(r=>[r.x,r.y]),b.rings.map(r=>[r.x,r.y]));
  assert.deepEqual(zonePlan(ROYALE_ARENA,101),a);
  for(let i=1;i<a.rings.length;i++){
    const r=a.rings[i],p=a.rings[i-1];
    assert.ok(distance(r,p)+r.radius<=p.radius+1,`ring ${i} sits inside ring ${i-1}`);
    assert.ok(r.damage>=p.damage);assert.ok(r.closeStart>=p.closedAt&&r.closedAt>r.closeStart);
    if(r.radius>0)assert.equal(nav.blocked(r,5),false);
  }
  assert.equal(a.rings.at(-1)!.radius,0);assert.equal(a.beacons.length,8);
  assert.equal(ringIndex(a,0),1);assert.equal(zoneAtV27(a,a.end+5).radius,0);
});

test('squads only learn the next ring; the broadcast sees every ring',()=>{
  const plan=zonePlan(ROYALE_ARENA,7),full=zoneAtV27(plan,30),known=teamZone(full);
  assert.deepEqual(known.finalCenter,known.nextCenter);assert.notDeepEqual(full.finalCenter,full.nextCenter);
  for(const m of royales){
    assert.ok(m.frames.every(f=>f.zone?.rings?.length===plan.rings.length));
    // Beacon reads come only from Recon players.
    for(const c of m.events.filter(e=>e.type==='callout'&&e.text.startsWith('BEACON')))assert.equal(m.players[c.actor!].role,'Recon');
  }
});

test('every structure becomes a stronghold squads can claim',()=>{
  const spots=strongholds(ROYALE_ARENA),nav=navigation(ROYALE_ARENA);
  assert.ok(spots.length>=ROYALE_ARENA.buildings.length);
  assert.equal(new Set(spots.map(s=>s.id)).size,spots.length);
  for(const s of spots)assert.equal(nav.blocked(s,5),false);
  for(const m of royales)assert.ok(m.events.some(e=>e.type==='decision'&&/Claim position|Hold position|Hold edge/.test(e.text)),'zone and edge play appear in calls');
});

test('royales are decided by a fight, with ring calls and a champion moment',()=>{
  for(const m of royales){
    const kills=m.events.filter(e=>e.type==='kill');
    assert.ok(kills.at(-1)!.actor||m.frames.at(-1)!.agents.some(a=>a.status==='active'),'a squad is left standing');
    const zoneDeaths=kills.filter(k=>/safe zone/.test(k.text)).length;
    assert.ok(zoneDeaths<=kills.length*.25,`the ring is pressure, not the executioner (${zoneDeaths}/${kills.length})`);
    const calls=m.events.filter(e=>e.type==='callout').map(e=>e.text);
    assert.ok(calls.some(t=>t.startsWith('RING 1 closes')));assert.ok(calls.some(t=>t.startsWith('CHAMPIONS')));
    const pushes=m.events.filter(e=>e.type==='callout'&&e.text.startsWith('PUSH')).map(e=>e.time);
    for(let i=1;i<pushes.length;i++)assert.ok(pushes[i]-pushes[i-1]>=10,'push calls are throttled for the broadcast');
  }
});

test('a committed push downs a player in seconds, not tens of seconds',()=>{
  const times:number[]=[];
  for(const m of royales)for(const d of m.events.filter(e=>e.type==='down')){
    const f=[...m.frames].reverse().find(f=>f.time<=d.time)!;
    if(f.squads?.find(q=>q.teamId===m.players[d.actor!].teamId)?.plan!=='Push')continue;
    const hits=m.events.filter(e=>e.type==='damage'&&e.target===d.target&&e.time<=d.time).reverse();
    let start=d.time;for(const h of hits){if(start-h.time>6)break;start=h.time;}
    times.push(d.time-start);
  }
  times.sort((a,b)=>a-b);
  assert.ok(times.length>=5);const median=times[Math.floor(times.length/2)];
  assert.ok(median>=2&&median<=9,`median push time-to-down ${median}s`);
});

test('fighters move during gunfights instead of standing still',()=>{
  const m=royales[0];let fighting=0,moved=0;
  for(let i=1;i<m.frames.length;i++)for(const a of m.frames[i].agents){
    if(a.status!=='active'||!/Engage|Push|Hold|Ambush/.test(a.action))continue;
    const b=m.frames[i-4]?.agents.find(x=>x.id===a.id);if(!b||b.status!=='active')continue;
    fighting++;if(Math.hypot(a.x-b.x,a.y-b.y)>3)moved++;
  }
  assert.ok(fighting>50);assert.ok(moved/fighting>.5,`players reposition in fights (${moved}/${fighting})`);
});
