import type {LeadershipStyle, PlayerState, TeamState} from '../types';
import {hash, type TacticalProfile} from './model';
import {clamp} from './map';

export const LEADERSHIP_STYLES: LeadershipStyle[] = ['Aggressor','Controller','Opportunist','Pathfinder','Protector','Adaptive'];
export const STYLE_DESCRIPTION: Record<LeadershipStyle,string> = {
  Aggressor:'Creates pressure, closes distance, and commits to winnable fights sooner.',
  Controller:'Takes cover, holds useful ground, and sets up crossfires before committing.',
  Opportunist:'Looks for isolated or wounded opponents and fights between rival squads.',
  Pathfinder:'Rotates early, scouts routes, and favors flanking approaches.',
  Protector:'Banks objectives, protects carriers, and disengages before losses compound.',
  Adaptive:'Balances fighting, positioning, and extraction as the situation changes.',
};
export function leaderStyle(player: PlayerState): LeadershipStyle {
  if(player.leadershipStyle && LEADERSHIP_STYLES.includes(player.leadershipStyle))return player.leadershipStyle;
  const choices: LeadershipStyle[] = player.preferredTactic==='Aggressive'?['Aggressor','Opportunist']:
    player.preferredTactic==='Defensive'?['Protector','Controller']:
    player.preferredTactic==='Tactical'?['Controller','Pathfinder','Adaptive']:
    player.personality==='Aggressive'?['Aggressor','Opportunist']:
    player.personality==='Risky'?['Opportunist','Pathfinder']:
    player.personality==='Calm'?['Protector','Adaptive']:['Controller','Pathfinder','Adaptive'];
  return choices[hash(player.id+':leadership')%choices.length];
}
export function callingRating(player: PlayerState): number {
  const experience=clamp((player.age-16)*5,0,100);
  return Math.round(clamp(player.decision_making*.6+player.teamwork*.3+experience*.1+(hash(player.id+':calling')%11)-5,10,99));
}
export function selectLeader(team: TeamState, players: Record<string,PlayerState>, available=team.roster): PlayerState {
  const candidates=available.map(id=>players[id]).filter(Boolean);
  const selected=candidates.find(p=>p.id===team.iglId);
  const best=selected??candidates.sort((a,b)=>callingRating(b)-callingRating(a)||a.id.localeCompare(b.id))[0];
  if(!best)throw Error(`${team.name} has no available caller`);
  return best;
}
export function tacticalProfile(team: TeamState, players: Record<string,PlayerState>, available=team.roster): TacticalProfile {
  const leader=selectLeader(team,players,available),style=leaderStyle(leader),calling=callingRating(leader);
  const members=available.map(id=>players[id]).filter(Boolean);
  const teamwork=members.reduce((n,p)=>n+p.teamwork,0)/members.length;
  const decisions=members.reduce((n,p)=>n+p.decision_making,0)/members.length;
  const coordination=clamp((teamwork*.4+decisions*.25+(team.teamChemistry??65)*.2+calling*.15)/100,.1,.98);
  const preferences: Record<LeadershipStyle,[number,number,number,number,number]>={
    Aggressor:[.85,.72,8,.45,.45], Controller:[.43,.32,22,.65,.55],
    Opportunist:[.65,.6,12,.5,.8], Pathfinder:[.45,.42,28,.6,.9],
    Protector:[.24,.2,24,.95,.2], Adaptive:[.55,.45,18,.7,.6],
  };
  const [aggression,risk,rotationLead,objectivePriority,flank]=preferences[style];
  return {leaderId:leader.id,leaderName:leader.name,style,calling,coordination,
    aggression:clamp(aggression*.8+leader.aggression*.2,.1,.95),risk,rotationLead,
    objectivePriority,flank,decisionInterval:Math.round((6-calling*.045)*2)/2};
}
