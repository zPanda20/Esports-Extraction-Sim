/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from "react";
import { SimulatedMatchResult, TeamMatchResult, ItemState, MatchEvent, TeamState, PlayerState } from "../types";
import { Swords, Backpack, Compass, Zap, Shield, Heart, Trophy, AlertTriangle, Eye, Calendar, Award, CheckCircle2, Play, Pause, RotateCcw, Sliders, Map as MapIcon, List as ListIcon } from "lucide-react";
import LiveMapViewer from "./LiveMapViewer";

const LEGACY_RIVALRIES = [
  { teams: ["Team Liquid", "FaZe Clan"], title: "The Chrome-Matrix Derby", lore: "A century-spanning blood feud. Whenever FaZe's hyper-gilded style collides with Liquid's cold surgical discipline, the server clocks double-cycle. This lobby is a high-octane battleground of philosophical extremes." },
  { teams: ["G2", "Sentinels"], title: "Clash of the Hyper-Prestige", lore: "Fierce social-media-fueled competitive banter translates into relentless grid warfare. Both squads trade high-risk extractions and aggressive mechanical skirmishes, proving that division authority is bought in titanium blocks." },
  { teams: ["Vitality", "Astralis"], title: "The Old-World Hegemony", lore: "The tactical crown of Europe is always contested here. Astralis's clinical system-level operations meet Vitality's raw, fluid, individual combat instincts. This rivalry has defined the meta-history of the extraction circuit." },
  { teams: ["NAVI", "Virtus.Pro"], title: "The Eastern Steppes Stand-off", lore: "A battle of glacial patience and tactical claustrophobia. Neither team yields an inch of map control easily, turning standard extraction corridors into a chess game of maximum tactical attrition." },
  { teams: ["Spirit", "MOUZ"], title: "The Vanguard Ascension", lore: "Two powerhouse developmental giants colliding on the split stage. These raw mechanics-heavy squads challenge old-world philosophies with high speed and bold vertical map controls." },
  { teams: ["fnatic", "Ninjas in Pyjamas"], title: "The Heritage Classic", lore: "Roots that buried deep into the early simulated splits. Known as 'The Founders Clash', this matchup reawakens decades of competitive esport folklore whenever they cross paths." },
  { teams: ["Cloud9", "100 Thieves"], title: "The Hollywood Blockbuster", lore: "Where massive commercial sponsorships, prestige visual setups, and intense star-player dynamics meet. This matchup has high stakes written all over it, both inside the arena and on the global charts." }
];

interface MatchLedgerPanelProps {
  playedWeeksResults: { [weekId: string]: SimulatedMatchResult[] };
  playoffResult: SimulatedMatchResult[] | null;
  onCloseInspect?: () => void;
  initialSelectedMatch?: SimulatedMatchResult | null;
  initialSelectedWeekId?: string | null;
  proTeams?: { [id: string]: TeamState };
  juniorTeams?: { [id: string]: TeamState };
  players?: { [id: string]: PlayerState };
}

