/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameState, TeamState, PlayerState, ClassType, ItemState, Sponsor, KitDeal, CombatPersonality, MarketPersonality, PreferredTactic } from "../types";
import { LEGENDARY_WEAPONS_TEMPLATES } from "./models";

const SPREADSHEET_PLAYERS = [
  { name: "KEi", suffix: "maybe" },
  { name: "Che", suffix: "King" },
  { name: "Cliqq", suffix: "maybe" },
  { name: "S0und", suffix: "no" },
  { name: "M1KA", suffix: "no" },
  { name: "Night", suffix: "fall" },
  { name: "Boxi", suffix: "maybe" },
  { name: "Red", suffix: "King" },
  { name: "Pure", suffix: "maybe" },
  { name: "4saken", suffix: "no" },
  { name: "Chronicle", suffix: "no" },
  { name: "Leviathan", suffix: "no" },
  { name: "Kr1stal", suffix: "maybe" },
  { name: "Exo", suffix: "yes" },
  { name: "at0mic", suffix: "maybe" },
  { name: "Beast", suffix: "maybe" },
  { name: "Aztro", suffix: "maybe" },
  { name: "Reyz", suffix: "yes" },
  { name: "L0st", suffix: "maybe" },
  { name: "m00n", suffix: "fall" },
  { name: "Snowyy", suffix: "maybe" },
  { name: "Cataklysm", suffix: "no" },
  { name: "Zyol", suffix: "maybe" },
  { name: "Madbul", suffix: "maybe" },
  { name: "Wild", suffix: "yes" },
  { name: "s0ulless", suffix: "maybe" },
  { name: "Ragnarok", suffix: "no" },
  { name: "iD", suffix: "yes" },
  { name: "Rose", suffix: "yes" },
  { name: "Oliyo", suffix: "maybe" },
  { name: "Ramzes", suffix: "maybe" },
  { name: "Topaz", suffix: "maybe" },
  { name: "v1c", suffix: "maybe" },
  { name: "Freak", suffix: "maybe" },
  { name: "Lord", suffix: "yes" },
  { name: "Snowix", suffix: "maybe" },
  { name: "KviQQ", suffix: "maybe" },
  { name: "Federal", suffix: "maybe" },
  { name: "Sneax", suffix: "maybe" },
  { name: "Ninho", suffix: "maybe" },
  { name: "Unknown", suffix: "yes" },
  { name: "Order", suffix: "maybe" },
  { name: "Apollo", suffix: "maybe" },
  { name: "Reiji", suffix: "Ace" },
  { name: "Hydro", suffix: "maybe" },
  { name: "Leave", suffix: "maybe" },
  { name: "JJoNaK", suffix: "no" },
  { name: "Sinatraa", suffix: "maybe" },
  { name: "Profit", suffix: "maybe" },
  { name: "Fearless", suffix: "maybe" },
  { name: "Hadi", suffix: "maybe" },
  { name: "Peace", suffix: "maybe" },
  { name: "Kimchi", suffix: "yes" },
  { name: "9impluse", suffix: "no" },
  { name: "Hoody", suffix: "maybe" },
  { name: "Kyno", suffix: "maybe" },
  { name: "Archer", suffix: "yes" },
  { name: "FenZ", suffix: "maybe" },
  { name: "Doki", suffix: "maybe" },
  { name: "Benj", suffix: "maybe" },
  { name: "Fntzy", suffix: "maybe" },
  { name: "Wizard", suffix: "maybe" },
  { name: "soulz", suffix: "one" },
  { name: "Reaper", suffix: "maybe" },
  { name: "SoloMID", suffix: "no" },
  { name: "ArFeng", suffix: "no" },
  { name: "Faint", suffix: "yes" },
  { name: "Lumi", suffix: "maybe" },
  { name: "Quinn", suffix: "maybe" },
  { name: "Orca Panthera", suffix: "no" },
  { name: "Winter", suffix: "maybe" },
  { name: "dvastated", suffix: "no" },
  { name: "Izza", suffix: "maybe" },
  { name: "Z4TI", suffix: "yes" },
  { name: "elk", suffix: "maybe" },
  { name: "knight", suffix: "maybe" },
  { name: "Immortus", suffix: "no" },
  { name: "Myrddin", suffix: "no" },
  { name: "Blue Trinity", suffix: "no" },
  { name: "Absoulte", suffix: "maybe" },
  { name: "Kong", suffix: "zera" },
  { name: "XioLin", suffix: "no" },
  { name: "Zero", suffix: "no" },
  { name: "QQ", suffix: "Ace" },
  { name: "Yuka", suffix: "Ace" },
  { name: "BLVKHVND", suffix: "no" },
  { name: "Demon", suffix: "One" },
  { name: "4Rule", suffix: "no" },
  { name: "Apex", suffix: "zera" },
  { name: "Amaaz", suffix: "no" },
  { name: "Ash", suffix: "maybe" },
  { name: "Blinkz", suffix: "Low" },
  { name: "Dekk", suffix: "maybe" },
  { name: "Dexter", suffix: "maybe" },
  { name: "Fury", suffix: "One" },
  { name: "Enemy", suffix: "maybe" },
  { name: "Hiarka", suffix: "no" },
  { name: "Ironblood", suffix: "no" },
  { name: "Jesko", suffix: "Low" },
  { name: "Kassa", suffix: "4k" },
  { name: "Keon", suffix: "Cold" },
  { name: "Koy", suffix: "Ace" },
  { name: "Lazarus", suffix: "maybe" },
  { name: "Nochternal", suffix: "maybe" },
  { name: "Omnibus", suffix: "no" },
  { name: "PandaX", suffix: "no" },
  { name: "Riddle", suffix: "maybe" },
  { name: "Rufa", suffix: "4k" },
  { name: "Sharky", suffix: "maybe" },
  { name: "Slayer", suffix: "One" },
  { name: "Titan", suffix: "maybe" },
  { name: "Typhoon", suffix: "no" },
  { name: "WenDel", suffix: "no" },
  { name: "Zane", suffix: "zera" },
  { name: "Zeta", suffix: "maybe" },
  { name: "sn0w", suffix: "fall" },
  { name: "Archer", suffix: "King" },
  { name: "Che", suffix: "King" },
  { name: "r00k", suffix: "maybe" },
  { name: "Omega", suffix: "maybe" },
  { name: "Beta", suffix: "maybe" },
  { name: "Gamma", suffix: "maybe" },
  { name: "Lambda", suffix: "maybe" },
  { name: "Delta", suffix: "maybe" },
  { name: "Astr0", suffix: "maybe" },
  { name: "cyber", suffix: "yes" },
  { name: "Artemis", suffix: "yes" },
  { name: "Python", suffix: "maybe" },
  { name: "TrioBiggz", suffix: "no" },
  { name: "VICTOR", suffix: "yes" },
  { name: "Had4z", suffix: "maybe" },
  { name: "Katana", suffix: "maybe" },
  { name: "Helix", suffix: "maybe" },
  { name: "spector", suffix: "maybe" },
  { name: "valkyrie", suffix: "maybe" },
  { name: "Omen", suffix: "maybe" },
  { name: "Hyperion", suffix: "maybe" },
  { name: "Kya", suffix: "yes" }
];

