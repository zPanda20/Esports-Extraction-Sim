import {newWorld,advanceWeek,advancePlayoffs,offseason,validateWorld} from '../src/v2/league';
import {reconstructMatch} from '../src/v2/replay';
import {ENGINE_VERSION,type World} from '../src/v2/model';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
const count=Number(process.argv[2]??3),resume=process.argv.includes('--resume');
const checkpoint=path.resolve(`work/season-check-v${ENGINE_VERSION.replaceAll('.','')}.checkpoint.gz`);
type Report={season:number;champion:string;archivedMatches:number;players:number;elapsedSeconds:number;jsonBytes:number};
let w:World=newWorld(512512),report:Report[]=[],priorElapsed=0;
if(resume&&fs.existsSync(checkpoint)){
  const stored=JSON.parse(gunzipSync(fs.readFileSync(checkpoint)).toString());
  assert.equal(stored.engineVersion,ENGINE_VERSION,'Checkpoint engine must match');
  w=stored.world;report=stored.report;priorElapsed=stored.elapsedSeconds;
  validateWorld(w);console.log(`Resuming season ${w.game.season}, split ${w.game.split}, week ${w.game.week}: ${w.archive.length} archived matches`);
}
const start=performance.now(),elapsed=()=>priorElapsed+(performance.now()-start)/1000;
function saveCheckpoint(){if(!resume)return;fs.mkdirSync(path.dirname(checkpoint),{recursive:true});fs.writeFileSync(checkpoint+'.tmp',gzipSync(JSON.stringify({engineVersion:ENGINE_VERSION,world:w,report,elapsedSeconds:elapsed()})));fs.renameSync(checkpoint+'.tmp',checkpoint);}
while(report.length<count){
  while(w.game.phase!=='off_season'){
    if(w.game.phase==='regular'){
      advanceWeek(w);saveCheckpoint();
      if(w.game.week%4===0)console.log(`Season ${w.game.season} · split ${w.game.split} · week ${w.game.week} · ${w.archive.length} archived matches`);
    }else{advancePlayoffs(w);saveCheckpoint();console.log(`Playoffs complete · ${w.archive.length} archived matches`);}
  }
  const champion=w.books.at(-1)!;assert.ok(champion.champion);const archiveCount=w.archive.length;
  const first=w.archive[0];assert.equal(reconstructMatch(first,false).checksum,first.checksum);
  offseason(w);validateWorld(w);assert.equal(w.archive.length,archiveCount);
  const totals=new Map<string,{kills:number;damage:number;deaths:number;extractions:number}>();
  for(const m of w.archive)for(const [id,s] of Object.entries(m.stats)){const t=totals.get(id)??{kills:0,damage:0,deaths:0,extractions:0};for(const k of ['kills','damage','deaths','extractions'] as const)t[k]+=s[k];totals.set(id,t);}
  for(const [id,t] of totals)assert.deepEqual(w.game.players[id].history.career,t);
  const result={season:champion.season,champion:champion.championName,archivedMatches:archiveCount,players:Object.keys(w.game.players).length,elapsedSeconds:Math.round(elapsed()),jsonBytes:Buffer.byteLength(JSON.stringify(w))};
  report.push(result);saveCheckpoint();console.log(JSON.stringify(result));
}
fs.writeFileSync('season-check-results.json',JSON.stringify(report,null,2));
