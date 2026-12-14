import RoleIcon from './RoleIcon';
import {getTeamColors} from '../data/teamColors';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { PlayerState, TeamState, ClassType, getClassAbbrev } from "../types";
import { User, Shield, Search, TrendingUp, DollarSign, ArrowRightLeft, Award } from "lucide-react";
import { ClickablePlayerName } from "./PlayerDetailModal";

interface PlayerManifestProps {
  players: { [id: string]: PlayerState };
  proTeams: TeamState[];
  juniorTeams: TeamState[];
  onExecuteCallUp: (playerId: string, proTeamId: string) => void;
}

export default function PlayerManifest({ 
  players, 
  proTeams, 
  juniorTeams,
  onExecuteCallUp 
}: PlayerManifestProps) {
  const [roleFilter, setRoleFilter] = useState<ClassType | "all">("all");
  const [circuitFilter, setCircuitFilter] = useState<"pro" | "junior" | "free_agent" | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [targetProTeamId, setTargetProTeamId] = useState<string>("");
  const [scoutingTab, setScoutingTab] = useState<"database" | "leaderboards">("database");
  const [leaderboardScope, setLeaderboardScope] = useState<"seasonal" | "career">("career");
  const [leaderboardCircuit, setLeaderboardCircuit] = useState<"all" | "pro" | "junior">("all");

  const allPlayersList = Object.values(players).filter(p => !p.isRetired);

  const getPlayerTeamName = (player: PlayerState) => {
    const parentTeamId = player.contract.parentTeamId;
    return proTeams.find(t => t.id === parentTeamId)?.name 
      || juniorTeams.find(t => t.id === parentTeamId)?.name 
      || "Free Agent";
  };

  const getPlayerNemesisName = (player: PlayerState) => {
    if (!player.nemesisStats) return null;
    let worstNemesisId = "";
    let maxDeathsToThem = 0;

    Object.entries(player.nemesisStats).forEach(([otherId, stats]) => {
      if (stats.deathsToThem > maxDeathsToThem) {
        maxDeathsToThem = stats.deathsToThem;
        worstNemesisId = otherId;
      }
    });

    if (maxDeathsToThem >= 1) {
      const nemesisObj = players[worstNemesisId];
      if (nemesisObj) {
        return { name: nemesisObj.name, count: maxDeathsToThem };
      }
    }
    return null;
  };

  const leaderboardPlayers = allPlayersList.filter(p => {
    if (leaderboardCircuit === "all") return true;
    return p.circuit === leaderboardCircuit;
  });

  const topKills = [...leaderboardPlayers]
    .sort((a, b) => b.history[leaderboardScope].kills - a.history[leaderboardScope].kills)
    .slice(0, 10);

  const topDamage = [...leaderboardPlayers]
    .sort((a, b) => b.history[leaderboardScope].damage - a.history[leaderboardScope].damage)
    .slice(0, 10);

  // Filter & Search
  const filteredPlayers = allPlayersList.filter(p => {
    const matchesRole = roleFilter === "all" || p.activeClass === roleFilter;
    let matchesCircuit = true;
    if (circuitFilter === "pro") {
      matchesCircuit = p.circuit === "pro" && !!p.contract.parentTeamId && p.contract.parentTeamId !== "";
    } else if (circuitFilter === "junior") {
      matchesCircuit = p.circuit === "junior" && !!p.contract.parentTeamId && p.contract.parentTeamId !== "";
    } else if (circuitFilter === "free_agent") {
      matchesCircuit = !p.contract.parentTeamId || p.contract.parentTeamId === "";
    }
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesCircuit && matchesSearch;
  });

  // Sort descending by skills sum (Power level)
  const sortedPlayers = [...filteredPlayers].sort((a, b) => {
    const powerA = a.aim + a.movement + a.decision_making + a.teamwork;
    const powerB = b.aim + b.movement + b.decision_making + b.teamwork;
    return powerB - powerA;
  });

  const selectedPlayer = selectedPlayerId ? players[selectedPlayerId] : null;

  const renderStatBar = (val: number, max: number = 100) => {
    const blocksCount = Math.round((val / max) * 10);
    const filled = "█".repeat(Math.max(0, Math.min(10, blocksCount)));
    const empty = "░".repeat(Math.max(0, Math.min(10, 10 - blocksCount)));
    return `${filled}${empty}`;
  };

  const handleCallUpSubmit = () => {
    if (!selectedPlayerId || !targetProTeamId) return;
    onExecuteCallUp(selectedPlayerId, targetProTeamId);
    setSelectedPlayerId(null);
    setTargetProTeamId("");
  };

  return (
    <div className="flex flex-col gap-6 font-mono text-xs" id="player_manifest_root">
      
      {/* Scouting Sub-navigation Tabs */}
      <div className="flex border rounded overflow-hidden max-w-md animate-fade-in" style={{ borderColor: "var(--text)" }} id="scouting_sub_tabs">
        <button
          onClick={() => setScoutingTab("database")}
          className={`flex-1 px-4 py-2.5 text-xs font-extrabold cursor-pointer transition uppercase`}
          style={{
            backgroundColor: scoutingTab === "database" ? "var(--text)" : "transparent",
            color: scoutingTab === "database" ? "var(--container)" : "var(--text)"
          }}
          id="scouting_tab_database_btn"
        >
          1. Athlete Database
        </button>
        <button
          onClick={() => setScoutingTab("leaderboards")}
          className={`flex-1 px-4 py-2.5 text-xs font-extrabold cursor-pointer transition uppercase`}
          style={{
            backgroundColor: scoutingTab === "leaderboards" ? "var(--text)" : "transparent",
            color: scoutingTab === "leaderboards" ? "var(--container)" : "var(--text)"
          }}
          id="scouting_tab_leaderboards_btn"
        >
          2. Player Leaderboard
        </button>
      </div>

      {scoutingTab === "database" ? (
        <>
          {/* Search Header Filters */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 border rounded-lg animate-fade-in" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            
            <div className="flex flex-wrap gap-2.5">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as any)}
                className="p-2 border outline-none w-36 uppercase rounded cursor-pointer font-bold"
                style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
                id="manifest_role_select"
              >
                <option value="all" style={{ backgroundColor: "var(--container)" }}>ALL ROLES</option>
                {Object.values(ClassType).map(role => (
                  <option key={role} value={role} style={{ backgroundColor: "var(--container)" }}>{role.toUpperCase()}</option>
                ))}
              </select>

              <select
                value={circuitFilter}
                onChange={(e) => setCircuitFilter(e.target.value as any)}
                className="p-2 border outline-none w-36 uppercase rounded cursor-pointer font-bold"
                style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
                id="manifest_circuit_select"
              >
                <option value="all" style={{ backgroundColor: "var(--container)" }}>ALL CIRCUITS</option>
                <option value="pro" style={{ backgroundColor: "var(--container)" }}>PRO ONLY</option>
                <option value="junior" style={{ backgroundColor: "var(--container)" }}>JUNIOR ONLY</option>
                <option value="free_agent" style={{ backgroundColor: "var(--container)" }}>FREE AGENTS</option>
              </select>
            </div>

            <div className="relative w-full md:w-64">
              <input
                type="text"
                placeholder="Scout cyber athlete..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full p-2 pl-8 border outline-none uppercase rounded tracking-wider font-bold"
                style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
                id="manifest_search_input"
              />
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-3" style={{ color: "var(--text)" }} />
            </div>

          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
            
            {/* Active Player Cards (LeftSide) */}
            <div className="lg:col-span-8 h-[550px] overflow-y-auto border rounded-lg pr-1.5 scrollbar-thin" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
                {sortedPlayers.slice(0, 50).map(player => {
                  const teamName = getPlayerTeamName(player);
                  const powerRating = player.aim + player.movement + player.decision_making + player.teamwork;

                  const isSelected = selectedPlayerId === player.id;

                  return (
                    <div 
                      key={player.id}
                      onClick={() => setSelectedPlayerId(player.id)}
                      className="p-4 border rounded-lg flex flex-col justify-between hover:bg-black/5 cursor-pointer transition-all duration-150"
                      style={{ 
                        borderColor: isSelected ? "var(--text)" : "rgba(0,0,0,0.15)",
                        borderWidth: isSelected ? "2px" : "1px",
                        backgroundColor: isSelected ? "var(--accent)" : "var(--bg)",
                        color: "var(--text)"
                      }}
                      id={`manifest_player_card_${player.id}`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex flex-col gap-1">
                          <div className="text-[9px] uppercase tracking-widest opacity-60 flex items-center gap-1">
                            <Shield className="w-2.5 h-2.5" /> {player.circuit.toUpperCase()} CIRCUIT
                          </div>
                          <h4 className="text-sm font-black truncate max-w-[150px]" style={{ color: "var(--text)" }}>
                            <ClickablePlayerName playerId={player.id} playerName={player.name} />
                          </h4>
                          <div className="text-[10px] mt-0.5 truncate max-w-[140px] uppercase opacity-75">
                            Franchise: <strong style={{ color: "var(--text)" }}>{teamName}</strong>
                          </div>
                          
                          {/* Combat & Market Personality Badges */}
                          <div className="flex flex-wrap gap-1 mt-1.5 font-mono text-[8px]" id={`player_personality_badges_${player.id}`}>
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500/90 border border-amber-500/15 font-bold uppercase">
                              ⚔️ {player.personality || "Calculated"}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-teal-500/10 text-teal-400 border border-teal-500/15 font-bold uppercase">
                              💼 {player.marketPersonality || "Standard"}
                            </span>
                          </div>

                          {(() => {
                            const nemesis = getPlayerNemesisName(player);
                            if (nemesis) {
                              return (
                                <div className="mt-1 select-none flex">
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[8.5px] font-black uppercase rounded bg-rose-500/10 text-rose-500 border border-rose-500/20">
                                    💀 NEMESIS: {nemesis.name}
                                  </span>
                                </div>
                              );
                            }
                            return null;
                          })()}
                        </div>

                        <div className="text-right">
                          <span className="px-2 py-0.5 border text-[9px] font-bold uppercase rounded" style={{ borderColor: "var(--text)", backgroundColor: isSelected ? "var(--bg)" : "transparent" }}>
                            <RoleIcon role={player.activeClass} color={getTeamColors(getPlayerTeamName(player))[0]} size={18}/> {player.activeClass}
                          </span>
                          <div className="text-[10px] mt-1 opacity-75">
                            Power: <strong style={{ color: "var(--text)" }}>{powerRating}</strong>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-4 text-[10px] opacity-90">
                        <div>
                          Combat: <strong style={{ color: "var(--text)" }}>{player.aim}</strong>
                        </div>
                        <div>
                          Evasion: <strong style={{ color: "var(--text)" }}>{player.movement}</strong>
                        </div>
                        <div>
                          Decisions: <strong style={{ color: "var(--text)" }}>{player.decision_making}</strong>
                        </div>
                        <div>
                          Aggression: <strong style={{ color: "var(--text)" }}>{(player.aggression * 100).toFixed(0)}%</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Player Dossier & Transfer action (RightSide) */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              {selectedPlayer ? (
                <div 
                  className="p-5 border-2 rounded-lg flex flex-col gap-5 justify-between min-h-[550px]"
                  style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}
                  id="player_scout_dossier"
                >
                  <div className="flex flex-col gap-4">
                    <div className="text-xs uppercase tracking-widest font-black flex items-center gap-1" style={{ color: "var(--text)" }}>
                      <User className="w-4 h-4" /> Cyber Dossier Summary
                    </div>

                    <div className="border-b border-dashed pb-3" style={{ borderColor: "var(--text)" }}>
                      <h3 className="text-lg font-black" style={{ color: "var(--text)" }}>
                        <ClickablePlayerName playerId={selectedPlayer.id} playerName={selectedPlayer.name} />
                      </h3>
                      <div className="text-[10px] uppercase tracking-wider opacity-95" style={{ color: "var(--text)" }}>
                        Age Tracker: <strong style={{ color: "var(--text)" }}>{selectedPlayer.age} Years Old</strong>
                      </div>
                    </div>

                    {/* Athlete Personality Profile Dossier Block */}
                    <div className="p-3 border rounded flex flex-col gap-1.5 text-[10px] leading-relaxed" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)", color: "var(--text)" }} id="dossier_personality_manifest_box">
                      <div className="font-bold uppercase tracking-wider text-amber-500 font-mono">🧠 COGNITIVE PERSONALITY CORE:</div>
                      <div className="flex flex-col gap-1">
                        <div>Combat Behavior: <strong className="uppercase">{selectedPlayer.personality || "Calculated"}</strong></div>
                        <div className="opacity-75 text-[9px] font-sans">
                          {selectedPlayer.personality === "Aggressive" && "💥 Active Firefight Search: Grants +4 Aim bonus in shootouts, but inflicts a minor -2 standoff penalty."}
                          {selectedPlayer.personality === "Calm" && "🧘 Suppression Composure: Keeps cool heads under fire, boosting standoff decision-making by +6 during extraction."}
                          {selectedPlayer.personality === "Risky" && "🎲 Speculative Push: Boosts Aim by +2 but risks overextending, resulting in a -4 standoff check penalty."}
                          {selectedPlayer.personality === "Calculated" && "📐 Methodical Planning: Restructures extraction team lines for a clean +8 standoff check boost."}
                        </div>
                        <div className="mt-2 text-teal-400">Market Alignment: <strong className="uppercase">{selectedPlayer.marketPersonality || "Standard"}</strong></div>
                        <div className="opacity-75 text-[9px] font-sans">
                          {selectedPlayer.marketPersonality === "Loyal" && "🤝 Loyal Guardian: Grants +25% contract extension acceptance probability; prefers franchise stability."}
                          {selectedPlayer.marketPersonality === "Mercenary" && "💰 Mercenary Operator: Driven entirely by bonus cash. Insulted by lower offers (-30%), signs for top dollar (+20%)."}
                          {selectedPlayer.marketPersonality === "Ring Chaser" && "🏆 Championship Hunt: Grants +15% extension chance on prestigious rosters but refuses bottom half standings (-30%)."}
                          {selectedPlayer.marketPersonality === "Standard" && "⚖️ Professional Balanced: Follows standard agency trends and logical value-prestige ratios without bias."}
                        </div>
                      </div>
                    </div>

                    {/* Cybernetic Attributes Indicators */}
                    <div className="flex flex-col gap-3 font-semibold text-[var(--text)]">
                      <div className="flex justify-between items-center text-[10px]">
                        <span>AIM SHOOTER:</span>
                        <strong className="font-mono">{selectedPlayer.aim} [ {renderStatBar(selectedPlayer.aim)} ]</strong>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span>TACTICAL EVASION:</span>
                        <strong className="font-mono">{selectedPlayer.movement} [ {renderStatBar(selectedPlayer.movement)} ]</strong>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span>DECISION CORE:</span>
                        <strong className="font-mono">{selectedPlayer.decision_making} [ {renderStatBar(selectedPlayer.decision_making)} ]</strong>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span>SQUAD SYNERGY:</span>
                        <strong className="font-mono">{selectedPlayer.teamwork} [ {renderStatBar(selectedPlayer.teamwork)} ]</strong>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span>AGGRESION PROFILE:</span>
                        <strong className="font-mono">
                          {(selectedPlayer.aggression * 100).toFixed(0)}% [ {renderStatBar(selectedPlayer.aggression * 100)} ]
                        </strong>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span>ROOKIE POTENTIAL:</span>
                        <strong className="font-mono">
                          {selectedPlayer.potential}% [ {renderStatBar(selectedPlayer.potential)} ]
                        </strong>
                      </div>
                    </div>

                    {/* History tracker */}
                    <div className="mt-2 p-3 border rounded flex flex-col gap-1 text-[10px]" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)" }}>
                      <div className="font-bold uppercase tracking-wider" style={{ color: "var(--text)" }}>RECORDS HISTORICAL:</div>
                      <div className="grid grid-cols-2 gap-1.5 mt-1" style={{ color: "var(--text)" }}>
                        <div>Kills Career: <strong>{selectedPlayer.history.career.kills}</strong></div>
                        <div>Extracted: <strong>{selectedPlayer.history.career.extractions}</strong></div>
                        <div>Damage Max: <strong>{selectedPlayer.history.career.damage}</strong></div>
                        <div>Deaths Count: <strong>{selectedPlayer.history.career.deaths}</strong></div>
                      </div>
                    </div>

                    {/* Nemesis Profiles */}
                    {Object.keys(selectedPlayer.nemesisStats || {}).length > 0 && (
                      <div className="mt-2 p-3 border rounded flex flex-col gap-1.5 text-[10px]" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)", color: "var(--text)" }}>
                        <div className="font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1">💀 NEMESIS LORE INTELLIGENCE:</div>
                        <div className="flex flex-col gap-1 max-h-[100px] overflow-y-auto">
                          {Object.entries(selectedPlayer.nemesisStats || {}).map(([otherId, stats]) => {
                            const otherObj = players[otherId];
                            if (!otherObj) return null;
                            return (
                              <div key={otherId} className="flex justify-between items-center border-b border-zinc-900 pb-1 last:border-0 last:pb-0">
                                <span className="font-bold text-zinc-300">{otherObj.name}:</span>
                                <span className="font-mono text-zinc-400">
                                  {stats.killsOnThem > 0 && `${stats.killsOnThem} K`}
                                  {stats.killsOnThem > 0 && stats.deathsToThem > 0 && " / "}
                                  {stats.deathsToThem > 0 && `${stats.deathsToThem} D`}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Roster Callup / Placement Engine */}
                  {selectedPlayer.circuit === "junior" ? (
                    <div className="p-3 border rounded flex flex-col gap-3" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)" }}>
                      <div className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: "var(--text)" }}>
                        <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" /> Academy Callup System
                      </div>
                      
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[9px] opacity-75" style={{ color: "var(--text)" }}>SELECT TARGET PRO TEAM:</label>
                        <select
                          value={targetProTeamId}
                          onChange={(e) => setTargetProTeamId(e.target.value)}
                          className="p-1.5 border outline-none w-full uppercase cursor-pointer"
                          style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}
                          id="call_up_target_select"
                        >
                          <option value="" style={{ backgroundColor: "var(--bg)" }}>-- CHOOSE PROFESSIONAL --</option>
                          {proTeams.map(t => (
                            <option key={t.id} value={t.id} style={{ backgroundColor: "var(--bg)" }}>{t.name}</option>
                          ))}
                        </select>
                      </div>

                      <button
                        onClick={handleCallUpSubmit}
                        disabled={!targetProTeamId}
                        className="w-full py-2 bg-[#1C1A27] text-white font-extrabold uppercase text-center cursor-pointer transition hover:scale-[1.02] disabled:opacity-50 disabled:pointer-events-none rounded"
                        id="execute_call_up_btn"
                      >
                        EXECUTE ROOKIE SIGNING ($80k)
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 border text-[10px] leading-relaxed rounded flex items-center gap-1.5" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)", color: "var(--text)" }}>
                      <Award className="w-4 h-4 text-emerald-600 flex-shrink-0" /> Signed on active Professional level. Roster swaps can be operated next regular draft off-season of simulated years.
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-5 border-2 border-dashed rounded-lg flex items-center justify-center min-h-[550px] italic text-center animate-pulse" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)", color: "var(--text)" }}>
                  Select a cyber athlete from manifest database to load deep telemetry.
                </div>
              )}
            </div>

          </div>
        </>
      ) : (
        /* Hall of Fame Leaderboards View */
        <div className="flex flex-col gap-6 animate-fade-in" id="scouting_leaderboards_panel">
          {/* Header filters for leaderboards */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 border rounded-lg" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            <div className="flex flex-wrap gap-2.5">
              <span className="flex items-center text-[10px] font-extrabold uppercase px-1">Scope Filter:</span>
              <select
                value={leaderboardScope}
                onChange={(e) => setLeaderboardScope(e.target.value as any)}
                className="p-1.5 border outline-none w-36 uppercase rounded cursor-pointer font-bold"
                style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
                id="leaderboard_scope_select"
              >
                <option value="seasonal" style={{ backgroundColor: "var(--container)" }}>Seasonal Stats</option>
                <option value="career" style={{ backgroundColor: "var(--container)" }}>Career Stats</option>
              </select>

              <select
                value={leaderboardCircuit}
                onChange={(e) => setLeaderboardCircuit(e.target.value as any)}
                className="p-1.5 border outline-none w-36 uppercase rounded cursor-pointer font-bold"
                style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
                id="leaderboard_circuit_select"
              >
                <option value="all" style={{ backgroundColor: "var(--container)" }}>All Circuits</option>
                <option value="pro" style={{ backgroundColor: "var(--container)" }}>Pro Championship</option>
                <option value="junior" style={{ backgroundColor: "var(--container)" }}>Junior Academy</option>
              </select>
            </div>
            
            <div className="text-[10px] opacity-75 uppercase tracking-wider font-semibold" style={{ color: "var(--text)" }}>
              Live tracking: <strong className="text-[var(--accent)]">{leaderboardPlayers.length} athletes</strong> sorted dynamically
            </div>
          </div>

          {/* Leaders Columns Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6">
            
            {/* Kill Leaders List */}
            <div className="p-4 border rounded-lg flex flex-col gap-3" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
              <div className="border-b pb-2 flex justify-between items-center" style={{ borderColor: "var(--text)" }}>
                <h3 className="text-sm font-black uppercase text-red-400 tracking-wider">☠ Kill Leaders (Top 10)</h3>
                <span className="px-1.5 py-0.5 border text-[9px] uppercase font-bold rounded" style={{ borderColor: "var(--text)", color: "var(--text)" }}>
                  {leaderboardScope.toUpperCase()} KILLS
                </span>
              </div>

              <div className="flex flex-col gap-1.5 divide-y divide-zinc-800/20 max-h-[500px] overflow-y-auto pr-1">
                {topKills.map((player, idx) => {
                  const stat = player.history[leaderboardScope];
                  const rank = idx + 1;
                  return (
                    <div key={player.id} className="flex justify-between items-center py-2 text-xs">
                      <div className="flex items-center gap-3">
                        <span className={`w-6 text-center font-bold font-mono ${rank <= 3 ? "text-[var(--accent)] text-sm" : "opacity-60"}`} style={{ color: "var(--text)" }}>
                          #{rank}
                        </span>
                        <div>
                          <div className="font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                            {player.name}
                            <span className="px-1 py-0.2 text-[8px] bg-black/20 border rounded uppercase" style={{ borderColor: "var(--text)", color: "var(--text)" }}>
                              <RoleIcon role={player.activeClass} color={getTeamColors(getPlayerTeamName(player))[0]} size={18}/> {getClassAbbrev(player.activeClass)}
                            </span>
                          </div>
                          <div className="text-[9px] opacity-60 uppercase mt-0.5" style={{ color: "var(--text)" }}>
                            Franchise: <span className="font-semibold">{getPlayerTeamName(player)}</span> | {player.circuit.toUpperCase()}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs">
                        <div className="font-black text-rose-500">{stat.kills} Kills</div>
                        <div className="text-[9px] opacity-60" style={{ color: "var(--text)" }}>
                          {stat.extractions} Exfils | {stat.deaths} D
                        </div>
                      </div>
                    </div>
                  );
                })}
                {topKills.length === 0 && (
                  <div className="py-8 text-center italic opacity-50" style={{ color: "var(--text)" }}>
                    No stats available for this filter.
                  </div>
                )}
              </div>
            </div>

            {/* Damage Leaders List */}
            <div className="p-4 border rounded-lg flex flex-col gap-3" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
              <div className="border-b pb-2 flex justify-between items-center" style={{ borderColor: "var(--text)" }}>
                <h3 className="text-sm font-black uppercase text-amber-500 tracking-wider">⚡ Damage Leaders (Top 10)</h3>
                <span className="px-1.5 py-0.5 border text-[9px] uppercase font-bold rounded" style={{ borderColor: "var(--text)", color: "var(--text)" }}>
                  {leaderboardScope.toUpperCase()} DAMAGE
                </span>
              </div>

              <div className="flex flex-col gap-1.5 divide-y divide-zinc-800/20 max-h-[500px] overflow-y-auto pr-1">
                {topDamage.map((player, idx) => {
                  const stat = player.history[leaderboardScope];
                  const rank = idx + 1;
                  return (
                    <div key={player.id} className="flex justify-between items-center py-2 text-xs">
                      <div className="flex items-center gap-3">
                        <span className={`w-6 text-center font-bold font-mono ${rank <= 3 ? "text-[var(--accent)] text-sm" : "opacity-60"}`} style={{ color: "var(--text)" }}>
                          #{rank}
                        </span>
                        <div>
                          <div className="font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                            {player.name}
                            <span className="px-1 py-0.2 text-[8px] bg-black/20 border rounded uppercase" style={{ borderColor: "var(--text)", color: "var(--text)" }}>
                              <RoleIcon role={player.activeClass} color={getTeamColors(getPlayerTeamName(player))[0]} size={18}/> {getClassAbbrev(player.activeClass)}
                            </span>
                          </div>
                          <div className="text-[9px] opacity-60 uppercase mt-0.5" style={{ color: "var(--text)" }}>
                            Franchise: <span className="font-semibold">{getPlayerTeamName(player)}</span> | {player.circuit.toUpperCase()}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs">
                        <div className="font-black text-amber-500">{stat.damage.toLocaleString()} DMG</div>
                        <div className="text-[9px] opacity-60" style={{ color: "var(--text)" }}>
                          {stat.kills} Kls | avg {(stat.damage / Math.max(1, stat.kills)).toFixed(0)}/K
                        </div>
                      </div>
                    </div>
                  );
                })}
                {topDamage.length === 0 && (
                  <div className="py-8 text-center italic opacity-50" style={{ color: "var(--text)" }}>
                    No stats available for this filter.
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