const CSV_PRO_TEAMS = [
  "Team Liquid", "FaZe Clan", "Vitality", "Spirit", "Legacy", "Tyloo", "Furia", "Dark Zero", "NAVI", "KOI",
  "Luminosity Gaming", "NRG", "M80", "Team SoloMid", "100 Thieves", "MongolZ", "paiN Gaming", "Alliance", "PARIVISION", "GamerLegion",
  "Astralis", "MOUZ", "Aurora", "G2", "T1", "B8", "MiBR", "9z", "BetBoom", "3dMAX",
  "Ninjas in Pyjamas", "Monte", "Gentle Mates", "Lynn Vision", "Wildcard", "Sinners", "Passion UA", "BIG Clan", "Nemesis", "fnatic",
  "Virtus.Pro", "OG", "FlyQuest", "Ecstatic", "Metizport", "ENCE", "Alter Ego", "HEROIC", "OpTic Gaming", "Evil Geniuses",
  "Cloud9", "9Pandas", "9INE", "Rare Atom", "FORZE", "SemperFi Esports", "Phantom Esports", "Paper Rex", "Team Heretics", "Sentinels",
  "Shopify Rebellion", "Karmine Corp", "Lotus Knights", "SK Gaming", "Gen.G", "FearX", "REJECT", "ZETA Division", "Rex Regum Qeon", "Team Secret",
  "Elevate", "Leviatan", "Ghools Esports", "BiliBili Gaming", "JD Gaming", "FunPlus Phoenix", "EDward Gaming", "Dignitas", "Pioneers", "Counter Logic Gaming",
  "Spacestation Gaming", "XSET", "Team BDS", "Sengoku Gaming", "Talon Esports", "Onic Esports", "Top Esports", "Antic Esports", "Trace Esports", "Anyone's Legend",
  "ThunderTalk Gaming", "Hanwha Life Esports", "5 Ronin", "Complexity", "Godsent", "Misfits Gaming", "Vega Squadron", "RED Rams", "Noctem Esports", "NORTH"
];

const CSV_JUNIOR_TEAMS = [
  "MOUZ NXT", "FaZe Up Next", "G2 Ares", "Young Ninjas", "NAVI Junior", "MiBR Academy", "HEROIC Academy", "BIG Academy", "paiN Academy", "VP.Prodigy",
  "Furia Academy", "Liquid Academy", "EG Blue", "Aurora Young Blud", "FORZE Reload", "Spirit Academy", "NRG Academy", "Sentinals Otters", "Shopify Rebellion Black", "Gen.G Academy",
  "T1 Academy", "ZETA Division Academy", "Leviatan Academy", "Citadel Gaming", "Fuego", "Bibibili Junior", "HLE Challengers", "FearX Youth", "TT Gaming Young", "FPX Blaze",
  "EDG Youth Team", "TSM Talent", "Royal Ravens", "KOI Ultra", "w7m esports", "Shifters", "ENvy", "Black Dragons", "DPlus", "RedHood",
  "TT9 Esports", "Team Bliss", "BDS Juniors", "17 Gaming", "Twisted Minds", "Vitality Academy", "Alliance Youth", "BB Team", "Copenhagen Flames", "FUT Esports",
  "Supermassive Blaze", "Flipsid3 Tactics", "Tyloo Academy", "Cloud9 Academy", "ENCE Academy", "Young SK", "Godsent Academy", "OG Academy", "NORTH Next", "SSG Talent"
];

export const AVAILABLE_SPONSORS: Sponsor[] = [
  { id: "spon_arasaka", name: "Weyland-Arasaka Security", tier: 1, payoutPerSplit: 280000, bonusCondition: "Achieve Top 10 in Split", prestigeRequirement: 80 },
  { id: "spon_nexus", name: "Nexus Heavy Dynamics", tier: 1, payoutPerSplit: 240000, bonusCondition: "Accumulate 120+ Seasonal Kills", prestigeRequirement: 70 },
  { id: "spon_hyperion", name: "Hyperion Cybernetics", tier: 1, payoutPerSplit: 250000, bonusCondition: "Successfully Exfil >70% Matches", prestigeRequirement: 75 },
  { id: "spon_overclock", name: "Overclock Seltzer Co.", tier: 2, payoutPerSplit: 160000, bonusCondition: "Achieve Top 25 in Split", prestigeRequirement: 50 },
  { id: "spon_aegis", name: "Aegis Tactical Shielding", tier: 2, payoutPerSplit: 180000, bonusCondition: "Encounter Survival Rate >50%", prestigeRequirement: 60 },
  { id: "spon_tachyon", name: "Tachyon Orbital Logistics", tier: 2, payoutPerSplit: 150000, bonusCondition: "Acquire Tier-5 Weapon Item", prestigeRequirement: 40 },
  { id: "spon_voltech", name: "Voltech Energy", tier: 3, payoutPerSplit: 95000, bonusCondition: "Play All Split Weeks", prestigeRequirement: 20 },
  { id: "spon_synth", name: "Synthetic Nutrients Corp", tier: 3, payoutPerSplit: 80000, bonusCondition: "Avoid Player Injury", prestigeRequirement: 10 },
  { id: "spon_grid", name: "The GRID Apparel", tier: 3, payoutPerSplit: 70000, bonusCondition: "Execute 1 Call-up Transfer", prestigeRequirement: 0 }
];

export const AVAILABLE_KITS: KitDeal[] = [
  { id: "kit_nikeos", brandName: "Nike-OS Grid", payoutPerSeason: 190000, gearBonusMultiplier: 1.05 },
  { id: "kit_adidas_sync", brandName: "Adidas Synapse", payoutPerSeason: 175000, gearBonusMultiplier: 1.04 },
  { id: "kit_puma_helix", brandName: "Puma-Helix Labs", payoutPerSeason: 160000, gearBonusMultiplier: 1.03 },
  { id: "kit_under_sync", brandName: "UA Reactive", payoutPerSeason: 150000, gearBonusMultiplier: 1.025 },
  { id: "kit_reebok_pulse", brandName: "Reebok Pulse Systems", payoutPerSeason: 135000, gearBonusMultiplier: 1.02 }
];

