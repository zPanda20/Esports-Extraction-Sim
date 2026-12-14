import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorld,advanceWeek} from '../src/v2/league';
import {packSave,unpackSave} from '../src/v2/storage';
import {simulate} from '../src/v2/match';
test('compressed saves preserve historical replays and accept uncompressed earlier saves',async()=>{
  const world=newWorld(731);advanceWeek(world);
  const packed=await packSave(world),restored=await unpackSave(packed);
  assert.deepEqual(restored,JSON.parse(JSON.stringify(world)));
  assert.equal(simulate(restored!.archive[0].inputSnapshot,false).checksum,world.archive[0].checksum);
  assert.deepEqual(await unpackSave(world),world);
  assert.equal(await unpackSave(undefined),undefined);
  assert.ok('encoding' in packed);
  assert.ok(packed.data.byteLength<JSON.stringify(world).length/3);
});
