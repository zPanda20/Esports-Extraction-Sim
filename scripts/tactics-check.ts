import {newWorld,setup} from '../src/v2/league';
import {simulate} from '../src/v2/match';
import fs from 'node:fs';
const world=newWorld(91713),base=fs.existsSync('tactics-check-input.json')?JSON.parse(fs.readFileSync('tactics-check-input.json','utf8')):setup(world,Object.values(world.game.proTeams).slice(0,6),'tactics-sample');
fs.writeFileSync('tactics-check-input.json',JSON.stringify(base,null,2));
const report:any[]=[];
for(const style of ['Aggressor','Controller','Opportunist','Pathfinder','Protector','Adaptive'] as const){
 const input=structuredClone(base);input.teams.forEach(t=>{t.iglId=t.roster[0];input.players[t.iglId].leadershipStyle=style;});
 const sample=[];
 for(let seed=1;seed<=6;seed++){
  const m=simulate({...input,seed},true),stats=Object.values(m.stats),plans:Record<string,number>={};
  for(const f of m.frames)for(const s of f.squads??[])plans[s.plan]=(plans[s.plan]??0)+1;
  sample.push({seed,kills:stats.reduce((n,s)=>n+s.kills,0),extractions:stats.reduce((n,s)=>n+s.extractions,0),objectives:stats.reduce((n,s)=>n+s.objectives,0),duration:m.duration,plans});
 }
 const row={style,kills:sample.reduce((n,s)=>n+s.kills,0),extractions:sample.reduce((n,s)=>n+s.extractions,0),objectives:sample.reduce((n,s)=>n+s.objectives,0),sample};report.push(row);console.log(JSON.stringify({...row,sample:undefined}));
}
for(const mode of ['Extraction','Battle Royale'] as const){const input=setup(world,Object.values(world.game.proTeams).slice(0,mode==='Battle Royale'?20:6),'timing-'+mode,mode);const start=performance.now();const m=simulate(input,true);console.log(JSON.stringify({mode,seconds:(performance.now()-start)/1000,duration:m.duration,kills:Object.values(m.stats).reduce((n,s)=>n+s.kills,0),extractions:Object.values(m.stats).reduce((n,s)=>n+s.extractions,0),zoneDeaths:m.events.filter(e=>e.type==='kill'&&!e.actor).length}));}
fs.writeFileSync('tactics-check-results.json',JSON.stringify(report,null,2));