// Name helper
function generatePlayerName(index: number): string {
  const prefixes = [
    "Slay", "Vip", "Volt", "Voltz", "Zen", "Zeny", "Glit", "Ciph", "Spec", "Stat", "Pix", "Synt", "Hydr", "Blaz", "Ape", "Nov", "Ony", "Rogu", "Chro", "Geon", "Tita", "Phan", "Heli", "Bli", "Quant", "Nex", "Matr", "Kryp", "Puls", "War", "Gig", "Turb", "Aer", "Hyp", "Vand", "Pho", "Stri", "Rapi", "Supr", "Vel", "Sha", "Dar", "Kni", "Gho", "Pio", "Cou", "Spa", "Tal", "Oni", "Tra", "Thu", "Han", "Mis", "Veg", "Noct", "Nor", "Chri", "Kev", "Mar", "Dan", "Luc", "Mat", "Tho", "Nic", "Ant", "Est", "Alt", "Ence", "Fly", "Sin", "Big", "Vp", "Fn", "Og", "Rej", "Gen", "Sko", "Lev", "Jd", "Ed", "Bds", "Sen", "Cli", "Cro", "Twi", "Cop", "Fut", "Sup", "Sli", "Karm", "Shop", "Sent", "Pape", "Phan", "simp", "zyw", "dev", "mon", "nik", "don", "chop", "mag", "shir", "sta", "jab", "rop", "froz", "kar", "elis", "twist", "brok", "rain", "apex", "shox", "kenn", "scre", "get", "for", "pasha", "neo", "taz", "snax", "bya", "olof", "krim", "flush", "den", "lekr", "gold", "broll", "plop", "hamp", "reZ", "xiz", "frib", "fall", "cold", "taco", "fer", "fnx", "stel", "bolt", "hen", "lucas", "kng", "yuur", "art", "drop", "saffee", "sany", "kscer", "chelo", "jame", "flit", "fame", "norb", "mir", "chopp", "wond", "krad", "fore", "ex1", "gla", "dupr", "alext", "bodi", "rpk", "misut", "kyoj", "jack", "hunter", "nexa", "aman", "aleks", "valde", "mantu", "refre", "sjuu", "tez", "cadi", "stav", "hero", "es3t", "snap", "bubz", "k0nf", "farl", "blam", "gasp", "zyph", "stae", "buzz", "jks", "huas", "liaz", "grat", "dexter", "torz", "siuh", "xert", "jim", "byme", "jibe", "regal", "magi", "gobb", "tabse", "tizian", "syrso", "kito", "fave", "prosu", "krimb", "hype", "sens", "prac", "dych", "hades", "spin", "maden", "sunp", "nertz", "fejt", "kalle", "shua", "keev", "Aero", "Alpha", "Blitz", "Blade", "Blood", "Bone", "Brain", "Cain", "Chaos", "Chrome", "Clutch", "Cobalt", "Cortex", "Cosmo", "Crow", "Crypt", "Dark", "Death", "Doom", "Dread", "Dust", "Edge", "Electro", "Enigma", "Ember", "Fang", "Fate", "Fever", "Flame", "Flash", "Frost", "Fury", "Ghost", "Gloom", "Grid", "Grim", "Grip", "Hate", "Hazard", "Helix", "Hex", "Impact", "Iron", "Jade", "Kevlar", "Laser", "Lethal", "Light", "Liquid", "Magnet", "Metal", "Mind", "Neon", "Night", "Nitro", "Nova", "Onyx", "Orbit", "Panic", "Phase", "Phoenix", "Plasma", "Plague", "Prism", "Psycho", "Pulse", "Pyro", "Quantum", "Rage", "Raid", "Rapid", "Razor", "Recon", "Rogue", "Rust", "Savage", "Scar", "Scrap", "Shadow", "Shield", "Shock", "Siren", "Skull", "Slayer", "Smoke", "Spectre", "Steel", "Storm", "Strike", "Talon", "Toxic", "Vandal", "Vector", "Viper", "Void", "Whisper", "Wolf", "Wrath", "Zenith", "Zero", "Zone"
  ];

  const suffixes = [
    "le", "Oo", "ice", "esy", "o", "k", "per", "ixx", "vn", "bi", "z", "en", "gan", "e", "zz", "ky", "ster", "Y", "N", "S", "R", "b", "f", "ax", "ar", "of", "ha", "er", "y", "on", "zera", "se", "co", "1u", "a", "t", "rt", "p", "ee", "me", "it", "3y", "9x", "re", "xt", "di", "is", "u", "an", "de", "us", "sh", "ph", "ae", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "z", "x", "q", "v", "sk", "st", "rt", "or", "er", "ar", "x", "y", "tor", "ix", "ox", "ux", "ax", "ex", "ac", "ec", "ic", "oc", "uc", "al", "el", "il", "ol", "ul", "an", "en", "in", "on", "un", "as", "es", "is", "os", "us", "at", "et", "it", "ot", "ut"
  ];

  const extSuffixes = ["One", "Ace", "Low", "Cold", "King", "zera", "4k", "fall", "99", "Grid", "Prime", "Sync", "Doc", "Bot"];

  // Use a pseudo-random progression using the index as a seed
  const seed = (index * 9301 + 49297) % 233280;
  const randVal = seed / 233280;

  const prefIndex = Math.floor(randVal * prefixes.length);
  const suffIndex = (Math.floor(randVal * prefixes.length * suffixes.length) + index) % suffixes.length;

  const pref = prefixes[prefIndex];
  const suff = suffixes[suffIndex];

  // Capitalize properly
  let mainPart = pref.charAt(0).toUpperCase() + pref.slice(1).toLowerCase() + suff.toLowerCase();

  // Leetspeak replacements in ~20% of names to look like esports nicknames
  const leetSeed = (seed * 11 + 3) % 100;
  if (leetSeed < 20) {
    mainPart = mainPart
      .replace(/e/g, "3")
      .replace(/E/g, "3")
      .replace(/o/g, "0")
      .replace(/O/g, "0")
      .replace(/i/g, "1")
      .replace(/I/g, "1")
      .replace(/a/g, "4")
      .replace(/A/g, "4");
  }

  // Determine if we append an additional descriptive suffix
  const appendSeed = (seed * 17 + 5) % 100;
  if (appendSeed < 40) {
    const extSfx = extSuffixes[Math.floor((appendSeed / 40) * extSuffixes.length)];
    return `${mainPart} ${extSfx}`;
  }

  return mainPart;
}

