import test from 'node:test';
import assert from 'node:assert/strict';
import palettes from '../assets/team-colors.json';
import {assignMatchColors,getTeamColors,contrast} from '../src/data/teamColors';
test('every professional palette has three distinct colors; academies inherit identities',()=>{
  assert.equal(Object.keys(palettes).length,100);
  for(const [name,p] of Object.entries(palettes)){assert.equal(new Set(p).size,3,name);p.forEach(c=>assert.match(c,/^#[0-9A-F]{6}$/));}
  assert.deepEqual(getTeamColors('Young Ninjas'),getTeamColors('Ninjas in Pyjamas'));
  assert.deepEqual(getTeamColors('MOUZ NXT'),getTeamColors('MOUZ'));
  assert.notDeepEqual(getTeamColors('Monte'),getTeamColors('MongolZ'));
});
test('clashing clubs switch to team alternatives and keep stable squad identifiers',()=>{
  const teams=[{id:'a',name:'FaZe Clan'},{id:'b',name:'Astralis'},{id:'c',name:'MOUZ'}];
  const result=assignMatchColors(teams);
  assert.ok(Object.values(result).some(c=>c.variant>0));
  assert.ok(new Set(Object.values(result).map(c=>c.color)).size>1);
  assert.deepEqual(result,assignMatchColors([...teams].reverse()));
  for(const t of teams)assert.ok(getTeamColors(t.name).includes(result[t.id].color));
});
test('large fields stay labeled even when three brand colors cannot uniquely identify everyone',()=>{
  const teams=Array.from({length:20},(_,i)=>({id:String(i),name:'Spirit'}));
  const colors=Object.values(assignMatchColors(teams));
  assert.equal(new Set(colors.map(c=>c.squadNumber)).size,20);
  assert.ok(colors.some(c=>c.similar));
  assert.ok(colors.every(c=>contrast(c.color,'#142129')>=3));
});
