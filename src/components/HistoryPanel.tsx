/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, Fragment, useMemo } from "react";
import { PlayerState, TeamState, HistoricalSplitSummary, TransferRecord } from "../types";
import { Award, Shield, Swords, Flame, Heart, Sparkles, Trophy, RotateCcw, Briefcase } from "lucide-react";
import { ClickablePlayerName } from "./PlayerDetailModal";

interface HistoryPanelProps {
  historicalSplits: HistoricalSplitSummary[];
  proTeams: TeamState[];
  juniorTeams: TeamState[];
  players: { [id: string]: PlayerState };
  season: number;
  lastTransferSummary?: TransferRecord[];
  onInspectWeek?: (weekId: string) => void;
}

export default function HistoryPanel({
  historicalSplits = [],
  proTeams,
  juniorTeams,
  players,
  season,
  lastTransferSummary = [],
  onInspectWeek
}: HistoryPanelProps) {
  // Local sub-tabs to allow toggling or viewing all inside the history page
  const [subTab, setSubTab] = useState<"splits" | "standings" | "season_leaders" | "all_time_leaders" | "transfers" | "playoffs_summary" | "retired" | "trophies">("splits");
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [selectedSplitNarrativeIndex, setSelectedSplitNarrativeIndex] = useState<number>(0);

  // Lookup helper for player team
  const getPlayerTeamName = (player: PlayerState) => {
    const parentId = player.contract.parentTeamId;
    // Find in pro list
    const pro = proTeams.find(t => t.id === parentId);
    if (pro) return pro.name;
    // Find in junior list
    const jun = juniorTeams.find(t => t.id === parentId);
    if (jun) return `${jun.name}`;
    return "Free Agent";
  };

  // Convert players dictionary to array
  const playerList = Object.values(players);

  // Sorting calculations
  // 1. Season Kills
  const seasonKillsLeaders = [...playerList]
    .sort((a, b) => b.history.seasonal.kills - a.history.seasonal.kills)
    .slice(0, 10);

  // 2. Season Damage
  const seasonDamageLeaders = [...playerList]
    .sort((a, b) => b.history.seasonal.damage - a.history.seasonal.damage)
    .slice(0, 10);

  // 3. All Time Kills
  const allTimeKillsLeaders = [...playerList]
    .sort((a, b) => b.history.career.kills - a.history.career.kills)
    .slice(0, 10);

  // 4. All Time Damage
  const allTimeDamageLeaders = [...playerList]
    .sort((a, b) => b.history.career.damage - a.history.career.damage)
    .slice(0, 10);

  // 5. Overall Season Standing points (Pro Teams)
  const seasonStandings = [...proTeams]
    .sort((a, b) => b.seasonalPoints - a.seasonalPoints);

  // Retro fallback splits just in case the history has no elements yet (makes the page feel alive from launch)
  const retroSplits: HistoricalSplitSummary[] = [
    { 
      season: 0, 
      split: 3, 
      winnerName: "SoloMID Syndicate", 
      totalMatches: 90, 
      avgExtractionRate: 75.3,
      topTeams: [
        { teamName: "SoloMID Syndicate", points: 195 },
        { teamName: "BLVKHVND Reapers", points: 182 },
        { teamName: "Blue Trinity Strikers", points: 174 }
      ]
    },
    { 
      season: 0, 
      split: 2, 
      winnerName: "BLVKHVND Reapers", 
      totalMatches: 92, 
      avgExtractionRate: 71.9,
      topTeams: [
        { teamName: "BLVKHVND Reapers", points: 202 },
        { teamName: "SoloMID Syndicate", points: 191 },
        { teamName: "Orca Panthera Gaming", points: 179 }
      ]
    },
    { 
      season: 0, 
      split: 1, 
      winnerName: "Blue Trinity Strikers", 
      totalMatches: 88, 
      avgExtractionRate: 74.2,
      topTeams: [
        { teamName: "Blue Trinity Strikers", points: 188 },
        { teamName: "BLVKHVND Reapers", points: 180 },
        { teamName: "Riddle Esports", points: 175 }
      ]
    },
  ];

  const displaySplits = [...historicalSplits, ...retroSplits];

  // Memoized trophy case counts and rankings for each franchise
  const trophyRankings = useMemo(() => {
    const tally: {
      [teamName: string]: {
        playoffWins: number;
        pointsWins: number;
        total: number;
        winnersList: { season: number; split: number; type: "Playoff Champion" | "Points Leader" }[];
      }
    } = {};

    // Helper to log a trophy
    const addTrophy = (tName: string, sNum: number, spNum: number, type: "Playoff Champion" | "Points Leader") => {
      if (!tName) return;
      if (!tally[tName]) {
        tally[tName] = { playoffWins: 0, pointsWins: 0, total: 0, winnersList: [] };
      }
      if (type === "Playoff Champion") {
        tally[tName].playoffWins++;
      } else {
        tally[tName].pointsWins++;
      }
      tally[tName].total++;
      tally[tName].winnersList.push({ season: sNum, split: spNum, type });
    };

    // Calculate from displaySplits
    displaySplits.forEach((splitItem) => {
      // 1. Playoff Winner
      if (splitItem.winnerName) {
        addTrophy(splitItem.winnerName, splitItem.season, splitItem.split, "Playoff Champion");
      }
      // 2. Points Standings Leader
      if (splitItem.topTeams && splitItem.topTeams.length > 0) {
        addTrophy(splitItem.topTeams[0].teamName, splitItem.season, splitItem.split, "Points Leader");
      }
    });

    // Make sure all active pro and junior teams are represented even if they have 0 trophies, so the list acts as a complete overview!
    proTeams.forEach((t) => {
      if (!tally[t.name]) {
        tally[t.name] = { playoffWins: 0, pointsWins: 0, total: 0, winnersList: [] };
      }
    });
    juniorTeams.forEach((t) => {
      if (!tally[t.name]) {
        tally[t.name] = { playoffWins: 0, pointsWins: 0, total: 0, winnersList: [] };
      }
    });

    // Convert to sorted array
    const sorted = Object.entries(tally).map(([name, stats]) => ({
      name,
      ...stats
    })).sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.playoffWins !== a.playoffWins) return b.playoffWins - a.playoffWins;
      return a.name.localeCompare(b.name);
    });

    return sorted;
  }, [displaySplits, proTeams, juniorTeams]);

  const getPlayoffSummaryData = (split: HistoricalSplitSummary) => {
    const seedVal = split.season * 13 + split.split * 29;
    
    // Consistent mathematical pseudo-random helper for identical split inputs
    const rand = (n: number) => {
      const v = Math.sin(seedVal + n) * 10000;
      return v - Math.floor(v);
    };

    const topTeams = split.topTeams && split.topTeams.length >= 3 ? split.topTeams : [
      { teamName: split.winnerName, points: 195 },
      { teamName: "SoloMID Syndicate", points: 182 },
      { teamName: "BLVKHVND Reapers", points: 174 }
    ];

    const winner = split.winnerName;
    const tOthers = topTeams.filter(t => t.teamName !== winner);
    const runnerUp = tOthers[0]?.teamName || "BLVKHVND Reapers";
    const thirdPlace = tOthers[1]?.teamName || "Blue Trinity Strikers";

    const playoffMatchesCount = Math.floor(rand(2) * 4) + 4; // 4 to 7 matches

    const seedList = [
      { rank: 1, team: winner, status: "CHAMPION", points: topTeams[0]?.points || 195 },
      { rank: 2, team: runnerUp, status: "RUNNER_UP", points: topTeams[1]?.points || 182 },
      { rank: 3, team: thirdPlace, status: "CONTENDER", points: topTeams[2]?.points || 174 },
      { rank: 4, team: "Soniqs Recon", status: "QUALIFIED", points: 148 },
      { rank: 5, team: "Alliance Sentinels", status: "QUALIFIED", points: 142 },
      { rank: 6, team: "XSET Disruptors", status: "QUALIFIED", points: 139 }
    ];

    if (proTeams && proTeams.length >= 6) {
      const sortedPro = [...proTeams].sort((a,b) => b.seasonalPoints - a.seasonalPoints);
      let fillIdx = 3;
      for (let i = 0; i < sortedPro.length; i++) {
        const tName = sortedPro[i].name;
        if (tName !== winner && tName !== runnerUp && tName !== thirdPlace && fillIdx < 6) {
          seedList[fillIdx] = {
            rank: fillIdx + 1,
            team: tName,
            status: "QUALIFIED",
            points: Math.max(100, sortedPro[i].seasonalPoints)
          };
          fillIdx++;
        }
      }
    }

    const rounds = [
      {
        round: "Lobby Deployment #1",
        winner: runnerUp,
        summary: `The series commenced with standard high-tier extraction maneuvers. ${runnerUp} secured immediate drop control, looting a Tier 4 Backpack and clearing the perimeter to gain an initial points lead.`,
        leadingTeam: runnerUp,
        totalPoints: 22
      },
      {
        round: "Lobby Deployment #2",
        winner: winner,
        summary: `${winner} answered aggressively. They executed a critical 'Extraction Stand-off' event at the main helipad, wiping out contender forces and capturing 4 legendary items to jump to second in standings.`,
        leadingTeam: runnerUp,
        totalPoints: 38
      },
      {
        round: "Lobby Deployment #3",
        winner: thirdPlace,
        summary: `A high-intensity Match with multi-squad engagements. ${thirdPlace} was the winner after holding off late-joining third-parties. Meanwhile, ${winner} crossed the 50-point playoff threshold to reach Match Point eligibility!`,
        leadingTeam: winner,
        totalPoints: 54
      }
    ];

    for (let mIdx = 4; mIdx < playoffMatchesCount; mIdx++) {
      const isWinnerSlightLead = rand(mIdx) > 0.5;
      const roundWinner = isWinnerSlightLead ? runnerUp : "Alliance Sentinels";
      rounds.push({
        round: `Lobby Deployment #${mIdx}`,
        winner: roundWinner,
        summary: `With ${winner} eligible for championship victory, all opponent squads played under defensive 'spoiler' tactics. ${roundWinner} won the match, prolonging the tournament under intense attrition.`,
        leadingTeam: winner,
        totalPoints: 54 + (mIdx * 8)
      });
    }

    rounds.push({
      round: `Decisive Final (Match #${playoffMatchesCount})`,
      winner: winner,
      summary: `The pressure was palpable inside Match #${playoffMatchesCount}. With multiple teams now on Match-Point, ${winner} clutched a breathtaking 'Miracle Exfil' at Sector C. Consolidating defensive layouts and securing the final lobby win, they satisfied the tournament rule to claim the Grand Trophy!`,
      leadingTeam: winner,
      totalPoints: topTeams[0]?.points || 195
    });

    const outcomes = [
      `Rule Mandates: Under Match-Point tournament bylaws, teams must accumulate at least 50 points to trigger Match-Point eligibility. Following threshold activation, a team must subsequently win a Battle Royale lobby outright to secure the ultimate Grand Championship.`,
      `Eliteness Threshold: ${winner} was the first to trigger eligibility, crossing the 50-point mark in Deployment #3. This immediately shifted the lobby dynamic as rival rosters coordinated target-priority sweeps to prevent ${winner} from securing a lobby victory.`,
      `The Double Threat: By Deployment #${playoffMatchesCount - 1}, both ${runnerUp} and ${thirdPlace} had also crossed the threshold, introducing a high-risk multi-eligible lobby dynamic where any of the top three squads could end the series with a win.`,
      `The Climax: In Deployment #${playoffMatchesCount}, ${winner} maintained an impenetrable defensive stance around Sector C, safely surviving third-party intercepts and extracting fully intact to claim the Grand Champion laurel.`
    ];

    return {
      seeds: seedList,
      trajectory: rounds,
      outcomes,
      totalMatches: playoffMatchesCount,
      avgExtractionRate: split.avgExtractionRate
    };
  };

  // Fallback transfers from prior Season (Season 1 Offseason) to populate UI
  const retroTransfers: TransferRecord[] = [
    { 
      playerName: "DizzyX", 
      fromTeamName: "Apex Prodigies Academy", 
      toTeamName: "SoloMID Syndicate", 
      type: "promoted", 
      fee: 80000, 
      details: "Promoted from Academy squad. Contract upgraded to Pro standards at Season 1 Offseason." 
    },
    { 
      playerName: "Nightmare", 
      fromTeamName: "SoloMID Syndicate", 
      toTeamName: "Apex Prodigies Academy", 
      type: "demoted", 
      fee: 0, 
      details: "Roster optimization: demoted to Academy squad for skill cultivation." 
    },
    { 
      playerName: "Knoqd", 
      fromTeamName: "BLVKHVND Reapers", 
      toTeamName: "Blue Trinity Strikers", 
      type: "traded", 
      fee: 45000, 
      details: "Traded to Blue Trinity Strikers in exchange for Reptar plus $45,000." 
    },
    { 
      playerName: "Reptar", 
      fromTeamName: "Blue Trinity Strikers", 
      toTeamName: "BLVKHVND Reapers", 
      type: "traded", 
      fee: 0, 
      details: "Traded to BLVKHVND Reapers as part of the Knoqd block trade deal." 
    }
  ];

  const displayTransfers = lastTransferSummary.length > 0 ? lastTransferSummary : retroTransfers;

  return (
    <div className="flex flex-col gap-6 animate-fade-in" id="history_panel_root" style={{ color: "var(--text)" }}>
      
      {/* Tab Header Banner */}
      <div className="p-5 border rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-5" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
        <div className="flex flex-col gap-1">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--accent)] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" /> RECOGNITION ARCHIVES & LEADERBOARDS
          </div>
          <h2 className="text-xl font-black uppercase tracking-tight">Esports Hall of History</h2>
          <p className="text-xs opacity-75">
            Review past tournament victories, overall franchise seasonal standings, and elite athlete statistics across Simulated Splits.
          </p>
        </div>
 
        {/* Sub Navigation Tabs Split into Active History & Hall of Fame categories */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center border-l-2 border-indigo-500/20 pl-3">
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-indigo-400 tracking-wider uppercase font-sans">1. Active History (Past Seasons)</span>
              <div className="flex flex-wrap gap-1 mt-1 bg-black/10 p-0.5 rounded border border-indigo-500/10">
                <button
                  onClick={() => setSubTab("splits")}
                  className={`px-2.5 py-1 text-[9px] font-extrabold uppercase rounded cursor-pointer transition ${subTab === "splits" ? "bg-indigo-600 text-white font-black" : "hover:bg-zinc-800/80 text-zinc-400"}`}
                  id="hist_subtab_splits_btn"
                >
                  🏆 Splits
                </button>
                <button
                  onClick={() => setSubTab("standings")}
                  className={`px-2.5 py-1 text-[9px] font-extrabold uppercase rounded cursor-pointer transition ${subTab === "standings" ? "bg-indigo-600 text-white font-black" : "hover:bg-zinc-800/80 text-zinc-400"}`}
                  id="hist_subtab_standings_btn"
                >
                  📊 Standings
                </button>
                <button
                  onClick={() => setSubTab("season_leaders")}
                  className={`px-2.5 py-1 text-[9px] font-extrabold uppercase rounded cursor-pointer transition ${subTab === "season_leaders" ? "bg-indigo-600 text-white font-black" : "hover:bg-zinc-800/80 text-zinc-400"}`}
                  id="hist_subtab_season_leaders_btn"
                >
                  🔥 Leaders
                </button>
                <button
                  onClick={() => setSubTab("all_time_leaders")}
                  className={`px-2.5 py-1 text-[9px] font-extrabold uppercase rounded cursor-pointer transition ${subTab === "all_time_leaders" ? "bg-indigo-600 text-white font-black" : "hover:bg-zinc-800/80 text-zinc-400"}`}
                  id="hist_subtab_all_time_leaders_btn"
                >
                  👑 Career
                </button>
                <button
                  onClick={() => setSubTab("transfers")}
                  className={`px-2.5 py-1 text-[9px] font-extrabold uppercase rounded cursor-pointer transition ${subTab === "transfers" ? "bg-indigo-600 text-white font-black" : "hover:bg-zinc-800/80 text-zinc-400"}`}
                  id="hist_subtab_transfers_btn"
                >
                  💼 Transfers
                </button>
                <button
                  onClick={() => setSubTab("playoffs_summary")}
                  className={`px-2.5 py-1 text-[9px] font-extrabold uppercase rounded cursor-pointer transition ${subTab === "playoffs_summary" ? "bg-indigo-600 text-white font-black" : "hover:bg-zinc-800/80 text-zinc-400"}`}
                  id="hist_subtab_playoffs_summary_btn"
                >
                  📖 Playoffs
                </button>
              </div>
            </div>

            <div className="flex flex-col">
              <span className="text-[8px] font-black text-amber-500 tracking-wider uppercase font-sans">2. Legendary Enshrinements</span>
              <div className="flex gap-1 mt-1 bg-amber-500/5 p-0.5 rounded border border-amber-500/20">
                <button
                  onClick={() => setSubTab("trophies")}
                  className={`px-3 py-1 text-[9px] font-black uppercase rounded cursor-pointer transition ${subTab === "trophies" ? "bg-amber-500 text-zinc-950 font-black border border-amber-600 animate-pulse" : "hover:bg-amber-500/10 text-amber-500"}`}
                  id="hist_subtab_trophies_btn"
                >
                  🏆 Trophy Room
                </button>
                <button
                  onClick={() => setSubTab("retired")}
                  className={`px-3 py-1 text-[9px] font-black uppercase rounded cursor-pointer transition ${subTab === "retired" ? "bg-amber-500 text-zinc-950 font-black border border-amber-600" : "hover:bg-amber-500/10 text-amber-500"}`}
                  id="hist_subtab_retired_btn"
                >
                  🏛️ Hall of Fame
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtab content container */}
      {subTab === "splits" && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6" id="history_pane_splits">
          {/* Main List of Split Winners */}
          <div className="md:col-span-8 p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            <div className="flex justify-between items-center pb-2 border-b" style={{ borderColor: "var(--text)" }}>
              <div className="text-xs uppercase tracking-wider font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[var(--accent)]" /> PAST SPLIT CHAMPIONS CATALOG
              </div>
              <span className="text-[10px] opacity-75 uppercase font-mono">RECORDCOUNT: {displaySplits.length}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b font-bold text-[10px] uppercase tracking-wider opacity-75" style={{ color: "var(--text)" }}>
                    <th className="py-2.5">TOURNAMENT TIMELINE</th>
                    <th className="py-2.5">ORGANIZATION CHAMPION</th>
                    <th className="py-2.5 text-center">TOTAL MATCHES</th>
                    <th className="py-2.5 text-right font-mono">AVG EXFIL RATE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/15">
                  {displaySplits.map((split, index) => {
                    const isExpanded = expandedIndex === index;
                    const topTeams = split.topTeams || [
                      { teamName: split.winnerName, points: 195 },
                      { teamName: "SoloMID Syndicate", points: 182 },
                      { teamName: "BLVKHVND Reapers", points: 174 }
                    ];
                    return (
                      <Fragment key={index}>
                        <tr 
                          onClick={() => setExpandedIndex(isExpanded ? null : index)} 
                          className={`hover:bg-black/10 cursor-pointer transition-all duration-150 ${isExpanded ? "bg-black/5 border-l-2 border-[var(--accent)]" : ""}`} 
                          style={{ color: "var(--text)" }}
                        >
                          <td className="py-3 px-3 font-bold text-[11px] uppercase tracking-tight relative">
                            <span className="inline-flex items-center gap-1.5 hover:text-[var(--accent)] group relative cursor-help">
                              <span>{isExpanded ? "▼" : "▶"}</span>
                              Season {split.season} - Split {split.split}

                              {/* Hover Leaderboard Tooltip */}
                              <div className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 absolute left-0 bottom-full mb-2 bg-[#0c1020] border border-zinc-700 p-3.5 rounded-lg shadow-2xl w-64 z-[100] text-left cursor-default select-none uppercase" style={{ color: "var(--text)" }}>
                                <div className="border-b pb-1.5 mb-2 font-black text-[10px] tracking-widest text-amber-500 flex items-center justify-between" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                                  <span className="flex items-center gap-1">🏆 FINAL STANDINGS TOP 3</span>
                                  <span className="text-[8px] opacity-75 font-mono">S{split.season} SP{split.split}</span>
                                </div>
                                <div className="flex flex-col gap-1.5 font-mono text-[9px] tracking-wide font-medium">
                                  {topTeams.slice(0, 3).map((team, tIdx) => (
                                    <div key={tIdx} className="flex justify-between items-center gap-2 border-b pb-1 font-mono" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                                      <span className="truncate max-w-[155px] font-bold text-zinc-300 normal-case">
                                        #{tIdx + 1} {team.teamName}
                                      </span>
                                      <span className="text-emerald-400 font-extrabold">{team.points} pts</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </span>
                            {split.split === 3 && (
                              <span className="ml-2 px-1 py-0.5 text-[8px] bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 rounded font-black tracking-widest uppercase">FINALS</span>
                            )}
                            {split.season === 0 && (
                              <span className="ml-2 px-1 py-0.5 text-[8px] bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 rounded font-extrabold tracking-widest uppercase italic">LEGACY</span>
                            )}
                          </td>
                          <td className="py-3 px-2 text-[12px] font-black text-[var(--accent)]">
                            🏆 {split.winnerName}
                          </td>
                          <td className="py-3 px-2 text-center font-mono opacity-80">
                            {split.totalMatches} matches
                          </td>
                          <td className="py-3 px-2 text-right font-mono font-bold text-emerald-500">
                            {split.avgExtractionRate.toFixed(1)}%
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-black/10" style={{ color: "var(--text)" }}>
                            <td colSpan={4} className="p-4 border-l-2 border-[var(--accent)] border-t-0">
                              <div className="flex flex-col md:flex-row justify-between gap-6 font-mono text-xs">
                                
                                {/* Point Leaders Breakdown */}
                                <div className="flex-1 flex flex-col gap-2">
                                  <span className="text-[10px] font-black tracking-wider text-amber-500 uppercase">
                                    ★ SPLIT POINT LEADERS BREAKDOWN
                                  </span>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {topTeams.map((team, tIdx) => (
                                      <div 
                                        key={tIdx} 
                                        className="p-3 bg-zinc-950/40 border border-zinc-800/80 rounded flex flex-col gap-1 relative overflow-hidden"
                                      >
                                        <div className="absolute top-1 right-1 text-[24px] font-black italic select-none opacity-5 text-zinc-400 font-sans">
                                          #{tIdx + 1}
                                        </div>
                                        <span className="text-[9px] font-bold text-zinc-500">RANK #{tIdx + 1}</span>
                                        <strong className="text-zinc-200 text-xs truncate max-w-[130px]" title={team.teamName}>
                                          {team.teamName}
                                        </strong>
                                        <span className="text-[11px] font-black text-emerald-400 font-mono">
                                          {team.points} pts
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Link to Match Ledger */}
                                <div className="flex flex-col justify-center items-start md:items-end gap-2.5 min-w-[200px] border-t md:border-t-0 md:border-l pt-3 md:pt-0 md:pl-4 border-zinc-850">
                                  <div className="text-[9px] text-zinc-400 font-bold uppercase tracking-widest md:text-right">
                                    POSTSEASON DEPLOYMENT ARCHIVE
                                  </div>
                                  <p className="text-[10px] text-zinc-400 leading-normal md:text-right max-w-sm">
                                    Match logs, final scores, and key moment telemetry are fully indexed for analysis.
                                  </p>
                                  <button
                                    onClick={() => {
                                      if (onInspectWeek) {
                                        onInspectWeek("playoffs");
                                      }
                                    }}
                                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 font-black text-[9px] text-white uppercase rounded transition-all cursor-pointer flex items-center gap-1"
                                    id={`view_playoff_ledger_btn_${index}`}
                                  >
                                    <span>📖 View Playoff Ledger</span>
                                  </button>
                                </div>

                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick FAQ / Mechanics Card */}
          <div className="md:col-span-4 flex flex-col gap-4">
            {/* Split Playoff Summary Card */}
            <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
              <h3 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-indigo-400">
                <Trophy className="w-4 h-4 text-indigo-400" /> PLAYOFFS FORMAT SUMMARY
              </h3>
              <div className="text-xs space-y-3 leading-relaxed opacity-95">
                <p className="font-semibold text-zinc-300">
                  Cyber League postseason tournaments run under a grueling **Match-Point format**:
                </p>
                <ul className="space-y-2 list-disc list-inside text-zinc-400">
                  <li>
                    <strong className="text-zinc-200">50-Point Threshold:</strong> Teams must first coordinate 50 cumulative points to reach Championship Match-Point eligibility.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Championship Condition:</strong> A team on Match-Point must subsequently win a Battle Royale match to claim the Grand Champion title.
                  </li>
                  <li>
                    <strong className="text-zinc-200">Infinite Friction:</strong> If an ineligible team wins a match, the tournament stretches on, wearing down weapon durabilities!
                  </li>
                </ul>
              </div>
            </div>

            <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
              <h3 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-purple-500" /> HISTORICAL INSIGHTS
              </h3>
              <div className="text-xs space-y-3.5 leading-relaxed opacity-90">
                <p>
                  Split tournaments conclude with a single, elite **Battle Royale Playoff**. The squad holding the highest exfiltration points at the end claims the coveted gold laurel.
                </p>
                <div className="p-3 bg-black/5 rounded border text-[11px] space-y-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  <span className="font-bold text-[var(--accent)] block uppercase tracking-wider">ROSTER PRESERVATION:</span>
                  Athletes maintain their seasonal parameters and career parameters over multiple divisions. S-Tier weapons can be acquired dynamically of course during tournament actions.
                </div>
                <p className="border-t pt-3" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  As seasons evolve, major annual balancing updates re-calibrate class coefficients to shuffle the metagame.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === "standings" && (
        <div className="p-5 border rounded-lg flex flex-col gap-4 animate-fade-in" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }} id="history_pane_standings">
          <div className="flex justify-between items-center pb-2 border-b" style={{ borderColor: "var(--text)" }}>
            <div className="text-xs uppercase tracking-wider font-bold flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[var(--accent)]" /> SEASON {season} ACCUMULATED STANDINGS & POINTS RACE
            </div>
            <span className="text-[10px] font-mono uppercase opacity-75">ACTIVE PRO TEAMS: {seasonStandings.length}</span>
          </div>

          <p className="text-xs opacity-75 leading-relaxed">
            The values below display the combined point scores accumulated by teams during the current calendar year. Points determine postseason seeds and brand prestige evaluations.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b font-bold text-[10px] uppercase tracking-wider opacity-75" style={{ color: "var(--text)" }}>
                  <th className="py-2 px-2">RANK</th>
                  <th className="py-2 px-2">ORGANIZATION</th>
                  <th className="py-2 px-2">PRESTIGE EVAL</th>
                  <th className="py-2 px-2 text-right">TOTAL POINTS ACCUMULATED</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/15">
                {seasonStandings.map((team, index) => (
                  <tr key={team.id} className="hover:bg-black/5 transition" style={{ color: "var(--text)" }}>
                    <td className="py-2 px-2 font-mono font-bold text-[11px]">
                      #{index + 1}
                    </td>
                    <td className="py-2 px-2 font-bold text-[11px] text-[var(--accent)]">
                      {team.name}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold px-1 bg-violet-500/10 text-violet-500 border border-violet-500/20 rounded font-mono">
                          {team.prestige} PRS
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-extrabold text-[12px] text-emerald-500">
                      {team.seasonalPoints} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "season_leaders" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="history_pane_season_leaders">
          {/* Season Kills Leadership Card */}
          <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: "var(--text)" }}>
              <Flame className="w-4 h-4 text-orange-500 animate-pulse" />
              <h3 className="text-xs uppercase tracking-wider font-extrabold">
                SEASON KILL LEADERS (TOP 10)
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b font-medium text-[10px] opacity-75 uppercase tracking-wider" style={{ color: "var(--text)" }}>
                    <th className="py-2">ATHLETE</th>
                    <th className="py-2">ACTIVE TEAM</th>
                    <th className="py-2 text-right">SEASON KILLS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/15">
                  {seasonKillsLeaders.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-black/5">
                      <td className="py-2.5 font-bold flex items-center gap-1">
                        <span className="text-[9px] font-mono text-neutral-400">#{idx + 1}</span>
                        <ClickablePlayerName playerId={p.id} playerName={p.name} />
                      </td>
                      <td className="py-2.5 text-[11px] text-neutral-400">
                        {getPlayerTeamName(p)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-black text-rose-500">
                        {p.history.seasonal.kills} kills
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Season Damage Leadership Card */}
          <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: "var(--text)" }}>
              <Swords className="w-4 h-4 text-violet-500 animate-pulse" />
              <h3 className="text-xs uppercase tracking-wider font-extrabold">
                SEASON DAMAGE LEADERS (TOP 10)
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b font-medium text-[10px] opacity-75 uppercase tracking-wider" style={{ color: "var(--text)" }}>
                    <th className="py-2">ATHLETE</th>
                    <th className="py-2">ACTIVE TEAM</th>
                    <th className="py-2 text-right">SEASON DMG DEALT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/15">
                  {seasonDamageLeaders.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-black/5">
                      <td className="py-2.5 font-bold flex items-center gap-1">
                        <span className="text-[9px] font-mono text-neutral-400">#{idx + 1}</span>
                        <ClickablePlayerName playerId={p.id} playerName={p.name} />
                      </td>
                      <td className="py-2.5 text-[11px] text-neutral-400">
                        {getPlayerTeamName(p)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-black text-violet-500">
                        {p.history.seasonal.damage.toLocaleString()} dmg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === "all_time_leaders" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="history_pane_all_time_leaders">
          {/* All Time Kills Leadership Card */}
          <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: "var(--text)" }}>
              <Trophy className="w-4 h-4 text-amber-500 animate-bounce" />
              <h3 className="text-xs uppercase tracking-wider font-extrabold">
                ALL-TIME HISTORICAL KILL LEADERS
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b font-medium text-[10px] opacity-75 uppercase tracking-wider" style={{ color: "var(--text)" }}>
                    <th className="py-2">ATHLETE</th>
                    <th className="py-2">CURRENT SQUAD</th>
                    <th className="py-2 text-right">CAREER KILLS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/15">
                  {allTimeKillsLeaders.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-black/5">
                      <td className="py-2.5 font-bold flex items-center gap-1">
                        <span className="text-[9px] font-mono text-neutral-400">#{idx + 1}</span>
                        <ClickablePlayerName playerId={p.id} playerName={p.name} />
                      </td>
                      <td className="py-2.5 text-[11px] text-neutral-400">
                        {getPlayerTeamName(p)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-black text-rose-500 text-[13px]">
                        {p.history.career.kills} kills
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* All Time Damage Leadership Card */}
          <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
            <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: "var(--text)" }}>
              <Shield className="w-4 h-4 text-emerald-500 animate-bounce" />
              <h3 className="text-xs uppercase tracking-wider font-extrabold">
                ALL-TIME HISTORICAL DAMAGE LEADERS
              </h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b font-medium text-[10px] opacity-75 uppercase tracking-wider" style={{ color: "var(--text)" }}>
                    <th className="py-2">ATHLETE</th>
                    <th className="py-2">CURRENT SQUAD</th>
                    <th className="py-2 text-right">CAREER DMG DEALT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/15">
                  {allTimeDamageLeaders.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-black/5">
                      <td className="py-2.5 font-bold flex items-center gap-1">
                        <span className="text-[9px] font-mono text-neutral-400">#{idx + 1}</span>
                        <ClickablePlayerName playerId={p.id} playerName={p.name} />
                      </td>
                      <td className="py-2.5 text-[11px] text-neutral-400">
                        {getPlayerTeamName(p)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-black text-violet-500 text-[13px]">
                        {p.history.career.damage.toLocaleString()} dmg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === "transfers" && (
        <div className="p-5 border rounded-lg flex flex-col gap-4 animate-fade-in" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }} id="history_pane_transfers">
          <div className="flex justify-between items-center pb-2 border-b" style={{ borderColor: "var(--text)" }}>
            <div className="text-xs uppercase tracking-wider font-bold flex items-center gap-1.5 font-mono">
              <Briefcase className="w-4 h-4 text-[var(--accent)]" /> CORPORATE OFFSEASON TRANSACTION LEDGER
            </div>
            <span className="text-[10px] font-mono uppercase opacity-75">TRANSFERS COMMITTED</span>
          </div>

          <p className="text-xs opacity-75 leading-relaxed">
            The offseason transfer market processes team buyouts, promotions from affiliated Academy squads, and corporate-approved blockbuster trades.
          </p>

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b font-bold text-[10px] uppercase tracking-wider opacity-75 font-mono" style={{ color: "var(--text)" }}>
                  <th className="py-2.5 px-2">Athlete</th>
                  <th className="py-2.5 px-2">Source Franchise</th>
                  <th className="py-2.5 px-2">Destination Franchise</th>
                  <th className="py-2.5 px-2">Type</th>
                  <th className="py-2.5 px-2 text-right">Transfer Fee / Trade Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/15">
                {displayTransfers.length > 0 ? (
                  displayTransfers.map((tr, idx) => {
                    let badgeColor = "bg-zinc-500/10 text-zinc-400 border-zinc-500/20";
                    if (tr.type === "promoted") badgeColor = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
                    if (tr.type === "demoted") badgeColor = "bg-rose-500/10 text-rose-400 border-rose-500/20";
                    if (tr.type === "traded") badgeColor = "bg-indigo-500/10 text-indigo-400 border-indigo-500/20";
                    if (tr.type === "buyout") badgeColor = "bg-amber-500/10 text-amber-400 border-amber-500/20";

                    return (
                      <tr key={idx} className="hover:bg-black/5 transition" style={{ color: "var(--text)" }}>
                        <td className="py-3 px-2 font-bold text-[11px] font-sans">
                          {(() => {
                            const pObject = Object.values(players).find(p => p.name === tr.playerName);
                            return pObject ? (
                              <ClickablePlayerName playerId={pObject.id} playerName={tr.playerName} />
                            ) : (
                              tr.playerName
                            );
                          })()}
                        </td>
                        <td className="py-3 px-2 text-neutral-400">
                          {tr.fromTeamName}
                        </td>
                        <td className="py-3 px-2 text-[var(--accent)] font-semibold">
                          {tr.toTeamName}
                        </td>
                        <td className="py-3 px-2">
                          <span className={`px-2 py-0.5 text-[8px] font-black tracking-widest rounded border uppercase ${badgeColor}`}>
                            {tr.type}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-mono">
                          <div className="flex flex-col items-end">
                            <span className="font-extrabold text-emerald-500 text-[11px]">
                              {tr.fee > 0 ? `$${tr.fee.toLocaleString()}` : "Trade Swap"}
                            </span>
                            {tr.details && (
                              <span className="text-[9px] text-zinc-500 font-sans mt-0.5 tracking-tight max-w-xs truncate block" title={tr.details}>
                                {tr.details}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center italic opacity-60 text-zinc-500 font-mono">
                      No offseason transfers recorded yet. Progress through playoffs and run the offseason to see transfers!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "playoffs_summary" && (() => {
        const activeSummarySplit = displaySplits[selectedSplitNarrativeIndex] || displaySplits[0];
        const report = getPlayoffSummaryData(activeSummarySplit);

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in" id="history_pane_playoffs_summary">
            {/* Sidebar list of completed divisions */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <h3 className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 text-zinc-300">
                  📂 Completed Postseasons
                </h3>
                <p className="text-[11px] text-zinc-400 leading-normal">
                  Select a completed tournament division to reconstruct battle reports, championship parameters, and series trajectories.
                </p>
                <div className="flex flex-col gap-1.5 mt-2">
                  {displaySplits.map((split, sIdx) => {
                    const isActive = selectedSplitNarrativeIndex === sIdx;
                    const topTeams = split.topTeams || [
                      { teamName: split.winnerName, points: 195 },
                      { teamName: "SoloMID Syndicate", points: 182 },
                      { teamName: "BLVKHVND Reapers", points: 174 }
                    ];
                    return (
                      <button
                        key={sIdx}
                        onClick={() => setSelectedSplitNarrativeIndex(sIdx)}
                        className={`w-full p-3 text-left rounded-md border flex flex-col gap-1 cursor-pointer transition-all group relative ${isActive ? "bg-indigo-600/10 border-indigo-505" : "hover:bg-black/5"}`}
                        style={{ borderColor: isActive ? "var(--accent)" : "rgba(255,255,255,0.06)" }}
                        id={`select_narrative_split_${sIdx}`}
                      >
                        {/* Hover Leaderboard Tooltip */}
                        <div className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 absolute left-full ml-2 top-0 bg-[#0c1020] border border-zinc-700 p-3.5 rounded-lg shadow-2xl w-64 z-[100] text-left cursor-default select-none uppercase" style={{ color: "var(--text)" }}>
                          <div className="border-b pb-1.5 mb-2 font-black text-[10px] tracking-widest text-amber-500 flex items-center justify-between" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                            <span className="flex items-center gap-1">🏆 FINAL LEADERBOARD TOP 3</span>
                            <span className="text-[8px] opacity-75 font-mono">S{split.season} SP{split.split}</span>
                          </div>
                          <div className="flex flex-col gap-1.5 font-mono text-[9px] tracking-wide font-medium">
                            {topTeams.slice(0, 3).map((team, tIdx) => (
                              <div key={tIdx} className="flex justify-between items-center gap-2 border-b pb-1 font-mono" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                                <span className="truncate max-w-[155px] font-bold text-zinc-300 normal-case">
                                  #{tIdx + 1} {team.teamName}
                                </span>
                                <span className="text-emerald-400 font-extrabold">{team.points} pts</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex justify-between items-center text-[10px] font-bold">
                          <span className={isActive ? "text-[var(--accent)]" : "text-zinc-400"}>
                            SEASON {split.season}
                          </span>
                          {split.split === 3 && (
                            <span className="px-1 text-[7px] bg-amber-500/15 text-amber-500 font-extrabold rounded uppercase">FINALS</span>
                          )}
                        </div>
                        <div className="flex justify-between items-end">
                          <strong className="text-xs text-zinc-200 uppercase tracking-tight">
                            Split {split.split} Postseason
                          </strong>
                          <span className="text-[8px] opacity-60 font-mono">
                            {split.totalMatches} matches
                          </span>
                        </div>
                        <div className="text-[10px] text-emerald-400 font-bold border-t border-zinc-800/40 pt-1.5 mt-1 flex items-center gap-1">
                          🏆 {split.winnerName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Format Rules Ref */}
              <div className="p-5 border rounded-lg flex flex-col gap-3" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-wider">
                  Postseason Protocol
                </span>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Cyber League postseasons bypass fixed-match constraints. Lobby deployments occur continuously until one eligible organization scores a top-placement victory.
                </p>
                <div className="p-3 bg-black/10 rounded border border-zinc-805 text-[10px] space-y-1.5 text-zinc-405 leading-normal">
                  <strong className="text-zinc-300 block uppercase font-mono text-[9px] text-amber-500">
                    Match Point Threshold:
                  </strong>
                  Teams gain eligibility upon acquiring 50 total points. Subsequent match victories instantly declare the championship.
                </div>
              </div>
            </div>

            {/* Main Analyst Report Core */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              
              {/* Plaque Header */}
              <div className="p-6 border rounded-lg flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between relative overflow-hidden" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <div className="absolute top-0 right-0 p-8 text-[90px] font-black italic select-none opacity-5 text-zinc-400 font-sans tracking-tighter leading-none">
                  S{activeSummarySplit.season}
                </div>
                <div className="flex flex-col gap-1.5 z-10">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 text-[8px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded font-black tracking-widest uppercase">
                      Official Record
                    </span>
                    <span className="text-[10px] text-zinc-400 font-bold">
                      Season {activeSummarySplit.season} - Split {activeSummarySplit.split}
                    </span>
                  </div>
                  <h3 className="text-xl font-black uppercase text-zinc-100 font-sans">
                    🏆 Champions: {activeSummarySplit.winnerName}
                  </h3>
                  <p className="text-xs text-zinc-400 leading-relaxed max-w-md">
                    Complete analytical report detailing qualification matrices, strategic turning points, and final postseason tournament outcomes.
                  </p>
                </div>

                <div className="flex flex-col gap-1 text-right mt-2 sm:mt-0 font-mono z-10">
                  <span className="text-[9px] text-zinc-500">POSTSEASON DENSITY</span>
                  <span className="text-lg font-black text-zinc-200">
                    {report.totalMatches} Deployments
                  </span>
                  <span className="text-[10px] text-emerald-400">
                    {activeSummarySplit.avgExtractionRate.toFixed(1)}% Avg Exfil Rate
                  </span>
                </div>
              </div>

              {/* Bento: Playoff Brackets & Qualification Seedings */}
              <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <div className="flex justify-between items-center border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  <h4 className="text-[11px] font-black uppercase text-indigo-400 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-indigo-400" /> Playoff Seeding & Brackets Grid
                  </h4>
                  <span className="text-[9px] text-zinc-400 font-mono">SEEDS #1 - #6</span>
                </div>

                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  The primary postseason brackets are established by organization points derived throughout the regular split. Teams are seeded into starting grids with safety coefficients:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {report.seeds.map((sd) => {
                    let borderCol = "border-zinc-800/80";
                    let bgCol = "bg-zinc-950/20";
                    let titleCol = "text-zinc-400";
                    
                    if (sd.status === "CHAMPION") {
                      borderCol = "border-amber-500/40";
                      bgCol = "bg-amber-500/5";
                      titleCol = "text-amber-400 font-extrabold";
                    } else if (sd.status === "RUNNER_UP") {
                      borderCol = "border-zinc-400/40";
                      bgCol = "bg-zinc-400/5";
                      titleCol = "text-zinc-300 font-bold";
                    }

                    return (
                      <div 
                        key={sd.rank} 
                        className={`p-3 rounded-md border flex flex-col gap-1 relative overflow-hidden ${bgCol} ${borderCol}`}
                      >
                        <div className="absolute top-1 right-2 text-[26px] font-black italic select-none opacity-[0.03] text-zinc-400 font-sans">
                          #{sd.rank}
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[8px] text-zinc-500 font-bold font-mono">SEED #{sd.rank}</span>
                          <span className={`text-[8px] font-black px-1.5 py-0.5 rounded ${sd.status === "CHAMPION" ? "bg-amber-500/10 text-amber-500" : "bg-zinc-800 text-zinc-400"}`}>
                            {sd.status}
                          </span>
                        </div>
                        <strong className={`text-xs truncate ${titleCol}`} title={sd.team}>
                          {sd.team}
                        </strong>
                        <span className="text-[10px] text-zinc-400 font-mono">
                          {sd.points} Accum. Pts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Match-Point Outcomes Narrative */}
              <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <h4 className="text-[11px] font-black uppercase text-amber-500 flex items-center gap-1.5 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  <Sparkles className="w-4 h-4 text-amber-500" /> Match-Point Scenarios & Tactical Dynamics
                </h4>
                
                <div className="space-y-3">
                  {report.outcomes.map((para, pIdx) => (
                    <div key={pIdx} className="flex gap-2.5 items-start">
                      <span className="px-1.5 py-0.5 bg-zinc-950/40 border border-zinc-800 text-[9px] font-mono rounded text-zinc-400 font-bold">
                        0{pIdx + 1}
                      </span>
                      <p className="text-xs text-zinc-350 leading-relaxed font-sans mt-0.5">
                        {para}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lobby Deployment Trajectory */}
              <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <div className="flex justify-between items-center border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  <h4 className="text-[11px] font-black uppercase text-indigo-400 flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-indigo-400" /> Postseason Series Trajectory
                  </h4>
                  <span className="text-[9px] text-zinc-500 font-mono">CHRONOLOGY OF CO-ORDINATORS</span>
                </div>

                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Chronological progression of the playoff tournament. Each deployment maps squad survivals, looting results, and team standing changes:
                </p>

                <div className="space-y-4 pt-1">
                  {report.trajectory.map((r, rIdx) => {
                    return (
                      <div 
                        key={rIdx} 
                        className="p-3 border rounded border-zinc-800/80 bg-zinc-950/20 relative flex flex-col sm:flex-row justify-between gap-4"
                      >
                        <div className="flex flex-col gap-1.5 max-w-md">
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 text-[8px] bg-zinc-800 text-zinc-300 font-mono uppercase font-black tracking-widest rounded">
                              {r.round}
                            </span>
                            <span className="text-[10px] text-indigo-400 font-bold">
                              Lobby Victor: {r.winner}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-300 leading-relaxed font-sans">
                            {r.summary}
                          </p>
                        </div>

                        <div className="flex flex-col justify-center sm:items-end min-w-[120px] pt-2 sm:pt-0 border-t sm:border-t-0 sm:border-l border-zinc-800/60 sm:pl-3 font-mono">
                          <span className="text-[8px] text-zinc-500 font-bold">SERIES LEADER</span>
                          <strong className="text-[11px] text-zinc-200 truncate">{r.leadingTeam}</strong>
                          <span className="text-[11px] font-bold text-emerald-400 mt-0.5">
                            {r.totalPoints} pts total
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {subTab === "trophies" && (() => {
        return (
          <div className="p-5 border rounded-lg flex flex-col gap-5 animate-fade-in" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }} id="trophies_room_manifest_section">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b pb-3" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <div>
                <h3 className="text-sm font-black uppercase text-amber-500 flex items-center gap-2">
                  🏆 Franchise Trophy Cabinet & Hall of Laurels
                </h3>
                <p className="text-[11px] text-zinc-400 mt-1 font-sans">
                  The definitive chronicle of legendary competitive victories. Teams receive a grand trophy for winning high-stakes Split Playoff Championships or topping the regular-season points standings.
                </p>
              </div>
              <div className="mt-2 md:mt-0 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-400 font-mono rounded flex items-center gap-1.5 font-bold">
                🏆 {trophyRankings.reduce((sum, t) => sum + t.total, 0)} Total Trophies Commissioned
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Column: Trophy Leaders Leaderboard Table */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-850 pb-2">
                  👑 FRANCHISE ALL-TIME TROPHY RANKINGS
                </span>

                <div className="overflow-hidden border border-zinc-900 rounded bg-black/40">
                  <table className="w-full text-left text-xs font-mono">
                    <thead>
                      <tr className="border-b border-zinc-900 text-[10px] uppercase font-bold text-zinc-400 bg-zinc-900/30">
                        <th className="p-3">Rank</th>
                        <th className="p-3">Franchise</th>
                        <th className="p-3 text-center">🏆 Playoff Cups</th>
                        <th className="p-3 text-center">📊 Points Standings</th>
                        <th className="p-3 text-right text-amber-400">Total Cups</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trophyRankings.map((teamStats, idx) => {
                        const rankNum = idx + 1;
                        const isWinner = teamStats.total > 0;
                        return (
                          <tr 
                            key={teamStats.name} 
                            className={`border-b border-zinc-900/40 hover:bg-zinc-850/20 transition-all ${isWinner ? "" : "opacity-50"}`}
                          >
                            <td className="p-3 font-bold text-neutral-300">
                              {rankNum === 1 && teamStats.total > 0 ? "🥇" : rankNum === 2 && teamStats.total > 0 ? "🥈" : rankNum === 3 && teamStats.total > 0 ? "🥉" : `#${rankNum}`}
                            </td>
                            <td className="p-3">
                              <span className="font-extrabold text-white font-sans">{teamStats.name}</span>
                            </td>
                            <td className="p-3 text-center text-zinc-300 font-bold">
                              {teamStats.playoffWins}
                            </td>
                            <td className="p-3 text-center text-zinc-300 font-bold">
                              {teamStats.pointsWins}
                            </td>
                            <td className="p-3 text-right font-black text-amber-400 text-sm">
                              {teamStats.total > 0 ? `${teamStats.total} 🏆` : "0"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right Column: Historical Cabinet Logs Breakdown */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-850 pb-2">
                  📜 MUSEUM DECREES (CHRONOLOGICAL VICTORIES)
                </span>

                <div className="flex flex-col gap-3.5 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {displaySplits.map((splitItem, sIdx) => {
                    const playoffWinner = splitItem.winnerName;
                    const pointsWinner = splitItem.topTeams && splitItem.topTeams.length > 0 ? splitItem.topTeams[0].teamName : null;

                    return (
                      <div 
                        key={sIdx} 
                        className="p-3 bg-zinc-950/40 border border-zinc-900 rounded-md flex flex-col gap-2"
                      >
                        <div className="flex justify-between items-center text-[10px] text-zinc-500 font-bold border-b border-zinc-900 pb-1.5">
                          <span className="font-mono">SEASON {splitItem.season} • SPLIT {splitItem.split}</span>
                          <span className="text-[9px] text-indigo-400 px-1.5 py-0.5 bg-indigo-500/5 rounded uppercase">Verified Archive</span>
                        </div>

                        <div className="flex flex-col gap-2 text-xs">
                          {playoffWinner && (
                            <div className="flex items-start gap-2.5">
                              <div className="w-5 h-5 rounded-full bg-amber-500/10 flex items-center justify-center font-bold text-[10px] text-amber-500 shrink-0 mt-0.5">
                                👑
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[10px] text-amber-500 font-black uppercase">Playoff Grand Champion</span>
                                <strong className="text-zinc-200 mt-0.5">{playoffWinner}</strong>
                                <span className="text-[10px] text-zinc-500">Claimed playoff final on match point (avg exfil: {splitItem.avgExtractionRate}%)</span>
                              </div>
                            </div>
                          )}

                          {pointsWinner && (
                            <div className="flex items-start gap-2.5 border-t border-zinc-900/60 pt-2">
                              <div className="w-5 h-5 rounded-full bg-indigo-500/10 flex items-center justify-center font-bold text-[10px] text-indigo-400 shrink-0 mt-0.5">
                                📊
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[10px] text-indigo-400 font-black uppercase">Points Standing Winner</span>
                                <strong className="text-zinc-200 mt-0.5">{pointsWinner}</strong>
                                <span className="text-[10px] text-zinc-500">Finished regular season at the crown of the rankings ({splitItem.topTeams?.[0]?.points} points)</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {subTab === "retired" && (() => {
        const retiredPlayers = Object.values(players).filter(p => p.isRetired);

        return (
          <div className="p-5 border rounded-lg flex flex-col gap-5 animate-fade-in" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }} id="retired_legends_manifest_section">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b pb-3" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <div>
                <h3 className="text-sm font-black uppercase text-amber-500 flex items-center gap-2">
                  🏛️ ESports Hall of History & Inducted Legends
                </h3>
                <p className="text-[11px] text-zinc-400 mt-1">
                  Enshrinement chronologies of retired competitive cyber athletes. Retired personnel cannot be transferred or active roster assigned, yet remain etched permanently in corporate annals.
                </p>
              </div>
              <div className="mt-2 md:mt-0 px-3 py-1.5 bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-300 font-mono rounded flex items-center gap-1.5">
                ⚡ {retiredPlayers.length} Legends Inducted
              </div>
            </div>

            {retiredPlayers.length === 0 ? (
              <div className="py-12 px-4 rounded border border-dashed border-zinc-800 flex flex-col items-center justify-center text-center gap-3">
                <div className="text-[32px]">🪐</div>
                <h4 className="text-xs uppercase tracking-widest font-extrabold text-zinc-300">Chronology Clear</h4>
                <p className="text-[11px] text-zinc-500 max-w-md leading-relaxed">
                  No professional cyber athletes have retired from active service yet. Progress the league tournament phase, complete postseason playoffs, and advance to the Off-season to trigger natural aging mechanics and enshrine veterans!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {retiredPlayers.sort((a,b) => (b.retirementSeason || 0) - (a.retirementSeason || 0) || b.history.career.kills - a.history.career.kills).map((p) => {
                  const power = p.aim + p.movement + p.decision_making + p.teamwork;
                  return (
                    <div 
                      key={p.id} 
                      className="p-4 border rounded-md border-zinc-800/80 bg-zinc-950/40 hover:border-amber-500/30 transition relative overflow-hidden"
                    >
                      {/* Ribbon / Badge */}
                      <div className="absolute -top-1 -right-2 bg-amber-500/10 text-amber-500 text-[8px] font-black tracking-widest px-2.5 py-1.5 rounded uppercase border-l border-b border-amber-500/20 font-mono">
                        INDUCTED S{p.retirementSeason || 2}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-bold font-mono font-sans">
                          Retired at {p.age} yrs • {p.activeClass}
                        </span>
                        
                        <h4 className="text-sm font-extrabold font-mono text-zinc-100 uppercase tracking-tight flex items-center gap-1.5">
                          <ClickablePlayerName playerId={p.id} playerName={p.name} />
                        </h4>

                        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono mt-2 bg-black/25 p-2 rounded border border-zinc-900/60">
                          <div>
                            <span className="text-zinc-500 block text-[9px] uppercase font-sans">Career Kills</span>
                            <span className="text-zinc-200 font-bold">{p.history.career.kills}</span>
                          </div>
                          <div>
                            <span className="text-zinc-500 block text-[9px] uppercase font-sans">Career Dmg</span>
                            <span className="text-zinc-200 font-bold">{p.history.career.damage.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-zinc-500 block text-[9px] uppercase font-sans">Career Deaths</span>
                            <span className="text-zinc-200 font-bold">{p.history.career.deaths}</span>
                          </div>
                          <div>
                            <span className="text-zinc-500 block text-[9px] uppercase font-sans">Extractions</span>
                            <span className="text-zinc-200 font-bold">{p.history.career.extractions}</span>
                          </div>
                        </div>

                        <div className="flex justify-between items-center text-[9px] font-mono mt-1 pt-1.5 text-zinc-500 border-t border-zinc-900/40">
                          <span>Final Power: <strong>{power}</strong></span>
                          <span>Potential: {p.potential}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

    </div>
  );
}