// Team details and mappings for complete and accurate lookup (abbreviations and countries)
const PRO_TEAM_DETAILS: { [name: string]: { abbrev: string; country: string } } = {
  "Team Liquid": { abbrev: "TL", country: "USA" },
  "FaZe Clan": { abbrev: "FaZe", country: "USA" },
  "Vitality": { abbrev: "VIT", country: "France" },
  "Spirit": { abbrev: "SPIR", country: "Russia" },
  "Legacy": { abbrev: "LEG", country: "Brazil" },
  "Tyloo": { abbrev: "TYL", country: "China" },
  "Furia": { abbrev: "Furia", country: "Brazil" },
  "Dark Zero": { abbrev: "DZ", country: "USA" },
  "NAVI": { abbrev: "NAVI", country: "Ukraine" },
  "KOI": { abbrev: "KOI", country: "Spain" },
  "Luminosity Gaming": { abbrev: "LG", country: "Germany" },
  "NRG": { abbrev: "NRG", country: "USA" },
  "M80": { abbrev: "M80", country: "USA" },
  "Team SoloMid": { abbrev: "TSM", country: "USA" },
  "100 Thieves": { abbrev: "100T", country: "USA" },
  "MongolZ": { abbrev: "MON", country: "Mongolia" },
  "paiN Gaming": { abbrev: "paiN", country: "Brazil" },
  "Alliance": { abbrev: "ALL", country: "Sweden" },
  "PARIVISION": { abbrev: "PARI", country: "Russia" },
  "GamerLegion": { abbrev: "GL", country: "Germany" },
  "Astralis": { abbrev: "AST", country: "Denmark" },
  "MOUZ": { abbrev: "MOUZ", country: "Germany" },
  "Aurora": { abbrev: "AUR", country: "Turkey" },
  "G2": { abbrev: "G2", country: "Germany" },
  "T1": { abbrev: "T1", country: "South Korea" },
  "B8": { abbrev: "B8", country: "Ukraine" },
  "MiBR": { abbrev: "MiBR", country: "Brazil" },
  "9z": { abbrev: "9z", country: "Argentina" },
  "BetBoom": { abbrev: "BB", country: "Russia" },
  "3dMAX": { abbrev: "3dM", country: "France" },
  "Ninjas in Pyjamas": { abbrev: "NiP", country: "Sweden" },
  "Monte": { abbrev: "MON", country: "Ukraine" },
  "Gentle Mates": { abbrev: "GM", country: "Spain" },
  "Lynn Vision": { abbrev: "LV", country: "China" },
  "Wildcard": { abbrev: "Wild", country: "USA" },
  "Sinners": { abbrev: "SIN", country: "Czechia" },
  "Passion UA": { abbrev: "PUA", country: "Ukraine" },
  "BIG Clan": { abbrev: "BIG", country: "Germany" },
  "Nemesis": { abbrev: "Nem", country: "USA" },
  "fnatic": { abbrev: "fna", country: "England" },
  "Virtus.Pro": { abbrev: "VP", country: "Russia" },
  "OG": { abbrev: "OG", country: "Germany" },
  "FlyQuest": { abbrev: "FQ", country: "Australia" },
  "Ecstatic": { abbrev: "ECS", country: "Denmark" },
  "Metizport": { abbrev: "MET", country: "Sweden" },
  "ENCE": { abbrev: "ENCE", country: "Finland" },
  "Alter Ego": { abbrev: "AE", country: "Indonesia" },
  "HEROIC": { abbrev: "HERO", country: "Denmark" },
  "OpTic Gaming": { abbrev: "OpTic", country: "USA" },
  "Evil Geniuses": { abbrev: "EG", country: "USA" },
  "Cloud9": { abbrev: "C9", country: "USA" },
  "9Pandas": { abbrev: "9P", country: "Russia" },
  "9INE": { abbrev: "9i", country: "Germany" },
  "Rare Atom": { abbrev: "RA", country: "China" },
  "FORZE": { abbrev: "FOR", country: "Russia" },
  "SemperFi Esports": { abbrev: "SFE", country: "Australia" },
  "Phantom Esports": { abbrev: "PHAN", country: "Poland" },
  "Paper Rex": { abbrev: "PRX", country: "Singapore" },
  "Team Heretics": { abbrev: "HER", country: "Spain" },
  "Sentinels": { abbrev: "SEN", country: "USA" },
  "Shopify Rebellion": { abbrev: "SR", country: "Canada" },
  "Karmine Corp": { abbrev: "KCor", country: "France" },
  "Lotus Knights": { abbrev: "LK", country: "Spain" },
  "SK Gaming": { abbrev: "SK", country: "Germany" },
  "Gen.G": { abbrev: "GG", country: "South Korea" },
  "FearX": { abbrev: "FX", country: "South Korea" },
  "REJECT": { abbrev: "REJ", country: "Japan" },
  "ZETA Division": { abbrev: "ZETA", country: "Japan" },
  "Rex Regum Qeon": { abbrev: "RRQ", country: "Indonesia" },
  "Team Secret": { abbrev: "SECR", country: "Philippines" },
  "Elevate": { abbrev: "Elev", country: "USA" },
  "Leviatan": { abbrev: "LEV", country: "Argentina" },
  "Ghools Esports": { abbrev: "GHOO", country: "Tunisia" },
  "BiliBili Gaming": { abbrev: "BLG", country: "China" },
  "JD Gaming": { abbrev: "JDG", country: "China" },
  "FunPlus Phoenix": { abbrev: "FPX", country: "China" },
  "EDward Gaming": { abbrev: "EDG", country: "China" },
  "Dignitas": { abbrev: "DIG", country: "USA" },
  "Pioneers": { abbrev: "PIO", country: "USA" },
  "Counter Logic Gaming": { abbrev: "CLG", country: "USA" },
  "Spacestation Gaming": { abbrev: "SSG", country: "USA" },
  "XSET": { abbrev: "XSET", country: "USA" },
  "Team BDS": { abbrev: "BDS", country: "Switzerland" },
  "Sengoku Gaming": { abbrev: "SG", country: "Japan" },
  "Talon Esports": { abbrev: "TAL", country: "Hong Kong" },
  "Onic Esports": { abbrev: "Onic", country: "Indonesia" },
  "Top Esports": { abbrev: "Top", country: "China" },
  "Antic Esports": { abbrev: "Antic", country: "Australia" },
  "Trace Esports": { abbrev: "Trace", country: "China" },
  "Anyone's Legend": { abbrev: "AL", country: "China" },
  "ThunderTalk Gaming": { abbrev: "TT", country: "China" },
  "Hanwha Life Esports": { abbrev: "HLE", country: "South Korea" },
  "5 Ronin": { abbrev: "5R", country: "Turkey" },
  "Complexity": { abbrev: "COL", country: "USA" },
  "Godsent": { abbrev: "GOD", country: "Sweden" },
  "Misfits Gaming": { abbrev: "MIS", country: "USA" },
  "Vega Squadron": { abbrev: "VEGA", country: "Russia" },
  "RED Rams": { abbrev: "RED", country: "Japan" },
  "Noctem Esports": { abbrev: "NOC", country: "England" },
  "NORTH": { abbrev: "NORTH", country: "Denmark" }
};