export default function MatchLedgerPanel({ 
  playedWeeksResults, 
  playoffResult,
  onCloseInspect,
  initialSelectedMatch,
  initialSelectedWeekId,
  proTeams,
  juniorTeams,
  players
}: MatchLedgerPanelProps) {
  const [selectedWeekId, setSelectedWeekId] = useState<string>("");
  const [activeMatch, setActiveMatch] = useState<SimulatedMatchResult | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [showLegendModal, setShowLegendModal] = useState(false);

  // Replay states for LiveMapViewer
  const [inspectTab, setInspectTab] = useState<"logs" | "map">("map");
  const [playbackIndex, setPlaybackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Sync state on match selection update
  useEffect(() => {
    if (activeMatch) {
      setPlaybackIndex(activeMatch.events.length - 1);
      setIsPlaying(false);
    }
  }, [activeMatch]);

  // Handle tick incrementation when isPlaying is true
  useEffect(() => {
    let timer: any;
    if (isPlaying && activeMatch) {
      timer = setInterval(() => {
        setPlaybackIndex((prev) => {
          if (prev >= activeMatch.events.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000); // 1.0s interval pacing
    }
    return () => clearInterval(timer);
  }, [isPlaying, activeMatch]);

  // Chronological weeks (oldest first)
  const chronologicalWeeks = useMemo(() => {
    const list = Object.keys(playedWeeksResults || {}).sort((a, b) => {
      const aNum = parseInt(a.replace(/\D/g, ""), 10) || 0;
      const bNum = parseInt(b.replace(/\D/g, ""), 10) || 0;
      return aNum - bNum;
    });
    if (playoffResult && playoffResult.length > 0) {
      if (!list.includes("playoffs")) {
        list.push("playoffs");
      }
    }
    return list;
  }, [playedWeeksResults, playoffResult]);

  // Find any pair of teams in activeMatch who are rivals
  const matchedRivalry = useMemo(() => {
    if (!activeMatch || !proTeams) return null;
    
    // Get list of team details from this match
    const teamsInMatch = Object.keys(activeMatch.teamResults).map(tId => {
      const proT = proTeams[tId];
      if (proT) return proT;
      if (juniorTeams) return juniorTeams[tId];
      return null;
    }).filter((t): t is TeamState => t !== null && t !== undefined);
    
    if (teamsInMatch.length < 2) return null;

    // Check if there is an active nemesis event in the match log first!
    const nemesisEvent = activeMatch.events.find(e => e.message && e.message.includes("[NEMESIS_ENGAGEMENT]"));
    if (nemesisEvent) {
      return {
        type: "Nemesis Clash Active",
        title: "Personal Blood Feud Ignited",
        teamA: "NEMESIS COMBAT",
        teamB: "DIRECT ENGAGEMENT",
        lore: nemesisEvent.message.replace("[NEMESIS_ENGAGEMENT] ", ""),
        icon: "💀"
      };
    }

    // Otherwise, check if any players in this match are registered nemeses of each other
    if (players) {
      for (let i = 0; i < teamsInMatch.length; i++) {
        for (let j = i + 1; j < teamsInMatch.length; j++) {
          const tA = teamsInMatch[i];
          const tB = teamsInMatch[j];
          
          const tAPlayers = tA.roster || [];
          const tBPlayers = tB.roster || [];

          for (const pAId of tAPlayers) {
            const pAObj = players[pAId];
            if (!pAObj || !pAObj.nemesisStats) continue;

            for (const pBId of tBPlayers) {
              const pBObj = players[pBId];
              if (!pBObj) continue;

              const statsAtoB = pAObj.nemesisStats[pBId];
              if (statsAtoB && statsAtoB.deathsToThem >= 2) {
                return {
                  type: "Nemesis Alert Warning",
                  title: `${pAObj.name} vs ${pBObj.name} Feud`,
                  teamA: tA.name,
                  teamB: tB.name,
                  lore: `Personal Duel Watch: Cyber athlete ${pAObj.name} (${tA.name}) has historically been eliminated by ${pBObj.name} (${tB.name}) ${statsAtoB.deathsToThem} times in past deployments. Sector analysts predict massive structural tension if these two coordinate coordinate paths on the Grid.`,
                  icon: "🎯"
                };
              }
            }
          }

          // Reverse check
          for (const pBId of tBPlayers) {
            const pBObj = players[pBId];
            if (!pBObj || !pBObj.nemesisStats) continue;

            for (const pAId of tAPlayers) {
              const pAObj = players[pAId];
              if (!pAObj) continue;

              const statsBtoA = pBObj.nemesisStats[pAId];
              if (statsBtoA && statsBtoA.deathsToThem >= 2) {
                return {
                  type: "Nemesis Alert Warning",
                  title: `${pBObj.name} vs ${pAObj.name} Feud`,
                  teamA: tA.name,
                  teamB: tB.name,
                  lore: `Personal Duel Watch: Cyber athlete ${pBObj.name} (${tB.name}) has historically been eliminated by ${pAObj.name} (${tA.name}) ${statsBtoA.deathsToThem} times in past deployments. Grid algorithms predict high-intensity direct combat if these two coordinate coordinate paths on the Grid.`,
                  icon: "🎯"
                };
              }
            }
          }
        }
      }
    }
    
    // Look for LEGACY RIVALRIES first
    for (let i = 0; i < teamsInMatch.length; i++) {
      for (let j = i + 1; j < teamsInMatch.length; j++) {
        const tA = teamsInMatch[i];
        const tB = teamsInMatch[j];
        
        const legacy = LEGACY_RIVALRIES.find(r => 
          (tA.name.toLowerCase().includes(r.teams[0].toLowerCase()) && tB.name.toLowerCase().includes(r.teams[1].toLowerCase())) ||
          (tA.name.toLowerCase().includes(r.teams[1].toLowerCase()) && tB.name.toLowerCase().includes(r.teams[0].toLowerCase()))
        );
        
        if (legacy) {
          return {
            type: "Legacy Classic Rivalry",
            title: legacy.title,
            teamA: tA.name,
            teamB: tB.name,
            lore: legacy.lore,
            icon: "🔥"
          };
        }
      }
    }
    
    // Find dynamic rivalries or frequent combatants from the played weeks
    for (let i = 0; i < teamsInMatch.length; i++) {
      for (let j = i + 1; j < teamsInMatch.length; j++) {
        const tA = teamsInMatch[i];
        const tB = teamsInMatch[j];
        
        let matchupsCount = 0;
        Object.values(playedWeeksResults || {}).forEach(weekMatches => {
          weekMatches.forEach(m => {
            if (m.teamsIncluded?.includes(tA.id) && m.teamsIncluded?.includes(tB.id)) {
              matchupsCount++;
            }
          });
        });
        
        if (matchupsCount >= 2) {
          return {
            type: "Frequent Confrontation Rivalry",
            title: "Tactical Redundant Conflict",
            teamA: tA.name,
            teamB: tB.name,
            lore: `Aggregated ledger records verify these two organizations have entered the extraction sector together ${matchupsCount} times. A rich database of tactical friction exists; they can anticipate each other's flanking corridors, extraction defense alignments, and combat behaviors perfectly.`,
            icon: "🧬"
          };
        }
        
        // If their seasonal points are close and they are active contenders
        const pDiff = Math.abs(tA.seasonalPoints - tB.seasonalPoints);
        if (pDiff <= 12 && tA.seasonalPoints > 40 && tB.seasonalPoints > 40) {
          return {
            type: "Apex Contender Rivalry",
            title: "Grid Tier-1 Stand-off",
            teamA: tA.name,
            teamB: tB.name,
            lore: `Only ${pDiff} seasonal championship points separate these two elite franchises. This lobby is a high-gravity bottleneck where any successful extraction or bonus kill translates directly into split positioning advantages. Expect maximum engagement aggression.`,
            icon: "⚡"
          };
        }
      }
    }
    
    return null;
  }, [activeMatch, proTeams, juniorTeams, playedWeeksResults, players]);

  // Backtracking Legendary weapons owner history timeline
  const legendaryWeaponsHistory = useMemo(() => {
    const legTemplates = [
      { id: "excalibur", name: "Excalibur", emoji: "⚔️", color: "text-amber-400" },
      { id: "demon_lance", name: "Demon Lance", emoji: "🔱", color: "text-rose-400" },
      { id: "mjolnir", name: "Mjolnir", emoji: "⚡", color: "text-sky-400" },
      { id: "harpe", name: "Harpe", emoji: "🌙", color: "text-purple-400" },
      { id: "storm_god", name: "Storm God", emoji: "🌀", color: "text-emerald-400" }
    ];

    return legTemplates.map(tpl => {
      const wId = tpl.id;
      
      // 1. Locate current owner in the actual proactive dataset
      let currentOwnerId = "";
      let currentOwnerName = "[Unallocated]";

      if (proTeams) {
        Object.values(proTeams).forEach(team => {
          const hasWpn = team.inventoryVault.some(item => 
            item.isLegendary && (item.legendaryId === wId || item.name.toLowerCase().replace(/\s+/g, "_") === wId)
          );
          if (hasWpn) {
            currentOwnerId = team.id;
            currentOwnerName = team.name;
          }
        });
      }

      if (!currentOwnerId && juniorTeams) {
        Object.values(juniorTeams).forEach(team => {
          const hasWpn = team.inventoryVault.some(item => 
            item.isLegendary && (item.legendaryId === wId || item.name.toLowerCase().replace(/\s+/g, "_") === wId)
          );
          if (hasWpn) {
            currentOwnerId = team.id;
            currentOwnerName = team.name;
          }
        });
      }

      // 2. Step backwards through chronological weeks to reconstruct history
      const ownersByWeek: { [weekId: string]: string } = {};
      let trackingOwnerName = currentOwnerName;

      for (let sIdx = chronologicalWeeks.length - 1; sIdx >= 0; sIdx--) {
        const wkId = chronologicalWeeks[sIdx];
        ownersByWeek[wkId] = trackingOwnerName;

        const weekMatches = wkId === "playoffs"
          ? playoffResult || []
          : playedWeeksResults[wkId] || [];

        let initialWeekOwner: string | null = null;

        for (let mIdx = 0; mIdx < weekMatches.length; mIdx++) {
          const match = weekMatches[mIdx];
          const resultsArray = Object.values(match.teamResults || {});
          
          const loserRes = resultsArray.find(r => 
            r.gearLost.some(it => it.isLegendary && (it.legendaryId === wId || it.name.toLowerCase().replace(/\s+/g, "_") === wId))
          );
          
          if (loserRes) {
            initialWeekOwner = loserRes.teamName;
            break;
          }
        }

        if (initialWeekOwner) {
          trackingOwnerName = initialWeekOwner;
        }
      }

      const timeline = chronologicalWeeks.map(wkId => ({
        weekId: wkId,
        ownerName: ownersByWeek[wkId] || "[Unallocated]"
      }));

      return {
        ...tpl,
        currentOwnerName,
        timeline
      };
    });
  }, [playedWeeksResults, playoffResult, proTeams, juniorTeams, chronologicalWeeks]);

  // Gather all unique weeks available from state
  const availableWeeks = Object.keys(playedWeeksResults || {}).sort((a, b) => {
    // Sort week IDs nicely (e.g. s1_w1, s1_w2, etc.)
    const aNum = parseInt(a.replace(/\D/g, ""), 10) || 0;
    const bNum = parseInt(b.replace(/\D/g, ""), 10) || 0;
    return bNum - aNum; // newest weeks first!
  });

  const handleExportJSON = () => {
    const rawData = JSON.stringify(activeWeekMatches, null, 2);
    const blob = new Blob([rawData], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cyber_league_match_ledger_${selectedWeekId || "archive"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyToClipboard = () => {
    let text = `=== CYBER LEAGUE MATCH LEDGER: ${getWeekLabel(selectedWeekId)} ===\n\n`;
    activeWeekMatches.forEach((m, idx) => {
      const resultsArray = Object.values(m.teamResults || {});
      const winner = resultsArray.length > 0 
        ? resultsArray.reduce((prev, curr) => (curr.pointsEarned > prev.pointsEarned ? curr : prev), resultsArray[0])
        : null;

      text += `MATCH #${idx + 1} - Mode: ${m.mode}\n`;
      if (winner) {
        text += `Winner Franchise: ${winner.teamName} (Score: ${winner.pointsEarned} pts Earned | ${winner.kills} Kills)\n`;
      }
      text += `--------------------------------------------------\n`;
      resultsArray.forEach((res) => {
        text += `Team: ${res.teamName}\n`;
        text += `  - Successful Extraction: ${res.isExtracted ? "YES" : "NO"}\n`;
        text += `  - Total Kills: ${res.kills}\n`;
        text += `  - Total Damage: ${res.damageDealt}\n`;
        text += `  - Extracted Players count: ${res.extractedPlayers}\n`;
        text += `  - Looted gear: ${res.gearLooted && res.gearLooted.length > 0 ? res.gearLooted.map(g => g.name).join(", ") : "None"}\n`;
      });
      text += `==================================================\n\n`;
    });

    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    }).catch(err => {
      console.error("Unable to copy to clipboard", err);
    });
  };

  if (playoffResult && playoffResult.length > 0) {
    availableWeeks.unshift("playoffs");
  }

  // Initialize selected week and match
  useEffect(() => {
    if (initialSelectedMatch) {
      setActiveMatch(initialSelectedMatch);
      // Determine what week of playedWeeksResults it came from
      let foundWeekId = "";
      Object.entries(playedWeeksResults).forEach(([weekId, matches]) => {
        if (matches.some(m => m.matchId === initialSelectedMatch.matchId)) {
          foundWeekId = weekId;
        }
      });
      if (!foundWeekId && playoffResult && playoffResult.some(m => m.matchId === initialSelectedMatch.matchId)) {
        foundWeekId = "playoffs";
      }
      if (foundWeekId) {
        setSelectedWeekId(foundWeekId);
      }
    } else if (initialSelectedWeekId) {
      setSelectedWeekId(initialSelectedWeekId);
    } else if (availableWeeks.length > 0 && !selectedWeekId) {
      setSelectedWeekId(availableWeeks[0]);
    }
  }, [initialSelectedMatch, initialSelectedWeekId, playedWeeksResults, playoffResult]);

  // Handle auto-selected first match when week changes
  useEffect(() => {
    if (!initialSelectedMatch && selectedWeekId) {
      const weekMatches = selectedWeekId === "playoffs" 
        ? playoffResult || [] 
        : playedWeeksResults[selectedWeekId] || [];
      if (weekMatches.length > 0) {
        setActiveMatch(weekMatches[0]);
      } else {
        setActiveMatch(null);
      }
    }
  }, [selectedWeekId, playedWeeksResults, playoffResult, initialSelectedMatch]);

  const getWeekLabel = (wk: string) => {
    const parts = wk.split("_");
    if (parts.length === 2) {
      const s = parts[0].replace("s", "Split ");
      const w = parts[1].replace("w", "Week ");
      return `${s}, ${w}`.toUpperCase();
    } else if (wk === "playoffs") {
      return "POSTSEASON PLATINUM PLAYOFFS";
    }
    return wk.toUpperCase();
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case "loot": return <Backpack className="w-3.5 h-3.5 text-emerald-400" />;
      case "encounter": return <Compass className="w-3.5 h-3.5 text-blue-400" />;
      case "combat": return <Swords className="w-3.5 h-3.5 text-red-500 animate-pulse" />;
      case "third_party": return <Zap className="w-3.5 h-3.5 text-amber-500 font-black" />;
      case "extraction": return <Trophy className="w-3.5 h-3.5 text-teal-400" />;
      case "revive": return <Heart className="w-3.5 h-3.5 text-pink-400" />;
      case "death": return <AlertTriangle className="w-3.5 h-3.5 text-red-600 animate-bounce" />;
      default: return <Shield className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  const activeWeekMatches = selectedWeekId === "playoffs" 
    ? playoffResult || [] 
    : playedWeeksResults[selectedWeekId] || [];

  return (
    <div className="flex flex-col gap-6 font-mono" id="match_ledger_panel_root">
      
      {/* Week selection slider / header */}
      <div 
        className="p-5 border-2 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 rounded-lg"
        style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}
        id="ledger_header_bar"
      >
        <div className="flex flex-col gap-1 max-w-xl">
          <div className="text-[10px] tracking-widest uppercase opacity-75">
            [ SIMULATED WEEKLY MATCH ARCHIVES ]
          </div>
          <h2 className="text-2xl font-black uppercase tracking-tight flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[var(--accent)] animate-pulse" /> 
            Match Records Ledger
          </h2>
          <p className="text-xs opacity-90 leading-relaxed">
            Retroactively view events, combat logs, and looted gear from any regular season or playoff match simulated. Select a deployment week to begin inspection.
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4 flex-wrap">
          
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase opacity-85">WEEK ID:</span>
            {availableWeeks.length === 0 ? (
              <span className="p-2 border rounded border-dashed text-xs text-rose-500 font-extrabold">[NO SIMULATIVE RUNS LOADED]</span>
            ) : (
              <select
                value={selectedWeekId}
                onChange={(e) => {
                  setSelectedWeekId(e.target.value);
                  setActiveMatch(null);
                }}
                className="p-2 border text-xs outline-none rounded font-bold uppercase cursor-pointer tracking-wider"
                style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
                id="weekly_archive_dropdown"
              >
                {availableWeeks.map(wk => (
                  <option key={wk} value={wk}>
                    {getWeekLabel(wk)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {availableWeeks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t md:border-t-0 md:border-l pt-3 md:pt-0 md:pl-4" style={{ borderColor: "rgba(255,255,255,0.15)" }}>
              {/* View Legend Button */}
              <button
                onClick={() => setShowLegendModal(true)}
                className="px-2.5 py-2 border hover:bg-black/5 text-[10px] font-extrabold uppercase rounded cursor-pointer transition-colors"
                style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
                id="ledger_view_legend_btn"
                title="View explanations for tactical event terms"
              >
                📖 VIEW LEGEND
              </button>

              {/* Copy text summary */}
              <button
                onClick={handleCopyToClipboard}
                className="px-2.5 py-2 border hover:bg-black/5 text-[10px] font-extrabold uppercase rounded cursor-pointer transition-colors"
                style={{ borderColor: "var(--text)", color: "var(--text)" }}
                id="ledger_copy_summary_btn"
                title="Copy match results formatted text to clipboard"
              >
                {copyFeedback ? "✓ COPIED RES!" : "📋 COPY TEXT"}
              </button>

              {/* JSON export */}
              <button
                onClick={handleExportJSON}
                className="px-2.5 py-2 border text-[10px] font-extrabold uppercase rounded cursor-pointer bg-[var(--text)] transition-all hover:opacity-90"
                style={{ color: "var(--container)", borderColor: "var(--text)" }}
                id="ledger_download_json_btn"
                title="Download raw matches data in JSON layout file"
              >
                📥 DOWNLOAD JSON
              </button>
            </div>
          )}

        </div>
      </div>

      {(() => {
        // Compute active timeline positions to handle seasonal states
        const currentSplitAndWeek = (() => {
          let maxSplit = 1;
          let maxWeek = 0;
          Object.keys(playedWeeksResults || {}).forEach(wId => {
            const match = wId.match(/s(\d+)_w(\d+)/);
            if (match) {
              const s = parseInt(match[1], 10);
              const w = parseInt(match[2], 10);
              if (s > maxSplit || (s === maxSplit && w > maxWeek)) {
                maxSplit = s;
                maxWeek = w;
              }
            }
          });
          if (maxWeek === 0 && playoffResult && playoffResult.length > 0) {
            return { split: 1, week: 7, isPlayoffs: true };
          }
          return { split: maxSplit, week: maxWeek, isPlayoffs: false };
        })();

        return availableWeeks.length > 0 && (
          <div 
            className="p-5 border-2 rounded-lg flex flex-col gap-4 relative overflow-hidden"
            style={{ borderColor: "rgba(168, 85, 247, 0.4)", backgroundColor: "var(--container)" }}
            id="ledger_legendary_weapon_tracker"
          >
            {/* Subtle background glow */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-3xl pointer-events-none" />

            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-purple-500/10 pb-2.5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[9px] text-[#A855F7] font-extrabold tracking-widest uppercase flex items-center gap-1">
                  [ ⚡ CHRONO-TELEMETRY HARVESTER ]
                </span>
                <h3 className="text-sm font-black uppercase text-zinc-100 flex items-center gap-2.5">
                  👑 Legendary Weapons Possession Tracker
                </h3>
              </div>
              <span className="text-[9px] px-2 py-0.5 bg-purple-500/10 text-purple-400 border border-purple-500/25 rounded-full font-black text-center">
                SEASONAL EXTRACTION WATCH
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
              {legendaryWeaponsHistory.map((wpn) => {
                // Check if the weapon was lost/won in the *currently selected matchweek*
                const hasTransferInCurrentWeek = (() => {
                  const weekMatches = selectedWeekId === "playoffs" 
                    ? playoffResult || [] 
                    : playedWeeksResults[selectedWeekId] || [];
                  return weekMatches.some(match => 
                    Object.values(match.teamResults).some(r => 
                      r.gearLost.some(it => it.isLegendary && (it.legendaryId === wpn.id || it.name.toLowerCase().replace(/\s+/g, "_") === wpn.id))
                    )
                  );
                })();

                const ownerInSelectedWeek = wpn.timeline.find(t => t.weekId === selectedWeekId)?.ownerName || wpn.currentOwnerName;

                // Deterministic mapping of scheduled spawn weeks for each weapon template:
                // - leg_excalibur -> s1 w1
                // - leg_demon_lance -> s1 w3
                // - leg_mjolnir -> s1 w5
                // - leg_harpe -> s2 w2
                // - leg_storm_god -> s2 w4
                const wpnSchedule = (() => {
                  if (wpn.id === "excalibur") return { split: 1, week: 1, label: "Split 1 Week 1" };
                  if (wpn.id === "demon_lance") return { split: 1, week: 3, label: "Split 1 Week 3" };
                  if (wpn.id === "mjolnir") return { split: 1, week: 5, label: "Split 1 Week 5" };
                  if (wpn.id === "harpe") return { split: 2, week: 2, label: "Split 2 Week 2" };
                  if (wpn.id === "storm_god") return { split: 2, week: 4, label: "Split 2 Week 4" };
                  return { split: 1, week: 1, label: "Split 1 Week 1" };
                })();

                const isDeployed = currentSplitAndWeek.isPlayoffs || 
                  currentSplitAndWeek.split > wpnSchedule.split || 
                  (currentSplitAndWeek.split === wpnSchedule.split && currentSplitAndWeek.week >= wpnSchedule.week);

                const isClaimed = wpn.currentOwnerName && wpn.currentOwnerName !== "[Unallocated]";

                let cardBorder = "border-zinc-800/85 hover:border-purple-500/30";
                let badgeStyle = "bg-zinc-500/10 text-zinc-400 border-zinc-500/25";
                let badgeLabel = `⏳ PENDING (S${wpnSchedule.split} W${wpnSchedule.week})`;

                if (isDeployed) {
                  if (isClaimed) {
                    cardBorder = "border-emerald-500/30 hover:border-emerald-500/60 shadow-[0_0_8px_rgba(16,185,129,0.05)]";
                    badgeStyle = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
                    badgeLabel = "🟢 SECURED";
                  } else {
                    cardBorder = "border-rose-500/40 hover:border-rose-500/70 shadow-[0_0_12px_rgba(239,68,68,0.12)] animate-pulse";
                    badgeStyle = "bg-rose-500/15 text-rose-400 border-rose-500/35";
                    badgeLabel = "🚨 AT LARGE (MAP LOOT!)";
                  }
                }

                if (hasTransferInCurrentWeek) {
                  cardBorder = "border-[#FF4500]/70 shadow-[0_0_12px_rgba(255,69,0,0.2)] animate-pulse";
                }

                return (
                  <div 
                    key={wpn.id} 
                    className={`p-3.5 rounded-lg border-2 flex flex-col justify-between gap-3 bg-[#0F0E17]/65 relative transition-all duration-200 ${cardBorder}`}
                    id={`legendary_card_${wpn.id}`}
                  >
                    <div className="flex flex-col gap-1.5 font-mono font-bold">
                      {/* Weapon Icon, Name, and Status Badge */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-start gap-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm shrink-0">{wpn.emoji}</span>
                            <strong className="text-[11px] uppercase font-black text-zinc-100 truncate" title={wpn.name}>
                              {wpn.name}
                            </strong>
                          </div>
                          {hasTransferInCurrentWeek && (
                            <span className="text-[7.5px] bg-[#FF4500]/15 text-[#FF4500] font-black border border-[#FF4500]/30 px-1 rounded uppercase tracking-wider shrink-0">
                              LOCKED/LOOTED
                            </span>
                          )}
                        </div>
                        
                        {/* Status Label badge */}
                        <div className={`mt-1.5 self-start text-[7.5px] px-1.5 py-0.5 rounded border font-mono font-extrabold ${badgeStyle}`}>
                          {badgeLabel}
                        </div>
                      </div>

                      {/* Owner in Selected Week vs Current Owner */}
                      <div className="flex flex-col gap-0.5 mt-2 border-t border-zinc-900/60 pt-2">
                        <span className="text-[7px] text-zinc-500 uppercase font-extrabold">WEEK POSSESSOR:</span>
                        <span className={`text-[10px] font-extrabold truncate ${hasTransferInCurrentWeek ? "text-amber-400" : "text-zinc-200"}`} title={ownerInSelectedWeek}>
                          {isDeployed ? ownerInSelectedWeek : "N/A (HESTIA LOCKED)"}
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <span className="text-[7px] text-zinc-500 uppercase font-extrabold">LATEST HOLDER:</span>
                        <span className="text-[10px] font-bold text-zinc-400 truncate" title={wpn.currentOwnerName}>
                          {isDeployed ? wpn.currentOwnerName : "N/A (HESTIA LOCKED)"}
                        </span>
                      </div>
                    </div>

                    {/* Tiny Timeline visualizer */}
                    <div className="flex flex-col gap-1 mt-1 border-t border-zinc-900/60 pt-2 font-mono">
                      <span className="text-[7px] text-zinc-500 uppercase font-extrabold">POSSESSION CHRONOLOGY:</span>
                      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-1 pt-0.5">
                        {wpn.timeline.map((entry) => {
                          const wkLabel = entry.weekId === "playoffs" ? "PO" : entry.weekId.replace(/s\d+w/, "W");
                          const isCurrentSelected = entry.weekId === selectedWeekId;
                          return (
                            <div 
                              key={entry.weekId}
                              className={`px-1 py-0.5 text-[8px] font-mono font-bold rounded flex flex-col items-center min-w-[28px] border shrink-0 ${isCurrentSelected ? "bg-purple-600/15 text-purple-400 border-purple-500" : "bg-black/40 text-zinc-450 border-zinc-850"}`}
                              title={`${getWeekLabel(entry.weekId)}: ${entry.ownerName}`}
                            >
                              <span>{wkLabel}</span>
                              <span className="text-[6.5px] font-black tracking-tighter truncate max-w-[24px] opacity-80" style={{ textTransform: "uppercase" }}>
                                {entry.ownerName.split(" ")[0]}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {availableWeeks.length === 0 ? (
        <div className="p-12 border-2 border-dashed border-zinc-800 rounded-lg text-center font-bold text-xs" style={{ color: "var(--text)" }}>
          [DATABASE CHRONOLOGY EMPTY. COMMENCE WEEK SIMULATIONS ON THE CONTROL ROOM DASHBOARD TO BEGIN RECORDING MATCH LEDGERS]
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="ledger_split_grid">
          
          {/* Matches lists column (Left 4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="text-xs uppercase opacity-75 tracking-wider font-extrabold">
              DEPLOYED ENCOUNTERS LIST ({activeWeekMatches.length})
            </div>
            
            <div className="flex flex-col gap-2 max-h-[500px] overflow-y-auto pr-1">
              {activeWeekMatches.map((m, index) => {
                const isActive = activeMatch?.matchId === m.matchId;
                const topSquad = (Object.values(m.teamResults) as TeamMatchResult[]).sort((a,b) => b.pointsEarned - a.pointsEarned)[0];
                const allSquadsSorted = (Object.values(m.teamResults) as TeamMatchResult[]).sort((a,b) => b.pointsEarned - a.pointsEarned);
                
                return (
                  <div
                    key={m.matchId}
                    onClick={() => setActiveMatch(m)}
                    className="p-3 border rounded-lg cursor-pointer transition-all duration-150 flex flex-col gap-1 text-xs relative group overflow-hidden"
                    style={{
                      borderColor: isActive ? "var(--accent)" : "rgba(255,255,255,0.15)",
                      backgroundColor: isActive ? "rgba(0,0,0,0.25)" : "var(--container)",
                      boxShadow: isActive ? "0 0 8px var(--accent)" : "none"
                    }}
                    id={`ledger_match_item_${m.matchId}`}
                  >
                    {/* Default Visuals */}
                    <div className="flex flex-col gap-1 transition-opacity duration-150 group-hover:opacity-10">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-[10px] text-zinc-400 font-mono">MATCH #{index + 1}</span>
                        <span className="px-1.5 py-0.5 text-[8px] bg-indigo-600 font-extrabold rounded text-white uppercase tracking-wider font-mono">
                          {m.mode}
                        </span>
                      </div>

                      <div className="text-xs font-black uppercase text-zinc-200 mt-0.5 truncate font-mono">
                        SQUADS: {m.teamsIncluded.length} DEPLOYED
                      </div>

                      {topSquad && (
                        <div className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1 font-mono">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Premium: {topSquad.teamName.split(" ")[0]} ({topSquad.pointsEarned} pts)
                        </div>
                      )}
                    </div>

                    {/* Industrial Cyber HUD Detailed Tooltip on Hover */}
                    <div className="absolute inset-0 bg-[#0F0E17]/98 border-2 border-dashed p-2 flex flex-col justify-between opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-30 font-mono"
                         style={{ borderColor: "var(--accent)" }}>
                      <div>
                        {/* Tooltip Header */}
                        <div className="flex justify-between items-center border-b border-zinc-800 pb-1 mb-1.5 text-[8px]">
                          <span className="font-extrabold text-[#FF4500] tracking-widest">[TELEMETRY M#{index + 1}]</span>
                          <span className="opacity-75 text-zinc-400">{m.mode.toUpperCase()}</span>
                        </div>

                        {/* Team Performance Stats List */}
                        <div className="flex flex-col gap-1 max-h-[85px] overflow-y-auto scrollbar-none">
                          {allSquadsSorted.slice(0, 4).map((tRes, tIdx) => {
                            const sur = tRes.isExtracted || (m.mode === "Battle Royale" && tRes.extractedPlayers > 0);
                            return (
                              <div key={tRes.teamId} className="flex justify-between items-center text-[9px] leading-none text-zinc-300">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="text-zinc-600">#{tIdx + 1}</span>
                                  <span className="font-sans font-bold truncate text-zinc-200" style={{ maxWidth: "105px" }}>
                                    {tRes.teamName.replace(" Academy", " AC").replace(" Esports", " ES").replace(" Gaming", " GM")}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-rose-500 font-extrabold">{tRes.kills}K</span>
                                  <span className={`font-black text-[8px] px-1 rounded ${sur ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-500"}`}>
                                    {sur ? "EXF" : "LST"}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                          {allSquadsSorted.length > 4 && (
                            <div className="text-[7.5px] opacity-60 text-center mt-0.5 tracking-wider font-extrabold uppercase text-purple-400">
                              + {allSquadsSorted.length - 4} SQUADS LOGGED
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Key Moment Highlight */}
                      <div className="mt-1.5 pt-1.5 border-t border-zinc-800/60 flex flex-col gap-0.5">
                        <span className="text-[7.5px] text-amber-500 font-extrabold tracking-widest uppercase">★ KEY MOMENT</span>
                        <p className="text-[8.5px] leading-snug text-zinc-300 italic font-medium max-h-[36px] overflow-hidden">
                          {m.keyMoment || "Decisive Duel: Close quarters tactical skirmishing concluded on nominal terms."}
                        </p>
                      </div>

                      {/* Tooltip Footer Info */}
                      <div className="text-[7.5px] text-zinc-500 flex justify-between items-center pt-1 border-t border-zinc-900 leading-none">
                        <span>SYS.ACTIVE</span>
                        <span>HOVER-SECURE</span>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed Match inspect panels (Right 8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6" id="match_inspector_workspace">
            {activeMatch ? (
              <div 
                className="p-5 border-2 flex flex-col gap-6 rounded-lg"
                style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}
                id="active_ledger_inspector"
              >
                {/* Lobby Details Title */}
                <div className="flex justify-between items-start border-b pb-3" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] text-zinc-400 font-bold uppercase">SECURE CHRONICLER ACTIVE: RETROSPECTIVE VIEW</span>
                    <h3 className="text-xl font-black uppercase text-[var(--accent)] tracking-tight">
                      Lobby ID: {activeMatch.matchId}
                    </h3>
                  </div>

                  {onCloseInspect && (
                    <button
                      onClick={onCloseInspect}
                      className="px-2.5 py-1.5 border hover:bg-black/10 text-[9px] font-bold uppercase cursor-pointer rounded"
                      style={{ borderColor: "var(--text)" }}
                    >
                      RETURN TO SQUADS
                    </button>
                  )}
                </div>

                {/* Key Moment Highlight Banner */}
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg flex flex-col gap-1 font-mono">
                  <span className="text-[10px] text-amber-400 font-extrabold uppercase tracking-widest flex items-center gap-1">
                    ★ CRITICAL DEPLOYMENT MOMENT SUMMARY
                  </span>
                  <p className="text-xs font-semibold text-zinc-200 italic leading-relaxed">
                    "{activeMatch.keyMoment || "Decisive Duel: Close quarters tactical skirmishing concluded on nominal terms."}"
                  </p>
                </div>

                {/* Rivalry Lore Database Panel */}
                {matchedRivalry && (
                  <div 
                    className="p-4 rounded-lg border border-indigo-500/30 font-mono text-xs flex flex-col gap-2 shadow-lg animate-fade-in animate-duration-300" 
                    style={{ backgroundColor: "rgba(30, 27, 46, 0.45)" }} 
                    id="rivalry_lore_box"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-400">
                      <span>{matchedRivalry.icon}</span>
                      <span>{matchedRivalry.type}: {matchedRivalry.title}</span>
                    </div>
                    <div className="text-sm font-black text-slate-100 flex items-center gap-2">
                      <span>{matchedRivalry.teamA}</span> 
                      <span className="text-zinc-500 font-normal px-1 border border-zinc-800 rounded bg-black/40 text-[9px]">VS</span> 
                      <span>{matchedRivalry.teamB}</span>
                    </div>
                    <p className="text-zinc-300 italic font-sans leading-relaxed text-[11.5px] border-t border-dashed border-zinc-150/10 pt-2">
                       {matchedRivalry.lore}
                    </p>
                  </div>
                )}

                {/* Score list grid results */}
                <div className="flex flex-col gap-2">
                  <div className="text-xs uppercase text-zinc-400 font-bold">MATCH SCORE CARD SQUADS RESULT</div>
                  <div className="overflow-x-auto border rounded" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                    <table className="w-full text-left border-collapse text-[11px] font-mono">
                      <thead>
                        <tr className="border-b" style={{ borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(0,0,0,0.15)" }}>
                          <th className="p-2 font-bold uppercase">Team Franchise</th>
                          <th className="p-2 font-bold uppercase text-right">Kills</th>
                          <th className="p-2 font-bold uppercase text-right">Deaths</th>
                          <th className="p-2 font-bold uppercase text-right">PTS</th>
                          <th className="p-2 font-bold uppercase text-center">Status</th>
                          <th className="p-2 font-bold uppercase">Gear Looted (Secured)</th>
                          <th className="p-2 font-bold uppercase">Gear Lost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(Object.values(activeMatch.teamResults) as TeamMatchResult[])
                          .sort((a,b) => b.pointsEarned - a.pointsEarned)
                          .map((res) => {
                            const survived = res.isExtracted || (activeMatch.mode === "Battle Royale" && res.extractedPlayers > 0);
                            return (
                              <tr key={res.teamId} className="border-b hover:bg-black/10" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                                <td className="p-2.5 font-bold uppercase text-zinc-200 truncate max-w-[150px]">{res.teamName}</td>
                                <td className="p-2.5 text-right font-black">{res.kills}</td>
                                <td className="p-2.5 text-right font-semibold text-rose-500">{res.deaths}</td>
                                <td className="p-2.5 text-right font-black text-amber-400">+{res.pointsEarned}</td>
                                <td className={`p-2.5 text-center font-bold text-[9px] ${survived ? "text-emerald-400" : "text-rose-600"}`}>
                                  {survived ? "EXFIL ✓" : "LOST ✗"}
                                </td>
                                <td className="p-2.5 text-[9px] max-w-[150px]">
                                  {res.gearLooted.length === 0 ? (
                                    <span className="opacity-40">-</span>
                                  ) : (
                                    <div className="flex flex-col">
                                      {res.gearLooted.map((it, idx) => (
                                        <span key={idx} className="text-emerald-400 font-extrabold truncate">▪ {it.name}</span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                <td className="p-2.5 text-[9px] max-w-[150px]">
                                  {res.gearLost.length === 0 ? (
                                    <span className="opacity-40">-</span>
                                  ) : (
                                    <div className="flex flex-col">
                                      {res.gearLost.map((it, idx) => (
                                        <span key={idx} className="text-rose-500 line-through truncate">▪ {it.name}</span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Visual Tab Selection Trigger & Replay Options */}
                <div className="flex flex-col gap-4 border-t border-zinc-800/80 pt-4">
                  {/* Selectors and playback controllers bar */}
                  <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                    {/* Tab triggers */}
                    <div className="flex gap-1 p-1 bg-black/30 rounded-lg border border-zinc-800 max-w-fit font-mono">
                      <button
                        onClick={() => setInspectTab("map")}
                        className={`px-3 py-1.5 text-xs font-extrabold uppercase rounded cursor-pointer transition flex items-center gap-1.5 ${
                          inspectTab === "map" 
                            ? "bg-[var(--accent)] text-black" 
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        <MapIcon size={12} />
                        <span>Visual Grid Scan</span>
                      </button>
                      <button
                        onClick={() => setInspectTab("logs")}
                        className={`px-3 py-1.5 text-xs font-extrabold uppercase rounded cursor-pointer transition flex items-center gap-1.5 ${
                          inspectTab === "logs" 
                            ? "bg-[var(--accent)] text-black" 
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        <ListIcon size={12} />
                        <span>Logged Events</span>
                      </button>
                    </div>

                    {/* Integrated Playback Controls */}
                    <div className="flex items-center gap-3 bg-black/25 border border-zinc-800 p-1.5 rounded-lg font-mono">
                      <button
                        onClick={() => {
                          if (playbackIndex >= activeMatch.events.length - 1) {
                            setPlaybackIndex(0);
                          }
                          setIsPlaying(!isPlaying);
                        }}
                        className={`p-1.5 rounded hover:bg-zinc-800 cursor-pointer transition text-[var(--accent)] ${isPlaying ? "text-amber-400" : ""}`}
                        title={isPlaying ? "Pause Playback" : "Play Tactical Simulation"}
                      >
                        {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <button
                        onClick={() => {
                          setIsPlaying(false);
                          setPlaybackIndex(0);
                        }}
                        className="p-1.5 rounded hover:bg-zinc-800 cursor-pointer transition text-zinc-400"
                        title="Reset Playback"
                      >
                        <RotateCcw size={14} />
                      </button>

                      {/* Scrubbing slider */}
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min="0"
                          max={activeMatch.events.length - 1}
                          value={playbackIndex}
                          onChange={(e) => {
                            setIsPlaying(false);
                            setPlaybackIndex(parseInt(e.target.value, 10));
                          }}
                          className="w-24 sm:w-32 h-1 bg-zinc-800 rounded appearance-none cursor-pointer accent-[var(--accent)]"
                        />
                        <span className="text-[10px] font-bold text-zinc-400 min-w-[50px] text-right">
                          {playbackIndex + 1}/{activeMatch.events.length} T
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Render Visual Live Simulator Grid or Standard Chronological Events List */}
                  {inspectTab === "map" ? (
                    <div className="flex flex-col gap-2 w-full animate-fade-in animate-duration-300">
                      <div className="text-xs uppercase text-zinc-400 font-bold flex items-center justify-between">
                        <span>LIVE MATRIX GRID REPLAY FEED (STEP PLAYBACK VIEW)</span>
                        <span className="text-[10.5px] font-mono text-emerald-400 font-bold">ACTIVE STEP SECURED</span>
                      </div>
                      
                      <div className="w-full relative min-h-[380px] border border-zinc-800 rounded bg-[#090812] p-1 shadow-inner overflow-hidden">
                        <LiveMapViewer
                          activeMatch={activeMatch}
                          currentEventIndex={playbackIndex}
                          proTeams={proTeams}
                          juniorTeams={juniorTeams}
                          players={players}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 animate-fade-in animate-duration-300">
                      <div className="text-xs uppercase text-zinc-400 font-bold flex items-center justify-between">
                        <span>GRID CHRONOLOGICAL EVENTS TELEMETRY TICKER</span>
                        <span className="text-[10px] opacity-75">{activeMatch.events.length} LOGGED RECORDS</span>
                      </div>

                      <div 
                        className="p-4 bg-black/40 border border-zinc-800 rounded-lg h-[240px] overflow-y-auto flex flex-col gap-2 font-mono scrollbar-thin"
                        id="ledger_events_ticker"
                      >
                        {activeMatch.events && activeMatch.events.length > 0 ? (
                          activeMatch.events.map((evt, idx) => {
                            const isCurrentStep = idx === playbackIndex;
                            return (
                              <div 
                                key={idx} 
                                onClick={() => {
                                  setIsPlaying(false);
                                  setPlaybackIndex(idx);
                                }}
                                className={`text-[11px] flex items-start gap-2 border-b border-zinc-950 pb-1.5 transition leading-normal cursor-pointer p-1 rounded hover:bg-white/5 ${
                                  isCurrentStep ? "bg-amber-500/10 border-l-2 border-l-amber-500 pl-1.5" : ""
                                }`}
                              >
                                <span className="text-zinc-500 font-bold whitespace-nowrap">[{evt.timeOffset}]</span>
                                <div className="p-0.5 rounded bg-zinc-950 border border-zinc-850 self-start">
                                  {getEventIcon(evt.type)}
                                </div>
                                <span className={`text-zinc-300 font-medium ${
                                  evt.type === "death" || evt.type === "downed" 
                                    ? "text-rose-400 font-bold" 
                                    : evt.type === "loot" 
                                      ? "text-emerald-400" 
                                      : isCurrentStep 
                                        ? "text-amber-300 font-bold" 
                                        : ""
                                }`}>
                                  {evt.message}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center text-zinc-500 text-xs my-auto italic max-w-md mx-auto leading-relaxed">
                            [TACTICAL SYSTEM RECOVERY: Chronological action-by-action logs are cleaned up for historical combat records to optimize database memory. Overall points, squad kills, extraction flags, and weapon drops are fully indexed above.]
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            ) : (
              <div className="p-12 border-2 border-dashed border-zinc-800 rounded-lg text-center font-bold text-xs" style={{ color: "var(--text)" }}>
                [NO MATCH SELECTION SPECIFIED FOR INSPECTION]
              </div>
            )}
          </div>

        </div>
      )}

      {/* Tactical Glossary / Legend Modal */}
      {showLegendModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-all animate-fade-in font-mono"
          onClick={() => setShowLegendModal(false)}
        >
          <div 
            className="w-full max-w-2xl max-h-[85vh] overflow-hidden border-2 rounded-lg flex flex-col shadow-2xl"
            style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}
            onClick={(e) => e.stopPropagation()}
            id="tactical_legend_modal"
          >
            {/* Modal Header */}
            <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: "rgba(255, 255, 255, 0.15)" }}>
              <div className="flex flex-col">
                <span className="text-[9px] text-amber-500 font-extrabold tracking-widest uppercase">
                  [ TACTICAL DEPLOYMENT DICTIONARY ]
                </span>
                <h3 className="text-lg font-black uppercase text-zinc-100 flex items-center gap-2">
                  📖 Tactical Event Legends
                </h3>
              </div>
              <button 
                onClick={() => setShowLegendModal(false)}
                className="p-1 px-2.5 border hover:bg-black/10 text-xs font-black rounded uppercase cursor-pointer transition-colors"
                style={{ borderColor: "var(--text)", color: "var(--text)" }}
                id="close_legend_modal_btn"
              >
                ✕ Close
              </button>
            </div>

            {/* Modal Scrollable Core List */}
            <div className="flex-1 p-5 overflow-y-auto space-y-4 scrollbar-thin">
              <p className="text-xs text-zinc-400 leading-relaxed mb-2">
                This glossary explains specific tactical events, squad maneuvers, extraction states, and battlefield occurrences logged by the simulative chronicler inside key moments:
              </p>

              <div className="space-y-3.5">
                {/* Miracle Exfil */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Miracle Exfil
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Clutch Last-Second Escape</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Occurs when a heavily fractured squad escapes hot sectors under heavy fire exactly at the final buzzer, with minimum remaining team health.
                    </p>
                  </div>
                </div>

                {/* Extraction Stand-off */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Stand-off
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Extraction Stand-off</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Triggered when multiple squads clash at an exfil site, resulting in delayed escapes and high-risk firefights where teams hold off to eliminate competitors.
                    </p>
                  </div>
                </div>

                {/* Squadwipe Rampage */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Squadwipe
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Squadwipe Rampage</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      A single squad successfully executes a full-squad wipe, eliminating all 3 members of an opposing squad in quick succession.
                    </p>
                  </div>
                </div>

                {/* Heist Extraction */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Heist Ext.
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Heist Extraction</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      An elite squad secures full map/grid containment, opens legendary vaults, and extracts fully intact with premium loot caches and high-tier armor.
                    </p>
                  </div>
                </div>

                {/* Crown Secured */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Crown Secured
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Crown Secured</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      The win-condition for a tournament Battle Royale match. Outlasting all other 19 rosters in the arena to gain maximum points.
                    </p>
                  </div>
                </div>

                {/* Emergency Jump */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-zinc-500/10 text-zinc-300 border border-zinc-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Emergency Jump
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Emergency Jump / Evac</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Forced orbital retreat procedures executed under high suppressive fire to avoid player deaths, which saves player health at the cost of losing some unextracted gear.
                    </p>
                  </div>
                </div>

                {/* Legendary Discovery */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Discovery
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Legendary Discovery</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Occurs when a squad retrieves a Tier 4/5 Legendary weapon or armor from highly radioactive drop bins and extract-secures it into their permanent stash.
                    </p>
                  </div>
                </div>

                {/* Aerosolized Combat */}
                <div className="p-3 bg-zinc-900/30 border border-zinc-800/40 rounded-lg flex gap-3 items-start">
                  <span className="px-1.5 py-0.5 text-[9px] font-black bg-teal-500/10 text-teal-400 border border-teal-500/20 rounded font-mono uppercase tracking-wider min-w-[120px] text-center">
                    Aerosolized
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-zinc-200">Aerosolized Combat</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      High battle-density clusters where endless third-party interventions trigger chaotic, multi-roster crossfires.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 bg-black/20 border-t flex justify-between items-center text-[10px] text-zinc-500" style={{ borderColor: "rgba(255, 255, 255, 0.15)" }}>
              <span>SECURE DATA LINK TERMINAL</span>
              <span>CLICK OUTSIDE TO CLOSE</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
