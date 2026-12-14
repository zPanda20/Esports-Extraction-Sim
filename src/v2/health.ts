import type {ItemState} from '../types';
import type {Agent, HealKind, HealKit} from './model';

// Engine 2.6.0 survivability. Shields and health are separate pools and do not
// regenerate on their own: only carried healing items, a medic or a Sentinel
// restore them. Every restoration respects the athlete's armour-based maximum.
export const MAX_HEALTH = 100;
export const HEALS: Record<HealKind, {label:string;seconds:number;restores:'shield'|'health';amount:number}> = {
  cell:{label:'shield cell',seconds:3,restores:'shield',amount:25},
  battery:{label:'shield battery',seconds:5,restores:'shield',amount:Infinity},
  syringe:{label:'syringe',seconds:5,restores:'health',amount:25},
  medkit:{label:'med kit',seconds:8,restores:'health',amount:Infinity},
};
export const HEAL_ORDER:HealKind[] = ['battery','cell','medkit','syringe'];
export const emptyKit = ():HealKit => ({cell:0,battery:0,syringe:0,medkit:0});
export const kitSize = (kit?:Partial<HealKit>) => (kit?.cell??0)+(kit?.battery??0)+(kit?.syringe??0)+(kit?.medkit??0);

export const maxShieldForArmor = (armor?:ItemState) => 50+Math.min(armor?.tier??1,5)*10;
export const healCapacity = (backpack?:ItemState) => 4+Math.min(backpack?.tier??1,5)*2;
export function startingHeals(backpack?:ItemState):HealKit {
  const t=Math.min(backpack?.tier??1,5);
  return {cell:2+(t>=2?1:0)+(t>=5?1:0),battery:t>=3?1:0,syringe:2+(t>=4?1:0),medkit:t>=4?1:0};
}

// Damage multipliers by weapon. Every current weapon is neutral; typed weapons
// (energy rifles strong against shields, ballistics strong against health)
// plug in here in the weapons patch without changing the damage pipeline.
export function weaponProfile(_weapon?:ItemState) { return {shield:1,health:1}; }

export const maxShield = (u:Pick<Agent,'maxShield'>) => u.maxShield ?? 60;
export const cracked = (u:Pick<Agent,'shield'|'maxShield'>) => u.shield<=0;

/** Best item to use now, or undefined when nothing useful is carried. Shields first, as in Halo and Apex. */
export function chooseHeal(u:Pick<Agent,'hp'|'shield'|'maxShield'|'heals'>):HealKind|undefined {
  const kit=u.heals; if(!kit)return undefined;
  const missingShield=maxShield(u)-u.shield, missingHealth=MAX_HEALTH-u.hp;
  if(missingShield>=maxShield(u)*.55&&kit.battery>0)return 'battery';
  if(missingShield>=20&&kit.cell>0)return 'cell';
  if(missingHealth>=55&&kit.medkit>0)return 'medkit';
  if(missingHealth>=20&&kit.syringe>0)return 'syringe';
  if(missingHealth>=55&&kit.syringe>0)return 'syringe';
  return undefined;
}
export function applyHeal(u:Agent, kind:HealKind) {
  const heal=HEALS[kind];
  if(heal.restores==='shield'){const before=u.shield;u.shield=Math.min(maxShield(u),u.shield+heal.amount);return u.shield-before;}
  const before=u.hp;u.hp=Math.min(MAX_HEALTH,u.hp+heal.amount);return u.hp-before;
}
export const canHealShield = (u:Pick<Agent,'heals'>) => !!u.heals&&(u.heals.cell>0||u.heals.battery>0);