const JUNIOR_TO_PARENT_MAP: { [juniorName: string]: string } = {
  "MOUZ NXT": "MOUZ",
  "FaZe Up Next": "FaZe Clan",
  "G2 Ares": "G2",
  "Young Ninjas": "Ninjas in Pyjamas",
  "NAVI Junior": "NAVI",
  "MiBR Academy": "MiBR",
  "HEROIC Academy": "HEROIC",
  "BIG Academy": "BIG Clan",
  "paiN Academy": "paiN Gaming",
  "VP.Prodigy": "Virtus.Pro",
  "Furia Academy": "Furia",
  "Liquid Academy": "Team Liquid",
  "EG Blue": "Evil Geniuses",
  "Aurora Young Blud": "Aurora",
  "FORZE Reload": "FORZE",
  "Spirit Academy": "Spirit",
  "NRG Academy": "NRG",
  "Sentinals Otters": "Sentinels",
  "Shopify Rebellion Black": "Shopify Rebellion",
  "Gen.G Academy": "Gen.G",
  "T1 Academy": "T1",
  "ZETA Division Academy": "ZETA Division",
  "Leviatan Academy": "Leviatan",
  "Bibibili Junior": "BiliBili Gaming",
  "HLE Challengers": "Hanwha Life Esports",
  "FearX Youth": "FearX",
  "TT Gaming Young": "ThunderTalk Gaming",
  "FPX Blaze": "FunPlus Phoenix",
  "EDG Youth Team": "EDward Gaming",
  "TSM Talent": "Team SoloMid",
  "KOI Ultra": "KOI",
  "BDS Juniors": "Team BDS",
  "Vitality Academy": "Vitality",
  "Alliance Youth": "Alliance",
  "BB Team": "BetBoom",
  "Tyloo Academy": "Tyloo",
  "Cloud9 Academy": "Cloud9",
  "ENCE Academy": "ENCE",
  "Young SK": "SK Gaming",
  "Godsent Academy": "Godsent",
  "OG Academy": "OG",
  "NORTH Next": "NORTH",
  "SSG Talent": "Spacestation Gaming",
  "Vega Prodigy": "Vega Squadron"
};

const JUNIOR_TEAM_DETAILS: { [name: string]: { abbrev: string; country: string } } = {
  "Royal Ravens": { abbrev: "RR", country: "England" },
  "w7m esports": { abbrev: "w7m", country: "Brazil" },
  "Shifters": { abbrev: "SHIFT", country: "Malta" },
  "ENvy": { abbrev: "Envy", country: "USA" },
  "Black Dragons": { abbrev: "BD", country: "Brazil" },
  "DPlus": { abbrev: "D+", country: "South Korea" },
  "RedHood": { abbrev: "RH", country: "France" },
  "TT9 Esports": { abbrev: "TT9", country: "Russia" },
  "Team Bliss": { abbrev: "Bliss", country: "Australia" },
  "17 Gaming": { abbrev: "17G", country: "China" },
  "Twisted Minds": { abbrev: "TM", country: "Saudi Arabia" },
  "Copenhagen Flames": { abbrev: "CF", country: "Denmark" },
  "FUT Esports": { abbrev: "FUT", country: "Turkey" },
  "Supermassive Blaze": { abbrev: "SMB", country: "Turkey" },
  "Flipsid3 Tactics": { abbrev: "FST", country: "USA" }
};

function generateTeamName(index: number, isJunior: boolean): string {
  if (isJunior) {
    return CSV_JUNIOR_TEAMS[index % CSV_JUNIOR_TEAMS.length];
  } else {
    return CSV_PRO_TEAMS[index % CSV_PRO_TEAMS.length];
  }
}

