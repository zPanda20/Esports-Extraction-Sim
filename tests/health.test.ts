import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newWorld,setup} from '../src/v2/league';
import {simulate} from '../src/v2/match';
import {reconstructMatch} from '../src/v2/replay';
import {applyHeal,chooseHeal,healCapacity,kitSize,maxShieldForArmor,startingHeals} from '../src/v2/health';
import type {Agent,MatchRecord} from '../src/v2/model';

const world=newWorld(26060);
const matches:MatchRecord[]=[1,2,3,4].map(seed=>{
  const input=setup(world,Object.values(world.game.proTeams).slice(seed,seed+6),`health-${seed}`,'Extraction','exhibition');
  return simulate({...input,mapId:undefined,seed:seed*7919},true);
});

test('archived 2.5.0 matches reconstruct exactly with their frozen engine',()=>{
  const fixture=JSON.parse(fs.readFileSync('tests/replay-v250-fixture.json','utf8'));
  assert.equal(fixture.engineVersion,'2.5.0');
  assert.equal(reconstructMatch(fixture,false).checksum,fixture.checksum);
});

test('heal items follow Apex-style priorities and never exceed the armour maximum',()=>{
  const u={hp:100,shield:0,maxShield:70,heals:{cell:2,battery:1,syringe:1,medkit:1}} as Agent;
  assert.equal(chooseHeal(u),'battery');
  u.shield=40;assert.equal(chooseHeal(u),'cell');
  u.shield=60;assert.equal(applyHeal(u,'cell'),10);assert.equal(u.shield,70,'a cell stops at the maximum, not at 100 or a fixed 70');
  u.hp=30;assert.equal(chooseHeal(u),'medkit');
  u.hp=85;u.heals!.medkit=0;assert.equal(chooseHeal(u),undefined,'small health losses wait for a worthwhile heal');
  u.hp=70;assert.equal(chooseHeal(u),'syringe');assert.equal(applyHeal(u,'syringe'),25);assert.equal(u.hp,95);
  assert.equal(applyHeal(u,'medkit'),5);assert.equal(u.hp,100);
  assert.deepEqual([1,3,5].map(t=>maxShieldForArmor({tier:t} as any)),[60,80,100]);
  assert.deepEqual([1,3,5].map(t=>healCapacity({tier:t} as any)),[6,10,14]);
  for(const t of [1,2,3,4,5])assert.ok(kitSize(startingHeals({tier:t} as any))<=healCapacity({tier:t} as any));
  assert.ok(kitSize(startingHeals({tier:5} as any))>kitSize(startingHeals({tier:1} as any)),'better backpacks carry more');
});

test('shields and health never regenerate passively and never pass their maximum',()=>{
  let heals=0;
  for(const m of matches){
    const restoredAt=new Map<string,Set<number>>();
    const mark=(id:string|undefined,t:number)=>{if(!id)return;if(!restoredAt.has(id))restoredAt.set(id,new Set());restoredAt.get(id)!.add(t);};
    for(const e of m.events){
      if(e.type==='heal'||e.type==='revive')mark(e.target,e.time);
      if(e.type==='ability'&&/reinforced/.test(e.text))for(const id of Object.keys(m.players))if(m.players[id].teamId===e.teamId)mark(id,e.time);
    }
    heals+=m.events.filter(e=>e.type==='heal').length;
    for(let i=1;i<m.frames.length;i++){
      const before=m.frames[i-1],after=m.frames[i];
      for(const a of after.agents){
        const b=before.agents.find(x=>x.id===a.id)!;
        assert.ok(a.hp<=100&&a.shield<=(a.maxShield??60)+1e-9,`${a.id} stays within its maximum`);
        if(a.status!=='active'||b.status!=='active')continue;
        if(a.hp>b.hp+1e-9||a.shield>b.shield+1e-9)assert.ok(restoredAt.get(a.id)?.has(after.time),`${a.id} restored at ${after.time} without an item, medic or Sentinel`);
      }
    }
  }
  assert.ok(heals>0,'athletes actually use their healing items');
});

test('shield breaks are announced and leave the target on bare health',()=>{
  const cracks=matches.flatMap(m=>m.events.filter(e=>e.type==='crack').map(e=>({m,e})));
  assert.ok(cracks.length>0);
  for(const {m,e} of cracks){
    const frame=m.frames.find(f=>f.time===e.time)!;const target=frame.agents.find(a=>a.id===e.target)!;
    assert.ok(target.status!=='active'||target.shield<=0||target.healing!==undefined||m.events.some(x=>x.time===e.time&&(x.type==='heal'||x.type==='ability')),'crack leaves zero shield');
    assert.notEqual(m.players[e.actor!].teamId,m.players[e.target!].teamId);
  }
});

test('eliminated athletes leave their unused heals behind, and nobody holds more than their backpack allows',()=>{
  let boxes=0;
  for(const m of matches){
    for(const kill of m.events.filter(e=>e.type==='kill'&&e.target)){
      const before=[...m.frames].reverse().find(f=>f.time<kill.time)?.agents.find(a=>a.id===kill.target);
      const box=m.items.find(i=>i.id===`${m.id}:supply:${kill.target}`);
      if(before&&kitSize(before.heals)>0&&kill.time<m.duration){assert.ok(box,'a death box exists');boxes++;}
    }
    for(const f of m.frames)for(const a of f.agents)assert.ok(kitSize(a.heals)<=14);
    for(const item of m.items.filter(i=>i.kind==='supply'))assert.ok(['ground','consumed','lost'].includes(item.state));
  }
  assert.ok(boxes>0);
});
