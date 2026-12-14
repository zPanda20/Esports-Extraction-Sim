/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, CSSProperties } from "react";
import { GameState, SimulatedMatchResult, ClassType, PlayerState, TeamState, TransferRecord } from "./types";
import { createInitialState } from "./engine/initData";
import { simulateWeek, simulateSplitPlayoffs, simulateOffSeason, recalculateTeamPrestige } from "./engine/simulation";
import { TERMINAL_THEMES } from "./components/ThemeSelector";
import StandingsPanel from "./components/StandingsPanel";
import MatchLedgerPanel from "./components/MatchLedgerPanel";
import PlayerManifest from "./components/PlayerManifest";
import LogsPanel from "./components/LogsPanel";
import HistoryPanel from "./components/HistoryPanel";
import TacticalAnalysisPanel from "./components/TacticalAnalysisPanel";
import TransferMarketPanel from "./components/TransferMarketPanel";
import { PlayerDetailModal } from "./components/PlayerDetailModal";
import OffSeasonSummaryModal from "./components/OffSeasonSummaryModal";
import MatchOfTheWeekTile from "./components/MatchOfTheWeekTile";
import TeamLogo from "./components/TeamLogo";
import PlayoffsHub from "./components/PlayoffsHub";

// Icons
import { 
  Terminal, Calendar, Award, Compass, Search, Swords, Users, Shield, 
  HelpCircle, RefreshCw, AlertTriangle, Cpu, TrendingUp, Save, Activity, Clock,
  CircleDollarSign, Target, GitBranch, Trophy
} from "lucide-react";

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [activeTab, setActiveTab] = useState<"dashboard" | "exhibition" | "standings" | "match_ledger" | "scouting" | "history" | "logs" | "analysis" | "transfer_market" | "playoffs">("dashboard");
  const [inspectedMatch, setInspectedMatch] = useState<SimulatedMatchResult | null>(null);
  const [inspectedWeekId, setInspectedWeekId] = useState<string | null>(null);

  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const [selectedForecastTeamId, setSelectedForecastTeamId] = useState<string>("");
  const [showPlayoffBracket, setShowPlayoffBracket] = useState<boolean>(false);
  const [trainingFocus, setTrainingFocus] = useState<"aim" | "tactics" | "survival">("aim");
  const [trainingWeeks, setTrainingWeeks] = useState<number>(1);

  const [boardroomMessage, setBoardroomMessage] = useState<string | null>(null);
  const [showOffSeasonSummary, setShowOffSeasonSummary] = useState(false);
  const [offSeasonTransfers, setOffSeasonTransfers] = useState<TransferRecord[]>([]);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    onConfirm: () => void;
    accentColor: "rose" | "amber";
  } | null>(null);

  // Re-link junior/academy finances reference to parent pro team's finances
  const relinkJuniorFinances = (state: GameState): GameState => {
    if (!state || !state.juniorTeams || !state.proTeams) return state;
    Object.keys(state.juniorTeams).forEach((juniorTeamId) => {
      const index = parseInt(juniorTeamId.replace("team_jun_", ""), 10);
      const parentProTeamId = state.juniorTeams[juniorTeamId].parentTeamId || `team_pro_${index}`;
      const parentPro = state.proTeams[parentProTeamId];
      if (parentPro) {
        state.juniorTeams[juniorTeamId].finances = parentPro.finances;
      }
    });
    return state;
  };

  // Load from LocalStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("extraction_esport_sim_state");
      if (saved) {
        const parsed = JSON.parse(saved);
        const hasTeamLiquid = parsed && parsed.proTeams && Object.values(parsed.proTeams).some((t: any) => t.name === "Team Liquid");
        // Basic schema verification - require season >= 1 to load proper states, and must contain Team Liquid
        if (parsed && typeof parsed.season === "number" && parsed.proTeams && parsed.season >= 1 && hasTeamLiquid) {
          parsed.selectedThemeIndex = 3; // Force Clean Minimalism theme as requested
          const relinked = relinkJuniorFinances(parsed);
          setGameState(relinked);
          return;
        }
      }
    } catch (e) {
      console.warn("Could not load save state from LocalStorage, generating new state.", e);
    }
    // Fallback: Create initial state
    const freshState = relinkJuniorFinances(createInitialState());
    setGameState(freshState);
  }, []);

  // Set default forecast/training corporate franchise
  useEffect(() => {
    if (gameState && !selectedForecastTeamId) {
      const firstProTeamId = Object.keys(gameState.proTeams || {})[0];
      if (firstProTeamId) {
        setSelectedForecastTeamId(firstProTeamId);
      }
    }
  }, [gameState, selectedForecastTeamId]);

  // Listen to global open-player clicks
  useEffect(() => {
    const handleViewPlayer = (e: Event) => {
      const customEvent = e as CustomEvent<{ playerId: string }>;
      if (customEvent.detail && customEvent.detail.playerId) {
        setSelectedPlayerId(customEvent.detail.playerId);
      }
    };
    window.addEventListener("view-player", handleViewPlayer);
    return () => {
      window.removeEventListener("view-player", handleViewPlayer);
    };
  }, []);

  // Helper to prune state mildly to keep it clean and performant
  const pruneStateMild = (state: GameState): GameState => {
    const prunedLogs = state.logs ? state.logs.slice(-15) : [];
    const currentSplit = state.split;
    const currentWeek = state.week;

    const prunedPlayedWeeksResults: { [weekId: string]: SimulatedMatchResult[] } = {};
    if (state.playedWeeksResults) {
      for (const [weekId, matches] of Object.entries(state.playedWeeksResults)) {
        // Keep events if they are from the last two weeks of the current split
        const isRecent = weekId === `s${currentSplit}_w${currentWeek}` || weekId === `s${currentSplit}_w${currentWeek - 1}`;
        prunedPlayedWeeksResults[weekId] = matches.map((match) => {
          if (isRecent) return match;
          
          // For historical matches, prune events, keyMoment and all heavy ledger items
          const prunedTeamResults: { [teamId: string]: any } = {};
          if (match.teamResults) {
            for (const [teamId, tr] of Object.entries(match.teamResults)) {
              prunedTeamResults[teamId] = {
                teamId: tr.teamId,
                teamName: tr.teamName,
                placement: tr.placement,
                kills: tr.kills,
                deaths: tr.deaths,
                damageDealt: tr.damageDealt,
                extractedPlayers: tr.extractedPlayers,
                pointsEarned: tr.pointsEarned || 0,
                isExtracted: tr.isExtracted || false,
                gearLooted: [],
                gearLost: []
              };
            }
          }

          return {
            ...match,
            events: [],
            keyMoment: undefined,
            teamResults: prunedTeamResults
          };
        });
      }
    }

    let prunedPlayoffResult = state.playoffResult;
    if (state.phase !== "split_playoffs" && prunedPlayoffResult) {
      prunedPlayoffResult = prunedPlayoffResult.map((match) => {
        const prunedTeamResults: { [teamId: string]: any } = {};
        if (match.teamResults) {
          for (const [teamId, tr] of Object.entries(match.teamResults)) {
            prunedTeamResults[teamId] = {
              teamId: tr.teamId,
              teamName: tr.teamName,
              placement: tr.placement,
              kills: tr.kills,
              deaths: tr.deaths,
              damageDealt: tr.damageDealt,
              extractedPlayers: tr.extractedPlayers,
              pointsEarned: tr.pointsEarned || 0,
              isExtracted: tr.isExtracted || false,
              gearLooted: [],
              gearLost: []
            };
          }
        }
        return {
          ...match,
          events: [],
          keyMoment: undefined,
          teamResults: prunedTeamResults
        };
      });
    }

    return {
      ...state,
      logs: prunedLogs,
      playedWeeksResults: prunedPlayedWeeksResults,
      playoffResult: prunedPlayoffResult
    };
  };

  // Save to LocalStorage whenever state changes
  const saveState = (state: GameState) => {
    try {
      // 1. Try with mild pruning first to keep things fast, small, and within quota
      const mildlyPruned = pruneStateMild(state);
      localStorage.setItem("extraction_esport_sim_state", JSON.stringify(mildlyPruned));
    } catch (e) {
      console.warn("Storage quota warning. Attempting deep state compression...", e);
      try {
        // 2. Try with deep pruning (absolutely NO past weeks results, keeping only current week match stats)
        const currentSplit = state.split;
        const currentWeek = state.week;
        const currentWeekKey = `s${currentSplit}_w${currentWeek}`;
        
        const deeplyPruned = {
          ...state,
          logs: state.logs ? state.logs.slice(-5) : [],
          playedWeeksResults: Object.fromEntries(
            Object.entries(state.playedWeeksResults || {}).map(([weekId, matches]) => [
              weekId,
              weekId === currentWeekKey
                ? matches.map((m) => ({ ...m, events: [] }))
                : matches.map((m) => {
                    const prunedTeamResults: { [teamId: string]: any } = {};
                    if (m.teamResults) {
                      for (const [teamId, tr] of Object.entries(m.teamResults)) {
                        prunedTeamResults[teamId] = {
                          teamId: tr.teamId,
                          teamName: tr.teamName,
                          placement: tr.placement,
                          kills: tr.kills,
                          deaths: tr.deaths,
                          damageDealt: tr.damageDealt,
                          extractedPlayers: tr.extractedPlayers,
                          pointsEarned: tr.pointsEarned || 0,
                          isExtracted: tr.isExtracted || false,
                          gearLooted: [],
                          gearLost: []
                        };
                      }
                    }
                    return {
                      ...m,
                      events: [],
                      keyMoment: undefined,
                      teamResults: prunedTeamResults
                    };
                  })
            ])
          ),
          playoffResult: state.playoffResult ? state.playoffResult.map((m) => ({ ...m, events: [] })) : null
        };
        localStorage.setItem("extraction_esport_sim_state", JSON.stringify(deeplyPruned));
        console.log("Deep state compression successfully cleared storage pressure!");
      } catch (deepErr) {
        console.error("Storage pressure critical. Clearing storage or falling back...", deepErr);
        try {
          // 3. Clear other keys or extreme deep cleanup
          localStorage.removeItem("extraction_esport_sim_state");
          // Perform absolute barebones save (no ledger details kept, just results summaries)
          const emergencyState = {
            ...state,
            logs: [],
            playedWeeksResults: {},
            playoffResult: null,
            historicalSplits: state.historicalSplits || []
          };
          localStorage.setItem("extraction_esport_sim_state", JSON.stringify(emergencyState));
          console.log("Emergency state saved successfully.");
        } catch (finalErr) {
          console.error("Failed to write barebones state to LocalStorage. Quota completely exhausted.", finalErr);
        }
      }
    }
  };

  const handleUpdateState = (newState: GameState | ((prev: GameState) => GameState)) => {
    setGameState((prev) => {
      if (!prev) return prev;
      const resolvedState = typeof newState === "function" ? (newState as any)(prev) : newState;
      const relinked = relinkJuniorFinances(resolvedState);
      saveState(relinked);
      return relinked;
    });
  };

  const handleClaimMilestone = (playerId: string, milestoneId: string, prestigeBump: number, teamId: string | null) => {
    handleUpdateState((prev) => {
      const updatedPlayers = { ...prev.players };
      const player = updatedPlayers[playerId];
      if (!player) return prev;

      const unlocked = player.unlockedMilestones ? [...player.unlockedMilestones] : [];
      if (unlocked.includes(milestoneId)) return prev;

      unlocked.push(milestoneId);
      updatedPlayers[playerId] = {
        ...player,
        unlockedMilestones: unlocked,
      };

      const updatedProTeams = { ...prev.proTeams };
      const updatedJuniorTeams = { ...prev.juniorTeams };
      const logs = [...prev.logs];

      let teamName = "Unaffiliated";
      if (teamId) {
        if (updatedProTeams[teamId]) {
          const t = { ...updatedProTeams[teamId] };
          if (!t.prestigeContributions) t.prestigeContributions = [];
          t.prestigeContributions.push({
            id: `milestone_${milestoneId}_${player.id}_${Date.now()}`,
            type: 'match',
            value: prestigeBump,
            season: prev.season,
            split: prev.split,
            week: prev.week,
            description: `Milestone Unlocked: ${milestoneId.replace("_", " ").toUpperCase()} by ${player.name}`
          });
          recalculateTeamPrestige(t, prev.season, prev.split, prev.week);
          updatedProTeams[teamId] = t;
          teamName = t.name;
        } else if (updatedJuniorTeams[teamId]) {
          const t = { ...updatedJuniorTeams[teamId] };
          if (!t.prestigeContributions) t.prestigeContributions = [];
          t.prestigeContributions.push({
            id: `milestone_${milestoneId}_${player.id}_${Date.now()}`,
            type: 'match',
            value: prestigeBump,
            season: prev.season,
            split: prev.split,
            week: prev.week,
            description: `Milestone Unlocked: ${milestoneId.replace("_", " ").toUpperCase()} by ${player.name}`
          });
          recalculateTeamPrestige(t, prev.season, prev.split, prev.week);
          updatedJuniorTeams[teamId] = t;
          teamName = t.name;
        }
      }

      const mTitle = milestoneId.replace("_", " ").toUpperCase();
      logs.push(
        `[MILESTONE_CLAIMED] Athlete '${player.name}' reached milestone '${mTitle}' and claimed +${prestigeBump} Prestige for team '${teamName}'.`
      );

      return {
        ...prev,
        players: updatedPlayers,
        proTeams: updatedProTeams,
        juniorTeams: updatedJuniorTeams,
        logs,
      };
    });
  };

  if (!gameState) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 font-mono flex flex-col items-center justify-center p-6 text-center select-none">
        <Cpu className="w-12 h-12 text-teal-400 animate-spin mb-4" />
        <p className="text-sm tracking-widest uppercase">PROVISIONING INTEL CORE ARCHITECTURES...</p>
        <span className="text-[10px] opacity-60 mt-1">ESTABLISHING 160 SQUADS AND 480 ACTIVE ATHLETES</span>
      </div>
    );
  }

  // Helpers
  const currentTheme = TERMINAL_THEMES[gameState.selectedThemeIndex];

  const handleResetSim = () => {
    setConfirmModal({
      isOpen: true,
      title: "Hard Reset Central Database",
      description: "This engine re-calibration will permanently delete all historical split logs, contracts, vaults, and career progression metrics. This action is IRREVERSIBLE. Proceed?",
      confirmText: "RE-CALIBRATE DATABASE",
      accentColor: "rose",
      onConfirm: () => {
        const state = createInitialState();
        handleUpdateState(state);
        setInspectedMatch(null);
        setInspectedWeekId(null);
        setSelectedPlayerId(null);
        setActiveTab("dashboard");
      }
    });
  };

  const handleResetSeasonProgress = () => {
    setConfirmModal({
      isOpen: true,
      title: "Reset Current Seasonal Standings",
      description: "This will wipe current season/split points, active match ledger histories, and weekly telemetry. Career archives, athlete historic attributes, and rosters will be preserved intact. Proceed?",
      confirmText: "RESET PROGRESS",
      accentColor: "amber",
      onConfirm: () => {
        const nextState = { ...gameState };

        // 1. Reset calendar/phase parameters
        nextState.week = 1;
        nextState.split = 1;
        nextState.phase = "regular";
        nextState.playoffResult = null;
        nextState.playedWeeksResults = {};

        // 2. Reset team seasonal points to 0
        const proTeams = { ...nextState.proTeams };
        const juniorTeams = { ...nextState.juniorTeams };

        Object.keys(proTeams).forEach((id) => {
          proTeams[id] = {
            ...proTeams[id],
            seasonalPoints: 0,
          };
        });

        Object.keys(juniorTeams).forEach((id) => {
          juniorTeams[id] = {
            ...juniorTeams[id],
            seasonalPoints: 0,
          };
        });

        nextState.proTeams = proTeams;
        nextState.juniorTeams = juniorTeams;

        // 3. Reset player seasonal statistics to 0 while keeping career statistics intact
        const players = { ...nextState.players };
        Object.keys(players).forEach((id) => {
          players[id] = {
            ...players[id],
            history: {
              seasonal: { kills: 0, damage: 0, deaths: 0, extractions: 0 },
              career: { ...players[id].history.career }, // preserved
            },
          };
        });
        nextState.players = players;

        // 4. Log the calibration shift
        const logs = [...nextState.logs];
        logs.push(`[SYSTEM_TELEMETRY] SEASONAL RESTART INITIATED. Seasonal standings points, split week tracking, and match logs have been wiped. Career stats and rosters are intact.`);
        nextState.logs = logs;

        handleUpdateState(nextState);
        setInspectedMatch(null);
        setInspectedWeekId(null);
        setSelectedPlayerId(null);
        setActiveTab("dashboard");
      }
    });
  };

  // Weekly execution handler
  const handleSimWeek = () => {
    if (gameState.phase !== "regular") return;
    const nextState = simulateWeek({ ...gameState });
    handleUpdateState(nextState);
  };

  // Playoff execution handler
  const handleSimPlayoffs = () => {
    if (gameState.phase !== "split_playoffs") return;
    const nextState = simulateSplitPlayoffs({ ...gameState });
    handleUpdateState(nextState);
  };

  // Off-season execution handler
  const handleSimOffSeason = () => {
    if (gameState.phase !== "off_season") return;
    const nextState = simulateOffSeason({ ...gameState });
    handleUpdateState(nextState);
    if (nextState.lastTransferSummary && nextState.lastTransferSummary.length > 0) {
      setOffSeasonTransfers(nextState.lastTransferSummary);
      setShowOffSeasonSummary(true);
    }
  };

  // Training execution callback
  const handleExecuteTrainingFocus = (teamId: string, focusClass: "aim" | "tactics" | "survival", weeks: number) => {
    if (!gameState) return;
    
    const costMap = { 1: 15000, 2: 25000, 3: 35000 };
    const cost = costMap[weeks as 1 | 2 | 3] || 15000;

    const nextState = { ...gameState };
    
    const proTeams = { ...nextState.proTeams };
    const juniorTeams = { ...nextState.juniorTeams };
    
    const isPro = !!proTeams[teamId];
    const teamToTrain = isPro ? { ...proTeams[teamId] } : { ...juniorTeams[teamId] };

    if (!teamToTrain) return;

    if (teamToTrain.finances.balance < cost) {
      alert(`Insufficient funds. Choosing ${weeks}-week training requires $${cost.toLocaleString()} but this squad only possesses $${teamToTrain.finances.balance.toLocaleString()}.`);
      return;
    }

    // Deduct cost and save
    teamToTrain.finances = {
      ...teamToTrain.finances,
      balance: teamToTrain.finances.balance - cost
    };

    if (isPro) {
      proTeams[teamId] = teamToTrain;
    } else {
      juniorTeams[teamId] = teamToTrain;
    }

    // Boost skills of all active roster players
    const boostMap = { 1: 2, 2: 4, 3: 5 };
    const boostAmt = boostMap[weeks as 1 | 2 | 3] || 2;

    const players = { ...nextState.players };
    const affectedPlayers: string[] = [];

    teamToTrain.roster.forEach(pId => {
      const p = players[pId];
      if (p) {
        const up = { ...p };
        affectedPlayers.push(up.name);
        if (focusClass === "aim") {
          up.aim = Math.min(100, up.aim + boostAmt);
        } else if (focusClass === "tactics") {
          up.decision_making = Math.min(100, up.decision_making + boostAmt);
        } else if (focusClass === "survival") {
          up.movement = Math.min(100, up.movement + boostAmt);
          up.teamwork = Math.min(100, up.teamwork + boostAmt);
        }
        up.potential = Math.max(up.potential, Math.max(up.aim, up.movement, up.decision_making, up.teamwork));
        players[pId] = up;
      }
    });

    const focusNames = {
      aim: "Aim & Precision Reflexes",
      tactics: "Tactics & Decisive Map Roaming",
      survival: "Survival Mechanics & Team Sparring"
    };

    const logs = [...nextState.logs];
    logs.push(`[ALERT.TRAINING] SUCCESS: Team '${teamToTrain.name}' dedicated $${cost.toLocaleString()} out of seasonal budgets to execute a ${weeks}-week focus on ${focusNames[focusClass]}. Active roster athletes saw immediate telemetry improvements: ${affectedPlayers.join(", ")}.`);

    nextState.proTeams = proTeams;
    nextState.juniorTeams = juniorTeams;
    nextState.players = players;
    nextState.logs = logs;

    const relinked = relinkJuniorFinances(nextState);
    handleUpdateState(relinked);
    alert(`Training successfully completed! Spent $${cost.toLocaleString()} of team reserves to boost active roster attributes by +${boostAmt}.`);
  };

  // Exhibition match recording callback
  const handleRecordExhibitionMatch = (result: SimulatedMatchResult) => {
    const nextLogs = [
      ...gameState.logs,
      `[EXHIBITION] Exhibition ${result.mode} complete. Winner: ${Object.values(result.teamResults).sort((a,b)=>b.kills-a.kills)[0].teamName}.`
    ];
    handleUpdateState({
      ...gameState,
      logs: nextLogs
    });
  };

  // Junior call-up transfer handler
  const handleExecuteCallUp = (playerId: string, proTeamId: string) => {
    const players = { ...gameState.players };
    const proTeams = { ...gameState.proTeams };
    const juniorTeams = { ...gameState.juniorTeams };

    const player = players[playerId];
    const proTeam = proTeams[proTeamId];

    if (!player || !proTeam) return;

    const juniorTeamId = player.contract.parentTeamId;
    const juniorTeam = juniorTeams[juniorTeamId];

    // Find weakest player in the pro roster to demote
    let weakestId = proTeam.roster[0];
    let minAim = 101;
    proTeam.roster.forEach(pid => {
      const p = players[pid];
      if (p && p.aim < minAim) {
        minAim = p.aim;
        weakestId = pid;
      }
    });

    const demotedPlayer = players[weakestId];
    if (!demotedPlayer) return;

    // Roster Swap
    proTeam.roster = proTeam.roster.filter(id => id !== weakestId);
    proTeam.roster.push(player.id);

    if (juniorTeam) {
      juniorTeam.roster = juniorTeam.roster.filter(id => id !== player.id);
      juniorTeam.roster.push(weakestId);
    }

    // Update Contracts & variables
    player.circuit = "pro";
    player.contract.parentTeamId = proTeam.id;
    player.contract.value = 110000; // standard rookie pro contract
    player.contract.duration = 2; // signed 2 seasons

    demotedPlayer.circuit = "junior";
    demotedPlayer.contract.parentTeamId = juniorTeamId;
    demotedPlayer.contract.duration = 1;

    // Charge funds
    proTeam.finances.balance = Math.max(0, proTeam.finances.balance - 80000);
    if (juniorTeam) {
      juniorTeam.finances.balance += 80000;
    }

    const nextLogs = [
      ...gameState.logs,
      `[TRANSFER] Manual Roster Upgrade: '${proTeam.name}' executed buyout on Academy prospect '${player.name}', demoting player '${demotedPlayer.name}' to academy '${juniorTeam?.name || "Junior"}' for $80,000.`
    ];

    handleUpdateState({
      ...gameState,
      players,
      proTeams,
      juniorTeams,
      logs: nextLogs
    });

    setBoardroomMessage(`[BOARDROOM] Successful Transaction! ${player.name} signed with ${proTeam.name}. $80,000 paid to academy budget.`);
    setTimeout(() => {
      setBoardroomMessage(null);
    }, 6000);
  };

  // Quick stats calculations for Dashboard
  const proList = Object.values(gameState.proTeams) as TeamState[];
  const juniorList = Object.values(gameState.juniorTeams) as TeamState[];
  const sortedProStandings = [...proList].sort((a,b) => b.seasonalPoints - a.seasonalPoints);

  const renderStatBar = (val: number, max: number = 100) => {
    const blocksCount = Math.round((val / max) * 10);
    const filled = "█".repeat(Math.max(0, Math.min(10, blocksCount)));
    const empty = "░".repeat(Math.max(0, Math.min(10, 10 - blocksCount)));
    return `${filled}${empty}`;
  };

  return (
    <div 
      className="min-h-screen p-4 md:p-8 flex flex-col gap-6 font-mono transition-colors duration-300 select-none pb-16"
      style={{ 
        backgroundColor: currentTheme.background, 
        color: currentTheme.baseText,
        // Bind key names so nested elements can parse colors directly
        "--bg": currentTheme.background,
        "--container": currentTheme.container,
        "--text": currentTheme.baseText,
        "--accent": currentTheme.accent
      } as CSSProperties}
      id="root_app_container"
    >
      
      {/* Top Banner Realism Calibration indicators */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-2 p-3 gap-3 text-[10px] tracking-wide" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }} id="top_calibration_banner">
        <span>[PRINT_ALIGN: TR_ALIGN] [SYS.GRID: ACTIVE_INGRESS]</span>
        <span className="font-extrabold flex items-center gap-1.5 uppercase">
          <Terminal className="w-3.5 h-3.5" /> Core Status Tracker: SECURE_CONTAINER_OK
        </span>
        <div className="flex items-center gap-3" id="color_calibration_container">
          <span className="flex items-center gap-1 px-2 py-0.5 rounded font-black text-[#1C1A27]" style={{ backgroundColor: "var(--accent)" }}>
            COLOR_CALIBRATION: 
            <span className="ml-1">■■■■</span>
          </span>
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-right">
            <span className="opacity-75">Theme:</span>
            <select
              value={gameState.selectedThemeIndex}
              onChange={(e) => {
                const idx = parseInt(e.target.value, 10);
                handleUpdateState({ ...gameState, selectedThemeIndex: idx });
              }}
              className="px-1.5 py-0.5 border text-[10px] uppercase font-semibold cursor-pointer rounded select-none font-mono outline-none"
              style={{ backgroundColor: "var(--bg)", color: "var(--text)", borderColor: "var(--text)" }}
              id="theme_dropdown"
            >
              {TERMINAL_THEMES.map((theme, idx) => (
                <option key={theme.id} value={idx}>
                  {idx + 1}: {theme.name.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Hero Header */}
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 py-3 border-b-2" style={{ borderColor: "var(--text)" }} id="app_header">
        <div className="flex flex-col gap-1">
          <div className="text-xs uppercase opacity-75 tracking-widest flex items-center gap-1">
            <Cpu className="w-4 h-4 text-[var(--accent)] animate-pulse" /> SIMULATOR MAIN ENGINE PROT: V1.5
          </div>
          <h1 className="text-3xl font-black uppercase tracking-tighter flex items-center gap-2">
            Z-GRID EXTRACTION CHAMBER
          </h1>
          <p className="text-xs opacity-85 leading-tight font-semibold max-w-2xl" style={{ color: "var(--text)" }}>
            Hyper-scale tactical sports simulation. Orchestrate contracts, corporate sponsorships, roster updates, or auto-simulate splits to earn high leaderboard points.
          </p>
        </div>

        {/* Global actions */}
        <div className="flex gap-2 text-xs font-semibold opacity-60 tracking-wider">
          <span>SECURE TRANSCEIVER PROTOCOL</span>
        </div>
      </header>

      {/* Main tab Navigation */}
      <nav className="flex flex-wrap gap-2.5 border-b pb-3" style={{ borderColor: "var(--text)" }} id="main_navigation_rail">
        <button
          onClick={() => setActiveTab("dashboard")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "dashboard" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "dashboard" ? "#1C1A27" : "transparent"
          }}
          id="nav_dashboard_btn"
        >
          Control Room
        </button>
        <button
          onClick={() => setActiveTab("standings")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "standings" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "standings" ? "#1C1A27" : "transparent"
          }}
          id="nav_standings_btn"
        >
          Franchise Standings
        </button>
        <button
          onClick={() => {
            setActiveTab("match_ledger");
            setInspectedMatch(null);
          }}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "match_ledger" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "match_ledger" ? "#1C1A27" : "transparent"
          }}
          id="nav_match_ledger_btn"
        >
          Match Ledger
        </button>
        <button
          onClick={() => setActiveTab("transfer_market")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "transfer_market" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "transfer_market" ? "#1C1A27" : "transparent"
          }}
          id="nav_transfer_market_btn"
        >
          🤝 Transfer Market
        </button>
        <button
          onClick={() => setActiveTab("scouting")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "scouting" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "scouting" ? "#1C1A27" : "transparent"
          }}
          id="nav_scouting_btn"
        >
          Athlete Scouting
        </button>
        <button
          onClick={() => setActiveTab("analysis")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "analysis" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "analysis" ? "#1C1A27" : "transparent"
          }}
          id="nav_analysis_btn"
        >
          Tactical Analysis
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "history" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "history" ? "#1C1A27" : "transparent"
          }}
          id="nav_history_btn"
        >
          Hall of History
        </button>
        <button
          onClick={() => setActiveTab("logs")}
          className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 ${activeTab === "logs" ? "font-extrabold bg-[#1C1A27] text-white" : "border hover:bg-black/5"}`}
          style={{ 
            borderColor: "var(--text)",
            backgroundColor: activeTab === "logs" ? "#1C1A27" : "transparent"
          }}
          id="nav_logs_btn"
        >
          System Telemetry
        </button>

        {(gameState?.phase === "split_playoffs" || (gameState?.playoffResult && gameState.playoffResult.length > 0)) && (
          <button
            onClick={() => setActiveTab("playoffs")}
            className={`px-4 py-2 text-xs font-black tracking-wider uppercase cursor-pointer rounded transition-all duration-200 border-amber-500/50 text-amber-500 font-extrabold ${activeTab === "playoffs" ? "bg-amber-500 text-slate-950" : "border hover:bg-amber-500/10"}`}
            style={{ 
              borderColor: activeTab === "playoffs" ? "var(--text)" : "rgba(245, 158, 11, 0.5)",
              backgroundColor: activeTab === "playoffs" ? "rgb(245, 158, 11)" : "transparent",
              color: activeTab === "playoffs" ? "#020617" : "rgb(245, 158, 11)"
            }}
            id="nav_playoffs_btn"
          >
            🏆 Playoff Hub
          </button>
        )}
      </nav>

      {/* Tab Panels */}
      <main className="flex-1" id="main_content_portal">
        {activeTab === "dashboard" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="dashboard_tab_content">
            
            {/* LEGENDARY WEAPONS SYSTEM ALERTS */}
            {gameState && gameState.legendaryAlerts && gameState.legendaryAlerts.length > 0 && (
              <div className="lg:col-span-12 flex flex-col gap-3" id="legendary_weapons_alerts_vault">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  <h4 className="text-[10px] tracking-widest font-black uppercase text-amber-500">
                    [ SYSTEMS METRICS: SECTOR MYTHIC CLASS-5 TELEMETRY ]
                  </h4>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {gameState.legendaryAlerts.map((alert) => {
                    const isSuccess = alert.status === "exfiled";
                    
                    return (
                      <div 
                        key={alert.id}
                        className="p-4 border flex flex-col justify-between gap-3 relative overflow-hidden rounded-md transition-shadow hover:shadow-lg"
                        style={{ 
                          borderColor: isSuccess ? "rgb(34, 197, 94)" : "rgb(239, 68, 68)",
                          backgroundColor: "var(--container)" 
                        }}
                        id={`alert_${alert.id}`}
                      >
                        {/* Top info and status flag */}
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex gap-2.5 items-center">
                            <span className="text-2xl">{alert.weaponEmoji}</span>
                            <div>
                              <h5 className="text-sm font-black tracking-tight" style={{ color: "var(--text)" }}>
                                {alert.weaponName}
                              </h5>
                              <p className="text-[10px] opacity-70">
                                Season {alert.season} • Split {alert.split} Week {alert.week}
                              </p>
                            </div>
                          </div>
                          <span 
                            className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider rounded"
                            style={{ 
                              backgroundColor: isSuccess ? "rgba(34, 197, 94, 0.15)" : "rgba(239, 68, 68, 0.15)",
                              color: isSuccess ? "rgb(34, 197, 94)" : "rgb(239, 68, 68)" 
                            }}
                          >
                            {isSuccess ? "SECURED" : "MISSED"}
                          </span>
                        </div>

                        {/* Note text */}
                        <p className="text-xs leading-relaxed" style={{ color: "var(--text)" }}>
                          {isSuccess ? (
                            <>
                              Athlete <strong className="font-extrabold text-[var(--accent)]">{alert.carrierName}</strong> of team <strong className="font-semibold">{alert.teamName}</strong> successfully exfiled with this asset before safety override termination.
                            </>
                          ) : (
                            <>
                              Safety threshold breached. Teams failed to extract this legendary asset. The system auto-demolished the sector grid.
                            </>
                          )}
                        </p>

                        {/* Deep link button */}
                        <div className="border-t pt-2 mt-1 flex justify-end" style={{ borderColor: "rgba(120,120,120,0.15)" }}>
                          <button
                            onClick={() => {
                              const resultsForWeek = gameState.playedWeeksResults[alert.weekId || `s${alert.split}_w${alert.week}`] || [];
                              const match = resultsForWeek.find(m => m.matchId === alert.matchId);
                              if (match) {
                                setInspectedMatch(match);
                                setInspectedWeekId(alert.weekId || `s${alert.split}_w${alert.week}`);
                                setActiveTab("match_ledger");
                              }
                            }}
                            className="text-[10px] font-black uppercase tracking-wider hover:underline flex items-center gap-1 cursor-pointer"
                            style={{ color: "var(--accent)" }}
                          >
                            Inspect Ledger Report &rarr;
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Simulation Controller & Stats summary (LeftSide) */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              
              {/* CENTRAL LOOP ACTION CONSOLE */}
              <div 
                className="p-5 border-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-6 rounded-lg"
                style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}
                id="central_time_controller"
              >
                <div className="flex flex-col gap-2 max-w-sm">
                  <div className="text-[10px] tracking-widest uppercase opacity-75">
                    [ CALENDAR CONTROL ROOM ]
                  </div>
                  <h3 className="text-xl font-black uppercase flex items-center gap-1.5 leading-none" style={{ color: "var(--text)" }}>
                    <Calendar className="w-5 h-5 text-[var(--accent)]" /> 
                    Season {gameState.season} | Split {gameState.split}
                  </h3>
                  
                  {/* Indicators state machines */}
                  <div className="flex flex-wrap gap-2 mt-1">
                    <span className="px-2 py-0.5 border text-[9px] uppercase font-bold" style={{ borderColor: "var(--text)", color: "var(--text)" }}>
                      WEEK {gameState.phase === "regular" ? gameState.week : "6 concl."} / 6
                    </span>
                    <span 
                      className="px-2 py-0.5 text-[9px] uppercase font-mono font-bold tracking-wider rounded"
                      style={{ backgroundColor: "var(--text)", color: "var(--container)" }}
                    >
                      PHASE: <strong style={{ color: "var(--accent)" }}>{gameState.phase.toUpperCase().replace("_", " ")}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 min-w-[220px]">
                  {gameState.phase === "regular" && (
                    <button
                      onClick={handleSimWeek}
                      className="w-full py-3 px-4 bg-emerald-500 font-black text-slate-950 uppercase tracking-wider transition duration-150 transform active:scale-95 text-center cursor-pointer text-xs rounded shadow"
                      id="action_sim_week_btn"
                    >
                      SIMULATE SPLIT WEEK {gameState.week}
                    </button>
                  )}

                  {gameState.phase === "split_playoffs" && (
                    <div className="flex flex-col gap-1.5 w-full" id="playoff_triggers_holder">
                      <button
                        onClick={handleSimPlayoffs}
                        className="w-full py-3 px-4 bg-amber-500 font-black text-slate-950 uppercase tracking-wider transition duration-150 transform active:scale-95 text-center cursor-pointer text-xs rounded shadow animate-pulse"
                        id="action_sim_playoffs_btn"
                      >
                        EXECUTE SPLIT {gameState.split} PLAYOFFS
                      </button>
                      
                      <button
                        onClick={() => setShowPlayoffBracket(true)}
                        className="w-full py-2 px-4 border border-amber-500 text-amber-500 font-black hover:bg-amber-500 hover:text-slate-950 transition duration-150 text-center cursor-pointer text-[10px] rounded uppercase tracking-widest flex items-center justify-center gap-1.5"
                        id="trigger_playoff_modal_btn"
                      >
                        <GitBranch className="w-3.5 h-3.5" /> Playoff Seeding Bracket Map
                      </button>
                    </div>
                  )}

                  {gameState.phase === "off_season" && (
                    <button
                      onClick={handleSimOffSeason}
                      className="w-full py-3 px-4 bg-indigo-500 font-black text-white uppercase tracking-wider transition duration-150 transform active:scale-95 text-center cursor-pointer text-xs rounded shadow"
                      id="action_sim_off_season_btn"
                    >
                      CALIBRATE GENERAL SYSTEM OFF-SEASON
                    </button>
                  )}

                  {gameState.phase !== "split_playoffs" && (
                    <button
                      onClick={() => setShowPlayoffBracket(true)}
                      className="w-full py-1.5 px-3 border border-zinc-700 hover:border-amber-500 text-zinc-400 hover:text-amber-500 transition duration-150 text-center cursor-pointer text-[10px] rounded uppercase tracking-wider flex items-center justify-center gap-1"
                      id="view_bracket_always_btn"
                    >
                      <GitBranch className="w-3.5 h-3.5 text-amber-500" /> View Championship Bracket Seeding
                    </button>
                  )}

                  <div className="text-[9px] opacity-75 text-center leading-tight">
                    {gameState.phase === "regular" && "Resolves all 160 extraction group series."}
                    {gameState.phase === "split_playoffs" && "Runs Battle Royale Match Point Playoffs finals."}
                    {gameState.phase === "off_season" && "Triggers progression training, AI transfers & sponsors renewal."}
                  </div>
                </div>
              </div>

              {/* STANDINGS SNAPSHOT */}
              <div className="p-4 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <div className="flex justify-between items-center pb-2 border-b" style={{ borderColor: "var(--text)" }}>
                  <div className="text-xs uppercase tracking-widest font-bold" style={{ color: "var(--text)" }}>PRO STANDINGS PREVIEW</div>
                  <button 
                    onClick={() => setActiveTab("standings")} 
                    className="text-[10px] hover:underline uppercase font-bold flex items-center gap-0.5 cursor-pointer"
                    style={{ color: "var(--text)" }}
                    id="view_all_standings_preview_btn"
                  >
                    View All 160 Standings &rarr;
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  {sortedProStandings.slice(0, 5).map((team, idx) => {
                    return (
                      <div key={team.id} className="p-3 border rounded flex justify-between items-center text-xs" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)" }}>
                        <div className="flex items-center gap-3">
                          <span className="font-bold opacity-60">#{idx + 1}</span>
                          <TeamLogo 
                            logoUrl={team.logoUrl} 
                            teamName={team.name} 
                            abbreviation={team.abbreviation} 
                            size="xs" 
                          />
                          <span className="font-semibold">{team.name}</span>
                        </div>

                        <div className="flex items-center gap-5">
                          <span className="text-[10px]" style={{ color: "var(--text)" }}>Prestige: <strong>{team.prestige}</strong></span>
                          <span className="px-2 py-0.5 border text-[10px] rounded font-bold" style={{ backgroundColor: "var(--accent)", color: "var(--text)", borderColor: "var(--text)" }}>
                            {team.seasonalPoints} pts
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* DYNAMIC MATCH OF THE WEEK ANALYTICS CORE */}
              <MatchOfTheWeekTile
                playedWeeksResults={gameState.playedWeeksResults}
                proTeams={gameState.proTeams}
                juniorTeams={gameState.juniorTeams}
                players={gameState.players}
                onInspectMatch={(match, weekId) => {
                  setInspectedMatch(match);
                  setInspectedWeekId(weekId);
                  setActiveTab("match_ledger");
                }}
              />

              {/* HISTORICAL SEASON ARCHIVE */}
              <div className="p-4 border rounded-lg flex flex-col gap-4" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                <div className="flex justify-between items-center pb-2 border-b" style={{ borderColor: "var(--text)" }}>
                  <div className="text-xs uppercase tracking-widest font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                    HISTORICAL SEASON ARCHIVE
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b font-bold uppercase tracking-wider text-[10px] opacity-75" style={{ color: "var(--text)" }}>
                        <th className="py-2 px-1">SPLIT ID</th>
                        <th className="py-2 px-1">CHAMPION</th>
                        <th className="py-2 px-1 text-center">MATCHES</th>
                        <th className="py-2 px-1 text-right">AVG EXFIL RATE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/20">
                      {gameState.historicalSplits && gameState.historicalSplits.length > 0 ? (
                        [...gameState.historicalSplits].reverse().map((hs, idx) => {
                          const topTeams = hs.topTeams || [
                            { teamName: hs.winnerName, points: 195 },
                            { teamName: "SoloMID Division", points: 182 },
                            { teamName: "BLVKHVND Reapers", points: 174 }
                          ];
                          return (
                            <tr key={idx} className="hover:bg-black/5 group relative cursor-help" style={{ color: "var(--text)" }}>
                              <td className="py-2.5 px-1 font-semibold relative">
                                S{hs.season} - Split {hs.split} {hs.split === 3 && <span className="text-[9px] px-1 bg-amber-500/20 text-amber-500 font-bold rounded uppercase ml-1">FINALS</span>}
                                
                                {/* Hover summary tooltip */}
                                <div className="absolute left-0 top-full mt-1.5 hidden group-hover:flex flex-col gap-1.5 p-3 rounded-lg border border-[var(--text)] bg-[var(--container)] shadow-2xl z-50 w-64 pointer-events-none" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}>
                                  <div className="text-[9px] uppercase font-bold tracking-widest text-[var(--accent)] border-b pb-1 mb-1 flex justify-between" style={{ borderColor: "var(--text)" }}>
                                    <span>🏆 TOP 3 FINISHERS</span>
                                    <span className="opacity-75">S{hs.season} SPLIT {hs.split}</span>
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    {topTeams.map((team, tIdx) => (
                                      <div key={tIdx} className="flex justify-between items-center text-[10px] font-mono">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="text-neutral-500">#{tIdx + 1}</span>
                                          <span className="font-sans font-bold truncate text-[var(--text)] opacity-90">{team.teamName}</span>
                                        </div>
                                        <span className="font-extrabold text-emerald-500">{team.points} Pts</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-1 font-bold text-[11px] text-[var(--accent)]">
                                🏆 {hs.winnerName}
                              </td>
                              <td className="py-2.5 px-1 text-center font-mono">
                                {hs.totalMatches}
                              </td>
                              <td className="py-2.5 px-1 text-right font-mono text-emerald-500 font-bold">
                                {hs.avgExtractionRate.toFixed(1)}%
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-8 text-center italic opacity-50" style={{ color: "var(--text)" }}>
                            No archive split summaries parsed yet. Execute splits regular seasons and playoffs to archive!
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>

            {/* Class balancing meta panel (RightSide) */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              
              <div className="p-4 border rounded-lg flex flex-col gap-4 min-h-[350px]" style={{ backgroundColor: "var(--container)", borderColor: "var(--text)" }}>
                <div className="text-xs uppercase tracking-widest font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                  <Cpu className="w-4 h-4 text-emerald-600" /> Developers Balance Patches
                </div>
                
                <p className="text-[10px] mt-1 leading-relaxed opacity-75" style={{ color: "var(--text)" }}>
                  Data telemetry automatically monitors class win rates each regular split, executing small buffs and nerfs to role multipliers.
                </p>

                <div className="flex flex-col gap-3 mt-2">
                  {(Object.entries(gameState.classBalance) as [ClassType, number][]).map(([role, multiplier]) => {
                    return (
                      <div key={role} className="flex flex-col gap-1 text-[11px] border-b pb-1.5" style={{ borderColor: "var(--text)" }}>
                        <div className="flex justify-between items-center">
                          <strong className="font-bold uppercase" style={{ color: "var(--text)" }}>{role}</strong>
                          <span className="font-bold font-mono" style={{ color: "var(--text)" }}>
                            x{multiplier.toFixed(3)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded overflow-hidden" style={{ backgroundColor: "var(--bg)" }}>
                          <div 
                            className="h-full rounded transition-all duration-300"
                            style={{ width: `${multiplier * 70}%`, backgroundColor: "var(--accent)" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Help Desk */}
              <div className="p-4 border rounded-lg flex flex-col gap-2.5" style={{ backgroundColor: "var(--container)", borderColor: "var(--text)", color: "var(--text)" }}>
                <div className="text-xs font-bold uppercase flex items-center gap-1">
                  <HelpCircle className="w-4 h-4" /> Rulebook Core Intelligence
                </div>
                <div className="flex flex-col gap-1.5 text-[10px] leading-relaxed">
                  <div>
                    &bull; <strong>Scoring mechanics:</strong> 1 point per cyber elimination and 3 points per individual player exfil.
                  </div>
                  <div>
                    &bull; <strong>Sponsorship value:</strong> Based on franchise brand prestige. Premium sponsorships pay substantial payouts.
                  </div>
                  <div>
                    &bull; <strong>Legendary Drops:</strong> 90% steal probability upon character death. Stolen weapons immediately transfer vaults.
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}

        {activeTab === "standings" && (
          <StandingsPanel 
            proTeams={proList}
            juniorTeams={juniorList}
            players={gameState.players}
            playedWeeksResults={gameState.playedWeeksResults}
            playoffResult={gameState.playoffResult}
            onInspectMatch={(match) => {
              setInspectedMatch(match);
              setActiveTab("match_ledger");
            }}
            season={gameState.season}
            split={gameState.split}
            historicalSplits={gameState.historicalSplits || []}
            lastTransferSummary={gameState.lastTransferSummary || []}
            onUpdateGameState={handleUpdateState}
          />
        )}

        {activeTab === "match_ledger" && (
          <MatchLedgerPanel 
            playedWeeksResults={gameState.playedWeeksResults}
            playoffResult={gameState.playoffResult}
            initialSelectedMatch={inspectedMatch}
            initialSelectedWeekId={inspectedWeekId}
            proTeams={gameState.proTeams}
            juniorTeams={gameState.juniorTeams}
            players={gameState.players}
            onCloseInspect={() => {
              setInspectedMatch(null);
              setInspectedWeekId(null);
              setActiveTab("standings");
            }}
          />
        )}

        {activeTab === "scouting" && (
          <PlayerManifest 
            players={gameState.players}
            proTeams={proList}
            juniorTeams={juniorList}
            onExecuteCallUp={handleExecuteCallUp}
          />
        )}

        {activeTab === "history" && (
          <HistoryPanel 
            historicalSplits={gameState.historicalSplits || []}
            proTeams={proList}
            juniorTeams={juniorList}
            players={gameState.players}
            season={gameState.season}
            lastTransferSummary={gameState.lastTransferSummary || []}
            onInspectWeek={(weekId) => {
              setInspectedWeekId(weekId);
              setInspectedMatch(null);
              setActiveTab("match_ledger");
            }}
          />
        )}

        {activeTab === "logs" && (
          <LogsPanel 
            logs={gameState.logs} 
            onResetSim={handleResetSim} 
            onResetSeasonProgress={handleResetSeasonProgress} 
          />
        )}

        {activeTab === "analysis" && (
          <TacticalAnalysisPanel 
            proTeams={proList}
            juniorTeams={juniorList}
            players={gameState.players}
            playedWeeksResults={gameState.playedWeeksResults} 
            playoffResult={gameState.playoffResult}
            onInspectMatch={(match) => {
              setInspectedMatch(match);
              setActiveTab("match_ledger");
            }}
          />
        )}

        {activeTab === "transfer_market" && (
          <TransferMarketPanel 
            gameState={gameState}
            onUpdateState={handleUpdateState}
          />
        )}

        {activeTab === "playoffs" && gameState && (
          <PlayoffsHub 
            playoffResult={gameState.playoffResult}
            proTeams={gameState.proTeams}
            juniorTeams={gameState.juniorTeams}
            players={gameState.players}
            season={gameState.season}
            split={gameState.split}
            phase={gameState.phase}
            onClose={() => setActiveTab("dashboard")}
          />
        )}
      </main>

      {/* Footer System Credits */}
      <footer className="text-center text-[10px] opacity-50 py-4 mt-6 border-t font-semibold" style={{ borderColor: "rgba(255,255,255,0.08)" }} id="app_footer_system">
        [SYS_TERMINAL_ESTD: 2026] &bull; POWERED BY DEEPMIND ANTIGRAVITY ENGINE &bull; LOCAL PERSISTED MANIFEST: OK
      </footer>

      {/* Dynamic Cybersecurity Confirms/Alerts Overlay Portal */}
      {confirmModal && confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div 
            className="w-full max-w-md border-2 p-6 rounded-lg shadow-2xl flex flex-col gap-4 font-mono select-none animate-in fade-in zoom-in-95 duration-150"
            style={{ 
              borderColor: confirmModal.accentColor === "rose" ? "#EF4444" : "#F59E0B", 
              backgroundColor: currentTheme.container || "#111827",
              color: currentTheme.baseText || "#e2e8f0" 
            }}
          >
            <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-widest uppercase"
                 style={{ color: confirmModal.accentColor === "rose" ? "#EF4444" : "#F59E0B" }}>
              <AlertTriangle className="w-4 h-4 animate-bounce shrink-0" />
              SYSTEM OVERRIDE DECISION DESIRED
            </div>

            <div className="flex flex-col gap-1">
              <h4 className="text-sm font-black uppercase text-zinc-100 tracking-tight leading-tight">
                {confirmModal.title}
              </h4>
              <p className="text-xs text-zinc-400 font-sans leading-relaxed mt-1">
                {confirmModal.description}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 mt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 border text-[10px] font-bold uppercase tracking-wider cursor-pointer hover:bg-white/5 transition rounded"
                style={{ borderColor: "var(--text)", color: "var(--text)" }}
              >
                CANCEL
              </button>
              <button
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(null);
                }}
                className="px-4 py-2 text-[10px] font-black uppercase tracking-widest transition duration-200 cursor-pointer rounded"
                style={{ 
                  backgroundColor: confirmModal.accentColor === "rose" ? "#EF4444" : "#F59E0B", 
                  color: "#000" 
                }}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Boardroom Transaction Banner Toast */}
      {boardroomMessage && (
        <div className="fixed bottom-4 right-4 z-50 p-4 border-2 bg-slate-900 border-teal-500 rounded-lg shadow-2xl flex items-center gap-3 font-mono animate-in slide-in-from-right duration-300 max-w-sm">
          <div className="w-2 h-2 rounded-full bg-teal-400 animate-ping shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] text-teal-400 font-extrabold tracking-wider uppercase">[GRID_BOARDROOM SUCCESS]</span>
            <p className="text-xs text-zinc-200 font-medium leading-normal">{boardroomMessage}</p>
          </div>
          <button 
            onClick={() => setBoardroomMessage(null)}
            className="ml-auto text-zinc-400 hover:text-white font-extrabold text-xs cursor-pointer px-1.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Playoff Bracket Seeding Tree Modal */}
      {showPlayoffBracket && gameState && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[100] flex items-center justify-center p-4 overflow-y-auto" id="playoff_bracket_modal_overlay">
          <div className="border border-zinc-700 rounded-xl max-w-4xl w-full p-6 shadow-2xl relative" style={{ backgroundColor: "var(--container)", borderColor: "var(--text)" }} id="playoff_bracket_modal">
            
            {/* Close button */}
            <button 
              onClick={() => setShowPlayoffBracket(false)}
              className="absolute top-4 right-4 text-xs font-black uppercase tracking-widest border px-2.5 py-1 bg-black/40 text-rose-500 hover:bg-rose-500 hover:text-slate-900 border-rose-500/25 rounded cursor-pointer"
              id="close_playoff_bracket_btn"
            >
              CLOSE [ESC]
            </button>

            {/* Header */}
            <div className="border-b pb-4 mb-6" style={{ borderColor: 'var(--text)' }}>
              <span className="text-[10px] uppercase font-bold tracking-widest text-amber-500 font-mono flex items-center gap-1">
                <Award className="w-4 h-4 animate-bounce" /> METRICS BATTLE ROYAL SEEDING TREE
              </span>
              <h2 className="text-2xl font-black uppercase tracking-tight" style={{ color: 'var(--text)' }}>
                Season {gameState.season} | Split {gameState.split} Finals Bracket
              </h2>
              <p className="text-[11px] text-zinc-400 max-w-2xl font-sans mt-1">
                {gameState.split === 2 
                  ? "Split 2 Semifinals splits Seeds 1-40 into Group A and Group B. Top 10 from each advance to a 20-team Battle Royale Match Point Finals."
                  : `Split ${gameState.split} regular season top 20 seeds qualifed directly into a 20-team high leverage Battle Royale finals series.`}
              </p>
            </div>

            {/* Bracket diagram */}
            <div className="flex flex-col gap-6" id="playoff_diagram_grid">
              {gameState.split === 2 ? (() => {
                // Semi-final lists
                const sortedProTeams = (Object.values(gameState.proTeams) as TeamState[]).sort((a,b) => b.seasonalPoints - a.seasonalPoints);
                const seedsA = sortedProTeams.slice(0, 20);
                const seedsB = sortedProTeams.slice(20, 40);

                // If playoffs has been simulated, we have results:
                const isSimulated = gameState.playoffResult && gameState.playoffResult.length > 0;
                
                // Let's obtain advancement results if simulated:
                const advancedA = isSimulated ? sortedProTeams.slice(0, 10) : [];
                const advancedB = isSimulated ? sortedProTeams.slice(10, 20) : [];
                const championTeam = isSimulated && gameState.playoffResult ? (() => {
                  const lastHistory = gameState.historicalSplits ? [...gameState.historicalSplits].pop() : null;
                  if (lastHistory && lastHistory.season === gameState.season && lastHistory.split === gameState.split) {
                    return lastHistory.winnerName;
                  }
                  return "Champion";
                })() : null;

                return (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center font-mono">
                    
                    {/* Column 1: Semifinals Group A & B (4-span) */}
                    <div className="md:col-span-4 flex flex-col gap-6">
                      
                      {/* GROUP A SEMI CARD */}
                      <div className="p-3.5 border rounded-lg" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--text)' }} id="semi_group_a_bracket">
                        <div className="text-[10px] uppercase font-black text-amber-500 border-b pb-1 mb-2 flex justify-between" style={{ borderColor: 'var(--text)' }}>
                          <span>🛡️ SEMIFINALS GROUP A</span>
                          <span className="opacity-70">Seeds 1-20</span>
                        </div>
                        <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                          {seedsA.map((t, idx) => {
                            const isAdv = isSimulated && advancedA.some(a => a.id === t.id);
                            return (
                              <div key={idx} className="flex justify-between items-center text-[10px] font-mono">
                                <span className={`${isAdv ? "text-emerald-400 font-extrabold" : "text-zinc-400"} truncate max-w-xs`}>
                                  Seed #{idx+1} {t.name}
                                </span>
                                {isSimulated && (
                                  <span className={`text-[8px] font-black uppercase py-0.5 px-1 rounded ${isAdv ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-800 text-zinc-500"}`}>
                                    {isAdv ? "ADVANCED" : "ELIM"}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* GROUP B SEMI CARD */}
                      <div className="p-3.5 border rounded-lg" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--text)' }} id="semi_group_b_bracket">
                        <div className="text-[10px] uppercase font-black text-amber-500 border-b pb-1 mb-2 flex justify-between" style={{ borderColor: 'var(--text)' }}>
                          <span>🛡️ SEMIFINALS GROUP B</span>
                          <span className="opacity-70">Seeds 21-40</span>
                        </div>
                        <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                          {seedsB.map((t, idx) => {
                            const isAdv = isSimulated && advancedB.some(b => b.id === t.id);
                            return (
                              <div key={idx} className="flex justify-between items-center text-[10px] font-mono">
                                <span className={`${isAdv ? "text-emerald-400 font-extrabold" : "text-zinc-400"} truncate max-w-xs`}>
                                  Seed #{idx+21} {t.name}
                                </span>
                                {isSimulated && (
                                  <span className={`text-[8px] font-black uppercase py-0.5 px-1 rounded ${isAdv ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-800 text-zinc-500"}`}>
                                    {isAdv ? "ADVANCED" : "ELIM"}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                    </div>

                    {/* Column 2: Connective Indicators (2-span) */}
                    <div className="md:col-span-2 hidden md:flex flex-col gap-32 items-center justify-center text-zinc-650 font-bold" id="bracket_vectors">
                      <div className="flex items-center gap-1">
                        <span>======</span>
                        <span className="text-amber-500 font-black">&rarr;</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span>======</span>
                        <span className="text-amber-500 font-black">&rarr;</span>
                      </div>
                    </div>

                    {/* Column 3: The Finals Board (6-span) */}
                    <div className="md:col-span-6 flex flex-col gap-4">
                      <div className="p-4 border rounded-xl relative overflow-hidden" style={{ backgroundColor: 'var(--bg)', borderColor: 'rgb(245, 158, 11)' }} id="grand_finals_match_bracket">
                        <div className="absolute top-0 right-0 py-1 px-3 bg-amber-500 text-slate-950 text-[10px] font-black rounded-bl uppercase">
                          GRAND FINALS
                        </div>
                        
                        <div className="text-[11px] uppercase font-bold text-amber-500 border-b pb-1.5 mb-3" style={{ borderColor: 'var(--text)' }}>
                          🏆 APEX MATCH-POINT SERIE
                        </div>

                        {isSimulated ? (
                          <div className="flex flex-col gap-3">
                            <div className="p-3 bg-amber-500/10 border border-amber-500 rounded flex flex-col items-center gap-1 text-center">
                              <span className="text-xl">🏆</span>
                              <h4 className="text-xs font-black uppercase tracking-wider text-amber-500">GRAND CHAMPION CROWNED</h4>
                              <span className="text-sm font-black text-white">{championTeam || "Apex Masters"}</span>
                              <p className="text-[9px] font-sans text-amber-500/80 leading-none mt-1">Split 2 Finals Victor</p>
                            </div>

                            <div className="mt-1">
                              <strong className="text-[9px] uppercase text-zinc-400">FINALS QUALIFIERS INDEX:</strong>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[9px] font-mono mt-1">
                                {[...advancedA, ...advancedB].map((t, idx) => (
                                  <div key={idx} className="flex justify-between border-b pb-0.5 text-zinc-300" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                                    <span className="truncate max-w-[120px]">{idx+1}. {t.name}</span>
                                    <span className="text-emerald-400 font-bold">{t.seasonalPoints} Pts</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
                            <div className="text-3xl mb-2">🔒</div>
                            <span className="text-[10px] font-black uppercase tracking-wider">Awaiting Simulation Completion</span>
                            <p className="text-[9px] text-center max-w-sm mt-1 leading-normal font-sans">
                              Once you trigger 'EXECUTE SPLIT playoffs' in the control panel, final round results and the champion will lock into this portal tree.
                            </p>
                          </div>
                        )}

                      </div>
                    </div>

                  </div>
                );
              })() : (() => {
                // Split 1 and Split 3
                const sortedProTeams = (Object.values(gameState.proTeams) as TeamState[]).sort((a,b) => b.seasonalPoints - a.seasonalPoints);
                const top20 = sortedProTeams.slice(0, 20);
                const isSimulated = gameState.playoffResult && gameState.playoffResult.length > 0;
                
                const championTeam = isSimulated ? (() => {
                  const lastHistory = gameState.historicalSplits ? [...gameState.historicalSplits].pop() : null;
                  if (lastHistory && lastHistory.season === gameState.season && lastHistory.split === gameState.split) {
                    return lastHistory.winnerName;
                  }
                  return "Champion";
                })() : null;

                return (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    
                    {/* Seeds (5-span) */}
                    <div className="md:col-span-5 border p-3.5 rounded-lg" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--text)' }} id="regular_seeds_list_bracket">
                      <div className="text-[10px] uppercase font-black text-amber-500 border-b pb-1 mb-2 flex justify-between" style={{ borderColor: 'var(--text)' }}>
                        <span>🛡️ QUALIFIED ELITE SEEDS</span>
                        <span className="opacity-70">Top 20 Teams</span>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-1 font-mono">
                        {top20.map((t, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[10px]">
                            <span className="text-zinc-300 truncate max-w-xs font-mono">
                              Seed #{idx+1} {t.name}
                            </span>
                            <span className="font-mono text-emerald-400 font-semibold">{t.seasonalPoints} Pts</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Vector (1-span) */}
                    <div className="md:col-span-1 hidden md:flex items-center justify-center text-zinc-650 font-bold" id="vec_col">
                      <span className="text-amber-500 text-lg">&rarr;</span>
                    </div>

                    {/* Finals Board (6-span) */}
                    <div className="md:col-span-6">
                      <div className="p-4 border rounded-xl relative overflow-hidden" style={{ backgroundColor: 'var(--bg)', borderColor: 'rgb(245, 158, 11)' }} id="grand_finals_match_bracket">
                        <div className="absolute top-0 right-0 py-1 px-3 bg-amber-500 text-slate-950 text-[10px] font-black rounded-bl uppercase">
                          MATCH-POINT APEX
                        </div>
                        
                        <div className="text-[11px] uppercase font-bold text-amber-500 border-b pb-1.5 mb-3" style={{ borderColor: 'var(--text)' }}>
                          🏆 APEX SPLIT CHAMPIONSHIP SERIES
                        </div>

                        {isSimulated ? (
                          <div className="flex flex-col gap-4 text-center font-mono">
                            <div className="p-4 bg-amber-500/10 border border-amber-500 rounded flex flex-col items-center gap-1">
                              <span className="text-3xl">🏅</span>
                              <h4 className="text-xs font-black uppercase tracking-widest text-amber-400 font-mono">SPLIT GRAND VINCITOR</h4>
                              <span className="text-base font-black text-white">{championTeam || "Apex Masters"}</span>
                              <p className="text-[9px] font-sans text-amber-500/80 leading-none mt-1">Crowned Split {gameState.split} Finals Apex Champion</p>
                            </div>

                            <p className="text-[10px] text-zinc-400 leading-normal font-sans">
                              Completed under standard Battle Royale Match Point guidelines. Outlasted other 19 finalists on points to claim the ultimate regional trophy.
                            </p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
                            <div className="text-3xl mb-2">🔒</div>
                            <span className="text-[10px] font-black uppercase tracking-wider font-mono">FINALS SEED LOCK ACTIVE</span>
                            <p className="text-[9px] text-center max-w-sm mt-1 leading-normal font-sans">
                              Once you trigger 'EXECUTE SPLIT playoffs' in the control panel, final round results and the champion will lock into this portal tree.
                            </p>
                          </div>
                        )}

                      </div>
                    </div>

                  </div>
                );
              })()}
            </div>

          </div>
        </div>
      )}

      {/* Global Player Detail Overlay Page */}
      {selectedPlayerId && gameState && (
        <PlayerDetailModal
          playerId={selectedPlayerId}
          players={gameState.players}
          proTeams={proList}
          juniorTeams={juniorList}
          onClose={() => setSelectedPlayerId(null)}
          season={gameState.season}
          playedWeeksResults={gameState.playedWeeksResults}
          onClaimMilestone={handleClaimMilestone}
          onUpdateState={handleUpdateState}
        />
      )}

      {/* Off-season Transfer and Performance Summary Overlay */}
      {showOffSeasonSummary && gameState && (
        <OffSeasonSummaryModal
          isOpen={showOffSeasonSummary}
          transfers={offSeasonTransfers}
          currentSeason={gameState.season}
          players={gameState.players}
          proTeams={gameState.proTeams}
          juniorTeams={gameState.juniorTeams}
          onClose={() => setShowOffSeasonSummary(false)}
        />
      )}

    </div>
  );
}