export function createInitialState(): GameState {
  const players: { [id: string]: PlayerState } = {};
  const proTeams: { [id: string]: TeamState } = {};
  const juniorTeams: { [id: string]: TeamState } = {};

  const roles = Object.values(ClassType);

  let pCount = 0;

  // Generate Pro Teams & players
  for (let i = 0; i < 100; i++) {
    const teamId = `team_pro_${i}`;
    const pIds: string[] = [];

    // Distinct starting team names
    let nameIndex = i;
    let name = generateTeamName(nameIndex, false);
    // Validate uniqueness
    while (Object.values(proTeams).some(t => t.name === name)) {
      nameIndex += 17;
      name = generateTeamName(nameIndex, false);
    }

    // 3 active players
    for (let r = 0; r < 3; r++) {
      pCount++;
      const pId = `player_pro_${pCount}`;
      const uniqueClass = roles[r % roles.length]; // Enforce default unique classes for starter rosters!
      const specClasses = roles.filter(role => role !== uniqueClass).slice(0, 2);

      const age = Math.floor(Math.random() * 12) + 17; // 17 to 28
      let playerSeed = pCount;

      const combatPers: CombatPersonality[] = ["Aggressive", "Calm", "Risky", "Calculated"];
      const marketPers: MarketPersonality[] = ["Loyal", "Mercenary", "Ring Chaser", "Standard"];
      const preferredTacticsList: PreferredTactic[] = ["Aggressive", "Defensive", "Tactical", "Balanced"];

      const pState: PlayerState = {
        id: pId,
        name: generatePlayerName(playerSeed),
        age,
        aim: Math.floor(Math.random() * 41) + 50, // 50 to 90
        movement: Math.floor(Math.random() * 41) + 50,
        decision_making: Math.floor(Math.random() * 41) + 50,
        teamwork: Math.floor(Math.random() * 41) + 50,
        aggression: parseFloat((Math.random() * 0.8 + 0.1).toFixed(2)), // 0.10 to 0.90
        activeClass: uniqueClass,
        specializedClasses: specClasses,
        personality: combatPers[Math.floor(Math.random() * combatPers.length)],
        marketPersonality: marketPers[Math.floor(Math.random() * marketPers.length)],
        preferredTactic: preferredTacticsList[Math.floor(Math.random() * preferredTacticsList.length)],
        contract: {
          value: Math.floor(Math.random() * 120000) + 40000,
          duration: Math.floor(Math.random() * 3) + 1,
          parentTeamId: teamId
        },
        circuit: "pro",
        potential: Math.floor(Math.random() * 51) + 40, // 40 to 90 potential
        history: {
          seasonal: { kills: 0, damage: 0, deaths: 0, extractions: 0 },
          career: { kills: Math.floor(Math.random() * 150), damage: Math.floor(Math.random() * 12000), deaths: Math.floor(Math.random() * 40), extractions: Math.floor(Math.random() * 25) }
        }
      };
      
      // Ensure name uniqueness
      while (Object.values(players).some(p => p.name === pState.name)) {
        playerSeed += 23;
        pState.name = generatePlayerName(playerSeed);
      }

      players[pId] = pState;
      pIds.push(pId);
    }

    // Vault starting Gear
    // Vault starting Gear with strictly tier 1 items as requested
    const startingGear: ItemState[] = [
      { id: `gear_wpn_${teamId}_1`, name: "M-4 Kinetic Rifle (Scrap)", tier: 1, category: "weapon", modifier: 5 },
      { id: `gear_wpn_${teamId}_2`, name: "Pulse Submachine Gun (Old)", tier: 1, category: "weapon", modifier: 4 },
      { id: `gear_arm_${teamId}_1`, name: "Soldier Shield V1", tier: 1, category: "armor", modifier: 4 },
      { id: `gear_bpk_${teamId}_1`, name: "Canvas Sling Pack", tier: 1, category: "backpack", modifier: 3 },
      { id: `gear_cns_${teamId}_1`, name: "Scrap Medical Kit", tier: 1, category: "consumable", modifier: 3 },
    ];

    // Finance and Sponsors
    // Pick 1 initial sponsor suited for their target prestige (starts at 20)
    const initialSponsor = AVAILABLE_SPONSORS[8]; // Basic starter sponsor
    const initialKit = AVAILABLE_KITS[Math.floor(Math.random() * AVAILABLE_KITS.length)];

    const proTeam: TeamState = {
      id: teamId,
      name,
      circuit: "pro",
      roster: pIds,
      benched: [],
      inventoryVault: startingGear,
      finances: {
        balance: Math.floor(Math.random() * 200000) + 150000, // $150k - $350k
        sponsors: [initialSponsor],
        kitDeal: initialKit
      },
      seasonalPoints: 0,
      prestige: Math.floor(Math.random() * 10) + 15, // Lower starting prestige as requested
      teamChemistry: Math.floor(Math.random() * 15) + 65, // Starts between 65 and 80
      previousRoster: [...pIds]
    };

    const details = PRO_TEAM_DETAILS[name];
    let abbrev = "";
    if (details) {
      proTeam.abbreviation = details.abbrev;
      proTeam.country = details.country;
      abbrev = details.abbrev;
    } else {
      proTeam.abbreviation = name.substring(0, 4).toUpperCase();
      proTeam.country = "Global";
      abbrev = proTeam.abbreviation;
    }
    const safeName = (abbrev || name).toLowerCase().trim().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_");
    proTeam.logoUrl = `/logos/${safeName}.png`;

    proTeams[teamId] = proTeam;
  }

  // Generate Junior Academy Teams & players
  for (let i = 0; i < 60; i++) {
    const teamId = `team_jun_${i}`;
    const pIds: string[] = [];

    let nameIndex = i;
    let name = generateTeamName(nameIndex, true);
    while (Object.values(proTeams).some(t => t.name === name) || Object.values(juniorTeams).some(t => t.name === name)) {
      nameIndex += 17;
      name = generateTeamName(nameIndex, true);
    }

    // 3 active junior players
    for (let r = 0; r < 3; r++) {
      pCount++;
      const pId = `player_jun_${pCount}`;
      const uniqueClass = roles[r % roles.length];
      const specClasses = roles.filter(role => role !== uniqueClass).slice(0, 2);

      const age = Math.floor(Math.random() * 5) + 17; // 17 to 21 (mainly young talent)
      let playerSeed = pCount + 600;

      const combatPers: CombatPersonality[] = ["Aggressive", "Calm", "Risky", "Calculated"];
      const marketPers: MarketPersonality[] = ["Loyal", "Mercenary", "Ring Chaser", "Standard"];
      const preferredTacticsList: PreferredTactic[] = ["Aggressive", "Defensive", "Tactical", "Balanced"];

      const pState: PlayerState = {
        id: pId,
        name: generatePlayerName(playerSeed),
        age,
        aim: Math.floor(Math.random() * 31) + 35, // 35 to 65 (raw and ready for development)
        movement: Math.floor(Math.random() * 31) + 35,
        decision_making: Math.floor(Math.random() * 31) + 35,
        teamwork: Math.floor(Math.random() * 31) + 35,
        aggression: parseFloat((Math.random() * 0.8 + 0.1).toFixed(2)),
        activeClass: uniqueClass,
        specializedClasses: specClasses,
        personality: combatPers[Math.floor(Math.random() * combatPers.length)],
        marketPersonality: marketPers[Math.floor(Math.random() * marketPers.length)],
        preferredTactic: preferredTacticsList[Math.floor(Math.random() * preferredTacticsList.length)],
        contract: {
          value: Math.floor(Math.random() * 20000) + 10000, // $10k - $30k contracts
          duration: Math.floor(Math.random() * 3) + 1,
          parentTeamId: teamId
        },
        circuit: "junior",
        potential: Math.floor(Math.random() * 41) + 55, // 55 to 95 potential (high potential youngsters!)
        history: {
          seasonal: { kills: 0, damage: 0, deaths: 0, extractions: 0 },
          career: { kills: Math.floor(Math.random() * 40), damage: Math.floor(Math.random() * 2500), deaths: Math.floor(Math.random() * 15), extractions: Math.floor(Math.random() * 10) }
        }
      };

      while (Object.values(players).some(p => p.name === pState.name)) {
        playerSeed += 23;
        pState.name = generatePlayerName(playerSeed);
      }

      players[pId] = pState;
      pIds.push(pId);
    }

    const startingGear: ItemState[] = [
      { id: `gear_jun_wpn_${teamId}`, name: "Basic Pistol", tier: 1, category: "weapon", modifier: 4 },
      { id: `gear_jun_arm_${teamId}`, name: "Padded Vest", tier: 1, category: "armor", modifier: 3 }
    ];

    // Academy teams map to correct parent pro team's finances & affiliations
    const parentName = JUNIOR_TO_PARENT_MAP[name];
    const parentProTeam = parentName
      ? Object.values(proTeams).find((t) => t.name.toLowerCase() === parentName.toLowerCase())
      : null;

    const junTeam: TeamState = {
      id: teamId,
      name,
      circuit: "junior",
      roster: pIds,
      benched: [],
      inventoryVault: startingGear,
      finances: parentProTeam
        ? parentProTeam.finances
        : {
            balance: Math.floor(Math.random() * 40000) + 20000, // Unaffiliated starts with own finances
            sponsors: [AVAILABLE_SPONSORS[8]],
            kitDeal: AVAILABLE_KITS[Math.floor(Math.random() * AVAILABLE_KITS.length)]
          },
      seasonalPoints: 0,
      prestige: Math.floor(Math.random() * 10) + 10, // junior prestige starts 10-20
      teamChemistry: Math.floor(Math.random() * 15) + 65, // Starts between 65 and 80
      previousRoster: [...pIds]
    };

    if (parentProTeam) {
      junTeam.parentTeamId = parentProTeam.id;
      parentProTeam.juniorTeamId = teamId;
      junTeam.country = parentProTeam.country;
      junTeam.abbreviation = parentProTeam.abbreviation ? `${parentProTeam.abbreviation} Jr` : `${name.substring(0, 4).toUpperCase()}`;
    } else {
      // Unaffiliated
      junTeam.parentTeamId = undefined;
      const detail = JUNIOR_TEAM_DETAILS[name];
      if (detail) {
        junTeam.abbreviation = detail.abbrev;
        junTeam.country = detail.country;
      } else {
        junTeam.abbreviation = name.substring(0, 4).toUpperCase();
        junTeam.country = "Global";
      }
    }

    const juniorSafeName = (junTeam.abbreviation || name).toLowerCase().trim().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_");
    junTeam.logoUrl = `/logos/${juniorSafeName}.png`;

    juniorTeams[teamId] = junTeam;
  }

  // Choose 5 distinct strong Pro teams to receive the 5 Legendary Weapons inside their vaults
  // (We now place them dynamically in matches as lootable equipment once per season instead of pre-seeding)
  // Let's initialize the placed tracking array on the first week setup below instead.

  // Generate 32 Initial Free Agents of diverse skill levels
  for (let f = 0; f < 32; f++) {
    pCount++;
    const pId = `player_fa_${pCount}`;
    const uniqueClass = roles[f % roles.length];
    const specClasses = roles.filter(role => role !== uniqueClass).slice(0, 2);

    const isVeteran = f < 10;
    const age = isVeteran ? Math.floor(Math.random() * 8) + 24 : Math.floor(Math.random() * 5) + 18; // 24-31 for veterans, 18-22 for prospects
    const potential = Math.floor(Math.random() * 31) + 60; // 60 to 90
    
    // Skills
    const baseMin = isVeteran ? 55 : 40;
    const baseMax = isVeteran ? 80 : 65;
    const aim = Math.floor(Math.random() * (baseMax - baseMin + 1)) + baseMin;
    const movement = Math.floor(Math.random() * (baseMax - baseMin + 1)) + baseMin;
    const decision_making = Math.floor(Math.random() * (baseMax - baseMin + 1)) + baseMin;
    const teamwork = Math.floor(Math.random() * (baseMax - baseMin + 1)) + baseMin;
    
    const pCountSeed = pCount + 1200;
    const combatPers: CombatPersonality[] = ["Aggressive", "Calm", "Risky", "Calculated"];
    const marketPers: MarketPersonality[] = ["Loyal", "Mercenary", "Ring Chaser", "Standard"];
    const tacticsList: PreferredTactic[] = ["Aggressive", "Defensive", "Tactical", "Balanced"];
    const randomTactic = tacticsList[Math.floor(Math.random() * tacticsList.length)];

    const pState: PlayerState = {
      id: pId,
      name: generatePlayerName(pCountSeed),
      age,
      aim,
      movement,
      decision_making,
      teamwork,
      aggression: parseFloat((Math.random() * 0.8 + 0.1).toFixed(2)),
      activeClass: uniqueClass,
      specializedClasses: specClasses,
      personality: combatPers[Math.floor(Math.random() * combatPers.length)],
      marketPersonality: marketPers[Math.floor(Math.random() * marketPers.length)],
      preferredTactic: randomTactic,
      contract: {
        value: Math.floor(Math.random() * 25000) + 15000,
        duration: 0, // Free agent has no contracted season duration
        parentTeamId: "" // Empty parentTeamId denotes a FREE AGENT !
      },
      circuit: isVeteran ? "pro" : "junior",
      potential,
      history: {
        seasonal: { kills: 0, damage: 0, deaths: 0, extractions: 0 },
        career: { kills: Math.floor(Math.random() * 80), damage: Math.floor(Math.random() * 7000), deaths: Math.floor(Math.random() * 25), extractions: Math.floor(Math.random() * 15) }
      }
    };

    // Ensure name uniqueness
    while (Object.values(players).some(p => p.name === pState.name)) {
      pCount++;
      pState.name = generatePlayerName(pCount + 1200);
    }

    players[pId] = pState;
  }

  const initialClassMultiplier = {
    [ClassType.ASSAULT]: 1.0,
    [ClassType.RECON]: 1.0,
    [ClassType.ASSASSIN]: 1.0,
    [ClassType.GLITCH]: 1.0,
    [ClassType.BANDAGE]: 1.0,
    [ClassType.SENTINEL]: 1.0
  };

  const logs = [
    `[SYS.LOGISTICS] Esports Simulation Initialized. 160 teams drafted. 480 active athletes seeded in career manifest.`,
    `[SYS.LOGISTICS] Five Legendary weapons allocated to top seed vaults: Excalibur, Demon Lance, Mjolnir, Harpe, Storm God.`
  ];

  // ----------------------------------------------------
  // Seed Retro Season 1 Histories and Trophies for Players
  // ----------------------------------------------------
  const playerList = Object.values(players);
  const allTeamsList = [...Object.values(proTeams), ...Object.values(juniorTeams)];

  // Helper to find parent team name
  const findParentTeamName = (playerId: string) => {
    const team = allTeamsList.find(t => t.roster.includes(playerId));
    return team ? team.name : "Free Agent";
  };

  playerList.forEach((p, idx) => {
    const parentTeamName = findParentTeamName(p.id);
    const placement = p.circuit === "pro" 
      ? Math.floor(Math.random() * 25) + 1 
      : Math.floor(Math.random() * 15) + 1;

    // Generate balanced Season 0 stats (averaging 30-70% of career totals)
    const kills = Math.max(1, Math.floor(p.history.career.kills * (0.3 + Math.random() * 0.4)));
    const damage = Math.max(100, Math.floor(p.history.career.damage * (0.3 + Math.random() * 0.4)));
    const deaths = Math.max(1, Math.floor(p.history.career.deaths * (0.3 + Math.random() * 0.4)));
    const extractions = Math.max(0, Math.floor(p.history.career.extractions * (0.3 + Math.random() * 0.4)));

    p.seasonHistory = [
      {
        season: 0,
        teamName: parentTeamName,
        placement,
        kills,
        damage,
        deaths,
        extractions
      }
    ];
    p.trophies = [];
  });

  // Award some classic Season 0 Trophies to top players
  if (playerList.length > 10) {
    // 1. Ultimate Season 0 Champion (Split 3 Champion)
    const firstTeam = Object.values(proTeams)[0];
    if (firstTeam && firstTeam.roster) {
      firstTeam.roster.forEach((pId, idx) => {
        const pObj = players[pId];
        if (pObj) {
          if (!pObj.trophies) pObj.trophies = [];
          pObj.trophies.push({
            id: `trophy_retro_champion_s0_${idx}`,
            title: "Ultimate Season 0 Champion",
            type: "split_win",
            season: 0,
            split: 3,
            teamName: firstTeam.name,
            details: "Crowned Season 0 Grand Champion in a thrilling Match Point finals victory at the Grid."
          });
          pObj.seasonHistory![0].placement = "Champions (1st)";
        }
      });
    }

    // 2. Split 1 Champion
    const secondTeam = Object.values(proTeams)[1];
    if (secondTeam && secondTeam.roster) {
      secondTeam.roster.forEach((pId, idx) => {
        const pObj = players[pId];
        if (pObj) {
          if (!pObj.trophies) pObj.trophies = [];
          pObj.trophies.push({
            id: `trophy_retro_split1_champion_${idx}`,
            title: "Split 1 Champion",
            type: "split_win",
            season: 0,
            split: 1,
            teamName: secondTeam.name,
            details: "Secured first place in Split 1 Playoffs following a highly tactical final-circle extraction."
          });
        }
      });
    }

    // 3. Regular Season Standings Champions
    const thirdTeam = Object.values(proTeams)[2];
    if (thirdTeam && thirdTeam.roster) {
      thirdTeam.roster.forEach((pId, idx) => {
        const pObj = players[pId];
        if (pObj) {
          if (!pObj.trophies) pObj.trophies = [];
          pObj.trophies.push({
            id: `trophy_retro_standings1_${idx}`,
            title: "Split 1 Standings Champion",
            type: "standings_win",
            season: 0,
            split: 1,
            teamName: thirdTeam.name,
            details: "Concluded the active roster season with leading points on the regional esports standings ledger."
          });
        }
      });
    }

    // 4. Season 0 Kill Leader
    const starPlayer = playerList[5];
    if (starPlayer) {
      if (!starPlayer.trophies) starPlayer.trophies = [];
      starPlayer.trophies.push({
        id: "trophy_retro_kill_leader_s0",
        title: "Season 0 Kill Leader",
        type: "kill_leader",
        season: 0,
        teamName: findParentTeamName(starPlayer.id),
        details: "Awarded 'Apex Hunter' for recording the highest direct eliminations on the cyber grid in Season 0."
      });
      // boost history
      starPlayer.seasonHistory![0].kills = 142;
    }
  }

  return {
    season: 1,
    week: 1,
    split: 1,
    phase: "regular",
    proTeams,
    juniorTeams,
    players,
    classBalance: initialClassMultiplier,
    playedWeeksResults: {},
    playoffResult: null,
    logs,
    legendaryWeaponIds: LEGENDARY_WEAPONS_TEMPLATES.map(t => t.id),
    placedLegendaryIdsThisSeason: [],
    legendarySchedule: generateLegendarySchedule(),
    legendaryAlerts: [],
    selectedThemeIndex: 3, // Default High-Vis Canvas (or Overclocked Industrial!)
    historicalSplits: []
  };
}

