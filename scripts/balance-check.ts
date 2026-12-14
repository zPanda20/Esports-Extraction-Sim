import {newWorld,setup} from '../src/v2/league';
import {simulate} from '../src/v2/match';
const world=newWorld(91234),input=setup(world,Object.values(world.game.proTeams).slice(0,6),'balance','Extraction','exhibition');
for(const rule of ['limited'] as const){
  const rows=Array.from({length:20},(_,i)=>simulate({...input,seed:i+1,extractionRule:rule},false));
  console.log(JSON.stringify({rule,matches:rows.length,extractions:rows.reduce((n,m)=>n+Object.values(m.stats).reduce((n,s)=>n+s.extractions,0),0),kills:rows.reduce((n,m)=>n+Object.values(m.stats).reduce((n,s)=>n+s.kills,0),0),objectives:rows.reduce((n,m)=>n+Object.values(m.stats).reduce((n,s)=>n+s.objectives,0),0),averageSeconds:rows.reduce((n,m)=>n+m.duration,0)/rows.length}));
}
