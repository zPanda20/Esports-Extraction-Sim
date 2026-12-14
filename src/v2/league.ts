import { createInitialState } from '../engine/initData';
import { ClassType, type PlayerState, type TeamState } from '../types';
import { random, hash, type World, type MatchInput, type MatchRecord } from './model';
import { simulate } from './match';
import {selectArena} from './arenas';
import {awarenessRating} from './perception';

const zero=()=>({kills:0,damage:0,deaths:0,extractions:0});
export const weeksInSplit=(split:number)=>[12,10,6][split-1];
export function newWorld(seed=Date.now()>>>0):World {
  const game=createInitialState();
  for(const p of Object.values(game.players)){p.awareness=awarenessRating(p);p.history={seasonal:zero(),career:zero()};p.trophies=[];p.seasonHistory=[];p.nemesisStats={};p.unlockedMilestones=[];}
  for(const t of Object.values({...game.proTeams,...game.juniorTeams})){
    t.finances=structuredClone(t.finances);t.prestigeContributions=[];
    const roles=shuffle(Object.values(ClassType),random(hash(`${seed}:${t.id}:roles`)));
    t.roster.forEach((id,i)=>{game.players[id].activeClass=roles[i];game.players[id].specializedClasses=[roles[(i+1)%6],roles[(i+2)%6]];});
  }
  game.logs=[];game.historicalSplits=[];
  return {schema:2,seed,game,rule:'limited',archive:[],books:[],applied:{},news:[{season:1,text:'A new sporting era begins. Every record starts on the field.'}],latestIds:[],revision:0};
}
export function teamsOf(w:World){return {...w.game.proTeams,...w.game.juniorTeams};}
export function setup(w:World,teams:TeamState[],id:string,mode:MatchInput['mode']='Extraction',competition:MatchInput['competition']='regular'):MatchInput {
  const players:Record<string,PlayerState>={};
  for(const team of teams)for(const pId of team.roster){const p=w.game.players[pId];players[pId]={...structuredClone(p),history:{seasonal:zero(),career:zero()},seasonHistory:[],trophies:[],nemesisStats:{},unlockedMilestones:[]};}
  return {id,mapId:selectArena(hash(`${w.seed}:arena:${w.game.season}:${w.game.split}:${w.game.week}`),mode).id,seed:hash(`${w.seed}:${id}`),season:w.game.season,split:w.game.split,week:w.game.week,mode,competition,extractionRule:'limited',teams:structuredClone(teams),players};
}
export function commitMatch(w:World,m:MatchRecord):boolean {
  if(w.applied[m.id]||m.competition==='exhibition')return false;
  const teams=teamsOf(w);
  for(const [id,stats] of Object.entries(m.stats)){
    const p=w.game.players[id];if(!p)throw Error(`Unregistered player ${id}`);
    for(const key of ['kills','damage','deaths','extractions'] as const){p.history.seasonal[key]+=stats[key];p.history.career[key]+=stats[key];}
    if(p.history.career.kills>=100&&!p.unlockedMilestones?.includes('century')){p.unlockedMilestones=[...(p.unlockedMilestones??[]),'century'];w.news.unshift({season:w.game.season,text:`${p.name} reached 100 career eliminations.`});}
  }
  for(const event of m.events.filter(e=>e.type==='kill'&&e.actor&&e.target)){
    const k=w.game.players[event.actor!],v=w.game.players[event.target!];if(!k||!v)continue;
    k.nemesisStats??={};v.nemesisStats??={};k.nemesisStats[v.id]??={killsOnThem:0,deathsToThem:0};v.nemesisStats[k.id]??={killsOnThem:0,deathsToThem:0};k.nemesisStats[v.id].killsOnThem++;v.nemesisStats[k.id].deathsToThem++;
  }
  for(const r of Object.values(m.result.teamResults)){
    const team=teams[r.teamId];if(!team)throw Error('Unknown team in result');
    if(m.competition==='regular')team.seasonalPoints+=r.pointsEarned;
    team.inventoryVault=m.equipmentAfter[team.id];
    // Bounded vault: unused surplus is sold at an explicit salvage rate.
    if(team.inventoryVault.length>45){const sorted=[...team.inventoryVault].sort((a,b)=>b.tier-a.tier);const surplus=sorted.splice(45);team.inventoryVault=sorted;team.finances.balance+=surplus.reduce((n,i)=>n+i.tier*300,0);}
    team.finances.balance+=r.pointsEarned*700;
    team.prestige=Math.max(0,Math.min(100,team.prestige+(r.placement===1?1:-.15)));
  }
  const {frames,events,equipmentAfter,items,...compact}=m;
  // Snapshotted inputs permit reproducible replays without storing every rendered frame.
  compact.result={...compact.result,events:[],teamResults:Object.fromEntries(Object.entries(compact.result.teamResults).map(([id,r])=>[id,{...r,gearLooted:[],gearLost:[]}]))};
  w.archive.push(compact);w.applied[m.id]=true;w.revision++;
  return true;
}
function shuffle<T>(list:T[],rng:()=>number){const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
export function advanceWeek(w:World,onProgress?:(message:string)=>void):MatchRecord[] {
  if(w.game.phase!=='regular')throw Error('Regular season is complete. Run the playoffs.');
  const {season,split,week}=w.game;const rng=random(hash(`${w.seed}:schedule:${season}:${split}:${week}`));
  const records:MatchRecord[]=[];
  for(const circuit of ['proTeams','juniorTeams'] as const){
    const list=shuffle(Object.values(w.game[circuit]),rng);
    for(let i=0;i<list.length;i+=6){const chunk=list.slice(i,i+6);const id=`s${season}-p${split}-w${week}-${circuit}-${i/6}`;const record=simulate(setup(w,chunk,id),false);commitMatch(w,record);records.push(record);onProgress?.(`Season ${season} · split ${split} · week ${week} · ${records.length}/27 matches`);}
  }
  for(const team of Object.values(teamsOf(w))){
    const salaries=[...team.roster,...team.benched].reduce((n,id)=>n+(w.game.players[id]?.contract.value??0),0)/28;
    const sponsors=team.finances.sponsors.reduce((n,s)=>n+s.payoutPerSplit/weeksInSplit(split),0);
    const kit=(team.finances.kitDeal?.payoutPerSeason??0)/28;
    team.finances.balance=Math.max(0,Math.round(team.finances.balance-salaries+sponsors+kit));
    const same=team.previousRoster?.join()===team.roster.join();team.teamChemistry=Math.max(35,Math.min(100,(team.teamChemistry??65)+(same?.3:-4)));team.previousRoster=[...team.roster];
  }
  const best=records.flatMap(m=>Object.values(m.result.teamResults)).sort((a,b)=>b.pointsEarned-a.pointsEarned)[0];
  w.news.unshift({season,text:`Week ${week}, split ${split}: ${best.teamName} led the field with ${best.pointsEarned} points.`});
  w.latestIds=records.map(m=>m.id);w.game.week++;if(w.game.week>weeksInSplit(split))w.game.phase='split_playoffs';
  w.news=w.news.slice(0,250);return records;
}
export function advancePlayoffs(w:World,onProgress?:(message:string)=>void):MatchRecord[] {
  if(w.game.phase!=='split_playoffs')throw Error('Playoffs are not scheduled yet.');
  const {season,split}=w.game;const ranked=Object.values(w.game.proTeams).sort((a,b)=>b.seasonalPoints-a.seasonalPoints||a.id.localeCompare(b.id));
  let finalists=ranked.slice(0,20);const records:MatchRecord[]=[];
  if(split===2){
    const top=ranked.slice(0,40);finalists=[];
    for(let group=0;group<2;group++){
      const teams=top.filter((_,i)=>i%2===group),scores:Record<string,number>={};
      for(let n=0;n<3;n++){const m=simulate(setup(w,teams,`s${season}-p${split}-semi${group}-${n}`,'Battle Royale','playoffs'),false);commitMatch(w,m);records.push(m);for(const r of Object.values(m.result.teamResults))scores[r.teamId]=(scores[r.teamId]??0)+r.pointsEarned;onProgress?.(`Split ${split} · semifinal ${group+1} · match ${n+1}/3`);}
      finalists.push(...teams.sort((a,b)=>scores[b.id]-scores[a.id]).slice(0,10));
    }
  }
  const scores:Record<string,number>={};let champion:TeamState|undefined;
  // A safety failure aborts the worker transaction rather than awarding a false champion.
  for(let n=0;n<100;n++){
    const eligible=new Set(Object.entries(scores).filter(([,v])=>v>=50).map(([id])=>id));
    const m=simulate(setup(w,finalists,`s${season}-p${split}-final-${n}`,'Battle Royale','playoffs'),false);commitMatch(w,m);records.push(m);
    for(const r of Object.values(m.result.teamResults))scores[r.teamId]=(scores[r.teamId]??0)+r.pointsEarned;
    onProgress?.(`Split ${split} finals · match ${n+1} · ${eligible.size} teams on match point`);
    if(eligible.has(m.winnerId)){champion=finalists.find(t=>t.id===m.winnerId);break;}
  }
  if(!champion)throw Error('Finals did not produce a valid match-point champion. No changes saved.');
  champion.finances.balance+=[500000,600000,1000000][split-1];champion.prestige=Math.min(100,champion.prestige+20);
  for(const id of champion.roster){const p=w.game.players[id];p.trophies??=[];p.trophies.push({id:`title-${season}-${split}-${id}`,title:split===3?`Season ${season} World Champion`:`Season ${season} Split ${split} Champion`,type:'split_win',season,split,teamName:champion.name});}
  w.game.historicalSplits??=[];w.game.historicalSplits.push({season,split,winnerName:champion.name,totalMatches:records.length,avgExtractionRate:0,placements:Object.fromEntries(finalists.sort((a,b)=>a.id===champion!.id?-1:b.id===champion!.id?1:scores[b.id]-scores[a.id]).map((t,i)=>[t.id,i+1])),topTeams:ranked.slice(0,3).map(t=>({teamName:t.name,points:t.seasonalPoints}))});
  w.news.unshift({season,text:`${champion.name} won ${split===3?'the world championship':`split ${split}`} under match-point rules.`});
  w.latestIds=records.map(m=>m.id);
  if(split<3){w.game.split=(split+1) as 2|3;w.game.week=1;w.game.phase='regular';}else{
    w.game.phase='off_season';const leader=Object.values(w.game.players).sort((a,b)=>b.history.seasonal.kills-a.history.seasonal.kills)[0];
    leader.trophies??=[];leader.trophies.push({id:`kills-${season}`,title:`Season ${season} Kill Leader`,type:'kill_leader',season,teamName:teamsOf(w)[leader.contract.parentTeamId]?.name??'Free agent'});
    w.books.push({season,champion:champion.id,championName:champion.name,standings:ranked.map(t=>({id:t.id,name:t.name,points:t.seasonalPoints})),killLeader:leader.id,killLeaderName:leader.name,matches:w.archive.filter(m=>m.season===season).length});
  }
  return records;
}
function rookie(w:World,team:TeamState,index:number,rng:()=>number):PlayerState {
  const id=`rookie-${w.game.season}-${team.id}-${index}`,roles=Object.values(ClassType),role=roles[Math.floor(rng()*6)];
  const first=['Aster','Kestrel','Echo','Sol','Nyx','Rook','Sable','Vale','Arc','Haze','Mica','Vesper'];
  return {id,name:`${first[Math.floor(rng()*first.length)]} ${w.game.season}.${Object.keys(w.game.players).length}`,age:17+Math.floor(rng()*3),aim:45+Math.floor(rng()*25),movement:45+Math.floor(rng()*25),decision_making:45+Math.floor(rng()*25),teamwork:45+Math.floor(rng()*25),awareness:45+Math.floor(rng()*25),aggression:.25+rng()*.6,activeClass:role,specializedClasses:roles.filter(r=>r!==role).slice(0,2),personality:['Calm','Calculated','Risky','Aggressive'][Math.floor(rng()*4)] as PlayerState['personality'],marketPersonality:'Standard',preferredTactic:'Balanced',potential:60+Math.floor(rng()*40),contract:{value:30000,duration:3,parentTeamId:team.id},circuit:team.circuit,history:{seasonal:zero(),career:zero()},trophies:[],seasonHistory:[]};
}
export function offseason(w:World){
  if(w.game.phase!=='off_season')throw Error('Finish the championship first.');
  const g=w.game,teams=teamsOf(w),rng=random(hash(`${w.seed}:offseason:${g.season}`));const summaries=[];
  const seasonMatches=w.archive.filter(m=>m.season===g.season);
  for(const p of Object.values(g.players)){
    if(p.isRetired)continue;
    // Preserve separate team stints within a season, including players traded midseason.
    const stints=new Map<string,{kills:number;damage:number;deaths:number;extractions:number}>();
    for(const m of seasonMatches){const s=m.stats[p.id],who=m.players[p.id];if(s&&who){const team=m.teams.find(t=>t.id===who.teamId)!;const n=stints.get(team.name)??zero();for(const k of ['kills','damage','deaths','extractions'] as const)n[k]+=s[k];stints.set(team.name,n);}}
    p.seasonHistory??=[];for(const [teamName,stats] of stints)p.seasonHistory.push({season:g.season,teamName,...stats});
    const appearances=seasonMatches.filter(m=>m.stats[p.id]).length;
    const performance=appearances?Math.min(1.5,(p.history.seasonal.kills+p.history.seasonal.extractions*.5)/appearances):0;
    const growth=p.age<23?(p.potential/100)*(1+performance)*2:p.age<28?.5:-1.5;
    p.aim=Math.max(20,Math.min(99,p.aim+Math.round(growth+rng()*2-1)));p.movement=Math.max(20,Math.min(99,p.movement+Math.round(growth+rng()*2-1)));p.decision_making=Math.min(99,p.decision_making+1+Math.round(performance));p.teamwork=Math.min(99,p.teamwork+1);p.awareness=Math.min(99,awarenessRating(p)+1);p.age++;p.contract.duration--;
    if(p.age>=35||(p.age>=29&&rng()<.18)){p.isRetired=true;p.retirementSeason=g.season;w.news.unshift({season:g.season,text:`${p.name} retired with ${p.history.career.kills} eliminations and ${p.trophies?.filter(t=>t.type==='split_win').length??0} titles.`});}
    p.history.seasonal=zero();
  }
  for(const team of Object.values(teams)){
    team.roster=team.roster.filter(id=>!g.players[id].isRetired);team.benched=team.benched.filter(id=>!g.players[id].isRetired);
    for(const id of [...team.roster,...team.benched]){const p=g.players[id];if(p.contract.duration<=0){if(team.finances.balance>p.contract.value*.2){team.finances.balance-=p.contract.value*.2;p.contract.duration=2;p.contract.value=Math.round(p.contract.value*1.06);}else{team.roster=team.roster.filter(x=>x!==id);team.benched=team.benched.filter(x=>x!==id);p.contract.parentTeamId='';summaries.push({playerName:p.name,fromTeamName:team.name,toTeamName:'Free agency',type:'traded' as const,fee:0});}}}
    while(team.roster.length<3){
      const free=Object.values(g.players).filter(p=>!p.isRetired&&!p.contract.parentTeamId).sort((a,b)=>(b.aim+b.movement+b.decision_making+b.teamwork)-(a.aim+a.movement+a.decision_making+a.teamwork)).find(p=>p.contract.value*.2<=team.finances.balance);
      if(free){const fee=free.contract.value*.2;team.finances.balance-=fee;free.contract.parentTeamId=team.id;free.contract.duration=2;free.circuit=team.circuit;team.roster.push(free.id);summaries.push({playerName:free.name,fromTeamName:'Free agency',toTeamName:team.name,type:'signed' as const,fee});}
      else {const p=rookie(w,team,team.roster.length,rng);g.players[p.id]=p;team.roster.push(p.id);summaries.push({playerName:p.name,fromTeamName:'Rookie class',toTeamName:team.name,type:'signed' as const,fee:0});}
    }
    // Enforce distinct roles using available specialization preferences.
    const used=new Set<ClassType>();for(const id of team.roster){const p=g.players[id];if(used.has(p.activeClass))p.activeClass=[...p.specializedClasses,...Object.values(ClassType)].find(r=>!used.has(r))!;used.add(p.activeClass);}
    team.seasonalPoints=0;
  }
  g.lastTransferSummary=summaries;g.season++;g.split=1;g.week=1;g.phase='regular';g.playoffResult=null;g.playedWeeksResults={};w.latestIds=[];w.revision++;
  w.news.unshift({season:g.season,text:`Season ${g.season} begins. ${summaries.length} roster moves; all previous results remain in the archive.`});w.news=w.news.slice(0,250);
}
export function validateWorld(w:World){
  if(w?.schema!==2||!w.game||!Array.isArray(w.archive)||!Array.isArray(w.books)||!w.applied||!w.news||!w.latestIds||!['open','scarce','limited'].includes(w.rule))throw Error('This file is not a version 2 league save.');
  w.rule='limited';
  const seen=new Set<string>();
  for(const t of Object.values(teamsOf(w))){if(t.roster.length!==3)throw Error(`${t.name} needs three active players.`);for(const id of [...t.roster,...t.benched]){const p=w.game.players[id];if(!p||p.isRetired||seen.has(id))throw Error(`Invalid or duplicated roster player: ${id}`);seen.add(id);}}
  const ids=new Set<string>();for(const m of w.archive){if(!m.id||ids.has(m.id)||!m.inputSnapshot||!m.stats||!m.result)throw Error('Invalid match archive.');ids.add(m.id);}
}