export function generateLegendarySchedule() {
  const weapons = ["leg_excalibur", "leg_demon_lance", "leg_mjolnir", "leg_harpe", "leg_storm_god"];
  const slots: { split: number; week: number }[] = [];
  for (let w = 1; w <= 12; w++) {
    slots.push({ split: 1, week: w });
  }
  for (let w = 1; w <= 10; w++) {
    slots.push({ split: 2, week: w });
  }

  // Shuffle the slots
  const shuffledSlots = [...slots].sort(() => 0.5 - Math.random());

  const schedule: { weaponId: string; split: number; week: number }[] = [];
  
  // 5% chance that 2 appear in the same week
  const isDoubleWeek = Math.random() < 0.05;

  if (isDoubleWeek) {
    // 4 distinct weeks, 1st week gets 2 weapons, other 3 get 1 each
    const selectedWeeks = shuffledSlots.slice(0, 4);
    const shuffledWeapons = [...weapons].sort(() => 0.5 - Math.random());

    schedule.push({ weaponId: shuffledWeapons[0], split: selectedWeeks[0].split, week: selectedWeeks[0].week });
    schedule.push({ weaponId: shuffledWeapons[1], split: selectedWeeks[0].split, week: selectedWeeks[0].week });
    schedule.push({ weaponId: shuffledWeapons[2], split: selectedWeeks[1].split, week: selectedWeeks[1].week });
    schedule.push({ weaponId: shuffledWeapons[3], split: selectedWeeks[2].split, week: selectedWeeks[2].week });
    schedule.push({ weaponId: shuffledWeapons[4], split: selectedWeeks[3].split, week: selectedWeeks[3].week });
  } else {
    // 5 distinct weeks, 1 each
    const selectedWeeks = shuffledSlots.slice(0, 5);
    const shuffledWeapons = [...weapons].sort(() => 0.5 - Math.random());
    for (let i = 0; i < 5; i++) {
      schedule.push({ weaponId: shuffledWeapons[i], split: selectedWeeks[i].split, week: selectedWeeks[i].week });
    }
  }

  return schedule;
}
