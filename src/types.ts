/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Core Roles
export enum ClassType {
  ASSAULT = "Assault",
  RECON = "Recon",
  ASSASSIN = "Assassin",
  GLITCH = "Glitch",
  BANDAGE = "Bandage",
  SENTINEL = "Sentinel"
}

export function getClassAbbrev(role: ClassType | string): string {
  switch (role) {
    case ClassType.ASSAULT:
    case "assault":
      return "ASL";
    case ClassType.ASSASSIN:
    case "assassin":
      return "ASN";
    case ClassType.RECON:
    case "recon":
      return "RCN";
    case ClassType.GLITCH:
    case "glitch":
      return "GLT";
    case ClassType.BANDAGE:
    case "bandage":
      return "BDG";
    case ClassType.SENTINEL:
    case "sentinel":
      return "STL";
    default:
      return String(role).substring(0, 3).toUpperCase();
  }
}

export interface PlayerHistory {
  kills: number;
  damage: number;
  deaths: number;
  extractions: number;
}

export interface PlayerContract {
  value: number;
  duration: number; // in seasons
  parentTeamId: string;
}

export type CombatPersonality = "Aggressive" | "Calm" | "Risky" | "Calculated";
export type MarketPersonality = "Loyal" | "Mercenary" | "Ring Chaser" | "Standard";
export type PreferredTactic = "Aggressive" | "Defensive" | "Tactical" | "Balanced";

export type LeadershipStyle = 'Aggressor' | 'Controller' | 'Opportunist' | 'Pathfinder' | 'Protector' | 'Adaptive';

export interface PlayerState {
  leadershipStyle?: LeadershipStyle; // Omitted in older saves: derived from the athlete's identity and personality.
  id: string;
  name: string;
  age: number;
  aim: number; // 0 to 100
  movement: number; // 0 to 100
  decision_making: number; // 0 to 100
  awareness?: number; // 0 to 100; older athletes derive a stable value until saved.
  teamwork: number; // 0 to 100
  aggression: number; // 0.0 to 1.0
  activeClass: ClassType;
  specializedClasses: ClassType[]; // up to 2 other classes they are comfortable with
  personality: CombatPersonality;
  marketPersonality: MarketPersonality;
  preferredTactic: PreferredTactic;
  contract: PlayerContract;
  circuit: "pro" | "junior";
  potential: number; // 0 to 100
  history: {
    seasonal: PlayerHistory;
    career: PlayerHistory;
  };
  injuredDuration?: number; // weeks remaining injured
  isLegendaryCarrier?: boolean;
  classSkills?: { [key in ClassType]?: number }; // skill rating per class (0-100)
  isRetired?: boolean;
  retirementSeason?: number;
  equippedWeapon1Id?: string;
  equippedWeapon2Id?: string;
  equippedArmorId?: string;
  equippedBackpackId?: string;
  equippedWeapon1?: ItemState;
  equippedWeapon2?: ItemState;
  equippedArmor?: ItemState;
  equippedBackpack?: ItemState;
  trophies?: PlayerTrophy[];
  seasonHistory?: PlayerSeasonHistory[];
  unlockedMilestones?: string[];
  refusedExtension?: boolean;
  extensionOffered?: boolean;
  nemesisStats?: {
    [otherPlayerId: string]: {
      killsOnThem: number;
      deathsToThem: number;
    }
  };
}

export interface PlayerTrophy {
  id: string;
  title: string;
  type: "split_win" | "standings_win" | "kill_leader" | "custom";
  season: number;
  split?: number;
  teamName: string;
  details?: string;
}

export interface PlayerSeasonHistory {
  season: number;
  teamName: string;
  placement?: string | number;
  kills: number;
  damage: number;
  deaths: number;
  extractions: number;
}

export interface ItemState {
  id: string;
  name: string;
  tier: number; // 1 to 5
  category: "weapon" | "armor" | "backpack" | "consumable";
  modifier: number; // raw boost added to calculation rolls
  isLegendary?: boolean;
  legendaryId?: string;
  durability?: number; // remaining matches can be used
  maxDurability?: number;
  lootedThisSeason?: boolean;
}

export interface Sponsor {
  id: string;
  name: string;
  tier: number; // 1 (premium) to 3 (low)
  payoutPerSplit: number;
  bonusCondition: string;
  prestigeRequirement: number;
  weeksActive?: number;
  weeksConditionMet?: number;
  consecutiveMisses?: number;
  terminated?: boolean;
}

export interface KitDeal {
  id: string;
  brandName: string;
  payoutPerSeason: number;
  gearBonusMultiplier: number; // e.g., 1.05 boost to item modifiers
}

export interface TeamState {
  iglId?: string; // Active captain; an invalid/absent selection falls back to the strongest caller.
  id: string;
  name: string;
  circuit: "pro" | "junior";
  roster: string[]; // exactly 3 active player ids
  benched: string[]; // up to 3 benched player ids (for rotation/injuries)
  inventoryVault: ItemState[]; // gear accumulated
  finances: {
    balance: number;
    sponsors: Sponsor[];
    kitDeal: KitDeal | null;
  };
  seasonalPoints: number; // accumulated overall season points
  prestige: number; // score affecting sponsorship deals
  parentTeamId?: string; // custom pointer to parent pro team
  juniorTeamId?: string; // custom pointer to junior academy team
  abbreviation?: string; // team abbreviation
  country?: string; // country representing
  teamChemistry?: number; // 0 to 100, team chemistry metric
  previousRoster?: string[]; // to detect if roster has changed between splits/seasons
  logoUrl?: string; // URL placeholder for PNG/WEBP team logo
  prestigeContributions?: PrestigeContribution[];
}

