/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerState, TeamState, ItemState, ClassType, PlayerHistory, PlayerContract } from "../types";

// Helper static data for Legendary Weapons
export const LEGENDARY_WEAPONS_TEMPLATES = [
  {
    id: "leg_excalibur",
    name: "Excalibur",
    tier: 5,
    category: "weapon" as const,
    modifier: 45, // Extreme offensive bias
    isLegendary: true,
    legendaryId: "excalibur",
    durability: 3, // uses per season match
    maxDurability: 3,
  },
  {
    id: "leg_demon_lance",
    name: "Demon Lance",
    tier: 5,
    category: "weapon" as const,
    modifier: 40, // Assassination and penetration multiplier
    isLegendary: true,
    legendaryId: "demon_lance",
    durability: 3,
    maxDurability: 3,
  },
  {
    id: "leg_mjolnir",
    name: "Mjolnir",
    tier: 5,
    category: "weapon" as const,
    modifier: 42, // AOE Shield breaker
    isLegendary: true,
    legendaryId: "mjolnir",
    durability: 3,
    maxDurability: 3,
  },
  {
    id: "leg_harpe",
    name: "Harpe",
    tier: 5,
    category: "weapon" as const,
    modifier: 38, // Stealth curved blade (Defense & Offense hybrid)
    isLegendary: true,
    legendaryId: "harpe",
    durability: 3,
    maxDurability: 3,
  },
  {
    id: "leg_storm_god",
    name: "Storm God",
    tier: 5,
    category: "weapon" as const,
    modifier: 48, // Unmatched speed and tracking
    isLegendary: true,
    legendaryId: "storm_god",
    durability: 3,
    maxDurability: 3,
  }
];

export class Player {
  private state: PlayerState;

  constructor(state: PlayerState) {
    this.state = state;
  }

  getRawState(): PlayerState {
    return this.state;
  }

  private getClassSkillMultiplier(): number {
    if (this.state.classSkills && this.state.classSkills[this.state.activeClass] !== undefined) {
      const skill = this.state.classSkills[this.state.activeClass]!; // 0 to 100
      // 50 is base (1.0x). 100 is 1.25x (+25% bonus), 0 is 0.75x (-25% penalty)
      return 0.75 + (skill / 200);
    }
    return 1.0;
  }

  // Getters for base stats
  get id(): string { return this.state.id; }
  get name(): string { return this.state.name; }
  get age(): number { return this.state.age; }
  get aim(): number { 
    let baseAim = Math.max(10, Math.min(150, Math.round(this.state.aim * this.getClassSkillMultiplier()))); 
    if (this.state.equippedWeapon1) {
      baseAim += this.state.equippedWeapon1.tier * 4;
    }
    if (this.state.equippedWeapon2) {
      baseAim += this.state.equippedWeapon2.tier * 4;
    }
    return baseAim;
  }
  get movement(): number { 
    let baseMovement = Math.max(10, Math.min(150, Math.round(this.state.movement * this.getClassSkillMultiplier()))); 
    if (this.state.equippedArmor) {
      baseMovement += this.state.equippedArmor.tier * 5;
    }
    return baseMovement;
  }
  get decisionMaking(): number { 
    let baseDM = Math.max(10, Math.min(150, Math.round(this.state.decision_making * this.getClassSkillMultiplier()))); 
    if (this.state.equippedBackpack) {
      baseDM += this.state.equippedBackpack.tier * 4;
    }
    return baseDM;
  }
  get teamwork(): number { 
    let baseTeam = Math.max(10, Math.min(150, Math.round(this.state.teamwork * this.getClassSkillMultiplier()))); 
    if (this.state.equippedBackpack) {
      baseTeam += this.state.equippedBackpack.tier * 4;
    }
    return baseTeam;
  }
  get aggression(): number { return this.state.aggression; }
  get activeClass(): ClassType { return this.state.activeClass; }
  get specializedClasses(): ClassType[] { return this.state.specializedClasses; }
  get contract(): PlayerContract { return this.state.contract; }
  get circuit(): "pro" | "junior" { return this.state.circuit; }
  get potential(): number { return this.state.potential; }
  get history() { return this.state.history; }
  get injuredDuration(): number { return this.state.injuredDuration || 0; }
  get preferredTactic(): string { return this.state.preferredTactic; }

  // Setters
  set activeClass(newClass: ClassType) {
    this.state.activeClass = newClass;
  }

  set injuredDuration(weeks: number) {
    this.state.injuredDuration = weeks;
  }

  // Raw helper to get serializable state
  getState(): PlayerState {
    return this.state;
  }

