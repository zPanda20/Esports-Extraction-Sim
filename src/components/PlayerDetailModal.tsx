import {awarenessRating,scanInterval} from '../v2/perception';
import {leaderStyle, callingRating} from '../v2/leadership';
import RoleIcon from './RoleIcon';
import {getTeamColors} from '../data/teamColors';
import React, { useMemo, useState } from "react";
import { X, Trophy, Award, Shield, Swords, Calendar, User, Zap, CircleDot, DollarSign, Activity, CheckCircle2, ShieldAlert, Handshake, AlertCircle } from "lucide-react";
import { PlayerState, TeamState, SimulatedMatchResult, GameState, CombatPersonality, MarketPersonality } from "../types";

export interface PlayerDetailModalProps {
  playerId: string;
  players: { [id: string]: PlayerState };
  proTeams: TeamState[];
  juniorTeams: TeamState[];
  onClose: () => void;
  season?: number;
  playedWeeksResults?: { [weekId: string]: SimulatedMatchResult[] };
  onClaimMilestone?: (playerId: string, milestoneId: string, prestigeBump: number, teamId: string | null) => void;
  onUpdateState?: (newState: GameState | ((prev: GameState) => GameState)) => void;
}

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  playerId,
  players,
  proTeams,
  juniorTeams,
  onClose,
  season = 1,
  playedWeeksResults = {},
  onClaimMilestone,
  onUpdateState,
}) => {
  const player = players[playerId];
  if (!player) return null;

  // Find current team
  const allTeams = [...proTeams, ...juniorTeams];
  const currentTeam = allTeams.find((t) => t.roster.includes(player.id) || t.benched.includes(player.id));
  const isBenched = currentTeam?.benched.includes(player.id);

  // --- CONTRACT EXTENSION SYSTEM STATES & LOGIC ---
  const [extensionBonus, setExtensionBonus] = useState<number>(60000);
  const [extResult, setExtResult] = useState<{ success: boolean; message: string } | null>(null);
  const [extError, setExtError] = useState<string | null>(null);

  const extensionProbability = useMemo(() => {
    if (!currentTeam || player.isRetired) return 0;
    
    // Base probability: 35%
    let prob = 35;
    
    // Bonus scaling: offering more bonus cash increases chance
    const bonusRatio = Math.min(1.5, extensionBonus / 60000); // Standard benchmark is $60k
    prob += (bonusRatio - 1) * 35; // Offers range from -35% to +17% based on money
    
    // prestige factor: more prestigious teams are more appealing
    const prestigeBonus = (currentTeam.prestige || 15) / 3.5; // up to +28% for 100 prestige
    prob += prestigeBonus;
    
    // Potential penalty: high potential players wanting to wait for a free agency payday
    const potentialPenalty = Math.max(0, player.potential - 50) * 0.45;
    prob -= potentialPenalty;
    
    // Age factor: younger prospects are eager to test their value on open market
    if (player.age < 25) {
      prob -= (25 - player.age) * 2.5;
    }

    // Personality dynamic impacts on contract decisions
    if (player.marketPersonality === "Loyal") {
      prob += 25; // 25% loyal bonus
    } else if (player.marketPersonality === "Mercenary") {
      // Driven entirely by cold hard cash!
      if (extensionBonus >= 90000) {
        prob += 20;
      } else if (extensionBonus <= 40000) {
        prob -= 30;
      } else {
        prob -= 15;
      }
    } else if (player.marketPersonality === "Ring Chaser") {
      // Prioritizes teams of high pedigree, or shuns weak ones
      if (currentTeam.prestige >= 60) {
        prob += 15;
      } else if (currentTeam.prestige < 35) {
        prob -= 30;
      }
    }
    
    return Math.max(10, Math.min(95, Math.round(prob)));
  }, [player, currentTeam, extensionBonus]);

  // Find candidate buyer teams dynamically representing the transfer market interest
  const potentialBuyers = useMemo(() => {
    if (!currentTeam) return [];
    
    return allTeams
      .filter(t => t.id !== currentTeam.id)
      .map(t => {
        const statsAvg = (player.aim + player.movement + player.decision_making + player.teamwork) / 4;
        const playerPower = statsAvg * 1100 + player.potential * 400;
        
        // 35% discount on buyout fee due to expiring run-down status
        const buyoutFee = Math.max(20000, Math.round(playerPower * 0.65 / 1000) * 1000);
        
        // Dynamic interest based on roster and class need
        const runsClass = t.roster.map(pId => players[pId]?.activeClass);
        const roleNeed = !runsClass.includes(player.activeClass);
        const hasBudget = t.finances.balance >= buyoutFee;
        
        let interestScore = 30;
        if (roleNeed) interestScore += 35;
        if (hasBudget) interestScore += 25;
        if (t.circuit === currentTeam.circuit) interestScore += 10;
        
        return {
          team: t,
          buyoutFee,
          interestScore
        };
      })
      .sort((a, b) => b.interestScore - a.interestScore)
      .slice(0, 3);
  }, [player, currentTeam, allTeams, players]);

  // Handle contract offer
  const handleOfferExtension = () => {
    if (!currentTeam || !onUpdateState) {
      setExtError("Session/Team state is not fully bound for transactions.");
      return;
    }
    
    if (currentTeam.finances.balance < extensionBonus) {
      setExtError(`Financial limit reached. This action calls for a $${extensionBonus.toLocaleString()} bonus, but the franchise account only holds $${currentTeam.finances.balance.toLocaleString()}.`);
      return;
    }
    
    const roll = Math.random() * 100;
    const accepted = roll <= extensionProbability;
    
    onUpdateState(prev => {
      const nextPlayers = { ...prev.players };
      const nextProTeams = { ...prev.proTeams };
      const nextJuniorTeams = { ...prev.juniorTeams };
      
      const p = nextPlayers[player.id];
      const isPro = !!nextProTeams[currentTeam.id];
      const t = isPro ? nextProTeams[currentTeam.id] : nextJuniorTeams[currentTeam.id];
      
      if (!p || !t) return prev;
      
      const nextLogs = [...(prev.logs || [])];
      
      if (accepted) {
        // Player accepts: +2 Seasons remaining, pay cash
        p.contract.duration = (p.contract.duration || 0) + 2;
        p.extensionOffered = true;
        p.refusedExtension = false;
        
        t.finances = {
          ...t.finances,
          balance: Math.max(0, t.finances.balance - extensionBonus)
        };
        
        nextLogs.push(`[CONTRACT_EXTENSION] SUCCESS: Athlete '${p.name}' accepted a +2 season contract extension with '${t.name}' with a $${extensionBonus.toLocaleString()} signing bonus.`);
        
        setExtResult({
          success: true,
          message: `🎉 EXTENSION SIGNED! ${p.name} accepted the offer! They bounds their future with ${t.name} for an additional +2 Seasons (New Duration: ${p.contract.duration} Seasons). Cash bonus of $${extensionBonus.toLocaleString()} transferred.`
        });
        setExtError(null);
      } else {
        // Player declines: set refusedExtension flag
        p.refusedExtension = true;
        p.extensionOffered = true;
        
        nextLogs.push(`[CONTRACT_EXTENSION] DECLINED: Athlete '${p.name}' rejected extension with '${t.name}' (bonus offer was $${extensionBonus.toLocaleString()}) and chose to run down their contract.`);
        
        setExtResult({
          success: false,
          message: `❌ OFFER REJECTED! ${p.name} rejected the extension. They chose to run down their contract to hit the open market in Free Agency. Motivation to trade/sell this player has increased!`
        });
        setExtError(null);
      }
      
      return {
        ...prev,
        players: nextPlayers,
        proTeams: nextProTeams,
        juniorTeams: nextJuniorTeams,
        logs: nextLogs
      };
    });
  };

  // Handle immediate relocation sale
  const handleExecuteQuickSale = (buyerId: string, buyoutFee: number) => {
    if (!currentTeam || !onUpdateState) return;
    
    onUpdateState(prev => {
      const nextPlayers = { ...prev.players };
      const nextProTeams = { ...prev.proTeams };
      const nextJuniorTeams = { ...prev.juniorTeams };
      
      const p = nextPlayers[player.id];
      const sellerIsPro = !!nextProTeams[currentTeam.id];
      const seller = sellerIsPro ? nextProTeams[currentTeam.id] : nextJuniorTeams[currentTeam.id];
      
      const buyerIsPro = !!nextProTeams[buyerId];
      const buyer = buyerIsPro ? nextProTeams[buyerId] : nextJuniorTeams[buyerId];
      
      if (!p || !seller || !buyer) return prev;
      
      const nextLogs = [...(prev.logs || [])];
      
      // Remove player from seller roster & benched
      seller.roster = seller.roster.filter(id => id !== player.id);
      seller.benched = seller.benched?.filter(id => id !== player.id) || [];
      
      // Seller collects buyout cash
      seller.finances = {
        ...seller.finances,
        balance: seller.finances.balance + buyoutFee
      };
      
      // Put player on buyer roster (or benched if 3-man active limits exceeded)
      const buyerActiveLimit = 3;
      if (buyer.roster.length < buyerActiveLimit) {
        buyer.roster.push(player.id);
      } else {
        if (!buyer.benched) buyer.benched = [];
        buyer.benched.push(player.id);
      }
      
      // Buyer pays buyout cash
      buyer.finances = {
        ...buyer.finances,
        balance: Math.max(0, buyer.finances.balance - buyoutFee)
      };
      
      // Update contract affiliation & reset contract term on transfer
      p.contract.parentTeamId = buyer.id;
      p.contract.duration = 2; // signed 2 splits term
      p.refusedExtension = false;
      p.extensionOffered = false;
      
      nextLogs.push(`[TRANSFER] QUICK SALE: Athlete '${p.name}' sold by '${seller.name}' to '${buyer.name}' for $${buyoutFee.toLocaleString()} key-bonus settlement.`);
      
      setExtResult({
        success: true,
        message: `🤝 RELOCATION COMPLETE! ${p.name} has been sold to ${buyer.name} for a settlement fee of $${buyoutFee.toLocaleString()}. Franchise balances have been credited.`
      });
      setExtError(null);
      
      return {
        ...prev,
        players: nextPlayers,
        proTeams: nextProTeams,
        juniorTeams: nextJuniorTeams,
        logs: nextLogs
      };
    });
  };

  // --- END OF CONTRACT EXTENSION FIELDS ---

  // Milestone structure
  const milestones = useMemo(() => {
    const hasLegendaryExfil = (() => {
      if (player.unlockedMilestones?.includes("first_legendary_exfil")) {
        return true;
      }
      if (player.isLegendaryCarrier) {
        return true;
      }
      if (playedWeeksResults) {
        return (Object.values(playedWeeksResults) as SimulatedMatchResult[][]).some(matches =>
          matches.some(m => m.legendaryExfilStatus === "exfiled" && m.legendaryExfilPlayerName === player.name)
        );
      }
      return false;
    })();

    return [
      {
        id: "25_kills",
        title: "25th Kill Initiate",
        description: "Official slayer status. Log 25 or more grid casualties.",
        requiredValue: 25,
        currentValue: player.history.career.kills || 0,
        prestigeBump: 2,
        badgeColor: "border-sky-500/25 text-sky-400 bg-sky-950/10",
      },
      {
        id: "100_kills",
        title: "100th Kill Apex Marksman",
        description: "Supreme sector dominance. Register 100 combat eliminations.",
        requiredValue: 100,
        currentValue: player.history.career.kills || 0,
        prestigeBump: 5,
        badgeColor: "border-rose-500/35 text-rose-400 bg-rose-950/10",
      },
      {
        id: "10_exfils",
        title: "10th Clean Extraction",
        description: "Survival specialist. Register 10 successful grid extractions.",
        requiredValue: 10,
        currentValue: player.history.career.extractions || 0,
        prestigeBump: 2,
        badgeColor: "border-emerald-500/25 text-emerald-400 bg-emerald-950/10",
      },
      {
        id: "50_exfils",
        title: "50th Extraction Legend",
        description: "Frictionless escape asset. Complete 50 career grid extractions.",
        requiredValue: 50,
        currentValue: player.history.career.extractions || 0,
        prestigeBump: 5,
        badgeColor: "border-amber-500/35 text-amber-500 bg-amber-950/10",
      },
      {
        id: "100k_damage",
        title: "100k Energy Damage Yield",
        description: "Massive thermal shield stress logged. Melt standard energy buffers.",
        requiredValue: 100000,
        currentValue: player.history.career.damage || 0,
        prestigeBump: 3,
        badgeColor: "border-indigo-500/20 text-indigo-400 bg-indigo-950/10",
      },
      {
        id: "first_legendary_exfil",
        title: "Legendary Relic Salvage",
        description: "Extract a mythical weapon drop to complete an asset recovery.",
        requiredValue: 1,
        currentValue: hasLegendaryExfil ? 1 : 0,
        prestigeBump: 10,
        badgeColor: "border-purple-500/30 text-purple-400 bg-purple-950/10",
      },
    ];
  }, [player, playedWeeksResults]);

  const getMilestoneProgress = (milestone: typeof milestones[0]) => {
    const current = milestone.currentValue;
    const required = milestone.requiredValue;
    if (current >= required) return 100;
    return Math.round((current / required) * 100);
  };

  // Stats horizontal bar color helper
  const getStatColor = (val: number) => {
    if (val >= 85) return "bg-rose-500 shadow-rose-900/40";
    if (val >= 70) return "bg-amber-500 shadow-amber-900/40";
    if (val >= 50) return "bg-sky-500 shadow-sky-900/40";
    return "bg-zinc-500 shadow-zinc-800/40";
  };

  // Safe extraction rate helper
  const getExtRate = (ext: number, deaths: number) => {
    const total = ext + deaths;
    if (total === 0) return 0;
    return Math.round((ext / total) * 100);
  };

  // Consolidate all trophies: retro and live simulated ones
  const trophies = player.trophies || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md select-none animate-in fade-in duration-200"
      id="global_player_modal_container"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto border-2 border-zinc-800 rounded-xl shadow-2xl flex flex-col font-mono"
        style={{
          background: "#0d0e12",
          borderColor: "rgba(255,165,0,0.15)",
          color: "#e2e8f0",
        }}
        onClick={(e) => e.stopPropagation()}
        id="player_detail_layout"
      >
        {/* UPPER TITLE DECK */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-850 bg-zinc-950/70 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center" id="character_avatar">
              <RoleIcon role={player.activeClass} color={getTeamColors([...proTeams,...juniorTeams].find(t=>t.roster.includes(player.id))?.name ?? "Free Agent")[0]} size={30}/>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black uppercase text-zinc-100 tracking-tight leading-none">
                  {player.name}
                </h2>
                {player.isRetired ? (
                  <span className="text-[9px] px-1.5 py-0.5 bg-zinc-800 text-zinc-400 font-bold rounded" id="player_retired_badge">
                    RETIRED S{player.retirementSeason}
                  </span>
                ) : (
                  <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/15 text-amber-400 font-extrabold rounded animate-pulse" id="player_active_badge">
                    ACTIVE ATHLETE
                  </span>
                )}
              </div>
              <p className="text-[10px] text-zinc-500 mt-0.5 uppercase tracking-wide leading-none">
                IGL: {leaderStyle(player)} ({callingRating(player)}) &bull; YEARS: {player.age} &bull; CIRCUIT: {player.circuit.toUpperCase()} &bull; ROLE: {player.activeClass.toUpperCase()}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 px-2 text-xs font-black rounded-md border border-zinc-800 hover:border-rose-500/50 hover:bg-rose-950/10 hover:text-rose-400 transition-all flex items-center gap-1 cursor-pointer"
            id="close_player_modal_btn"
          >
            <X className="w-4 h-4" /> CLOSE
          </button>
        </div>

        {/* CORE GRID BODY */}
        <div className="p-5 flex flex-col gap-6">
          {/* FRANCHISE CONTRACT OVERVIEW CARD */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 bg-zinc-900/30 border border-zinc-850 rounded-lg flex flex-col gap-1">
              <span className="text-[8.5px] text-zinc-500 uppercase tracking-widest font-bold">CURRENT FRANCHISE</span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xl">🛡️</span>
                <div>
                  <span className="text-sm font-black text-white block leading-tight">
                    {currentTeam ? currentTeam.name : "UNAFFILIATED"}
                  </span>
                  {currentTeam && (
                    <span className="text-[8.5px] text-zinc-500 font-bold block mt-0.5">
                      {isBenched ? "BENCHED RESERVES" : "ACTIVE TRIO"} &bull; {currentTeam.circuit.toUpperCase()} CIRCUIT
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/30 border border-zinc-850 rounded-lg flex flex-col gap-1">
              <span className="text-[8.5px] text-zinc-500 uppercase tracking-widest font-bold">CONTRACT METRICS</span>
              <div className="flex items-center gap-2 mt-0.5">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <div>
                  <span className="text-sm font-black text-white block leading-tight">
                    ${(player.contract.value || 0).toLocaleString()} <span className="text-[9px] text-zinc-500 uppercase">/ SPLIT</span>
                  </span>
                  <span className="text-[8.5px] text-zinc-500 font-bold block mt-0.5">
                    DURATION: {Math.max(1, player.contract.duration)} SEASONS REMAINING
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-zinc-900/30 border border-zinc-850 rounded-lg flex flex-col gap-1">
              <span className="text-[8.5px] text-zinc-500 uppercase tracking-widest font-bold">EQUIPPED ARMAMENT</span>
              <div className="flex items-center gap-2 mt-0.5">
                <Swords className="w-5 h-5 text-rose-400" />
                <div>
                  <span className="text-[11px] font-black text-white block leading-tight uppercase truncate max-w-[200px]">
                    {player.equippedWeapon1 ? player.equippedWeapon1.name : "STANDARD ISSUE SCRAP"}
                  </span>
                  <span className="text-[8.5px] text-zinc-550 block mt-0.5">
                    TIER: {player.equippedWeapon1 ? player.equippedWeapon1.tier : 1} MODIFIER: +{player.equippedWeapon1 ? player.equippedWeapon1.modifier : 0}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ATHLETE PERSONALITY PROFILE */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3" id="athlete_personality_profile_grid">
            <div className="p-3.5 bg-zinc-950/45 border border-zinc-850/80 rounded-lg flex flex-col gap-1 hover:border-amber-500/20 transition-all">
              <span className="text-[8px] text-amber-500 font-extrabold uppercase tracking-widest font-mono">Combat Behavior Profile</span>
              <div className="flex items-start gap-2.5 mt-1">
                <span className="text-sm mt-0.5">⚔️</span>
                <div>
                  <span className="text-[11px] font-black text-white block leading-tight uppercase tracking-wide">
                    {player.personality || "Calculated"} STATUS
                  </span>
                  <span className="text-[9.5px] text-zinc-400 block mt-1 leading-normal font-sans">
                    {player.personality === "Aggressive" && "💥 Overrides passive loops to actively seek out firefighting skirmishes. Grants +4 Aim bonus in shootouts but carries a minor -2 penalty to standoff coordination."}
                    {player.personality === "Calm" && "🧘 Cool-headed tactician under suppression. Boosts average squad standoff decision-making by +6 to steady exfil checks."}
                    {player.personality === "Risky" && "🎲 Unpredictable high-stakes fighter. Boosts muzzle Aim by +2 but prone to overextends, triggering a -4 penalty to standoff checks."}
                    {player.personality === "Calculated" && "📐 High situational decision-making priority. Restructures lines for a clean +8 boost to standoff coordination and bypasses raw 50/50 risk."}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-zinc-950/45 border border-zinc-850/80 rounded-lg flex flex-col gap-1 hover:border-teal-500/20 transition-all">
              <span className="text-[8px] text-teal-400 font-extrabold uppercase tracking-widest font-mono">Market Alignment Profile</span>
              <div className="flex items-start gap-2.5 mt-1">
                <span className="text-sm mt-0.5">💼</span>
                <div>
                  <span className="text-[11px] font-black text-white block leading-tight uppercase tracking-wide">
                    {player.marketPersonality || "Standard"} ALIGNMENT
                  </span>
                  <span className="text-[9.5px] text-zinc-400 block mt-1 leading-normal font-sans">
                    {player.marketPersonality === "Loyal" && "🤝 Loyal Guardian: Grants a sturdy +25% contract extension acceptance multiplier and prefers staying with current team."}
                    {player.marketPersonality === "Mercenary" && "💰 Mercenary Operator: Demands competitive signing bonuses. Cheap offers insult them (-30%) but signs easily for highest offers (+20%)."}
                    {player.marketPersonality === "Ring Chaser" && "🏆 Trophy Tracker: Craves championship status. Boosts stay chance by +15% on high-prestige rosters, but rejects extensions under poor standings (-30%)."}
                    {player.marketPersonality === "Standard" && "⚖️ Professional Balanced: Follows standard agency trends and logical value-prestige ratios without core biases."}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-zinc-950/45 border border-zinc-850/80 rounded-lg flex flex-col gap-1 hover:border-violet-500/20 transition-all">
              <span className="text-[8px] text-violet-400 font-extrabold uppercase tracking-widest font-mono">Tactical Playbook Profile</span>
              <div className="flex items-start gap-2.5 mt-1">
                <span className="text-sm mt-0.5">📋</span>
                <div>
                  <span className="text-[11px] font-black text-white block leading-tight uppercase tracking-wide">
                    {player.preferredTactic || "Balanced"} PREFERENCE
                  </span>
                  <span className="text-[9.5px] text-zinc-400 block mt-1 leading-normal font-sans">
                    {player.preferredTactic === "Aggressive" && "💥 Aggressive play: Focuses on quick entry duels and skirmishes. Boosts direct firefight combat performance."}
                    {player.preferredTactic === "Defensive" && "🛡️ Defensive posture: Prioritizes holding angles and team defense. Boosts defensive survival capacity."}
                    {player.preferredTactic === "Tactical" && "🧠 Tactical setup: Leverages utility flank rotations. Boosts general decision making and movement synergy."}
                    {player.preferredTactic === "Balanced" && "⚖️ Balanced response: Adapts dynamically to general combat layouts of the roster without strong playbook bias."}
                    <div className="mt-1 text-[8.5px] text-violet-300 font-mono font-bold uppercase">
                      Synergy: +15 ESR for 2 matching, +45 ESR for 3 matching.
                    </div>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* FRANCHISE CONTRACT DELEGATION DESK */}
          {!player.isRetired && currentTeam && (
            <div className="p-4 border rounded-xl bg-black/35 backdrop-blur-sm border-zinc-800 flex flex-col gap-4" id="contract_extension_management_desk">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-zinc-805 pb-3">
                <div>
                  <h3 className="text-xs font-black uppercase text-zinc-100 tracking-wider flex items-center gap-2 font-mono">
                    <Handshake className="w-4 h-4 text-emerald-400 shrink-0" /> FRANCHISE CONTRACT EXTENSION & TRADE DESK
                  </h3>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Negotiate extensions or coordinate emergency player buyouts before the final season termination.
                  </p>
                </div>
                
                {/* STATUS DECK ACCENTS */}
                <span className="font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded font-bold">
                  CLUB BUDGET: <span className="text-emerald-400 font-extrabold">${currentTeam.finances.balance.toLocaleString()}</span>
                </span>
              </div>

              {/* ACTION FEEDBACK DISPLAY */}
              {extError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg text-xs font-mono flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{extError}</span>
                </div>
              )}

              {extResult && (
                <div className={`p-3 border rounded-lg text-xs font-mono flex items-start gap-2 ${extResult.success ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-amber-500/10 border-amber-500/20 text-amber-500"}`}>
                  <CircleDot className="w-4 h-4 shrink-0 mt-0.5 animate-pulse" />
                  <span>{extResult.message}</span>
                </div>
              )}

              {/* TWO MODE DECISIONS */}
              {player.contract.duration <= 1 ? (
                // 1. FINAL SEASON LOCKOUT WARNING/BUYOUT RELOCATION SCREEN
                <div className="flex flex-col gap-3">
                  <div className="p-3 rounded-lg border border-rose-500/20 bg-rose-500/5 text-xs text-rose-300 leading-relaxed font-mono">
                    ⚠️ <strong>FINAL SEASON RESTRICTION:</strong> This athlete's contract has hit its final season (Duration: {player.contract.duration} remaining). The split transfer bylaws forbid late-stage extension offers. They are committed to testing open Free Agency at the end of the split.
                  </div>

                  {/* Motivates trade block listing or emergency quick sale */}
                  <div className="p-4 bg-zinc-900/40 rounded-xl border border-dashed border-zinc-800 flex flex-col gap-3">
                    <div className="flex justify-between items-center pb-2 border-b border-zinc-805">
                      <span className="text-[10px] text-zinc-350 font-bold uppercase tracking-wider flex items-center gap-1.5 font-mono">
                        🔒 EMERGENCY TRADE BUYOUT OPTIONS
                      </span>
                      <span className="text-[9px] text-amber-400 font-mono animate-pulse font-bold">MOTIVATED BUYERS DETECTED</span>
                    </div>
                    
                    <p className="text-[10px] text-zinc-400">
                      We must move fast to salvage cash asset value before this athlete's contract fully runs out and they depart on a free transfer of $0. Below are active AI team buyouts interested in immediate settlement:
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-1 font-mono">
                      {potentialBuyers.map(({ team: buyerTeam, buyoutFee, interestScore }) => (
                        <div key={buyerTeam.id} className="p-3 rounded-lg bg-black/20 border border-zinc-850 hover:border-zinc-700 transition flex flex-col gap-2 justify-between">
                          <div>
                            <span className="text-[10px] font-black text-white block truncate">{buyerTeam.name}</span>
                            <span className="text-[8.5px] text-zinc-500 font-bold block mt-0.5 uppercase">
                              Interest Level: <span className="text-amber-500">{interestScore}%</span>
                            </span>
                          </div>
                          <div>
                            <span className="text-xs font-black text-emerald-400 block pb-1 border-b border-zinc-850/30">
                              Buyout Offer: ${buyoutFee.toLocaleString()}
                            </span>
                            <button
                              onClick={() => handleExecuteQuickSale(buyerTeam.id, buyoutFee)}
                              className="w-full mt-2 py-1 px-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-black hover:border-transparent transition rounded border border-emerald-500/20 text-[9px] font-bold uppercase tracking-wider cursor-pointer font-bold font-mono"
                            >
                              Sell Player
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : player.refusedExtension ? (
                // 2. REFUSED EXTENSION -> RUNNING DOWN CONTRACT -> RELOCATION OPTION ACTIVE
                <div className="flex flex-col gap-4">
                  <div className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 text-xs text-amber-300 leading-relaxed font-mono">
                    ⚠️ <strong>ATHLETE DECLINED RENEWAL:</strong> {player.name} chose to run down this contract and test the open market. Direct contract extensions are permanently closed. Sell them immediately to salvage value before they enter free agency for $0!
                  </div>

                  {/* Immediate Transfer Buyout Relocation Desk */}
                  <div className="p-4 bg-zinc-900/40 rounded-xl border border-dashed border-zinc-800 flex flex-col gap-3">
                    <div className="flex justify-between items-center pb-2 border-b border-zinc-805">
                      <span className="text-[10px] text-zinc-350 font-bold uppercase tracking-wider flex items-center gap-1.5 font-mono">
                        ⚡ RELOCATION & BUYOUT DESK
                      </span>
                      <span className="text-[9px] text-amber-500 font-mono animate-bounce font-bold tracking-tight">HIGH TRADING MOTIVATION</span>
                    </div>

                    <p className="text-[10px] text-zinc-400">
                      Because this athlete is running down their contract, the franchise is highly motivated to sell them before they walk away. The following AI clubs have submitted cash buyout proposals:
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-1 font-mono">
                      {potentialBuyers.map(({ team: buyerTeam, buyoutFee, interestScore }) => (
                        <div key={buyerTeam.id} className="p-3 rounded-lg bg-black/20 border border-zinc-850 hover:border-zinc-700 transition flex flex-col gap-2 justify-between">
                          <div>
                            <span className="text-[10px] font-black text-zinc-100 block truncate leading-tight">{buyerTeam.name}</span>
                            <span className="text-[8.5px] text-zinc-500 font-bold block mt-0.5 uppercase">
                              Interest Rank: <span className="text-amber-500 font-black">{interestScore}/100</span>
                            </span>
                          </div>
                          <div>
                            <span className="text-xs font-black text-emerald-400 block pb-1 border-b border-zinc-850/20">
                              Fee: ${buyoutFee.toLocaleString()}
                            </span>
                            <button
                              onClick={() => handleExecuteQuickSale(buyerTeam.id, buyoutFee)}
                              className="w-full mt-2 py-1.5 px-2 bg-teal-500/15 hover:bg-teal-500 hover:text-black hover:border-transparent transition rounded border border-teal-500/20 text-[9px] font-bold uppercase tracking-widest cursor-pointer font-mono"
                            >
                              SELL TO THIS CLUB
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                // 3. AVAILABLE FOR CONTRACT EXTENSION DESK (duration > 1 and not refused)
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  {/* Option Choice Selector (3 columns) */}
                  <div className="md:col-span-3 flex flex-col gap-3 font-mono">
                    <span className="text-[9px] text-zinc-500 uppercase tracking-wider font-bold">CHOOSE CASH SIGNING BONUS LEVEL:</span>
                    
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { amt: 35000, label: "STANDARD", desc: "Low commitment bonus" },
                        { amt: 70000, label: "PREMIUM", desc: "Balanced offer option" },
                        { amt: 120000, label: "FRANCHISE", desc: "Highly persuasive bonus" }
                      ].map(preset => (
                        <button
                          key={preset.amt}
                          onClick={() => {
                            setExtensionBonus(preset.amt);
                            setExtError(null);
                          }}
                          className={`p-2.5 rounded-lg border text-left flex flex-col gap-1 transition-all cursor-pointer ${extensionBonus === preset.amt ? "bg-emerald-500/10 border-emerald-500 text-white" : "bg-black/25 border-zinc-850 text-zinc-400 hover:border-zinc-700 hover:text-white"}`}
                        >
                          <span className="text-[9px] font-black uppercase leading-none tracking-tight">{preset.label}</span>
                          <span className="text-xs font-black text-emerald-400 leading-none block border-b border-zinc-850 pb-1 mt-0.5">${preset.amt.toLocaleString()}</span>
                          <span className="text-[8px] text-zinc-500 font-sans font-medium hover:text-zinc-400 leading-tight mt-0.5">{preset.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Accept Probability Index Metrics (2 columns) */}
                  <div className="md:col-span-2 flex flex-col justify-between p-3.5 rounded-xl border border-zinc-850 bg-black/15 font-mono">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-black block leading-none">NEGOTIATION OUTLOOK</span>
                      
                      <div className="flex items-baseline gap-1 mt-2">
                        <span className="text-3xl font-black text-zinc-100">{extensionProbability}%</span>
                        <span className="text-[9px] text-zinc-500 uppercase font-black">CHANCE</span>
                      </div>
                      
                      <span className="text-[8px] text-zinc-500 font-sans leading-tight mt-1 mb-2 block font-normal">
                        Determined by athlete potential, current franchise prestige, age, and signing bonus cash.
                      </span>
                    </div>

                    <button
                      onClick={handleOfferExtension}
                      className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-[10px] tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950/20 hover:scale-[1.01] cursor-pointer"
                    >
                      Propose +2 Season Extension
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* LEFT BLOCK: ABILITIES & RADAR-STYLE HORIZONTAL METERS */}
            <div className="p-4 bg-zinc-900/10 border border-zinc-850 rounded-lg flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-dashed border-zinc-850 pb-2">
                <h3 className="text-xs font-black uppercase text-amber-500 tracking-wider flex items-center gap-1.5 font-mono">
                  <Activity className="w-4 h-4 text-amber-500 shrink-0" /> PHYSICAL COMPETENCY METERS
                </h3>
                <span className="text-[9px] text-zinc-500 uppercase tracking-tight">ATTRIBUTES SCALED 10–100</span>
              </div>

              <div className="flex flex-col gap-4">
                {/* AIM */}
                <div className="flex flex-col gap-1.5" id="attr_aim_row">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-zinc-150 font-bold uppercase tracking-tight">AIM EFFICIENCY</span>
                    <span className="text-sm font-black text-zinc-100">{player.aim}</span>
                  </div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 relative overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-300 ${getStatColor(player.aim)}`} style={{ width: `${player.aim}%` }} />
                  </div>
                  <span className="text-[8px] text-zinc-550 font-sans leading-none block">
                    Influences probability of registering direct shield damage to active grids.
                  </span>
                </div>

                {/* MOVEMENT */}
                <div className="flex flex-col gap-1.5" id="attr_mvmt_row">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-zinc-150 font-bold uppercase tracking-tight">TACTICAL MOVEMENT</span>
                    <span className="text-sm font-black text-zinc-100">{player.movement}</span>
                  </div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 relative overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-300 ${getStatColor(player.movement)}`} style={{ width: `${player.movement}%` }} />
                  </div>
                  <span className="text-[8px] text-zinc-550 font-sans leading-none block">
                    Increases movement speed and makes incoming shots harder to land.
                  </span>
                </div>

                {/* DECISION MAKING */}
                <div className="flex flex-col gap-1.5" id="attr_decision_row">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-zinc-150 font-bold uppercase tracking-tight">DECISION PROCESSING</span>
                    <span className="text-sm font-black text-zinc-100">{player.decision_making}</span>
                  </div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 relative overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-300 ${getStatColor(player.decision_making)}`} style={{ width: `${player.decision_making}%` }} />
                  </div>
                  <span className="text-[8px] text-zinc-550 font-sans leading-none block">
                    Dictates safe positioning choices and correct extraction trigger timers.
                  </span>
                </div>

                <div className="flex flex-col gap-1.5" id="attr_awareness_row">
                  <div className="flex justify-between items-baseline"><span className="text-xs font-bold uppercase">AWARENESS</span><span className="text-sm font-black">{awarenessRating(player)}</span></div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 overflow-hidden"><div className={getStatColor(awarenessRating(player))+' h-full'} style={{width:awarenessRating(player)+'%'}}/></div>
                  <span className="text-[10px] opacity-75">Checks surroundings every {scanInterval(awarenessRating(player)).toFixed(1)}s. Sight is directional; nearby hearing works through cover.</span>
                </div>
                {/* TEAMWORK */}
                <div className="flex flex-col gap-1.5" id="attr_teamwork_row">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-zinc-150 font-bold uppercase tracking-tight">ROSTER COHESION</span>
                    <span className="text-sm font-black text-zinc-100">{player.teamwork}</span>
                  </div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 relative overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-300 ${getStatColor(player.teamwork)}`} style={{ width: `${player.teamwork}%` }} />
                  </div>
                  <span className="text-[8px] text-zinc-550 font-sans leading-none block">
                    Improves squad coordination, shared targets, and supporting movement.
                  </span>
                </div>

                {/* AGGRESSION */}
                <div className="flex flex-col gap-1.5" id="attr_agg_row">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-zinc-150 font-bold uppercase tracking-tight">COMBAT HYPER-AGGRESSION</span>
                    <span className="text-sm font-black text-zinc-100">{Math.round(player.aggression * 100)}%</span>
                  </div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 relative overflow-hidden">
                    <div className="h-full rounded-full bg-rose-600 shadow shadow-rose-900/40 transition-all duration-300" style={{ width: `${player.aggression * 100}%` }} />
                  </div>
                  <span className="text-[8px] text-zinc-550 font-sans leading-none block">
                    Determines high-probability engagement seeks. High rate forces engagement over exfil.
                  </span>
                </div>

                {/* POTENTIAL */}
                <div className="flex flex-col gap-1.5" id="attr_potential_row">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-zinc-150 font-bold uppercase tracking-tight">EVOLUTION LIMIT (POTENTIAL)</span>
                    <span className="text-sm font-black text-emerald-400">{player.potential} / 100</span>
                  </div>
                  <div className="w-full bg-zinc-850/60 rounded-full h-2 relative overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500 shadow shadow-emerald-950/40 transition-all duration-300" style={{ width: `${player.potential}%` }} />
                  </div>
                  <span className="text-[8px] text-emerald-550/70 font-sans leading-none block">
                    Limits physical evolutions and regression resistance modifiers during offseason progression.
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT BLOCK: THE TROPHY CABINET */}
            <div className="p-4 bg-zinc-900/10 border border-zinc-850 rounded-lg flex flex-col gap-4">
              <div className="border-b border-dashed border-zinc-850 pb-2">
                <h3 className="text-xs font-black uppercase text-amber-500 tracking-wider flex items-center gap-1.5 font-mono">
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" /> INDIVIDUAL TROPHY CABINET
                </h3>
              </div>

              {trophies.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 border border-dashed border-zinc-850 rounded-lg bg-zinc-950/20 text-center text-zinc-650 font-mono gap-1.5" id="trophy_cabinet_empty">
                  <span className="text-2xl animate-pulse">🏆</span>
                  <span className="text-[10px] font-black uppercase tracking-wider block mt-1">CABINET CURRENTLY VACANT</span>
                  <p className="text-[9px] text-zinc-500 max-w-[240px] leading-tight leading-relaxed">
                    This athlete has not secured any standings wins, playoff wins, or seasonal sniper awards yet. Simulate further weeks for contact.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" id="player_cabinet_cups_grid">
                  {trophies.map((tr) => (
                    <div
                      key={tr.id}
                      className={`p-3 border rounded flex flex-col gap-1.5 relative overflow-hidden transition-all duration-300 bg-black/40 hover:bg-black/60`}
                      style={{
                        borderColor:
                          tr.type === "split_win" ? "rgba(239, 68, 68, 0.3)" : 
                          tr.type === "standings_win" ? "rgba(59, 130, 246, 0.3)" : 
                          "rgba(234, 179, 8, 0.3)",
                      }}
                      id={`trophy_card_${tr.id}`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border`}
                          style={{
                            background:
                              tr.type === "split_win" ? "rgba(239,68,68,0.1)" : 
                              tr.type === "standings_win" ? "rgba(59,130,246,0.1)" : 
                              "rgba(234,179,8,0.1)",
                            borderColor:
                              tr.type === "split_win" ? "#EF4444" : 
                              tr.type === "standings_win" ? "#3B82F6" : 
                              "#EAB308",
                            color:
                              tr.type === "split_win" ? "#F87171" : 
                              tr.type === "standings_win" ? "#60A5FA" : 
                              "#FBBF24",
                          }}
                        >
                          {tr.type === "split_win" ? <Swords className="w-3.5 h-3.5" /> : 
                           tr.type === "standings_win" ? <Shield className="w-3.5 h-3.5" /> : 
                           <Trophy className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <span className="text-[8px] font-black uppercase tracking-wider block opacity-70"
                                style={{
                                  color:
                                    tr.type === "split_win" ? "#EF4444" : 
                                    tr.type === "standings_win" ? "#3B82F6" : 
                                    "#EAB308"
                                }}>
                            {tr.type === "split_win" ? "PLAYOFFS CHAMPION" : 
                             tr.type === "standings_win" ? "STANDINGS LEADER" : 
                             "APEX ELIMINATOR"}
                          </span>
                          <h4 className="text-[10.5px] font-black text-zinc-150 uppercase font-mono tracking-tight leading-none">
                            {tr.title}
                          </h4>
                        </div>
                      </div>

                      <p className="text-[9.5px] text-zinc-400 leading-normal font-sans pt-1 border-t border-zinc-850/45">
                        {tr.details}
                      </p>

                      <div className="text-[8px] text-zinc-500 font-mono mt-auto flex justify-between">
                        <span>SEASON {tr.season} {tr.split ? `• SPLIT ${tr.split}` : ""}</span>
                        <span className="font-bold opacity-75">{tr.teamName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* MILESTONE TRACKER SECTION */}
          <div className="p-4 bg-zinc-900/10 border border-zinc-850 rounded-lg flex flex-col gap-4 font-mono" id="player_milestone_tracker_section">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-dashed border-zinc-850 pb-2">
              <h3 className="text-xs font-black uppercase text-amber-500 tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500 shrink-0" /> ATHLETE CAREER MILESTONE TRACKER
              </h3>
              <p className="text-[9px] text-zinc-500 uppercase tracking-wider">
                UNLOCKED BY METRIC PERFORMANCE &bull; REWARDS REPUTATION PRESTIGE
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="player_milestone_cards_grid">
              {milestones.map((m) => {
                const progressPercent = getMilestoneProgress(m);
                const isCompleted = m.currentValue >= m.requiredValue;
                const isClaimed = player.unlockedMilestones?.includes(m.id);

                return (
                  <div
                    key={m.id}
                    className={`p-3.5 border rounded-lg flex flex-col justify-between gap-3 relative transition-all bg-black/40 hover:bg-black/60 ${
                      isClaimed
                        ? "border-emerald-500/20 bg-emerald-950/5 shadow-inner"
                        : isCompleted
                        ? "border-amber-500/30 bg-amber-500/[0.02]"
                        : "border-zinc-850 opacity-80"
                    }`}
                    id={`milestone_card_${m.id}`}
                  >
                    {/* Badge header */}
                    <div className="flex items-start gap-2.5">
                      <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${m.badgeColor}`} id={`milestone_icon_${m.id}`}>
                        {m.id.includes("kills") ? (
                          <Swords className="w-4 h-4 text-rose-400" />
                        ) : m.id.includes("exfils") ? (
                          <Shield className="w-4 h-4 text-emerald-450" />
                        ) : m.id.includes("legendary") ? (
                          <Trophy className="w-4 h-4 text-purple-400" />
                        ) : (
                          <Zap className="w-4 h-4 text-indigo-400" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-[11.5px] font-black text-zinc-150 uppercase tracking-tight leading-none truncate">
                            {m.title}
                          </h4>
                          {isClaimed && (
                            <span className="text-[8px] bg-emerald-500/15 text-emerald-400 font-extrabold rounded px-1 uppercase shrink-0 leading-none py-0.5" id={`milestone_claimed_badge_${m.id}`}>
                              CLAIMED
                            </span>
                          )}
                          {!isClaimed && isCompleted && (
                            <span className="text-[8px] bg-amber-500/15 text-amber-400 font-extrabold rounded px-1 uppercase shrink-0 leading-none py-0.5 animate-pulse" id={`milestone_unclaimed_badge_${m.id}`}>
                              READY
                            </span>
                          )}
                        </div>
                        <p className="text-[9.5px] text-zinc-500 leading-snug mt-1 font-sans">
                          {m.description}
                        </p>
                      </div>
                    </div>

                    {/* Progress slider */}
                    <div className="flex flex-col gap-1 text-[9.5px]" id={`milestone_progress_container_${m.id}`}>
                      <div className="flex justify-between items-center text-[9px] font-mono text-zinc-400">
                        <span>PROGRESS</span>
                        <span className="font-extrabold font-mono text-zinc-200">
                          {m.id === "first_legendary_exfil" ? (
                            isCompleted ? "SECURED (1 / 1)" : "PENDING (0 / 1)"
                          ) : (
                            `${m.currentValue.toLocaleString()} / ${m.requiredValue.toLocaleString()}`
                          )}
                        </span>
                      </div>
                      
                      <div className="w-full bg-zinc-900 rounded-full h-1.5 relative overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isClaimed ? "bg-emerald-500" : isCompleted ? "bg-amber-500" : "bg-zinc-700"
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Bottom Status Deck or Action Claim Button */}
                    <div className="pt-2 border-t border-zinc-850/60 flex items-center justify-between gap-1 mt-1">
                      <span className="text-[9px] text-zinc-500 font-mono uppercase">
                        REWARD: <strong className="text-amber-500 font-bold">+{m.prestigeBump} prestige</strong>
                      </span>

                      {isClaimed ? (
                        <div className="flex items-center gap-1 text-emerald-400 text-[10px] font-black uppercase">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>RECORDED</span>
                        </div>
                      ) : isCompleted ? (
                        currentTeam ? (
                          <button
                            onClick={() => {
                              if (onClaimMilestone) {
                                onClaimMilestone(player.id, m.id, m.prestigeBump, currentTeam.id);
                              }
                            }}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-450 active:scale-95 text-slate-950 hover:text-black font-extrabold text-[9px] uppercase rounded transition-all cursor-pointer flex items-center gap-1 shadow shadow-amber-900/10 focus:outline-none"
                            id={`btn_claim_milestone_${m.id}`}
                          >
                            <Zap className="w-3 h-3 text-slate-950 animate-bounce" />
                            CLAIM PRESTIGE
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 text-zinc-550 text-[9px] font-bold" title="Athlete must be signed to a franchise" id={`claim_unaffiliated_${m.id}`}>
                            <ShieldAlert className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            <span className="uppercase text-[8px] tracking-tight">UNCLAIMABLE (FREE AGENT)</span>
                          </div>
                        )
                      ) : (
                        <span className="text-[9px] text-zinc-600 uppercase font-extrabold tracking-tight">
                          IN PROGRESS
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* HISTORICAL TIMELINE: SEASON BY SEASON */}
          <div className="p-4 bg-zinc-900/10 border border-zinc-850 rounded-lg flex flex-col gap-3 font-mono">
            <h3 className="text-xs font-black uppercase text-amber-500 tracking-wider flex items-center gap-1.5 font-mono">
              <Calendar className="w-4 h-4 text-amber-500 shrink-0" /> INDIVIDUAL SEASONAL TIMELINE LOGS
            </h3>

            <div className="overflow-x-auto w-full border border-zinc-850 rounded bg-zinc-950/30" id="seasonal_timeline_table_wrapper">
              <table className="w-full text-left text-xs" style={{ borderCollapse: "collapse" }}>
                <thead>
                  <tr className="bg-zinc-900/60 border-b border-zinc-850 text-zinc-400 font-mono text-[9px] uppercase tracking-wider">
                    <th className="p-2.5">SEAS.</th>
                    <th className="p-2.5">AFFILIATION</th>
                    <th className="p-2.5">LEAGUE RANKING</th>
                    <th className="p-2.5 text-right">CYBER KILLS</th>
                    <th className="p-2.5 text-right">ENERGY DAMAGE</th>
                    <th className="p-2.5 text-right">DEATHS</th>
                    <th className="p-2.5 text-right">EXFILS</th>
                    <th className="p-2.5 text-right font-black">EXFIL RATE</th>
                  </tr>
                </thead>
                <tbody id="timeline_body_rows">
                  {/* Past Saved History */}
                  {player.seasonHistory && player.seasonHistory.length > 0 && (
                    player.seasonHistory.map((hist, index) => (
                      <tr key={index} className="border-b border-zinc-900 hover:bg-zinc-900/20 text-zinc-300">
                        <td className="p-2.5 font-extrabold text-amber-500">S{hist.season}</td>
                        <td className="p-2.5 font-bold uppercase">{hist.teamName}</td>
                        <td className="p-2.5">
                          {typeof hist.placement === "number" ? (
                            <span className="font-mono text-zinc-150">
                              Rank #{hist.placement}
                            </span>
                          ) : (
                            <span className="font-extrabold text-amber-400">
                              {hist.placement}
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 text-right font-bold text-zinc-200">{hist.kills}</td>
                        <td className="p-2.5 text-right text-zinc-350">{hist.damage.toLocaleString()}</td>
                        <td className="p-2.5 text-right text-zinc-500">{hist.deaths}</td>
                        <td className="p-2.5 text-right text-zinc-400">{hist.extractions}</td>
                        <td className="p-2.5 text-right font-black text-emerald-400">
                          {getExtRate(hist.extractions, hist.deaths)}%
                        </td>
                      </tr>
                    ))
                  )}

                  {/* ACTIVE CURRENT SEASON PERFORMANCE (ROW) */}
                  {!player.isRetired && (
                    <tr className="border-b border-zinc-900 hover:bg-zinc-900/25 bg-amber-500/5 text-zinc-200">
                      <td className="p-2.5 font-extrabold text-amber-500">
                        S{season}
                      </td>
                      <td className="p-2.5 font-extrabold uppercase">
                        {currentTeam ? currentTeam.name : "UNAFFILIATED"}
                        <span className="text-[8px] bg-amber-500/20 text-amber-400 rounded px-1 ml-1.5 font-black uppercase select-none inline-block">
                          ACTIVE
                        </span>
                      </td>
                      <td className="p-2.5 text-zinc-400 italic font-medium">Active Ledger...</td>
                      <td className="p-2.5 text-right font-extrabold text-amber-500">
                        {player.history.seasonal.kills}
                      </td>
                      <td className="p-2.5 text-right font-bold text-zinc-150">
                        {player.history.seasonal.damage.toLocaleString()}
                      </td>
                      <td className="p-2.5 text-right text-zinc-500">
                        {player.history.seasonal.deaths}
                      </td>
                      <td className="p-2.5 text-right text-zinc-400 font-bold">
                        {player.history.seasonal.extractions}
                      </td>
                      <td className="p-2.5 text-right font-black text-emerald-400">
                        {getExtRate(player.history.seasonal.extractions, player.history.seasonal.deaths)}%
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ClickablePlayerName: React.FC<{
  playerId: string;
  playerName: string;
  className?: string;
}> = ({ playerId, playerName, className }) => {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        window.dispatchEvent(
          new CustomEvent("view-player", { detail: { playerId } })
        );
      }}
      className={`hover:text-amber-400 hover:underline cursor-pointer transition-colors text-left font-black tracking-tight ${
        className || ""
      }`}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        outline: "none",
        color: "inherit"
      }}
      title={`Inspect Athlete profile: ${playerName}`}
      id={`lnk_inspect_player_${playerId}`}
    >
      {playerName}
    </button>
  );
};
