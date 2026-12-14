import type { GameState, ItemState, PlayerState, TeamState, SimulatedMatchResult } from '../types';

export const ENGINE_VERSION = '2.7.0';
export type ExtractionRule = 'open' | 'scarce' | 'limited';
export type Point = { x: number; y: number };
export type Status = 'active' | 'downed' | 'dead' | 'extracted';
export interface MatchInput {
  id: string; seed: number; season: number; split: number; week: number;
  mode: 'Extraction' | 'Battle Royale'; extractionRule: ExtractionRule;
  mapId?: string;
  teams: TeamState[]; players: Record<string, PlayerState>; duration?: number;
  competition?: 'regular' | 'playoffs' | 'exhibition';
}
export interface MatchEventV2 {
  id: string; time: number; type: 'shot'|'damage'|'crack'|'callout'|'down'|'kill'|'revive'|'heal'|'loot'|'objective'|'extraction_start'|'extraction_cancel'|'extracted'|'decision'|'ability'|'zone'|'end';
  actor?: string; target?: string; teamId?: string; position?: Point; itemId?: string; amount?: number; text: string;
}
export type HealKind = 'cell'|'battery'|'syringe'|'medkit';
export type HealKit = Record<HealKind, number>;
export interface AthleteStats { kills: number; damage: number; deaths: number; extractions: number; assists: number; revives: number; healing: number; objectives: number; }
export interface Agent extends Point {
  id: string; teamId: string; name: string; role: string; hp: number; shield: number; status: Status;
  aim: number; movement: number; decision: number; teamwork: number; aggression: number;
  awareness?:number; facing?:number; heading?:number; nextLookAt?:number; scanUntil?:number; scanIndex?:number;
  lastShotAt?:number; lastShotTarget?:string; maxShield?:number; heals?:HealKit; healCapacity?:number; healing?:{kind:HealKind;until:number}; crackedAt?:number; fallback?:{point:Point;until:number}; microGoal?:Point; microUntil?:number; moveAt?:number; beaconProgress?:number; lastMovedAt?:number; exfilSiteId?:string;
  items: string[]; objective?: string; pack?: string; action: string; destination?: Point; path: Point[];
  targetId?:string; reactAt?:number; fireAt: number; abilityAt: number; lastHit: number; bleedAt: number; reviveProgress: number; exfilProgress: number;
  downedBy?: string; attackers: Record<string, number>; stats: AthleteStats; eliminatedAt?: number;
}
export interface WorldItem extends Point {
  id: string; kind: 'equipment'|'objective'|'pack'|'supply'; name: string; supply?: HealKit; owner?: string; carrier?: string;
  state: 'ground'|'carried'|'secured'|'lost'|'consumed'; value: number; item?: ItemState;
}
export interface AgentFrame extends Point { id: string; hp: number; shield: number; status: Status; action: string; objective?: string; pack?: string; progress: number; destination?: Point; maxShield?:number; heals?:HealKit; healing?:HealKind; facing?:number; vision?:number; hearing?:number; perceivedIds?:string[]; }
export interface ZoneState {center:Point;nextCenter:Point;finalCenter:Point;radius:number;nextRadius:number;closesAt:number;phase:number;closing?:boolean;rings?:(Point&{radius:number})[];}
export interface SquadFrame {teamId:string;leaderId:string;style:string;plan:string;reason:string;goal:Point;focusId?:string;coordination:number;}
export interface TacticalProfile {leaderId:string;leaderName:string;style:import('../types').LeadershipStyle;calling:number;coordination:number;aggression:number;risk:number;rotationLead:number;objectivePriority:number;flank:number;decisionInterval:number;}
export interface ExtractionSite extends Point {id:string;name:string;opens:number;capacity:number;used:number;final:boolean;region:number;}
export interface ExtractionAlert extends Point {siteId:string;teamId:string;actorId:string;time:number;region:number;}
export interface Frame { exits?:ExtractionSite[]; extractionAlerts?:ExtractionAlert[]; squads?:SquadFrame[]; zone?:ZoneState; time: number; agents: AgentFrame[]; items: Pick<WorldItem,'id'|'x'|'y'|'state'|'carrier'>[]; ring: number; }
export interface MatchRecord {
  tactics?:Record<string,TacticalProfile>;
  mapId?:string;
  inputSnapshot: MatchInput;
  id: string; engineVersion: string; seed: number; season: number; split: number; week: number;
  competition: 'regular'|'playoffs'|'exhibition'; mode: MatchInput['mode']; extractionRule: ExtractionRule;
  duration: number; teams: Pick<TeamState,'id'|'name'|'abbreviation'|'roster'|'circuit'>[];
  players: Record<string, {id:string; name:string; teamId:string; role:string}>;
  stats: Record<string,AthleteStats>; events: MatchEventV2[]; items: WorldItem[]; frames: Frame[];
  result: SimulatedMatchResult; winnerId: string; checksum: string;
  equipmentAfter: Record<string,ItemState[]>; eliminatedAt: Record<string,number>;
}
export interface SeasonBook { season: number; champion: string; championName: string; standings: {id:string;name:string;points:number}[]; killLeader: string; killLeaderName: string; matches: number; }
export interface World {
  schema: 2; seed: number; game: GameState; rule: ExtractionRule;
  archive: Omit<MatchRecord,'frames'|'events'|'equipmentAfter'|'items'>[];
  books: SeasonBook[]; applied: Record<string,true>; news: {season:number;text:string}[];
  latestIds: string[]; revision: number;
}
export function random(seed: number) { let n=seed>>>0; return ()=>{ n+=0x6D2B79F5; let t=n; t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
export function hash(value: string) { let n=2166136261;for(let i=0;i<value.length;i++) n=Math.imul(n^value.charCodeAt(i),16777619);return n>>>0; }
export const emptyStats = (): AthleteStats => ({kills:0,damage:0,deaths:0,extractions:0,assists:0,revives:0,healing:0,objectives:0});

