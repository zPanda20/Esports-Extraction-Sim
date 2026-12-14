/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { SimulatedMatchResult, TeamState, PlayerState, MatchEvent, TeamMatchResult } from "../types";
import LiveGridMap from "./LiveGridMap";
import {
  Swords, Trophy, Flame, Play, Pause, RotateCcw, HelpCircle,
  Eye, Zap, Award, Users, Crosshair, Sparkles, AlertTriangle, ShieldCheck, CheckCircle2, Terminal
} from "lucide-react";

interface MatchOfTheWeekTileProps {
  playedWeeksResults: { [weekId: string]: SimulatedMatchResult[] };
  proTeams: { [id: string]: TeamState };
  juniorTeams: { [id: string]: TeamState };
  players: { [id: string]: PlayerState };
  onInspectMatch?: (match: SimulatedMatchResult, weekId: string) => void;
}

export default function MatchOfTheWeekTile({
  playedWeeksResults,
  proTeams,
  juniorTeams,
  players,
  onInspectMatch
}: MatchOfTheWeekTileProps) {
  const [activeCriterion, setActiveCriterion] = useState<"stakes" | "top10" | "avgRank" | "rivalry" | "playoffs">("stakes");
  const [mode, setMode] = useState<"quick" | "viewer">("quick");

  // Live ticking state for Viewer Mode
  const [currentEventIndex, setCurrentEventIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2 | 4>(2); // 1 = slow, 2 = normal, 4 = turbo
  const logsConsoleRef = useRef<HTMLDivElement>(null);

  // Parse latest week
  const latestPlayedWeekId = useMemo(() => {
    const keys = Object.keys(playedWeeksResults || {});
    if (keys.length === 0) return null;
    keys.sort((a, b) => {
      const matchA = a.match(/s(\d+)_w(\d+)/);
      const matchB = b.match(/s(\d+)_w(\d+)/);
      if (!matchA || !matchB) return a.localeCompare(b);
      const splitA = parseInt(matchA[1], 10);
      const weekA = parseInt(matchA[2], 10);
      const splitB = parseInt(matchB[1], 10);
      const weekB = parseInt(matchB[2], 10);
      if (splitA !== splitB) return splitB - splitA; // Descending split
      return weekB - weekA; // Descending week
    });
    return keys[0];
  }, [playedWeeksResults]);

  // Create mappings for rank lookup
  const standingsRankData = useMemo(() => {
    const pros = Object.values(proTeams || {});
    const juniors = Object.values(juniorTeams || {});

    const sortedPros = [...pros].sort((a, b) => b.seasonalPoints - a.seasonalPoints);
    const sortedJun = [...juniors].sort((a, b) => b.seasonalPoints - a.seasonalPoints);

    const proRankMap: { [id: string]: number } = {};
    const junRankMap: { [id: string]: number } = {};
    const teamObjMap: { [id: string]: TeamState } = {};

    sortedPros.forEach((t, i) => {
      proRankMap[t.id] = i + 1;
      teamObjMap[t.id] = t;
    });

    sortedJun.forEach((t, i) => {
      junRankMap[t.id] = i + 1;
      teamObjMap[t.id] = t;
    });

    return { proRankMap, junRankMap, teamObjMap };
  }, [proTeams, juniorTeams]);

  // Create historical encounters map to calculate rivalries
  const encountersMap = useMemo(() => {
    const counts: { [pairKey: string]: number } = {};
    Object.values(playedWeeksResults || {}).forEach((matches) => {
      matches.forEach((m) => {
        const tIds = m.teamsIncluded;
        for (let i = 0; i < tIds.length; i++) {
          for (let j = i + 1; j < tIds.length; j++) {
            const pairKey = tIds[i] < tIds[j] ? `${tIds[i]}_${tIds[j]}` : `${tIds[j]}_${tIds[i]}`;
            counts[pairKey] = (counts[pairKey] || 0) + 1;
          }
        }
      });
    });
    return counts;
  }, [playedWeeksResults]);

  // Previous week stats summary (most points, top rank riser)
  const previousWeekStats = useMemo(() => {
    if (!latestPlayedWeekId || !playedWeeksResults[latestPlayedWeekId]) return null;

    const matches = playedWeeksResults[latestPlayedWeekId];
    const pointsMap: { [teamId: string]: number } = {};
    const teamNames: { [teamId: string]: string } = {};

    matches.forEach(m => {
      Object.values(m.teamResults).forEach(tr => {
        pointsMap[tr.teamId] = (pointsMap[tr.teamId] || 0) + tr.pointsEarned;
        teamNames[tr.teamId] = tr.teamName;
      });
    });

    let topScoringTeamId = "";
    let maxWeekPoints = -1;
    Object.keys(pointsMap).forEach(tId => {
      if (pointsMap[tId] > maxWeekPoints) {
        maxWeekPoints = pointsMap[tId];
        topScoringTeamId = tId;
      }
    });

    const topScoringTeamName = teamNames[topScoringTeamId] || "None";

    const pros = Object.values(proTeams || {});
    const juniors = Object.values(juniorTeams || {});

    const proAfter = pros.map(t => ({
      id: t.id,
      name: t.name,
      points: t.seasonalPoints
    })).sort((a, b) => b.points - a.points);

    const proBefore = pros.map(t => {
      const earned = pointsMap[t.id] || 0;
      return {
        id: t.id,
        name: t.name,
        points: Math.max(0, t.seasonalPoints - earned)
      };
    }).sort((a, b) => b.points - a.points);

    const juniorAfter = juniors.map(t => ({
      id: t.id,
      name: t.name,
      points: t.seasonalPoints
    })).sort((a, b) => b.points - a.points);

    const juniorBefore = juniors.map(t => {
      const earned = pointsMap[t.id] || 0;
      return {
        id: t.id,
        name: t.name,
        points: Math.max(0, t.seasonalPoints - earned)
      };
    }).sort((a, b) => b.points - a.points);

    const proRankAfterMap: { [id: string]: number } = {};
    proAfter.forEach((t, i) => { proRankAfterMap[t.id] = i + 1; });

    const proRankBeforeMap: { [id: string]: number } = {};
    proBefore.forEach((t, i) => { proRankBeforeMap[t.id] = i + 1; });

    const juniorRankAfterMap: { [id: string]: number } = {};
    juniorAfter.forEach((t, i) => { juniorRankAfterMap[t.id] = i + 1; });

    const juniorRankBeforeMap: { [id: string]: number } = {};
    juniorBefore.forEach((t, i) => { juniorRankBeforeMap[t.id] = i + 1; });

    const rankChanges: { teamId: string; name: string; change: number; before: number; after: number; circuit: string }[] = [];

    pros.forEach(t => {
      const bRank = proRankBeforeMap[t.id] || 1;
      const aRank = proRankAfterMap[t.id] || 1;
      rankChanges.push({
        teamId: t.id,
        name: t.name,
        change: bRank - aRank,
        before: bRank,
        after: aRank,
        circuit: "pro"
      });
    });

    juniors.forEach(t => {
      const bRank = juniorRankBeforeMap[t.id] || 1;
      const aRank = juniorRankAfterMap[t.id] || 1;
      rankChanges.push({
        teamId: t.id,
        name: t.name,
        change: bRank - aRank,
        before: bRank,
        after: aRank,
        circuit: "junior"
      });
    });

    rankChanges.sort((a, b) => {
      if (b.change !== a.change) return b.change - a.change;
      return a.after - b.after;
    });

    const topRiser = rankChanges[0] && rankChanges[0].change > 0 ? rankChanges[0] : null;

    return {
      topScoringTeam: {
        id: topScoringTeamId,
        name: topScoringTeamName,
        points: maxWeekPoints,
        circuit: topScoringTeamId.startsWith("team_pro_") ? "pro" : "junior"
      },
      topRiser
    };
  }, [latestPlayedWeekId, playedWeeksResults, proTeams, juniorTeams]);

  // Compile Match evaluations
  const evaluatedMatches = useMemo(() => {
    if (!latestPlayedWeekId || !playedWeeksResults[latestPlayedWeekId]) return [];
    const matches = playedWeeksResults[latestPlayedWeekId];
    const proMatches = matches.filter((m) => m.teamsIncluded.length > 0 && m.teamsIncluded[0].startsWith("team_pro_"));

    // Helper to get rank
    const getRankValue = (teamId: string) => {
      if (teamId.startsWith("team_pro_")) {
        return standingsRankData.proRankMap[teamId] || 999;
      } else {
        return standingsRankData.junRankMap[teamId] || 999;
      }
    };

    // Helper to determine playoff bubble
    const weekMatchStr = latestPlayedWeekId.match(/s(\d+)_w(\d+)/);
    const split = weekMatchStr ? parseInt(weekMatchStr[1], 10) : 1;
    const week = weekMatchStr ? parseInt(weekMatchStr[2], 10) : 1;
    const bubbleMin = split === 2 ? 35 : 15;
    const bubbleMax = split === 2 ? 45 : 25;

    return proMatches.map((m) => {
      const teams = m.teamsIncluded.map(tId => standingsRankData.teamObjMap[tId]).filter(Boolean);

      // 1. Density of Top 10 Teams
      const top10TeamsCount = m.teamsIncluded.filter((tId) => getRankValue(tId) <= 10).length;
      const top5TeamsCount = m.teamsIncluded.filter((tId) => getRankValue(tId) <= 5).length;

      // 2. Average rank
      const totalRank = m.teamsIncluded.reduce((acc, tId) => acc + getRankValue(tId), 0);
      const avgRank = m.teamsIncluded.length > 0 ? totalRank / m.teamsIncluded.length : 999;

      // 3. Peak Rivalry count
      let peakRivalryScore = 0;
      const tIds = m.teamsIncluded;
      for (let i = 0; i < tIds.length; i++) {
        for (let j = i + 1; j < tIds.length; j++) {
          const pairKey = tIds[i] < tIds[j] ? `${tIds[i]}_${tIds[j]}` : `${tIds[j]}_${tIds[i]}`;
          peakRivalryScore = Math.max(peakRivalryScore, encountersMap[pairKey] || 0);
        }
      }

      // 4. Seeding Bubble count
      const bubbleCount = m.teamsIncluded.filter((tId) => {
        if (!tId.startsWith("team_pro_")) return false; // Pro only is on the bubble for split playoffs
        const rank = getRankValue(tId);
        return rank >= bubbleMin && rank <= bubbleMax;
      }).length;

      // --- SMARTER STAKES SCORING ALGORITHM ---
      let baseStakes = 30; // base floor

      // Strong teams increment: Top 10 (+10 pts each), Top 5 (+15 pts each)
      baseStakes += top10TeamsCount * 10 + top5TeamsCount * 15;

      // Seeding bubble elements raise stakes heavily (crucial points needed)
      baseStakes += bubbleCount * 12;

      // Legendary weapon discovery (seasonal objective values are extreme)
      if (m.legendaryWeaponName) {
        baseStakes += 35;
      }

      // Close standing proximity (leapfrog tension)
      let closeStandingDuos = 0;
      for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
          const pointDiff = Math.abs(teams[i].seasonalPoints - teams[j].seasonalPoints);
          if (pointDiff <= 15) {
            closeStandingDuos++;
          }
        }
      }
      baseStakes += Math.min(20, closeStandingDuos * 5);

      // Scale in rivalry factor
      baseStakes += peakRivalryScore * 4;

      // Bound final stakes metrics between 10 and 100
      const finalStakes = Math.min(100, Math.max(10, baseStakes));

      return {
        match: m,
        top10TeamsCount,
        avgRank,
        peakRivalryScore,
        bubbleCount,
        stakesScore: finalStakes
      };
    });
  }, [latestPlayedWeekId, playedWeeksResults, standingsRankData, encountersMap]);

  // Find the absolute highest stakes match of the week globally
  const absoluteTopStakesMatch = useMemo(() => {
    if (evaluatedMatches.length === 0) return null;
    const sorted = [...evaluatedMatches].sort((a, b) => b.stakesScore - a.stakesScore);
    return sorted[0];
  }, [evaluatedMatches]);

  // Determine selected match based on Criterion
  const matchedSelection = useMemo(() => {
    if (evaluatedMatches.length === 0) return null;

    let candidate = evaluatedMatches[0];

    if (activeCriterion === "stakes") {
      candidate = absoluteTopStakesMatch || evaluatedMatches[0];
    } else if (activeCriterion === "top10") {
      // Highest top 10 count, tiebreaker = lowest avgRank
      const sorted = [...evaluatedMatches].sort((a, b) => {
        if (b.top10TeamsCount !== a.top10TeamsCount) {
          return b.top10TeamsCount - a.top10TeamsCount;
        }
        return a.avgRank - b.avgRank; // lower is better
      });
      candidate = sorted[0];
    } else if (activeCriterion === "avgRank") {
      // Lowest average standing rank
      const sorted = [...evaluatedMatches].sort((a, b) => a.avgRank - b.avgRank);
      candidate = sorted[0];
    } else if (activeCriterion === "rivalry") {
      // Highest peak historical collisions
      const sorted = [...evaluatedMatches].sort((a, b) => {
        if (b.peakRivalryScore !== a.peakRivalryScore) {
          return b.peakRivalryScore - a.peakRivalryScore;
        }
        return a.avgRank - b.avgRank;
      });
      candidate = sorted[0];
    } else if (activeCriterion === "playoffs") {
      // Highest bubble count
      const sorted = [...evaluatedMatches].sort((a, b) => {
        if (b.bubbleCount !== a.bubbleCount) {
          return b.bubbleCount - a.bubbleCount;
        }
        return a.avgRank - b.avgRank;
      });
      candidate = sorted[0];
    }

    return candidate;
  }, [evaluatedMatches, activeCriterion, absoluteTopStakesMatch]);

  // Event list from candidate
  const activeMatch = matchedSelection?.match || null;

  // Reset indices if candidate or mode changes
  useEffect(() => {
    setCurrentEventIndex(0);
    setIsPlaying(false);
  }, [activeMatch, mode]);

  // Timer ticker loop for Viewer Mode
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying && activeMatch && mode === "viewer") {
      const speedMs = playbackSpeed === 4 ? 200 : playbackSpeed === 2 ? 600 : 1500;
      interval = setInterval(() => {
        setCurrentEventIndex((prev) => {
          if (prev >= activeMatch.events.length - 1) {
            setIsPlaying(false);
            if (interval) clearInterval(interval);
            return prev;
          }
          return prev + 1;
        });
      }, speedMs);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, activeMatch, playbackSpeed, mode]);

  // Auto scroll logs console
  useEffect(() => {
    if (logsConsoleRef.current) {
      logsConsoleRef.current.scrollTop = logsConsoleRef.current.scrollHeight;
    }
  }, [currentEventIndex, isPlaying, mode]);

  // Formulate dynamic briefing descriptions base on criteria
  const matchExplanation = useMemo(() => {
    if (!matchedSelection || !latestPlayedWeekId) return "";

    const splitWeekStr = latestPlayedWeekId.match(/s(\d+)_w(\d+)/);
    const split = splitWeekStr ? parseInt(splitWeekStr[1], 10) : 1;
    const week = splitWeekStr ? parseInt(splitWeekStr[2], 10) : 1;

    const m = matchedSelection.match;
    const teams = m.teamsIncluded.map(tId => standingsRankData.teamObjMap[tId]).filter(Boolean);
    const sortedTeamsInMatch = [...teams].sort((a, b) => {
      const rA = standingsRankData.proRankMap[a.id] || 999;
      const rB = standingsRankData.proRankMap[b.id] || 999;
      return rA - rB;
    });

    const topRankedInMatch = sortedTeamsInMatch[0];
    const topRankIdx = standingsRankData.proRankMap[topRankedInMatch?.id] || 999;

    let pointsDetail = "";
    if (sortedTeamsInMatch.length >= 2) {
      const topT = sortedTeamsInMatch[0];
      const secondT = sortedTeamsInMatch[1];
      const diff = Math.abs(topT.seasonalPoints - secondT.seasonalPoints);
      pointsDetail = `Possessing a tight standings gap of only ${diff} pts, this lobby represents a volatile pivot where ${secondT.name} has the perfect opportunity to leapfrog ${topT.name} in global rankings.`;
    }

    let intro = "";
    if (m.legendaryWeaponName) {
      intro = `🔥 COVETED CONFLICT DETECTED: The presence of the legendary asset '${m.legendaryWeaponName}' on the grid escalated threat indexes to CRITICAL, drawing severe hostile contest as teams prioritised and contested recovery rights. `;
    } else if (topRankIdx <= 5) {
      intro = `⚡ CHAMPION COLLISION PROTOCOL: Title-contender '${topRankedInMatch?.name}' (Global Rank #${topRankIdx}) anchored this high-prestige engagement against elite division rosters. `;
    } else {
      intro = `📡 MID-TABLE FRICTION DETECTED: A heavy tactical Grid clash materialised between aggressive teams looking to secure their positioning indices. `;
    }

    let middle = "";
    const bubbleTeams = sortedTeamsInMatch.filter(t => {
      const r = standingsRankData.proRankMap[t.id] || 999;
      const thresholdMin = split === 2 ? 35 : 15;
      const thresholdMax = split === 2 ? 45 : 25;
      return r >= thresholdMin && r <= thresholdMax;
    });

    if (bubbleTeams.length > 0) {
      middle = `Playoff bubble pressure is highly severe with ${bubbleTeams.length} contender${bubbleTeams.length > 1 ? "s" : ""} (${bubbleTeams.map(t => t.name).join(", ")}) fighting desperately to sustain playoff seeds. `;
    } else {
      middle = `Division standard density remains extremely compressed. Each team activated high-precision combat routines to solidify their split playoff eligibility buffers. `;
    }

    const resultsArray = Object.values(m.teamResults) as TeamMatchResult[];
    const totalKills = resultsArray.reduce((sum, tr) => sum + tr.kills, 0);
    const outcomeTeam = [...resultsArray].sort((a,b) => b.pointsEarned - a.pointsEarned)[0];
    const outro = `The battlefield eventually settled after logging ${totalKills} squad eliminations, concluding in an emphatic tactical success for ${outcomeTeam?.teamName || "unknown roster"} (earning +${outcomeTeam?.pointsEarned || 0} pts).`;

    const customBrief = `${intro}${middle}${pointsDetail ? pointsDetail + " " : ""}${outro}`;

    switch (activeCriterion) {
      case "stakes":
        return `★ APEX HIGHLIGHT OF THE WEEK (STAKES DECREE: ${matchedSelection.stakesScore}/100) — ${customBrief}`;
      case "top10":
        return `🎯 TOP-10 INTERCEPT CORE DIRECTIVE: This sector featured ${matchedSelection.top10TeamsCount} squads currently ranked in the Top 10 global leaderboard. ${customBrief}`;
      case "avgRank":
        return `⚔️ REFINED PRESTIGE VECTOR: Averaging global standing rank #${matchedSelection.avgRank.toFixed(1)}, this lobby hosted a highly sophisticated layout of elite rosters. ${customBrief}`;
      case "rivalry":
        return `🔥 REDLINE RIVALRY LOCK: Intelligence systems flagged heavy friction between historic adversaries, who have faced each other up to ${matchedSelection.peakRivalryScore} times this season. ${customBrief}`;
      case "playoffs":
        const bubbleThreshold = split === 2 ? "35th-45th" : "15th-25th";
        return `🛡️ SEEDING BUBBLE TURBULENCE: Centering on ${matchedSelection.bubbleCount} pro teams hovering around the critical ${bubbleThreshold} playoff cutoff. ${customBrief}`;
    }
  }, [matchedSelection, activeCriterion, latestPlayedWeekId, standingsRankData]);

  // Render neutral state if no simulated matches yet
  if (!latestPlayedWeekId || !activeMatch) {
    return (
      <div 
        className="p-5 border rounded-lg flex flex-col justify-center items-center text-center py-10 gap-3"
        style={{ borderColor: "var(--text)", backgroundColor: "var(--container)", color: "var(--text)" }}
        id="match_of_the_week_empty_state"
      >
        <HelpCircle className="w-10 h-10 text-zinc-500 animate-pulse" />
        <h3 className="text-sm font-black uppercase tracking-wider">CHAMBER DIRECTIVE: DEPLOYMENT PENDING</h3>
        <p className="text-xs max-w-sm opacity-75">
          Run the split regular season simulation cycle (e.g. click "SIMULATE SPLIT WEEK") to populate telemetry records and filter legendary Match of the Week clashes!
        </p>
      </div>
    );
  }

  // Slice events for live ticker
  const visibleEvents = mode === "viewer" ? activeMatch.events.slice(0, currentEventIndex + 1) : activeMatch.events;
  const isPlaybackFinished = currentEventIndex >= activeMatch.events.length - 1;

  // Sorting Team Results descending by points earned
  const sortedTeamResults: TeamMatchResult[] = (Object.values(activeMatch.teamResults) as TeamMatchResult[]).sort((a, b) => b.pointsEarned - a.pointsEarned);

  const getEventEmoji = (type: string) => {
    switch (type) {
      case "loot": return "🎒";
      case "encounter": return "🛰️";
      case "combat": return "⚔️";
      case "third_party": return "⚡";
      case "extraction": return "🏆";
      case "death": return "💀";
      case "revive": return "💖";
      default: return "▩";
    }
  };

  const getCriterionIcon = (id: string) => {
    switch (id) {
      case "stakes": return <Flame className="w-3.5 h-3.5 text-amber-500 animate-pulse" />;
      case "top10": return <Sparkles className="w-3.5 h-3.5 text-red-400" />;
      case "avgRank": return <Trophy className="w-3.5 h-3.5 text-amber-500 font-extrabold" />;
      case "rivalry": return <Zap className="w-3.5 h-3.5 text-rose-500" />;
      case "playoffs": return <Swords className="w-3.5 h-3.5 text-indigo-400" />;
      default: return null;
    }
  };

  return (
    <div 
      className="border rounded-lg p-5 flex flex-col gap-4 relative overflow-hidden"
      style={{ borderColor: "var(--text)", backgroundColor: "var(--container)", color: "var(--text)" }}
      id="match_of_the_week_root_tile"
    >
      
      {/* Top Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b pb-3" style={{ borderColor: "rgba(120,120,120,0.15)" }}>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 justify-center rounded-full bg-red-500 animate-pulse" />
            <span className="text-[10px] tracking-widest font-bold font-mono opacity-80 uppercase">
              GRID BROADCAST NETWORK • SEASONAL ANALYSIS
            </span>
          </div>
          <h2 className="text-lg font-black uppercase tracking-tight flex items-center gap-1.5" style={{ color: "var(--text)" }}>
            <Award className="w-5 h-5 text-[var(--accent)] animate-pulse" />
            MATCH OF THE WEEK TELEMETRY
          </h2>
        </div>

        {/* Mode Selector */}
        <div className="flex bg-black/40 border p-1 rounded font-mono text-[10px] font-bold" style={{ borderColor: "rgba(120,120,120,0.2)" }} id="view_mode_toggle">
          <button
            onClick={() => setMode("quick")}
            className={`px-3 py-1 uppercase rounded cursor-pointer transition-all ${mode === "quick" ? "bg-[var(--accent)] text-[#1C1A27]" : "opacity-60 hover:opacity-100"}`}
          >
            QUICK REPORT
          </button>
          <button
            onClick={() => setMode("viewer")}
            className={`px-3 py-1 uppercase rounded cursor-pointer transition-all flex items-center gap-1 ${mode === "viewer" ? "bg-[var(--accent)] text-[#1C1A27]" : "opacity-60 hover:opacity-100"}`}
          >
            <Eye className="w-3 h-3" /> LIVE SPECTATOR
          </button>
        </div>
      </div>

      {/* Criteria Selection Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 font-mono text-[10px] font-bold" id="criteria_selectors">
        {(["stakes", "top10", "avgRank", "rivalry", "playoffs"] as const).map((crit) => {
          const isActive = activeCriterion === crit;
          const isBubbleTab = crit === "playoffs";
          // Check if week 6 of any split
          const splitWeekStr = latestPlayedWeekId?.match(/s(\d+)_w(\d+)/);
          const currWeek = splitWeekStr ? parseInt(splitWeekStr[2], 10) : 1;
          const isFinal = currWeek === 6;

          let label = "TOP 10 INTERCEPTs";
          if (crit === "stakes") label = "🔥 APEX STAKES";
          if (crit === "avgRank") label = "ELITE PRESTIGE";
          if (crit === "rivalry") label = "REDLINE RIVALRY";
          if (crit === "playoffs") label = isFinal ? "🔥 PLAYOFF BUBBLE" : "SEEDING BUBBLE";

          return (
            <button
              key={crit}
              onClick={() => setActiveCriterion(crit)}
              className={`p-2 border uppercase rounded flex items-center justify-center gap-1.5 transition-all text-center cursor-pointer ${
                isActive 
                  ? "bg-black text-[var(--accent)] font-extrabold border-red-500 shadow-sm" 
                  : "border-zinc-800 bg-black/10 hover:bg-black/20 text-neutral-300"
              }`}
              id={`select_crit_${crit}`}
            >
              {getCriterionIcon(crit)}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Dynamic Stakes Gauge strip */}
      {matchedSelection && (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-3 bg-black/40 border border-zinc-850 rounded-md gap-3 font-mono text-[10px]" id="stakes_gauge_strip">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-red-500 animate-pulse" />
            <span className="font-extrabold uppercase text-neutral-300">Stakes Intensity Rating:</span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
              matchedSelection.stakesScore >= 90 ? "bg-red-500/15 text-red-400 border border-red-500/20" :
              matchedSelection.stakesScore >= 70 ? "bg-amber-500/15 text-amber-400 border border-amber-500/20" :
              "bg-zinc-850 text-zinc-400 border border-zinc-750"
            }`}>
              {matchedSelection.stakesScore}/100 {matchedSelection.stakesScore >= 95 ? "TITANIC" : matchedSelection.stakesScore >= 80 ? "CRITICAL" : "HIGH STAKES"}
            </span>
          </div>

          <div className="flex-1 w-full max-w-[200px] h-2.5 bg-zinc-900 border border-zinc-800 rounded-full overflow-hidden flex items-center relative">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                matchedSelection.stakesScore >= 90 ? "bg-red-500" :
                matchedSelection.stakesScore >= 70 ? "bg-amber-500" :
                "bg-zinc-500"
              }`}
              style={{ width: `${matchedSelection.stakesScore}%` }}
            />
          </div>

          <div className="flex items-center gap-1.5 text-[9px] uppercase font-bold text-neutral-400">
            {matchedSelection.match.matchId === absoluteTopStakesMatch?.match.matchId ? (
              <span className="px-1.5 py-0.5 bg-red-500 text-slate-950 font-black rounded tracking-wider animate-pulse flex items-center gap-1">
                🏆 Regional Apex Top Match
              </span>
            ) : (
              <span>Match Stakes Rank: <strong className="text-white">#{evaluatedMatches.findIndex(m => m.match.matchId === matchedSelection.match.matchId) + 1}</strong> of {evaluatedMatches.length} groups</span>
            )}
          </div>
        </div>
      )}

      {/* Match Intelligence Highlight Box */}
      <div className="p-3.5 bg-black/30 border border-red-950/40 rounded flex flex-col gap-1 text-xs" style={{ borderLeft: "4px solid red" }} id="match_tile_explanation">
        <span className="text-[9px] font-black uppercase text-red-500 tracking-wider">ANALYSIS VECTOR INSIGHTS:</span>
        <p className="font-sans leading-relaxed text-neutral-200">{matchExplanation}</p>
        <div className="text-[10px] font-mono opacity-60 mt-1 uppercase">
          Latest Evaluated Cycle: <strong className="text-white">{latestPlayedWeekId.toUpperCase().replace("_", ", ")}</strong> • Circuit: <span className="font-sans text-amber-500 uppercase">{activeMatch.mode} ({activeMatch.teamsIncluded[0].startsWith("team_pro_") ? "PRO DIVISION" : "ACADEMY DIVISION"})</span>
        </div>
      </div>

      {/* QUICK REPORT MODE VIEW */}
      {mode === "quick" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-in" id="quick_mode_subpanel">
          
          {/* Match Placement standings - 7 columns */}
          <div className="lg:col-span-7 flex flex-col gap-2">
            <h4 className="text-[11px] font-black uppercase text-zinc-400 font-mono tracking-wider flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-500" /> FINAL SQUAD SCOREBOARD:
            </h4>

            <div className="flex flex-col gap-2">
              {sortedTeamResults.map((trObj, rankIdx) => {
                const teamObj = standingsRankData.teamObjMap[trObj.teamId];
                const displayRank = teamObj
                  ? (teamObj.circuit === "pro" ? standingsRankData.proRankMap[trObj.teamId] : standingsRankData.junRankMap[trObj.teamId])
                  : null;
                
                return (
                  <div 
                    key={trObj.teamId} 
                    className="p-3 border rounded-md flex justify-between items-center text-xs bg-black/20"
                    style={{ borderColor: rankIdx === 0 ? "rgb(34,197,94)" : "rgba(120, 120, 120, 0.15)" }}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-5 h-5 rounded flex items-center justify-center font-bold font-mono text-[10px] ${rankIdx === 0 ? "bg-emerald-500 text-slate-950" : "bg-neutral-800"}`}>
                        #{rankIdx + 1}
                      </span>
                      <div className="flex flex-col">
                        <span className="font-extrabold">{trObj.teamName || "Unknown Squad"}</span>
                        <span className="text-[9px] opacity-60">Global Seeding: #{displayRank || "N/A"} ({teamObj?.circuit?.toUpperCase() || "N/A"})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-mono font-bold text-[10px]">
                      <div className="flex flex-col text-right">
                        <span>EXFIL: <span className={trObj.isExtracted ? "text-emerald-500" : "text-rose-500"}>{trObj.isExtracted ? "SECURED" : "LOST"}</span></span>
                        <span className="opacity-75">K: {trObj.kills} | D: {trObj.deaths}</span>
                      </div>
                      <span className="px-2 py-1 bg-red-950/20 text-red-400 border border-red-900 rounded font-black text-right min-w-[50px]">
                        +{trObj.pointsEarned} pts
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Direct Deep link Button */}
            {onInspectMatch && (
              <button
                onClick={() => onInspectMatch(activeMatch, latestPlayedWeekId)}
                className="mt-2 py-2 px-3 bg-neutral-900 hover:bg-neutral-850 text-neutral-100 border border-zinc-700 hover:border-[var(--accent)] font-black text-[10px] tracking-widest uppercase transition-all flex items-center justify-center gap-1 rounded cursor-pointer"
              >
                Inspect Absolute Match Incident Report Ledger &rarr;
              </button>
            )}
          </div>

          {/* Quick Stats Facts & Highlights - 5 columns */}
          <div className="lg:col-span-5 flex flex-col gap-4 bg-black/10 p-4 border rounded border-zinc-800/40">
            <div className="flex items-center gap-1.5 border-b border-zinc-800/60 pb-2">
              <Zap className="w-4 h-4 text-amber-500 animate-pulse" />
              <h4 className="text-[11px] font-black uppercase text-zinc-350 tracking-wider">KEY GRID TELEMETRY FACTS:</h4>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              
              {/* Highlight 1: Champion Winner */}
              <div className="flex flex-col gap-0.5">
                <span className="text-[9px] text-zinc-500 font-extrabold uppercase">🏆 MATCH CHAMPION CONSOLE:</span>
                <p className="font-extrabold text-neutral-200">
                  {sortedTeamResults[0].teamName}
                </p>
                <span className="text-[10px] opacity-75">
                  Secured extraction with <strong className="text-emerald-500">{sortedTeamResults[0].kills} kills</strong> and <strong className="text-amber-500">+{sortedTeamResults[0].pointsEarned} standing points</strong>.
                </span>
              </div>

              {/* Highlight 2: Mythic weapons status */}
              {activeMatch.legendaryWeaponName && (
                <div className="flex flex-col gap-0.5 border-t border-dashed border-zinc-800 pt-2.5">
                  <span className="text-[9px] text-red-500 font-extrabold uppercase">🔥 OBJECTIVE ASSET RETRIEVAL:</span>
                  <div className="flex items-center gap-1.5 font-bold text-neutral-200">
                    <span>👑 {activeMatch.legendaryWeaponName}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase ${activeMatch.legendaryExfilStatus === "exfiled" ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                      {activeMatch.legendaryExfilStatus === "exfiled" ? "EXFILED SUCCESSFULLY" : "DESTROYED IN COMBAT"}
                    </span>
                  </div>
                  {activeMatch.legendaryExfilStatus === "exfiled" && (
                    <span className="text-[10px] opacity-75 mt-0.5">
                      Extracted safely by athlete <strong className="text-red-400">{activeMatch.legendaryExfilPlayerName}</strong> of <strong className="text-white">{activeMatch.legendaryExfilTeamName}</strong>.
                    </span>
                  )}
                </div>
              )}

              {/* Highlight 3: Key moment */}
              {activeMatch.keyMoment && (
                <div className="flex flex-col gap-1 border-t border-dashed border-zinc-800 pt-2.5">
                  <span className="text-[9px] text-zinc-500 font-extrabold uppercase">💡 HIGH-THREAT METRICS MOMENT:</span>
                  <div className="p-2.5 bg-black/40 border border-zinc-850 rounded text-[11px] leading-relaxed italic text-zinc-300 font-sans">
                    "{activeMatch.keyMoment}"
                  </div>
                </div>
              )}

              {/* Highlight 4: Previous Week Highlight Stats */}
              {previousWeekStats && (
                <div className="flex flex-col gap-3 border-t border-dashed border-zinc-800 pt-3">
                  <span className="text-[9px] text-zinc-500 font-extrabold uppercase flex items-center gap-1">
                    <Award className="w-3 h-3 text-amber-500 animate-pulse" /> UNIQUE HISTORIC RECENT CYCLE PERFORMANCE:
                  </span>
                  
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 bg-neutral-900/40 border border-zinc-850 rounded flex flex-col gap-0.5">
                      <span className="text-[8px] text-amber-400 font-black uppercase">🎯 TOP WEEKLY SCORER</span>
                      <strong className="text-zinc-100 truncate" title={previousWeekStats.topScoringTeam.name}>
                        {previousWeekStats.topScoringTeam.name}
                      </strong>
                      <span className="text-[9.5px] text-zinc-400 font-mono">
                        +{previousWeekStats.topScoringTeam.points} pts in last week
                      </span>
                    </div>

                    <div className="p-2 bg-neutral-900/40 border border-zinc-850 rounded flex flex-col gap-0.5">
                      <span className="text-[8px] text-emerald-400 font-black uppercase">📈 LEAGUE APEX RISER</span>
                      {previousWeekStats.topRiser ? (
                        <>
                          <strong className="text-zinc-100 truncate" title={previousWeekStats.topRiser.name}>
                            {previousWeekStats.topRiser.name}
                          </strong>
                          <span className="text-[9.5px] text-emerald-400 font-bold font-mono">
                            ▲ +{previousWeekStats.topRiser.change} ranks (now #{previousWeekStats.topRiser.after})
                          </span>
                        </>
                      ) : (
                        <span className="text-zinc-500 italic mt-1 text-[9.5px]">Steady overall</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEWERSPECTATOR TICKER PLAYBACK MODE */}
      {mode === "viewer" && (
        <div className="flex flex-col gap-4 animate-fade-in" id="viewer_mode_subpanel">
          
          {/* Spectator Controller Bar */}
          <div className="flex flex-flex-row flex-wrap items-center justify-between gap-3 p-3 bg-black/50 border border-zinc-800/80 rounded" id="spectator_controller">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`py-1.5 px-3 rounded flex items-center gap-1 text-[10px] font-black uppercase cursor-pointer transition-all ${
                  isPlaying 
                    ? "bg-amber-500 text-slate-900 hover:bg-amber-400" 
                    : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                }`}
                id="viewer_play_pause_btn"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? "HALT LOGS" : "ENGAGE SPECTATOR"}</span>
              </button>
              
              <button
                onClick={() => setCurrentEventIndex(0)}
                className="p-1.5 bg-neutral-900 border border-zinc-700 rounded text-neutral-300 hover:text-white cursor-pointer active:scale-95"
                title="Reset simulation loop"
                id="viewer_reset_btn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Playback speed selector */}
            <div className="flex items-center gap-1 text-[9px] font-mono" id="playback_speed_toggles">
              <span className="opacity-60 uppercase mr-1">TICK FREQUENCY:</span>
              {([1, 2, 4] as const).map((spd) => (
                <button
                  key={spd}
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2 py-1 border rounded text-[9px] font-bold cursor-pointer font-mono ${playbackSpeed === spd ? "bg-[var(--accent)] text-[#1C1A27] border-red-500 font-black" : "border-zinc-800 text-zinc-400 hover:text-white"}`}
                  id={`play_speed_${spd}x`}
                >
                  {spd === 4 ? "FASTEST" : spd === 2 ? "NORMAL" : "DETAILED"}
                </button>
              ))}
            </div>

            {/* Status progress bar */}
            <div className="w-full sm:w-1/3 flex items-center gap-2">
              <div className="flex-1 bg-zinc-900 border border-zinc-800 h-2 relative rounded overflow-hidden">
                <div 
                  className="bg-red-500 h-full transition-all duration-300"
                  style={{ width: `${(currentEventIndex / (activeMatch.events.length - 1)) * 100}%` }}
                />
              </div>
              <span className="text-[10px] font-mono whitespace-nowrap opacity-75">
                {currentEventIndex + 1} / {activeMatch.events.length} LOGS
              </span>
            </div>
          </div>

          {/* Grid of ticker logs and real-time standings side by side */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            
            {/* Terminal Live logs (5 columns) */}
            <div className="lg:col-span-5 flex flex-col gap-2">
              <h4 className="text-[11px] font-black uppercase text-zinc-400 font-mono tracking-wider flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-zinc-400" /> CENTRAL ZONE EVENT TRANSMISSION LOGS:
              </h4>

              <div 
                ref={logsConsoleRef}
                className="bg-slate-950 border border-zinc-800 rounded p-4 h-64 overflow-y-auto flex flex-col gap-2 font-mono scroll-smooth text-[11px] leading-relaxed relative"
                id="viewer_playback_logs_box"
              >
                {/* Fade overlays */}
                <div className="sticky top-0 bg-gradient-to-b from-slate-950 to-transparent h-4 w-full pointer-events-none shrink-0" />
                
                {visibleEvents.map((evt, idx) => {
                  const isCombat = evt.type === "combat" || evt.type === "third_party";
                  const isDeath = evt.type === "death" || evt.type === "downed";
                  const isSuccess = evt.type === "extraction";
                  const isLoot = evt.type === "loot";

                  let colorStyle = "text-emerald-400/90";
                  if (isCombat) colorStyle = "text-amber-400 font-semibold";
                  if (isDeath) colorStyle = "text-red-500 font-extrabold";
                  if (isSuccess) colorStyle = "text-teal-300 font-black tracking-wide";
                  if (isLoot) colorStyle = "text-sky-400";

                  return (
                    <div 
                      key={idx} 
                      className="flex items-start gap-1 p-1 rounded hover:bg-white/5 border border-transparent hover:border-zinc-900 border-l-2 pl-2"
                      style={{ borderLeftColor: isDeath ? "red" : isSuccess ? "cyan" : isLoot ? "skyblue" : "transparent" }}
                    >
                      <span className="text-[10px] opacity-40 shrink-0 select-none font-sans">
                        [{evt.timeOffset}]
                      </span>
                      <span className="shrink-0 select-none">{getEventEmoji(evt.type)}</span>
                      <div className={`flex-1 font-sans ${colorStyle}`}>
                        {evt.message}
                      </div>
                    </div>
                  );
                })}

                {activeMatch.events.length > 0 && !isPlaying && !isPlaybackFinished && (
                  <div className="p-3 bg-neutral-900/60 border border-dashed border-zinc-800 rounded text-center text-zinc-400 font-sans cursor-pointer mt-2 text-[10px] uppercase font-black tracking-widest hover:border-emerald-500" onClick={() => setIsPlaying(true)} id="click_to_resume">
                    ⚡ STREAM PAUSED • CLICK "ENGAGE SPECTATOR" TO RUN TELEMETRY FEED
                  </div>
                )}
                {isPlaybackFinished && (
                  <div className="p-3 bg-emerald-950/20 border border-dashed border-emerald-900 rounded text-center text-emerald-400 font-sans mt-2 text-[10px] uppercase font-bold tracking-wider" id="playback_terminated">
                    🏁 TELEMETRY STREAM CONCLUDED. COMPLETE LOG RECEIVED.
                  </div>
                )}
              </div>
            </div>

            {/* Live Map Visualization (4 columns) */}
            <div className="lg:col-span-4 flex flex-col gap-2">
              <h4 className="text-[11px] font-black uppercase text-zinc-400 font-mono tracking-wider flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-zinc-400" /> TACTICAL ENVELOPE RADAR FEED:
              </h4>
              <LiveGridMap activeMatch={activeMatch} currentEventIndex={currentEventIndex} />
            </div>

            {/* Simulated Live Results (3 columns) */}
            <div className="lg:col-span-3 flex flex-col gap-3">
              <h4 className="text-[11px] font-black uppercase text-zinc-400 font-mono tracking-wider flex items-center gap-1.5 font-mono">
                <Users className="w-3.5 h-3.5 text-zinc-400" /> SQUAD RECOVERY TELEMETRY:
              </h4>

              <div className="flex flex-col gap-2 p-3 bg-black/20 border border-zinc-800 rounded h-64 overflow-y-auto">
                {sortedTeamResults.map((trObj, idx) => {
                  const isAliveState = visibleEvents.find(evt => 
                    evt.type === "death" && evt.message && evt.message.includes(`Team ${trObj.teamName} has been completely wiped`)
                  );

                  // Calculate actual live stats corresponding to visibleEvents
                  let liveKills = 0;
                  let liveDeaths = 0;
                  let liveExfil = false;

                  visibleEvents.forEach(e => {
                    const msg = e.message || "";
                    if (e.type === "death") {
                      // Parse killer's team and victim's team to fetch live metrics
                      if (msg.includes(`Eliminated:`) && msg.includes(`of ${trObj.teamName}`)) {
                        liveDeaths += 1;
                      }
                      if (msg.includes(`of ${trObj.teamName} ELIMINATED`)) {
                        // Killer team is before 'of trObj.teamName'
                        liveKills += 1;
                      }
                    }
                    if (e.type === "extraction" && msg.includes(`Team ${trObj.teamName}`)) {
                      liveExfil = true;
                    }
                  });

                  // Ensure we do not overshoot final results
                  liveKills = Math.min(liveKills, trObj.kills);
                  liveDeaths = Math.min(liveDeaths, trObj.deaths);

                  const isWiped = isAliveState && (visibleEvents.indexOf(isAliveState) !== -1);

                  return (
                    <div 
                      key={trObj.teamId} 
                      className={`p-2.5 border rounded-md flex justify-between items-center text-xs transition-colors p-2 font-mono ${
                        isWiped 
                          ? "border-red-900/30 bg-red-950/5 opacity-50" 
                          : liveExfil 
                            ? "border-teal-500/30 bg-teal-950/10" 
                            : "border-zinc-800/80 bg-black/10"
                      }`}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-extrabold flex items-center gap-1.5">
                          #{idx + 1} {trObj.teamName}
                          {isWiped && <span className="text-[8px] tracking-wide text-rose-500 font-black uppercase">WIPED</span>}
                          {liveExfil && <span className="text-[8px] tracking-wide text-emerald-400 font-extrabold uppercase flex items-center gap-0.5"><ShieldCheck className="w-2.5 h-2.5" /> EXFIL</span>}
                        </span>
                        <span className="text-[9px] opacity-60">
                          Telemetry: Kills: <strong className="text-white">{liveKills}</strong> | Team WIPES: {isWiped ? "1" : "0"}
                        </span>
                      </div>
                      
                      <div className="text-right">
                        <span className="text-[10px] font-black text-rose-400">
                          {liveExfil ? `+${trObj.pointsEarned} PTS` : isWiped ? `+${Math.max(0, trObj.pointsEarned - 5)} PTS` : `+${Math.round(liveKills * 2)} PTS`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
