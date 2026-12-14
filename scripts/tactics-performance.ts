import {newWorld,setup} from '../src/v2/league';
import {simulate} from '../src/v2/match';
const w=newWorld(91713),input=setup(w,Object.values(w.game.proTeams).slice(0,20),'performance','Battle Royale');
const start=performance.now(),m=simulate(input,false);console.log(JSON.stringify({seconds:(performance.now()-start)/1000,duration:m.duration,kills:Object.values(m.stats).reduce((n,s)=>n+s.kills,0)}));