  // Progression of state (attributes evolve over off-seasons)
  evolve(seasonPerformance: number) {
    // Under 23: Fast growth
    // 24 - 28: Peak maturity, minor fluctuations
    // 29+: Gradual physical decline (aim/movement drop; maybe decision_making increases)
    const age = this.state.age;
    const factor = this.state.potential / 100;
    
    let aimDelta = 0;
    let mvmtDelta = 0;
    let decisionDelta = 0;
    let teamDelta = 0;

    if (age <= 22) {
      // High growth
      aimDelta = Math.round((Math.random() * 6 + 2) * factor * (seasonPerformance + 0.5));
      mvmtDelta = Math.round((Math.random() * 6 + 2) * factor * (seasonPerformance + 0.5));
      decisionDelta = Math.round((Math.random() * 5 + 3) * factor * (seasonPerformance + 0.5));
      teamDelta = Math.round((Math.random() * 5 + 3) * factor * (seasonPerformance + 0.5));
    } else if (age <= 27) {
      // Peak stats, minor growth/maintenance
      aimDelta = Math.round((Math.random() * 3 - 1) * (seasonPerformance + 0.2));
      mvmtDelta = Math.round((Math.random() * 3 - 1) * (seasonPerformance + 0.2));
      decisionDelta = Math.round((Math.random() * 4) * (seasonPerformance + 0.5));
      teamDelta = Math.round((Math.random() * 4) * (seasonPerformance + 0.5));
    } else {
      // Decay Physicals, Boost Mentals
      aimDelta = -Math.round((Math.random() * 5 - 1) * (1.2 - factor));
      mvmtDelta = -Math.round((Math.random() * 5 - 1) * (1.2 - factor));
      decisionDelta = Math.round((Math.random() * 3 + 1) * factor);
      teamDelta = Math.round((Math.random() * 3 + 1) * factor);
    }

    this.state.aim = Math.max(10, Math.min(100, this.state.aim + aimDelta));
    this.state.movement = Math.max(10, Math.min(100, this.state.movement + mvmtDelta));
    this.state.decision_making = Math.max(10, Math.min(100, this.state.decision_making + decisionDelta));
    this.state.teamwork = Math.max(10, Math.min(100, this.state.teamwork + teamDelta));
    this.state.age += 1;
    this.state.contract.duration = Math.max(0, this.state.contract.duration - 1);
  }

  addStats(kills: number, damage: number, deaths: number, extractions: number) {
    this.state.history.seasonal.kills += kills;
    this.state.history.seasonal.damage += damage;
    this.state.history.seasonal.deaths += deaths;
    this.state.history.seasonal.extractions += extractions;

    this.state.history.career.kills += kills;
    this.state.history.career.damage += damage;
    this.state.history.career.deaths += deaths;
    this.state.history.career.extractions += extractions;
  }

  resetSeasonalStats() {
    this.state.history.seasonal = { kills: 0, damage: 0, deaths: 0, extractions: 0 };
  }
}

export class Team {
  private state: TeamState;

  constructor(state: TeamState) {
    this.state = state;
  }

  get id(): string { return this.state.id; }
  get name(): string { return this.state.name; }
  get circuit(): "pro" | "junior" { return this.state.circuit; }
  get roster(): string[] { return this.state.roster; }
  get benched(): string[] { return this.state.benched; }
  get inventoryVault(): ItemState[] { return this.state.inventoryVault; }
  get finances() { return this.state.finances; }
  get seasonalPoints(): number { return this.state.seasonalPoints; }
  get prestige(): number { return this.state.prestige; }

  set seasonalPoints(pts: number) { this.state.seasonalPoints = pts; }
  set prestige(p: number) { this.state.prestige = Math.max(0, p); }

  getState(): TeamState {
    return this.state;
  }

  // Validation: unique classes rule
  validateRosterClasses(allPlayersById: { [id: string]: PlayerState }): { valid: boolean; reason?: string } {
    if (this.state.roster.length !== 3) {
      return { valid: false, reason: `Roster must contain exactly 3 players. Currently has ${this.state.roster.length}.` };
    }

    const classes = this.state.roster.map(pId => {
      const p = allPlayersById[pId];
      return p ? p.activeClass : null;
    });

    if (classes.some(c => c === null)) {
      return { valid: false, reason: "One or more players in roster could not be resolved." };
    }

    const uniqueClasses = new Set(classes);
    if (uniqueClasses.size !== 3) {
      return { valid: false, reason: `Classes must be completely unique. Found duplicate roles: ${classes.join(", ")}` };
    }

    return { valid: true };
  }

  // Find highest tier gear in vault
  getBestGearForCategory(category: "weapon" | "armor" | "backpack" | "consumable", maxTiersCount: number = 3): ItemState[] {
    const items = this.state.inventoryVault.filter(i => i.category === category);
    // Sort descending by tier
    items.sort((a, b) => b.tier - a.tier);
    return items.slice(0, maxTiersCount);
  }

  // Clean empty/dead legendary weapons
  cleanLegendaries() {
    this.state.inventoryVault = this.state.inventoryVault.filter(item => {
      if (item.isLegendary) {
        return (item.durability ?? 0) > 0;
      }
      return true;
    });
  }

  addFunds(amount: number) {
    this.state.finances.balance += amount;
  }

  deductFunds(amount: number): boolean {
    if (this.state.finances.balance >= amount) {
      this.state.finances.balance -= amount;
      return true;
    }
    return false;
  }
}