export interface PrestigeContribution {
  id: string; // unique ID
  type: 'match' | 'standing_ranking' | 'playoff_berth' | 'playoff_performance' | 'season_championship';
  value: number; // raw value added or subtracted
  permanentValue?: number; // part of the value that remains forever!
  season: number;
  split: number;
  week?: number; // optional, for week-specific match results
  description: string;
}

export interface CircuitStandings {
  teamId: string;
  teamName: string;
  points: number;
  kills: number;
  deaths: number;
  extractions: number;
  balance: number;
}

// Log of match events
export interface MatchEvent {
  timeOffset: string; // "02:15"
  type: "loot" | "encounter" | "combat" | "third_party" | "extraction" | "death" | "downed" | "revive";
  message: string;
}

export interface TeamMatchResult {
  teamId: string;
  teamName: string;
  kills: number;
  damageDealt: number;
  deaths: number;
  extractedPlayers: number;
  pointsEarned: number;
  isExtracted: boolean;
  gearLooted: ItemState[];
  gearLost: ItemState[];
  placement?: number;
}

export interface MapModifier {
  name: string;
  type: "storm_surge" | "supply_drop" | "extraction_lockdown" | "solar_flare" | "toxic_gas" | "nominal";
  emoji: string;
  description: string;
  combatEffectDescription: string;
  extractionEffectDescription: string;
  accuracyPenalty?: number; // e.g. -15 flat accuracy penalty for aim checks
  exfilModifier?: number;   // e.g. -20 flat penalty for extraction exfil checks
  lootChanceMultiplier?: number; // e.g. 1.8 multiplier to loot drop tiers or quantity
}

export interface SimulatedMatchResult {
  matchId: string;
  mode: "Extraction" | "Battle Royale";
  teamsIncluded: string[]; // Team IDs
  events: MatchEvent[];
  teamResults: { [teamId: string]: TeamMatchResult };
  keyMoment?: string;
  legendaryWeaponId?: string;
  legendaryWeaponName?: string;
  legendaryExfilStatus?: "exfiled" | "failed";
  legendaryExfilTeamId?: string;
  legendaryExfilTeamName?: string;
  legendaryExfilPlayerName?: string;
  mapModifier?: MapModifier;
}

export interface ClassBalanceConfig {
  [ClassType.ASSAULT]: number; // multiplier
  [ClassType.RECON]: number;
  [ClassType.ASSASSIN]: number;
  [ClassType.GLITCH]: number;
  [ClassType.BANDAGE]: number;
  [ClassType.SENTINEL]: number;
}

export interface HistoricalSplitSummary {
  season: number;
  split: number;
  winnerName: string;
  totalMatches: number;
  avgExtractionRate: number; // e.g. 74.5
  topTeams?: { teamName: string; points: number }[];
  placements?: { [teamId: string]: number };
}

export interface TransferRecord {
  playerName: string;
  fromTeamName: string;
  toTeamName: string;
  type: "promoted" | "signed" | "traded" | "demoted" | "swap" | "buyout";
  fee: number;
  details?: string;
  kills?: number;
  damage?: number;
}

export interface TradeProposal {
  id: string;
  proposerTeamId: string;
  recipientTeamId: string;
  proposerPlayerIds: string[]; // players proposed by proposer
  recipientPlayerIds: string[]; // players proposed by recipient
  evaluation?: {
    isFair: boolean;
    score: number; // 0 to 100 fairness score
    aiVerdict: string; // descriptive evaluation
    proposerValue: number; // total relative value of incoming assets
    recipientValue: number; // total relative value of incoming assets
  };
  status: "pending" | "accepted" | "rejected" | "completed";
}

export interface GameState {
  season: number;
  week: number;
  split: 1 | 2 | 3; // Split 1, Split 2, and Split 3 (Regular season has weeks, then Split playoffs)
  phase: "regular" | "split_playoffs" | "off_season";
  proTeams: { [id: string]: TeamState };
  juniorTeams: { [id: string]: TeamState };
  players: { [id: string]: PlayerState };
  classBalance: ClassBalanceConfig;
  playedWeeksResults: { [weekId: string]: SimulatedMatchResult[] };
  playoffResult: SimulatedMatchResult[] | null;
  logs: string[]; // General system logs
  legendaryWeaponIds: string[]; // IDs in play
  placedLegendaryIdsThisSeason?: string[]; // IDs of legendary weapons already placed this season
  legendarySchedule?: { weaponId: string; split: number; week: number }[];
  legendaryAlerts?: {
    id: string;
    weaponName: string;
    weaponEmoji: string;
    split: number;
    week: number;
    season: number;
    status: "pending" | "exfiled" | "failed";
    carrierName?: string;
    teamName?: string;
    matchId?: string;
    weekId?: string;
  }[];
  selectedThemeIndex: number;
  historicalSplits?: HistoricalSplitSummary[];
  lastTransferSummary?: TransferRecord[];
  pendingTrades?: TradeProposal[];
}

