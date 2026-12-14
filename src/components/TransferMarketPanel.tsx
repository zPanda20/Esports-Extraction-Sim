import RoleIcon from './RoleIcon';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { GameState, TeamState, PlayerState, TradeProposal, TransferRecord, ClassType } from "../types";
import { 
  Users, TrendingUp, Handshake, AlertCircle, Sparkles, Shield, DollarSign, ArrowRight,
  TrendingDown, CheckCircle, XCircle, Info, RefreshCw, Cpu, Scale, AlertTriangle, UserPlus, ShoppingBag
} from "lucide-react";
import { ClickablePlayerName } from "./PlayerDetailModal";
import { calculatePlayerMarketDetails } from "../engine/simulation";

interface TransferMarketPanelProps {
  gameState: GameState;
  onUpdateState: (newState: GameState | ((prev: GameState) => GameState)) => void;
}

export default function TransferMarketPanel({ gameState, onUpdateState }: TransferMarketPanelProps) {
  // Tabs within Transfer Market
  const [subTab, setSubTab] = useState<"chemistry" | "block" | "trade_creator" | "pending" | "free_agents">("trade_creator");

  // Roster lists
  const allPro = Object.values(gameState.proTeams);
  const allJunior = Object.values(gameState.juniorTeams);
  const allTeams = [...allPro, ...allJunior];
  const allPlayers = Object.values(gameState.players);

  // Free Agent signing state
  const [selectedMyTeamId, setSelectedMyTeamId] = useState<string>(allTeams[0]?.id || "");
  const [signingPlayerId, setSigningPlayerId] = useState<string | null>(null);
  const [releasingPlayerId, setReleasingPlayerId] = useState<string>("");
  const [freeAgentSuccessMsg, setFreeAgentSuccessMsg] = useState<string | null>(null);

  // Buyout state
  const [buyoutPlayerId, setBuyoutPlayerId] = useState<string | null>(null);
  const [buyoutReleaseId, setBuyoutReleaseId] = useState<string>("");
  const [buyoutSuccessMsg, setBuyoutSuccessMsg] = useState<string | null>(null);

  // Trade Block Listings (pre-populated dynamically or custom posted)
  const [tradeBlock, setTradeBlock] = useState<{ playerId: string; reason: string; feeWanted: number }[]>([]);

  // Auto-seeding trade block listings on first view
  useEffect(() => {
    if (allPlayers.length > 0 && tradeBlock.length === 0) {
      // Find 4 distinct players from active rosters to seed the block securely
      const candidates = allPlayers
        .filter(p => p.contract && p.contract.parentTeamId && p.contract.parentTeamId !== "")
        .slice(5, 9);
        
      const seed = candidates.map((p, idx) => {
        const reasons = [
          "Salary Cap Cleanout / Seeking Prospects",
          "Veteran seeking championship roster opportunity",
          "Rebuilding franchise trading star talent for draft offsets",
          "Tactical adjustment / seeking different class options"
        ];
        return {
          playerId: p.id,
          reason: reasons[idx % reasons.length],
          feeWanted: Math.floor(Math.random() * 80000) + 140000
        };
      });
      setTradeBlock(seed);
    }
  }, [allPlayers, tradeBlock.length]);

  // Map state to actual objects
  const activeTradeBlock = tradeBlock.map(item => {
    const p = gameState.players[item.playerId];
    return p ? { player: p, reason: item.reason, fee: item.feeWanted } : null;
  }).filter((x): x is { player: PlayerState; reason: string; fee: number } => x !== null);

  // States for Trade Creator
  const [tradeType, setTradeType] = useState<"2-team" | "3-team">("2-team");
  const [teamAId, setTeamAId] = useState<string>(allTeams[0]?.id || "");
  const [teamBId, setTeamBId] = useState<string>(allTeams[1]?.id || "");
  const [teamCId, setTeamCId] = useState<string>("");

  // Sending selections
  const [teamASendsPlayerIds, setTeamASendsPlayerIds] = useState<string[]>([]);
  const [teamBSendsPlayerIds, setTeamBSendsPlayerIds] = useState<string[]>([]);
  const [teamCSendsPlayerIds, setTeamCSendsPlayerIds] = useState<string[]>([]);

  // Financial fees
  const [teamASendsCash, setTeamASendsCash] = useState<number>(0);
  const [teamBSendsCash, setTeamBSendsCash] = useState<number>(0);
  const [teamCSendsCash, setTeamCSendsCash] = useState<number>(0);

  // Multi-team routing: 
  // For 2-team:
  // - Team A sends player to Team B, Team B sends player/cash to Team A
  // For 3-team:
  // - We must specify who receives what player. Let's make a beautiful matrix!
  // Player destination maps: playerId -> teamId
  const [playerDestinations, setPlayerDestinations] = useState<{ [playerId: string]: string }>({});

  // Reset trade allocations between swaps
  useEffect(() => {
    setTeamASendsPlayerIds([]);
    setTeamBSendsPlayerIds([]);
    setTeamCSendsPlayerIds([]);
    setTeamASendsCash(0);
    setTeamBSendsCash(0);
    setTeamCSendsCash(0);
    setPlayerDestinations({});
  }, [teamAId, teamBId, teamCId, tradeType]);

  // Helper to resolve team objects
  const teamA = allTeams.find(t => t.id === teamAId);
  const teamB = allTeams.find(t => t.id === teamBId);
  const teamC = tradeType === "3-team" ? allTeams.find(t => t.id === teamCId) : undefined;

  // Players on each team
  const getTeamRosterWithBenched = (team?: TeamState) => {
    if (!team) return [];
    const active = team.roster.map(id => gameState.players[id]).filter(Boolean);
    const benched = (team.benched || []).map(id => gameState.players[id]).filter(Boolean);
    return [...active, ...benched];
  };

  const rosterA = getTeamRosterWithBenched(teamA);
  const rosterB = getTeamRosterWithBenched(teamB);
  const rosterC = getTeamRosterWithBenched(teamC);

  const expiringOrDisgracedPlayers = React.useMemo(() => {
    const list: { player: PlayerState; team: TeamState; reason: string }[] = [];
    if (teamA) {
      rosterA.forEach(p => {
        if (p.refusedExtension) {
          list.push({ player: p, team: teamA, reason: "REFUSED EXTENSION" });
        } else if (p.contract.duration <= 1) {
          list.push({ player: p, team: teamA, reason: "CONTRACT EXPIRING" });
        }
      });
    }
    if (teamB) {
      rosterB.forEach(p => {
        if (p.refusedExtension) {
          list.push({ player: p, team: teamB, reason: "REFUSED EXTENSION" });
        } else if (p.contract.duration <= 1) {
          list.push({ player: p, team: teamB, reason: "CONTRACT EXPIRING" });
        }
      });
    }
    return list;
  }, [teamA, teamB, rosterA, rosterB]);

  // Valuation calculator for AI logic
  const calculatePlayerValue = (p: PlayerState) => {
    return calculatePlayerMarketDetails(p, gameState).valuationScore;
  };

  // Auto-balance trade deal with cash
  const handleAutoBalanceWithCash = () => {
    if (tradeType !== "2-team" || !teamA || !teamB) return;
    
    // Find player values
    const outgoingA = teamASendsPlayerIds.map(id => gameState.players[id]).filter((x): x is PlayerState => !!x);
    const outgoingB = teamBSendsPlayerIds.map(id => gameState.players[id]).filter((x): x is PlayerState => !!x);
    
    let valOutgoingA = 0;
    outgoingA.forEach(p => { valOutgoingA += calculatePlayerValue(p); });
    
    let valIncomingA = 0;
    outgoingB.forEach(p => { valIncomingA += calculatePlayerValue(p); });
    
    // RequiredCashDelta = (valIncomingA - valOutgoingA) * 10000
    const rawCashDelta = Math.round((valIncomingA - valOutgoingA) * 10000);
    
    if (rawCashDelta > 0) {
      // Team A must pay Team B
      const allowedCash = Math.min(teamA.finances?.balance ?? 0, rawCashDelta);
      setTeamASendsCash(allowedCash);
      setTeamBSendsCash(0);
    } else if (rawCashDelta < 0) {
      // Team B must pay Team A
      const allowedCash = Math.min(teamB.finances?.balance ?? 0, -rawCashDelta);
      setTeamBSendsCash(allowedCash);
      setTeamASendsCash(0);
    } else {
      setTeamASendsCash(0);
      setTeamBSendsCash(0);
    }
  };

  // Auto-suggest the most optimal player swap candidate to balance values
  const handleAutoSelectSuggestPlayer = () => {
    if (tradeType !== "2-team" || !teamA || !teamB) return;

    // Find current values
    const outgoingA = teamASendsPlayerIds.map(id => gameState.players[id]).filter((x): x is PlayerState => !!x);
    const outgoingB = teamBSendsPlayerIds.map(id => gameState.players[id]).filter((x): x is PlayerState => !!x);
    
    let valOutgoingA = 0;
    outgoingA.forEach(p => { valOutgoingA += calculatePlayerValue(p); });
    
    let valIncomingA = 0;
    outgoingB.forEach(p => { valIncomingA += calculatePlayerValue(p); });

    const diff = valIncomingA - valOutgoingA; // positive means Team A gets more value, needs to send player
    
    if (diff > 0.5) {
      // Team A needs to send more player value
      const candidates = rosterA.filter(p => !teamASendsPlayerIds.includes(p.id));
      if (candidates.length === 0) return;
      
      // Select the candidate whose value is closest to diff
      const best = candidates.reduce((prevBest, p) => {
        const prevDiff = Math.abs(calculatePlayerValue(prevBest) - diff);
        const currDiff = Math.abs(calculatePlayerValue(p) - diff);
        return currDiff < prevDiff ? p : prevBest;
      });
      
      setTeamASendsPlayerIds(prev => [...prev, best.id]);
    } else if (diff < -0.5) {
      // Team B needs to send more player value (meaning Team A gets more player value)
      const candidates = rosterB.filter(p => !teamBSendsPlayerIds.includes(p.id));
      if (candidates.length === 0) return;
      
      const best = candidates.reduce((prevBest, p) => {
        const prevDiff = Math.abs(calculatePlayerValue(prevBest) - Math.abs(diff));
        const currDiff = Math.abs(calculatePlayerValue(p) - Math.abs(diff));
        return currDiff < prevDiff ? p : prevBest;
      });
      
      setTeamBSendsPlayerIds(prev => [...prev, best.id]);
    }
  };

  // AI evaluation calculations
  const evaluateTrade = () => {
    // Collect involved assets
    const proposerAssets: any[] = [];
    const recipientAssets: any[] = [];

    // Net value changes per team
    let netValueA = 0;
    let netValueB = 0;
    let netValueC = 0;

    // Accounts for players sent and players received
    const allOutgoingIds = [...teamASendsPlayerIds, ...teamBSendsPlayerIds, ...teamCSendsPlayerIds];
    const outgoingPlayers = allOutgoingIds.map(id => gameState.players[id]).filter((p): p is PlayerState => p !== undefined);

    let valIncomingToA = 0;
    let valOutgoingFromA = 0;
    let valIncomingToB = 0;
    let valOutgoingFromB = 0;
    let valIncomingToC = 0;
    let valOutgoingFromC = 0;

    outgoingPlayers.forEach(p => {
      const val = calculatePlayerValue(p);
      const originalTeamId = p.contract.parentTeamId;
      
      // Determine destination
      let destTeamId = "";
      if (tradeType === "2-team") {
        destTeamId = originalTeamId === teamAId ? teamBId : teamAId;
      } else {
        destTeamId = playerDestinations[p.id] || "";
      }

      // Outgoing value attribution
      if (originalTeamId === teamAId) {
        valOutgoingFromA += val;
      } else if (originalTeamId === teamBId) {
        valOutgoingFromB += val;
      } else if (originalTeamId === teamCId) {
        valOutgoingFromC += val;
      }

      // Incoming value attribution
      if (destTeamId === teamAId) {
        valIncomingToA += val;
      } else if (destTeamId === teamBId) {
        valIncomingToB += val;
      } else if (destTeamId === teamCId) {
        valIncomingToC += val;
      }
    });

    // Cash transfers
    // Team A spends
    const cashA = -teamASendsCash + teamBSendsCash * (tradeType === "2-team" ? 1 : (playerDestinations["cash_B"] === teamAId ? 1 : 0)) + teamCSendsCash * (playerDestinations["cash_C"] === teamAId ? 1 : 0);
    // Let's simplify cash weight in asset value calculation (every $100k of fee = 10 asset points)
    const cashAValue = (teamBSendsCash - teamASendsCash + (tradeType === "3-team" ? teamCSendsCash : 0)) / 12000;

    netValueA = (valIncomingToA + (teamBSendsCash - teamASendsCash + (teamC ? teamCSendsCash : 0)) / 10000) - valOutgoingFromA;
    netValueB = (valIncomingToB + (teamASendsCash - teamBSendsCash) / 10000) - valOutgoingFromB;
    netValueC = teamC ? (valIncomingToC + (0) / 10000) - valOutgoingFromC : 0;

    // Fairness balance
    let score = 100;
    let isFair = true;
    let verdict = "The trade is highly balanced and supports both franchises' needs.";

    const totalAssetsInvolved = valOutgoingFromA + valOutgoingFromB + (teamC ? valOutgoingFromC : 0);

    if (totalAssetsInvolved > 0) {
      if (tradeType === "2-team") {
        const diff = Math.abs(netValueA - netValueB);
        // Deduct points based on imbalance
        score = Math.max(0, 100 - Math.round(diff * 3.5));
        isFair = score >= 60;

        if (score >= 85) {
          verdict = `🏆 SYSTEM VERDICT: HIGHLY SYMMETRIC. Both ${teamA?.name || "Team A"} and ${teamB?.name || "Team B"} exchange very similar absolute asset values. Clear win-win alignment.`;
        } else if (score >= 60) {
          if (netValueA > netValueB) {
            verdict = `⚖️ SYSTEM VERDICT: ACCEPTABLE ASYMMETRY. ${teamA?.name || "Team A"} marginal luxury net gain (+${Math.abs(netValueA - netValueB).toFixed(1)} asset level). ${teamB?.name || "Team B"} offsets the imbalance via salary relief or strategic roster adjustments.`;
          } else {
            verdict = `⚖️ SYSTEM VERDICT: ACCEPTABLE ASYMMETRY. ${teamB?.name || "Team B"} secures a slight value premium (+${Math.abs(netValueA - netValueB).toFixed(1)} asset level). However, the deal satisfies roster composition constraints.`;
          }
        } else {
          isFair = false;
          if (netValueA > netValueB) {
            verdict = `⚠️ SYSTEM RISK: TRADE REJECTED FOR HIGH IMBALANCE. ${teamA?.name || "Team A"} is severely exploiting ${teamB?.name || "Team B"}. Refactoring proposal by adding financial fees ($) or high potential prospects to Team B is highly recommended.`;
          } else {
            verdict = `⚠️ SYSTEM RISK: TRADE REJECTED FOR HIGH IMBALANCE. ${teamB?.name || "Team B"} is acquiring far superior talent profiles compared to ${teamA?.name || "Team A"}'s outgoing values. Negotiate further or add balancing assets.`;
          }
        }
      } else {
        // 3-team multi-negotiation
        const diffAB = Math.abs(netValueA - netValueB);
        const diffBC = Math.abs(netValueB - netValueC);
        const avgDiff = (diffAB + diffBC) / 2;
        score = Math.max(0, 100 - Math.round(avgDiff * 4));
        isFair = score >= 50;

        if (score >= 75) {
          verdict = `🌐 NEURAL COHESION SUCCESS! Exceptional multi-team alignment. ${teamA?.name}, ${teamB?.name}, and ${teamC?.name} perfectly reconcile contract salaries and tactical talent offsets.`;
        } else if (score >= 50) {
          verdict = `⚖️ ACCEPTABLE MULTI-TEAM SQUEEZE: Neutral alignment with localized tactical trades. System evaluates contract configurations as plausible under off-season general manager discretion.`;
        } else {
          isFair = false;
          verdict = `🚨 HEURISTIC ALARM: Multi-team deal fails safety audit! One or more franchises are suffering critical value bleed exceeding 35% of their starting combat index. Recompute trade structures.`;
        }
      }
    } else {
      score = 0;
      isFair = false;
      verdict = "Draft trade components to invoke the Neural AI Deal Auditor.";
    }

    const checkWarnings: string[] = [];
    if (teamA) {
      const activeSizeAfter = rosterA.filter(p => !teamASendsPlayerIds.includes(p.id)).length + 
        (tradeType === "2-team" ? teamBSendsPlayerIds.length : Object.keys(playerDestinations).filter(k => playerDestinations[k] === teamAId).length);
      
      if (activeSizeAfter < 3) {
        checkWarnings.push(`⚠️ Roster Deficit: ${teamA.name} is left with ${activeSizeAfter} active members (requires min 3).`);
      }
      
      const hasBandageBefore = rosterA.some(p => p.activeClass === ClassType.BANDAGE || String(p.activeClass).toLowerCase() === "bandage");
      const remainingA = rosterA.filter(p => !teamASendsPlayerIds.includes(p.id));
      const incomingA = tradeType === "2-team" ? rosterB.filter(p => teamBSendsPlayerIds.includes(p.id)) : [];
      const hasBandageAfter = remainingA.some(p => p.activeClass === ClassType.BANDAGE || String(p.activeClass).toLowerCase() === "bandage") || 
        incomingA.some(p => p.activeClass === ClassType.BANDAGE || String(p.activeClass).toLowerCase() === "bandage");
      if (hasBandageBefore && !hasBandageAfter) {
        checkWarnings.push(`💡 Tactical Advisory: ${teamA.name} is trading their only BDG (Bandage) healing support.`);
      }

      const hasSentinelBefore = rosterA.some(p => p.activeClass === ClassType.SENTINEL || String(p.activeClass).toLowerCase() === "sentinel");
      const hasSentinelAfter = remainingA.some(p => p.activeClass === ClassType.SENTINEL || String(p.activeClass).toLowerCase() === "sentinel") || 
        incomingA.some(p => p.activeClass === ClassType.SENTINEL || String(p.activeClass).toLowerCase() === "sentinel");
      if (hasSentinelBefore && !hasSentinelAfter) {
        checkWarnings.push(`💡 Tactical Advisory: ${teamA.name} is trading their only STL (Sentinel) base defender.`);
      }
    }

    if (teamB) {
      const activeSizeAfter = rosterB.filter(p => !teamBSendsPlayerIds.includes(p.id)).length + 
        (tradeType === "2-team" ? teamASendsPlayerIds.length : Object.keys(playerDestinations).filter(k => playerDestinations[k] === teamBId).length);
      
      if (activeSizeAfter < 3) {
        checkWarnings.push(`⚠️ Roster Deficit: ${teamB.name} is left with ${activeSizeAfter} active members (requires min 3).`);
      }
      
      const hasBandageBefore = rosterB.some(p => p.activeClass === ClassType.BANDAGE || String(p.activeClass).toLowerCase() === "bandage");
      const remainingB = rosterB.filter(p => !teamBSendsPlayerIds.includes(p.id));
      const incomingB = tradeType === "2-team" ? rosterA.filter(p => teamASendsPlayerIds.includes(p.id)) : [];
      const hasBandageAfter = remainingB.some(p => p.activeClass === ClassType.BANDAGE || String(p.activeClass).toLowerCase() === "bandage") || 
        incomingB.some(p => p.activeClass === ClassType.BANDAGE || String(p.activeClass).toLowerCase() === "bandage");
      if (hasBandageBefore && !hasBandageAfter) {
        checkWarnings.push(`💡 Tactical Advisory: ${teamB.name} is trading their only BDG (Bandage) healing support.`);
      }

      const hasSentinelBefore = rosterB.some(p => p.activeClass === ClassType.SENTINEL || String(p.activeClass).toLowerCase() === "sentinel");
      const hasSentinelAfter = remainingB.some(p => p.activeClass === ClassType.SENTINEL || String(p.activeClass).toLowerCase() === "sentinel") || 
        incomingB.some(p => p.activeClass === ClassType.SENTINEL || String(p.activeClass).toLowerCase() === "sentinel");
      if (hasSentinelBefore && !hasSentinelAfter) {
        checkWarnings.push(`💡 Tactical Advisory: ${teamB.name} is trading their only STL (Sentinel) base defender.`);
      }
    }

    return {
      score,
      isFair,
      aiVerdict: verdict,
      proposerValue: parseFloat(netValueA.toFixed(1)),
      recipientValue: parseFloat(netValueB.toFixed(1)),
      thirdValue: parseFloat(netValueC.toFixed(1)),
      warnings: checkWarnings
    };
  };

  const tradeReport = evaluateTrade();

  // Handle Trade Submission
  const handleProposeTrade = () => {
    if (!teamA || !teamB) return;
    if (teamASendsPlayerIds.length === 0 && teamBSendsPlayerIds.length === 0) {
      alert("Please select at least one player to execute a trade.");
      return;
    }

    const newProposal: TradeProposal = {
      id: `trade_${Date.now()}`,
      proposerTeamId: teamAId,
      recipientTeamId: teamBId,
      proposerPlayerIds: [...teamASendsPlayerIds],
      recipientPlayerIds: [...teamBSendsPlayerIds],
      status: "pending",
      evaluation: {
        isFair: tradeReport.isFair,
        score: tradeReport.score,
        aiVerdict: tradeReport.aiVerdict,
        proposerValue: tradeReport.proposerValue,
        recipientValue: tradeReport.recipientValue
      }
    };

    onUpdateState(prev => {
      const trades = prev.pendingTrades ? [...prev.pendingTrades] : [];
      const updatedTrades = [newProposal, ...trades];
      
      const logs = [...prev.logs];
      logs.push(`[TRANSFER_MARKET] Proposed ${tradeType} contract negotiation between ${teamA.name} and ${teamB.name}. AI evaluated balance score: ${tradeReport.score}/100.`);
      
      return {
        ...prev,
        pendingTrades: updatedTrades,
        logs
      };
    });

    setSubTab("pending");
  };

  // Immediate trade execution (during Off-season or with Admin Bypass override)
  const executeTradeAction = (prop: TradeProposal) => {
    const tA = gameState.proTeams[prop.proposerTeamId] || gameState.juniorTeams[prop.proposerTeamId];
    const tB = gameState.proTeams[prop.recipientTeamId] || gameState.juniorTeams[prop.recipientTeamId];
    if (!tA || !tB) return;

    onUpdateState(prev => {
      // Create fresh deep copies of teams
      const nextProTeams = { ...prev.proTeams };
      const nextJuniorTeams = { ...prev.juniorTeams };
      const nextPlayers = { ...prev.players };
      const nextLogs = [...prev.logs];

      const lookupTeam = (id: string): TeamState | undefined => {
        return nextProTeams[id] || nextJuniorTeams[id];
      };

      const pTeamA = lookupTeam(prop.proposerTeamId);
      const pTeamB = lookupTeam(prop.recipientTeamId);

      if (pTeamA && pTeamB) {
        // Swap player parentTeamId contracts
        prop.proposerPlayerIds.forEach(pId => {
          const p = nextPlayers[pId];
          if (p) {
            p.contract.parentTeamId = prop.recipientTeamId;
          }
        });

        prop.recipientPlayerIds.forEach(pId => {
          const p = nextPlayers[pId];
          if (p) {
            p.contract.parentTeamId = prop.proposerTeamId;
          }
        });

        // 1. Remove proposer's outgoing players, add recipient's incoming players
        pTeamA.roster = pTeamA.roster.filter(id => !prop.proposerPlayerIds.includes(id));
        pTeamB.roster = pTeamB.roster.filter(id => !prop.recipientPlayerIds.includes(id));

        // Let's add them to active rosters. Roster size limit is 3. Benched is where they can flow if roster overflows
        prop.recipientPlayerIds.forEach(id => {
          if (pTeamA.roster.length < 3) {
            pTeamA.roster.push(id);
          } else {
            pTeamA.benched = pTeamA.benched || [];
            pTeamA.benched.push(id);
          }
        });

        prop.proposerPlayerIds.forEach(id => {
          if (pTeamB.roster.length < 3) {
            pTeamB.roster.push(id);
          } else {
            pTeamB.benched = pTeamB.benched || [];
            pTeamB.benched.push(id);
          }
        });

        // Penalize Team Chemistry due to active restructuring
        pTeamA.teamChemistry = Math.max(40, (pTeamA.teamChemistry ?? 65) - 20);
        pTeamB.teamChemistry = Math.max(40, (pTeamB.teamChemistry ?? 65) - 20);

        nextLogs.push(`[TRANSFER] Contract swap finalized: ${pTeamA.name} and ${pTeamB.name} complete roster trade! Team chemistry recalibrating to fit fresh profiles.`);

        // Record a historic transfer summary
        const newTransRecords: TransferRecord[] = [];
        prop.proposerPlayerIds.forEach(pId => {
          newTransRecords.push({
            playerName: nextPlayers[pId]?.name || "Unknown",
            fromTeamName: pTeamA.name,
            toTeamName: pTeamB.name,
            type: "traded",
            fee: 0,
            details: "Standard tactical draft trade"
          });
        });
        prop.recipientPlayerIds.forEach(pId => {
          newTransRecords.push({
            playerName: nextPlayers[pId]?.name || "Unknown",
            fromTeamName: pTeamB.name,
            toTeamName: pTeamA.name,
            type: "traded",
            fee: 0,
            details: "Standard tactical draft trade"
          });
        });

        prev.lastTransferSummary = [...(prev.lastTransferSummary || []), ...newTransRecords];
      }

      // Mark trade as completed
      const updatedTrades = (prev.pendingTrades || []).map(t => 
        t.id === prop.id ? { ...t, status: "completed" as const } : t
      );

      return {
        ...prev,
        proTeams: nextProTeams,
        juniorTeams: nextJuniorTeams,
        players: nextPlayers,
        pendingTrades: updatedTrades,
        logs: nextLogs
      };
    });
  };

  const handlePostToBlock = (playerId: string, fee: number) => {
    const pl = gameState.players[playerId];
    if (!pl) return;
    setTradeBlock(prev => [
      ...prev,
      { playerId, reason: "Tactical replacement restructuring", feeWanted: fee }
    ]);
    alert(`${pl.name} was successfully listed on the Active Trade block.`);
  };

  return (
    <div className="flex flex-col gap-6" id="transfer_market_core_panel">
      {/* HEADER HUD BAR */}
      <div className="p-4 border rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-black/35 backdrop-blur-md" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
            <Handshake className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-widest text-zinc-100 font-mono">
              🤝 TRANSFER MARKET & ROSTER COHESION COMMAND
            </h2>
            <p className="text-[10px] text-zinc-400 mt-0.5 max-w-xl">
              Simulate high-stakes franchise acquisitions, swap player profiles, check tactical roster synergy, and leverage the AI Deal Auditor to execute balanced trades.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-wider">
          <span className="text-zinc-500">CURRENT STATUS:</span>
          {gameState.phase === "off_season" ? (
            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded font-bold animate-pulse">
              🔓 OFF-SEASON OPEN (Trades Process Instantly)
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-amber-500/15 text-amber-500 border border-amber-500/20 rounded font-bold">
              🔒 SEASON ACTIVE (Trades queue for off-season)
            </span>
          )}
        </div>
      </div>

      {/* INNER TABS */}
      <div className="flex bg-black/10 p-1 border rounded-lg gap-1 max-w-2xl self-start" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <button 
          onClick={() => setSubTab("trade_creator")}
          className={`flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold uppercase rounded font-mono transition-all ${subTab === "trade_creator" ? "bg-teal-500/10 text-teal-400 border border-teal-500/20" : "text-zinc-400 hover:text-white"}`}
        >
          <Cpu className="w-3.5 h-3.5" /> Direct Negotiator
        </button>
        <button 
          onClick={() => setSubTab("chemistry")}
          className={`flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold uppercase rounded font-mono transition-all ${subTab === "chemistry" ? "bg-teal-500/10 text-teal-400 border border-teal-500/20" : "text-zinc-400 hover:text-white"}`}
        >
          <Users className="w-3.5 h-3.5" /> Team Chemistry Index
        </button>
        <button 
          onClick={() => setSubTab("block")}
          className={`flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold uppercase rounded font-mono transition-all ${subTab === "block" ? "bg-teal-500/10 text-teal-400 border border-teal-500/20" : "text-zinc-400 hover:text-white"}`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Trade Block Listings
        </button>
        <button 
          onClick={() => setSubTab("free_agents")}
          className={`flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold uppercase rounded font-mono transition-all ${subTab === "free_agents" ? "bg-teal-500/10 text-teal-400 border border-teal-500/20" : "text-zinc-400 hover:text-white"}`}
        >
          <UserPlus className="w-3.5 h-3.5" /> Free Agents & Buyouts
        </button>
        <button 
          onClick={() => setSubTab("pending")}
          className={`flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold uppercase rounded font-mono transition-all ${subTab === "pending" ? "bg-teal-500/10 text-teal-400 border border-teal-500/20" : "text-zinc-400 hover:text-white"}`}
        >
          <CheckCircle className="w-3.5 h-3.5" /> Drafted Tracked Deals ({gameState.pendingTrades?.length || 0})
        </button>
      </div>

      {/* CORE INTERACTIVITY SECTION */}
      {subTab === "chemistry" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="team_chemistry_bento_index">
          <div className="col-span-1 md:col-span-2 lg:col-span-3 p-4 border rounded-xl bg-orange-500/5 border-orange-500/10 text-[10px] font-mono leading-relaxed text-zinc-300">
            💡 <strong className="text-orange-400 uppercase">CHEMISTRY MECHANICS:</strong> Maintaining a completely unchanged active roster across consecutive split playoffs grants a <strong className="text-emerald-400">+15% Team Chemistry bonus</strong>. Higher chemistry boosts combat accuracy (Aim attribute weights) and defensive coordination in tactical combat, while also significantly boosting helicopter extraction exfil survival rates. Restructuring, bench swaps, or trading players incurs a <strong className="text-rose-400">-25% synergy recalibration penalty</strong>.
          </div>

          {allTeams.map(team => {
            const chem = team.teamChemistry ?? 65;
            let ratingColor = "text-rose-400";
            let barBg = "bg-rose-500";
            if (chem >= 85) {
              ratingColor = "text-emerald-400";
              barBg = "bg-emerald-500";
            } else if (chem >= 65) {
              ratingColor = "text-yellow-500";
              barBg = "bg-yellow-500";
            }
            return (
              <div 
                key={team.id} 
                className="p-4 border rounded-xl bg-black/20 flex flex-col gap-3 relative overflow-hidden group hover:border-zinc-700 transition"
                style={{ borderColor: "rgba(255,255,255,0.06)" }}
              >
                <div className="flex justify-between items-start border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
                  <div>
                    <h4 className="text-[11px] font-black uppercase text-zinc-200">{team.name}</h4>
                    <span className="text-[8px] tracking-widest text-zinc-500 font-mono">{team.circuit.toUpperCase()} LEAGUE</span>
                  </div>
                  <span className={`text-xs font-black font-mono ${ratingColor}`}>{chem}%</span>
                </div>

                {/* Meter bar */}
                <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                  <div className={`h-full transition-all duration-500 ${barBg}`} style={{ width: `${chem}%` }} />
                </div>

                {/* Roster display */}
                <div className="flex flex-col gap-1">
                  <span className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider">Active Roster:</span>
                  <div className="flex flex-wrap gap-1">
                    {team.roster.slice(0, 3).map(pId => {
                      const p = gameState.players[pId];
                      return p ? (
                        <span key={pId} className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 text-[9px] text-zinc-300 rounded hover:text-white transition">
                          <ClickablePlayerName playerId={pId} playerName={p.name}/> (age {p.age})
                        </span>
                      ) : null;
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === "block" && (
        <div className="flex flex-col gap-4">
          <div className="p-4 border rounded-xl bg-teal-500/5 border-teal-500/10 text-[10px] font-mono leading-relaxed text-zinc-300">
            📊 <strong className="text-teal-400 uppercase">ACTIVE TRADE REGISTRY:</strong> Pre-populated lists of players identified by rival system GMs as optional candidates for swap proposals, alongside requested financial contract buyouts. Let's make an active bid!
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeTradeBlock.map((item, idx) => {
              const val = calculatePlayerValue(item.player);
              return (
                <div key={idx} className="p-4 border rounded-xl bg-black/20 flex gap-4 hover:border-zinc-700 transition" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                      <div>
                        <h4 className="text-xs font-black text-zinc-100 uppercase">
                          <ClickablePlayerName playerId={item.player.id} playerName={item.player.name}/>
                        </h4>
                        <span className="text-[8px] text-zinc-500 font-mono uppercase tracking-widest">Age: {item.player.age} • POT: {item.player.potential}</span>
                      </div>
                      <span className="text-[10px] font-bold text-amber-400 font-mono">${item.fee.toLocaleString()} BUYOUT</span>
                    </div>

                    <div className="grid grid-cols-4 gap-1 font-mono text-[8px] text-zinc-400 text-center uppercase">
                      <div className="bg-zinc-900/50 p-1 rounded"><span className="block text-[10px] font-bold text-zinc-200">{item.player.aim}</span>AIM</div>
                      <div className="bg-zinc-900/50 p-1 rounded"><span className="block text-[10px] font-bold text-zinc-200">{item.player.movement}</span>MVT</div>
                      <div className="bg-zinc-900/50 p-1 rounded"><span className="block text-[10px] font-bold text-zinc-200">{item.player.decision_making}</span>DEC</div>
                      <div className="bg-zinc-900/50 p-1 rounded"><span className="block text-[10px] font-bold text-zinc-200">{item.player.teamwork}</span>TM</div>
                    </div>

                    <p className="text-[9px] text-zinc-400 leading-normal italic font-sans">
                      💬 "{item.reason}"
                    </p>

                    <div className="flex items-center justify-between mt-1 text-[9px] font-mono">
                      <span className="text-zinc-500 font-bold uppercase">System Asset Valuation: <span className="text-teal-400">{val} pts</span></span>
                      <button 
                        onClick={() => {
                          setSubTab("trade_creator");
                          setTeamAId(item.player.contract.parentTeamId);
                          setTeamBSendsPlayerIds([item.player.id]);
                        }} 
                        className="px-2 py-1 bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 border border-teal-500/20 rounded font-bold uppercase transition"
                      >
                        Brings to drafts block
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === "trade_creator" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="trade_creator_negotiator">
          {/* TEAM SELECTION BAR */}
          <div className="lg:col-span-12 p-4 border rounded-xl bg-black/15 flex flex-col md:flex-row gap-4 items-center justify-between font-mono" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <div className="flex flex-wrap items-center gap-3 w-full">
              {/* Type toggle */}
              <div className="flex border rounded overflow-hidden" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                <button 
                  onClick={() => setTradeType("2-team")}
                  className={`px-3 py-1 text-[9px] font-bold uppercase ${tradeType === "2-team" ? "bg-teal-500/20 text-teal-400" : "bg-transparent text-zinc-400"}`}
                >
                  2-Team Deal
                </button>
                <button 
                  onClick={() => setTradeType("3-team")}
                  className={`px-3 py-1 text-[9px] font-bold uppercase ${tradeType === "3-team" ? "bg-teal-500/20 text-teal-400" : "bg-transparent text-zinc-300"}`}
                >
                  3-Team Deal (Multi-franchise)
                </button>
              </div>

              {/* Proposing Team (A) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-zinc-500 font-bold uppercase">PROPOSER:</span>
                <select 
                  value={teamAId} 
                  onChange={(e) => setTeamAId(e.target.value)}
                  className="bg-zinc-950 text-zinc-100 text-[10px] border border-zinc-800 p-1.5 rounded uppercase max-w-[150px] outline-none"
                >
                  {allTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>

              <ArrowRight className="w-4 h-4 text-zinc-500 hidden md:block" />

              {/* Recipient Team (B) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-zinc-500 font-bold uppercase">PARTNER 1:</span>
                <select 
                  value={teamBId} 
                  onChange={(e) => setTeamBId(e.target.value)}
                  className="bg-zinc-950 text-zinc-100 text-[10px] border border-zinc-800 p-1.5 rounded uppercase max-w-[150px] outline-none"
                >
                  {allTeams.filter(t => t.id !== teamAId).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>

              {/* Recipient Team (C) if 3-team */}
              {tradeType === "3-team" && (
                <>
                  <ArrowRight className="w-4 h-4 text-zinc-500" />
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] text-zinc-500 font-bold uppercase font-sans">PARTNER 2:</span>
                    <select 
                      value={teamCId} 
                      onChange={(e) => setTeamCId(e.target.value)}
                      className="bg-zinc-950 text-zinc-100 text-[10px] border border-zinc-800 p-1.5 rounded uppercase max-w-[150px] outline-none"
                    >
                      <option value="">Select Third Franchise</option>
                      {allTeams.filter(t => t.id !== teamAId && t.id !== teamBId).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* CONTEXT-AWARE CONTRACT CRITICALITIES */}
          {expiringOrDisgracedPlayers.length > 0 && (
            <div className="lg:col-span-12 p-4 border border-amber-500/20 bg-amber-500/5 rounded-xl flex flex-col gap-3 font-mono">
              <div className="flex justify-between items-center border-b border-rose-500/10 pb-2">
                <span className="text-[10px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                  <AlertTriangle className="w-4 h-4 text-rose-500 animate-pulse" /> FRANCHISE CONTRACT ARREARS & RUN-DOWN WARNINGS
                </span>
                <span className="text-[9px] bg-rose-500/10 text-rose-400 px-1.5 py-0.5 rounded font-black font-mono">
                  {expiringOrDisgracedPlayers.length} ATHLETES AT RISK
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 leading-normal">
                Disgruntled and expiring run-down contracts degrade chemistry coefficients. GMs must trade these assets before seasonal roster freeze deadlines to capture optimal market valuation value.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {expiringOrDisgracedPlayers.map(({ player, team, reason }) => {
                  const isAlreadySelected = team.id === teamAId 
                    ? teamASendsPlayerIds.includes(player.id)
                    : teamBSendsPlayerIds.includes(player.id);
                  return (
                    <div key={player.id} className="p-3 bg-zinc-950/65 border border-zinc-800/80 hover:border-zinc-700 rounded-lg flex flex-col gap-2 justify-between">
                      <div>
                        <div className="flex justify-between items-baseline gap-2">
                          <span className="text-[10px] font-black text-zinc-100 uppercase">{player.name}</span>
                          <span className="text-[8px] font-bold text-rose-400 bg-rose-500/10 px-1 py-0.2 rounded font-mono uppercase">{reason}</span>
                        </div>
                        <span className="text-[8px] text-zinc-400 block mt-0.5 uppercase">
                          TEAM: {team.name} • Class: <RoleIcon role={player.activeClass} size={18}/> {player.activeClass}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-dashed border-zinc-900 pt-1.5">
                        <span className="text-[9px] text-zinc-500">Contract: <strong className="text-zinc-300">{player.contract.duration} seasons left</strong></span>
                        <button
                          onClick={() => {
                            if (team.id === teamAId) {
                              if (!teamASendsPlayerIds.includes(player.id)) {
                                setTeamASendsPlayerIds(prev => [...prev, player.id]);
                              }
                            } else if (team.id === teamBId) {
                              if (!teamBSendsPlayerIds.includes(player.id)) {
                                setTeamBSendsPlayerIds(prev => [...prev, player.id]);
                              }
                            }
                          }}
                          disabled={isAlreadySelected}
                          className={`px-2 py-0.5 text-[8.5px] font-bold uppercase rounded border transition-all ${isAlreadySelected ? "bg-zinc-900 text-zinc-500 border-transparent cursor-not-allowed" : "bg-rose-500/10 hover:bg-rose-400 text-rose-400 hover:text-black border-rose-500/20 hover:border-transparent text-[8px] font-mono cursor-pointer"}`}
                        >
                          {isAlreadySelected ? "Active on Desk" : "Inject to Desk"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SQUADS DETAIL PANELS (LEFT SIDE) */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {/* Proposer Team A list */}
            {teamA && (
              <div className="p-4 border rounded-xl bg-black/20 flex flex-col gap-3" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                  <h3 className="text-[11px] font-black uppercase text-zinc-200 tracking-wider flex items-center gap-2">
                    🛡️ {teamA.name} <span className="text-[8px] bg-zinc-800 px-1 py-0.5 rounded text-zinc-400">PROPOSER</span>
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-400">Bank Balance: <strong className="text-emerald-400">${teamA.finances?.balance?.toLocaleString()}</strong></span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {rosterA.map(p => {
                    const activeSends = teamASendsPlayerIds.includes(p.id);
                    const valVal = calculatePlayerValue(p);
                    return (
                      <div 
                        key={p.id} 
                        onClick={() => {
                          if (activeSends) {
                            setTeamASendsPlayerIds(prev => prev.filter(x => x !== p.id));
                          } else {
                            setTeamASendsPlayerIds(prev => [...prev, p.id]);
                          }
                        }}
                        className={`p-3 border rounded-lg flex flex-col gap-1.5 cursor-pointer transition select-none ${activeSends ? "bg-rose-500/10 border-rose-500/40 hover:border-rose-500/60" : "bg-zinc-950/40 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/10"}`}
                      >
                        <div className="flex justify-between items-start font-sans">
                          <div>
                            <span className="text-[10px] font-bold text-zinc-100 hover:underline uppercase block leading-none">{p.name}</span>
                            <span className="text-[7.5px] text-zinc-500 font-mono uppercase tracking-wide mt-0.5 inline-block">AGE {p.age} • POT {p.potential}</span>
                          </div>
                          <input type="checkbox" checked={activeSends} readOnly className="pointer-events-none mt-0.5" />
                        </div>
                        <div className="flex justify-between items-center text-[9px] font-mono border-t pt-1 border-dashed border-zinc-800/80">
                          <span className="text-zinc-550">VALUE: <span className="text-teal-400 font-bold">{valVal}</span></span>
                          <span className="text-zinc-500 text-[8px]">${p.contract.value.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Cash injection field */}
                <div className="flex items-center gap-2 mt-1 self-start font-mono text-[9px]">
                  <span className="text-zinc-400">ADD CASH TO TRADE DIAL ($):</span>
                  <input 
                    type="number" 
                    value={teamASendsCash || ""} 
                    placeholder="0"
                    onChange={(e) => setTeamASendsCash(Math.max(0, parseInt(e.target.value) || 0))} 
                    className="bg-zinc-950 border border-zinc-800 rounded p-1 text-zinc-200 outline-none w-28 text-center"
                  />
                  {teamASendsCash > 0 && <span className="text-rose-400 font-bold">Outgoing -$</span>}
                </div>
              </div>
            )}

            {/* Recipient Team B list */}
            {teamB && (
              <div className="p-4 border rounded-xl bg-black/20 flex flex-col gap-3" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                  <h3 className="text-[11px] font-black uppercase text-zinc-200 tracking-wider flex items-center gap-2">
                    🛡️ {teamB.name} <span className="text-[8px] bg-zinc-800 px-1 py-0.5 rounded text-zinc-400">PARTNER 1</span>
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-400 font-sans">Bank: <strong className="text-emerald-400">${teamB.finances?.balance?.toLocaleString()}</strong></span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {rosterB.map(p => {
                    const activeSends = teamBSendsPlayerIds.includes(p.id);
                    const valVal = calculatePlayerValue(p);
                    return (
                      <div 
                        key={p.id} 
                        onClick={() => {
                          if (activeSends) {
                            setTeamBSendsPlayerIds(prev => prev.filter(x => x !== p.id));
                          } else {
                            setTeamBSendsPlayerIds(prev => [...prev, p.id]);
                          }
                        }}
                        className={`p-3 border rounded-lg flex flex-col gap-1.5 cursor-pointer transition select-none ${activeSends ? "bg-emerald-500/10 border-emerald-500/45 hover:border-emerald-500/60" : "bg-zinc-950/40 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/10"}`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] font-bold text-zinc-100 hover:underline uppercase block leading-none">{p.name}</span>
                            <span className="text-[7.5px] text-zinc-500 font-mono uppercase tracking-wide mt-0.5 inline-block">AGE {p.age} • POT {p.potential}</span>
                          </div>
                          <input type="checkbox" checked={activeSends} readOnly className="pointer-events-none mt-0.5" />
                        </div>
                        <div className="flex justify-between items-center text-[9px] font-mono border-t pt-1 border-dashed border-zinc-800/80">
                          <span className="text-zinc-550">VALUE: <span className="text-teal-400 font-bold">{valVal}</span></span>
                          <span className="text-zinc-500 text-[8px]">${p.contract.value.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 mt-1 self-start font-mono text-[9px]">
                  <span className="text-zinc-400">ADD CASH TO TRADE DIAL ($):</span>
                  <input 
                    type="number" 
                    value={teamBSendsCash || ""} 
                    placeholder="0"
                    onChange={(e) => setTeamBSendsCash(Math.max(0, parseInt(e.target.value) || 0))} 
                    className="bg-zinc-950 border border-zinc-800 rounded p-1 text-zinc-200 outline-none w-28 text-center"
                  />
                  {teamBSendsCash > 0 && <span className="text-emerald-400 font-bold">Incoming +$</span>}
                </div>
              </div>
            )}

            {/* Recipient Team C list if 3-team */}
            {tradeType === "3-team" && teamC && (
              <div className="p-4 border rounded-xl bg-black/20 flex flex-col gap-3 animate-fadeIn" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                  <h3 className="text-[11px] font-black uppercase text-zinc-200 tracking-wider flex items-center gap-2">
                    🛡️ {teamC.name} <span className="text-[8px] bg-zinc-800 px-1 py-0.5 rounded text-zinc-400">PARTNER 2</span>
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-400">Bank: <strong className="text-emerald-400">${teamC.finances?.balance?.toLocaleString()}</strong></span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {rosterC.map(p => {
                    const activeSends = teamCSendsPlayerIds.includes(p.id);
                    const valVal = calculatePlayerValue(p);
                    return (
                      <div 
                        key={p.id} 
                        onClick={() => {
                          if (activeSends) {
                            setTeamCSendsPlayerIds(prev => prev.filter(x => x !== p.id));
                          } else {
                            setTeamCSendsPlayerIds(prev => [...prev, p.id]);
                          }
                        }}
                        className={`p-3 border rounded-lg flex flex-col gap-1.5 cursor-pointer transition select-none ${activeSends ? "bg-amber-500/10 border-amber-500/40 hover:border-amber-500/60" : "bg-zinc-950/40 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/10"}`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] font-bold text-zinc-100 hover:underline uppercase block leading-none">{p.name}</span>
                            <span className="text-[7.5px] text-zinc-500 font-mono uppercase tracking-wide mt-0.5 inline-block">AGE {p.age} • POT {p.potential}</span>
                          </div>
                          <input type="checkbox" checked={activeSends} readOnly className="pointer-events-none mt-0.5" />
                        </div>
                        <div className="flex justify-between items-center text-[9px] font-mono border-t pt-1 border-dashed border-zinc-800/80">
                          <span className="text-zinc-550 font-sans">VALUE: <span className="text-teal-400 font-bold">{valVal}</span></span>
                          <span className="text-zinc-550 text-[8px]">${p.contract.value.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* AI DEAL AUDITOR HUD (RIGHT SIDE) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="p-4 border rounded-xl bg-zinc-950 border-zinc-800 flex flex-col gap-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/5 blur-3xl pointer-events-none" />
              <div className="flex items-center gap-2 border-b pb-2.5 border-zinc-800">
                <Cpu className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-zinc-100 font-mono">
                    🤖 NEURAL DEAL AUDITOR V2
                  </h3>
                  <span className="text-[8px] tracking-widest text-teal-400 font-mono block">GEMINI STRATEGISTIC GENERAL MANAGER MODEL</span>
                </div>
              </div>

              {/* Balance bar */}
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center font-mono text-[9px] uppercase font-bold text-zinc-300">
                  <span>Balance Feasibility Score</span>
                  <span className={tradeReport.isFair ? "text-emerald-400" : "text-rose-400"}>{tradeReport.score}%</span>
                </div>

                <div className="w-full bg-zinc-900 h-2 rounded-full overflow-hidden border border-zinc-800">
                  <div 
                    className={`h-full transition-all duration-500 ${tradeReport.isFair ? "bg-emerald-500" : "bg-rose-500"}`}
                    style={{ width: `${tradeReport.score}%` }}
                  />
                </div>
              </div>

              {/* Net shifts summary */}
              <div className="flex flex-col gap-1.5 font-mono text-[9px] uppercase border-t pt-3 border-zinc-800">
                <span className="text-[8px] text-zinc-500 font-bold">Franchise Valuations Shifts:</span>
                <div className="flex justify-between items-center py-1">
                  <span className="text-zinc-400 font-bold">{teamA?.name || "Proposer"}:</span>
                  <span className={`font-black ${tradeReport.proposerValue >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {tradeReport.proposerValue >= 0 ? `+${tradeReport.proposerValue}` : tradeReport.proposerValue} Asset pts
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-t border-dashed border-zinc-900">
                  <span className="text-zinc-400 font-bold">{teamB?.name || "Partner 1"}:</span>
                  <span className={`font-black ${tradeReport.recipientValue >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {tradeReport.recipientValue >= 0 ? `+${tradeReport.recipientValue}` : tradeReport.recipientValue} Asset pts
                  </span>
                </div>
                {tradeType === "3-team" && teamC && (
                  <div className="flex justify-between items-center py-1 border-t border-dashed border-zinc-900">
                    <span className="text-zinc-400 font-bold">{teamC.name || "Partner 2"}:</span>
                    <span className={`font-black ${tradeReport.thirdValue >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {tradeReport.thirdValue >= 0 ? `+${tradeReport.thirdValue}` : tradeReport.thirdValue} Asset pts
                    </span>
                  </div>
                )}
              </div>

              {/* Dynamic generated verdict box */}
              <div className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-lg text-zinc-300 text-[10px] font-sans leading-relaxed">
                {tradeReport.aiVerdict}
              </div>

              {/* AUTOMATED AI COBALANCES */}
              {tradeType === "2-team" && (
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    onClick={handleAutoBalanceWithCash}
                    className="py-1.5 px-2 bg-emerald-500/10 hover:bg-emerald-500 hover:text-black transition text-emerald-400 rounded text-[9px] uppercase font-mono font-bold tracking-wider cursor-pointer border border-emerald-500/20 text-center"
                  >
                    ⚖️ Auto-Balance Cash
                  </button>
                  <button
                    onClick={handleAutoSelectSuggestPlayer}
                    className="py-1.5 px-2 bg-teal-500/10 hover:bg-teal-500 hover:text-black transition text-teal-400 rounded text-[9px] uppercase font-mono font-bold tracking-wider cursor-pointer border border-teal-500/20 text-center"
                  >
                    🤖 Suggest Roster Swap
                  </button>
                </div>
              )}

              {/* TACTICAL ROSTER RULES SAFETY AUDIT */}
              {tradeReport.warnings && tradeReport.warnings.length > 0 && (
                <div className="flex flex-col gap-1.5 p-2.5 bg-black/40 border border-zinc-800/80 rounded-lg">
                  <span className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider font-mono">Tactical Composition Warnings</span>
                  <div className="flex flex-col gap-2 text-[9px] font-mono leading-tight">
                    {tradeReport.warnings.map((w, idx) => (
                      <div key={idx} className="text-amber-500/90 flex items-start gap-1">
                        <span>•</span>
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex flex-col gap-2 mt-2">
                <button 
                  onClick={handleProposeTrade}
                  disabled={!tradeReport.isFair}
                  className={`w-full py-2 rounded text-[10px] uppercase font-black tracking-widest font-mono transition ${tradeReport.isFair ? "bg-teal-500 text-black hover:bg-teal-400 active:scale-95" : "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700/20"}`}
                >
                  🚀 PROCEED CONTRACT Swap
                </button>
                {!tradeReport.isFair && (
                  <span className="text-[8px] text-zinc-500 text-center font-mono leading-tight">
                    *Trade balance is currently disabled due to high value asymmetric disparity warning. Realign player assets.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === "pending" && (
        <div className="flex flex-col gap-4" id="drafted_tracked_deals_tab_content">
          <div className="p-4 border rounded-xl bg-amber-500/5 border-amber-500/10 text-[10px] font-mono leading-relaxed text-zinc-300">
            📝 <strong className="text-amber-500 uppercase">TRACKED TRANSACTION LOGS:</strong> Trade arrangements that have passed AI review. For authentic gameplay mechanics, transactions only apply in the <strong className="text-emerald-400">Off-Season phase</strong>. Admin overrides can instantly execute standard contracts below if required for sandbox flexibility.
          </div>

          {!gameState.pendingTrades || gameState.pendingTrades.length === 0 ? (
            <div className="py-12 border border-dashed rounded-xl text-center text-zinc-500 text-xs flex flex-col items-center justify-center gap-2" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
              <Handshake className="w-8 h-8 opacity-25" />
              <div>
                <span className="block font-bold uppercase tracking-wider font-mono text-[10px] text-zinc-400 mb-0.5">No Tracked Trades Drafted</span>
                Create proposals inside the local Negotiator panel.
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {gameState.pendingTrades.map((prop, idx) => {
                const tA = gameState.proTeams[prop.proposerTeamId] || gameState.juniorTeams[prop.proposerTeamId];
                const tB = gameState.proTeams[prop.recipientTeamId] || gameState.juniorTeams[prop.recipientTeamId];
                if (!tA || !tB) return null;

                const isCompleted = prop.status === "completed";

                return (
                  <div 
                    key={prop.id} 
                    className="p-4 border rounded-xl bg-black/20 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
                    style={{ borderColor: "rgba(255,255,255,0.06)" }}
                  >
                    <div className="flex-1 flex flex-col gap-2">
                      <div className="flex items-center gap-2 text-[10px] font-mono border-b pb-1.5" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                        <span className="text-zinc-400 font-bold uppercase">{tA.name}</span>
                        <ArrowRight className="w-3 h-3 text-zinc-500" />
                        <span className="text-zinc-400 font-bold uppercase">{tB.name}</span>
                        <span className="ml-[auto] bg-zinc-900 px-2 py-0.5 rounded border text-[8px] tracking-wide text-zinc-400 font-bold uppercase" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                          {prop.status.toUpperCase()}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 text-[9px] font-sans">
                        <div>
                          <span className="block font-bold text-rose-400 uppercase text-[8px] font-mono tracking-wider mb-1">Outgoing from {tA.name}:</span>
                          <div className="flex flex-col gap-1">
                            {prop.proposerPlayerIds.map(id => {
                              const p = gameState.players[id];
                              return p ? <span key={id} className="text-zinc-300">• {p.name} (POT {p.potential})</span> : null;
                            })}
                          </div>
                        </div>

                        <div>
                          <span className="block font-bold text-emerald-400 uppercase text-[8px] font-mono tracking-wider mb-1">Incoming to {tA.name}:</span>
                          <div className="flex flex-col gap-1">
                            {prop.recipientPlayerIds.map(id => {
                              const p = gameState.players[id];
                              return p ? <span key={id} className="text-zinc-300">• {p.name} (POT {p.potential})</span> : null;
                            })}
                          </div>
                        </div>
                      </div>

                      {prop.evaluation && (
                        <div className="mt-1 text-[9px] leading-relaxed text-zinc-450 italic border-t pt-1 border-dashed border-zinc-800">
                          🤖 GM Evaluation (Fairness: {prop.evaluation.score}%): "{prop.evaluation.aiVerdict}"
                        </div>
                      )}
                    </div>

                    <div className="flex flex-row md:flex-col items-center justify-end gap-2 shrink-0 border-t md:border-t-0 md:border-l pt-3 md:pt-0 md:pl-4 border-zinc-800">
                      {isCompleted ? (
                        <span className="text-emerald-400 font-black text-xs flex items-center gap-1">
                          <CheckCircle className="w-4 h-4" /> SWAP EXECUTED
                        </span>
                      ) : (
                        <>
                          <button 
                            disabled={gameState.phase !== "off_season"}
                            onClick={() => executeTradeAction(prop)}
                            className={`px-3 py-1.5 rounded text-[9px] font-mono font-bold uppercase transition ${gameState.phase === "off_season" ? "bg-emerald-500 hover:bg-emerald-400 text-black" : "bg-zinc-800 text-zinc-500 cursor-not-allowed"}`}
                          >
                            Finalize Deal
                          </button>
                          
                          <button 
                            onClick={() => executeTradeAction(prop)}
                            className="px-3 py-1.5 border border-amber-500/20 text-amber-500 hover:bg-amber-500/10 rounded text-[9px] font-mono font-bold uppercase transition"
                          >
                            Admin Override (Force Trade)
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === "free_agents" && (
        <div className="flex flex-col gap-6" id="free_agents_and_buyouts_board">
          {/* HEADER HUB INFO */}
          <div className="p-4 border rounded-xl bg-teal-500/5 border-teal-500/10 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <UserPlus className="w-8 h-8 text-teal-400" />
              <div>
                <h3 className="text-xs font-black uppercase font-mono tracking-wider text-zinc-100">
                  🌐 INTERACTIVE FRANCHISE FREE AGENCY & CONTRACT BUYOUT BOARD
                </h3>
                <p className="text-[10px] text-zinc-400 mt-1 max-w-xl">
                  Sign top available free agents or buyout contracted prospects directly from opponents. Roster capacity rules are strictly enforced: signing/buying out requires releasing or swapping a player to preserve the 3-active limit. Underperforming players and high-kills top athletes see their values dynamically adjusted.
                </p>
              </div>
            </div>

            {/* SELECTION FOR TEAM TO MANAGE */}
            <div className="flex flex-col gap-1 shrink-0 bg-black/45 p-2.5 border rounded-lg border-zinc-800 font-mono text-[10px]">
              <span className="text-zinc-500 font-bold uppercase">SELECT FRANCHISE COMMAND:</span>
              <select 
                value={selectedMyTeamId} 
                onChange={(e) => {
                  setSelectedMyTeamId(e.target.value);
                  setSigningPlayerId(null);
                  setBuyoutPlayerId(null);
                  setFreeAgentSuccessMsg(null);
                  setBuyoutSuccessMsg(null);
                }}
                className="bg-zinc-900 border border-zinc-800 text-zinc-100 px-2 py-1.5 rounded text-[11px] font-bold focus:outline-none focus:border-teal-500 transition mt-1"
              >
                {allTeams.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.circuit === "pro" ? "PRO" : "ACADEMY"}) — Balance: ${t.finances?.balance?.toLocaleString() ?? "0"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ACTIVE ROSTER SNAPSHOT OF THE SELECT TEAM */}
          {(() => {
            const team = allTeams.find(t => t.id === selectedMyTeamId);
            if (!team) return null;
            const rosterPlayers = team.roster.map(id => gameState.players[id]).filter(Boolean);

            return (
              <div className="p-4 border rounded-xl bg-black/20 border-zinc-800/60">
                <h4 className="text-[10px] font-black uppercase font-mono tracking-wider text-zinc-300 mb-3 flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-zinc-400" /> Existing Starting Roster Snapshots ({team.name})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {rosterPlayers.map(p => {
                    const statsAvg = ((p.aim + p.movement + p.decision_making + p.teamwork) / 4).toFixed(1);
                    const isMeta = (gameState.classBalance?.[p.activeClass] || 1.0) > 1.0;
                    return (
                      <div 
                        key={p.id}
                        className="p-3 border rounded-xl bg-zinc-900/35 border-zinc-800 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex justify-between items-start gap-1">
                            <span className="font-bold text-xs text-zinc-200">
                              <ClickablePlayerName playerId={p.id} playerName={p.name} />
                            </span>
                            <span className="text-[9px] font-mono font-black text-teal-400 px-1 py-0.5 bg-teal-400/10 rounded">
                              {statsAvg} OVR
                            </span>
                          </div>
                          <div className="flex gap-1.5 items-center mt-1.5 text-[9px] font-mono">
                            <span className="text-zinc-400 font-bold bg-zinc-800 px-1.5 py-0.5 rounded uppercase">
                              <RoleIcon role={p.activeClass} size={18}/> {p.activeClass}
                            </span>
                            {isMeta && (
                              <span className="text-emerald-400 font-black uppercase tracking-widest text-[8px] bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                🔥 META
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-zinc-800/40 text-[9px] font-mono text-zinc-500 flex justify-between">
                          <span>Aim: {p.aim} | Mvmt: {p.movement}</span>
                          <span>Age: {p.age}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* ACTIVE DISCOVERY OF FREE AGENTS AND BUYOUTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* COLUMN 1: FREE AGENT SIGNINGS */}
            <div className="flex flex-col gap-4 border p-4 rounded-xl bg-black/10 border-zinc-800">
              <div className="flex items-center justify-between border-b pb-2.5 border-zinc-800">
                <h4 className="text-[11px] font-black uppercase font-mono tracking-wider text-teal-400 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 animate-bounce" /> 1. Signing Free Agents ({Object.values(gameState.players).filter(p => !p.isRetired && (!p.contract.parentTeamId || p.contract.parentTeamId === "")).length} Active)
                </h4>
                <span className="text-[9px] font-mono text-zinc-500 uppercase font-bold font-black">Sign-on cost applies</span>
              </div>

              {freeAgentSuccessMsg && (
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded text-[10px] font-mono">
                  ✓ SUCCESS: {freeAgentSuccessMsg}
                </div>
              )}

              {/* STAGING INTERACTIVE PANEL */}
              {signingPlayerId ? (() => {
                const faPlayer = gameState.players[signingPlayerId];
                const team = allTeams.find(t => t.id === selectedMyTeamId);
                if (!faPlayer || !team) return null;

                const details = calculatePlayerMarketDetails(faPlayer, gameState);
                const signFee = Math.round(details.buyoutFee * 0.15); // Sign fee is 15% of market value
                const canAfford = (team.finances?.balance ?? 0) >= signFee;

                return (
                  <div className="p-4 border rounded-xl bg-zinc-900/60 border-teal-500/30 flex flex-col gap-3 font-mono text-[10px]">
                    <div className="flex justify-between items-center bg-black/40 p-2 rounded">
                      <span className="text-zinc-400 font-bold">Signing Candidate:</span>
                      <strong className="text-teal-400 text-xs">{faPlayer.name} ({details.valuationScore} PRS)</strong>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500">Sign-on Bonus Fee Required:</span>
                      <strong className="text-zinc-200">${signFee.toLocaleString()}</strong>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-zinc-500">Proposed Salary (Wages):</span>
                      <strong className="text-zinc-200">${Math.round(details.buyoutFee / 4.5).toLocaleString()}/split</strong>
                    </div>

                    <div className="mt-2 text-[9px] text-zinc-400 bg-black/20 p-2 rounded leading-relaxed border border-zinc-800">
                      ⚠️ <strong>ROSTER EXCEEDS CAP LIMIT:</strong> You must release a starter to accommodate the draft signing. Select starting member of {team.name} to release into the Free Agent pool:
                    </div>

                    <select 
                      value={releasingPlayerId} 
                      onChange={(e) => setReleasingPlayerId(e.target.value)}
                      className="bg-zinc-950 border border-zinc-800 text-zinc-100 px-2 py-1.5 rounded text-[10px] focus:outline-none mt-1"
                    >
                      <option value="">-- Choose starter to release --</option>
                      {team.roster.map(id => {
                        const p = gameState.players[id];
                        if (!p) return null;
                        return (
                          <option key={id} value={id}>
                            {p.name} ({p.activeClass} - {calculatePlayerValue(p)} PRS)
                          </option>
                        );
                      })}
                    </select>

                    <div className="flex gap-2 mt-2 pt-2 border-t border-zinc-800">
                      <button 
                        onClick={() => {
                          if (!releasingPlayerId) {
                            alert("Please choose a player to release to accommodate capacity limits.");
                            return;
                          }
                          
                          // Execute state update
                          onUpdateState(prev => {
                            const nextPlayers = { ...prev.players };
                            const nextProTeams = { ...prev.proTeams };
                            const nextJuniorTeams = { ...prev.juniorTeams };
                            const nextLogs = [...prev.logs];

                            const nextTeam = nextProTeams[selectedMyTeamId] || nextJuniorTeams[selectedMyTeamId];
                            if (!nextTeam) return prev;

                            // Process transaction
                            if (nextTeam.finances) {
                              nextTeam.finances.balance -= signFee;
                            }

                            // Release outgoing player to FA
                            const released = nextPlayers[releasingPlayerId];
                            if (released) {
                              released.contract.parentTeamId = "";
                              released.contract.duration = 0;
                              released.circuit = "junior";
                            }

                            // Sign incoming Free Agent
                            const stars = nextPlayers[signingPlayerId];
                            if (stars) {
                              stars.contract.parentTeamId = selectedMyTeamId;
                              stars.contract.duration = 2;
                              stars.contract.value = Math.max(24000, Math.round(details.buyoutFee / 4.5));
                              stars.circuit = nextTeam.circuit;
                            }

                            // Update active team roster array
                            nextTeam.roster = nextTeam.roster.filter(id => id !== releasingPlayerId);
                            nextTeam.roster.push(signingPlayerId);

                            // Track history
                            const releasedName = released?.name || "Unknown";
                            const transTitle = `Signed FA ${stars?.name || "Unknown"}. Released ${releasedName} dynamically.`;
                            nextLogs.push(`[TRANSFER] User Interactive FA: '${nextTeam.name}' processed recruitment contract for '${stars?.name}' ($${signFee.toLocaleString()}), releasing veteran '${releasedName}' to free agency.`);

                            prev.lastTransferSummary = [
                              ...(prev.lastTransferSummary || []),
                              {
                                playerName: stars?.name || "Unknown",
                                fromTeamName: "Free Agent Pool",
                                toTeamName: nextTeam.name,
                                type: "signed",
                                fee: signFee,
                                details: `User strategic off-season recruit. Replaced ${releasedName}.`,
                                kills: stars?.history?.seasonal?.kills || 0,
                                damage: stars?.history?.seasonal?.damage || 0,
                              }
                            ];

                            return {
                              ...prev,
                              players: nextPlayers,
                              proTeams: nextProTeams,
                              juniorTeams: nextJuniorTeams,
                              logs: nextLogs
                            };
                          });

                          setFreeAgentSuccessMsg(`Recruited ${faPlayer.name} successfully! Released ${gameState.players[releasingPlayerId]?.name}.`);
                          setSigningPlayerId(null);
                        }}
                        disabled={!canAfford || !releasingPlayerId}
                        className={`flex-1 py-1.5 rounded font-black uppercase text-[10px] tracking-widest text-center ${(!canAfford || !releasingPlayerId) ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "bg-teal-500 hover:bg-teal-400 text-black cursor-pointer active:scale-95 transition"}`}
                      >
                        Execute Deal
                      </button>
                      <button 
                        onClick={() => setSigningPlayerId(null)}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded uppercase font-black tracking-widest"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              })() : (
                <div className="flex flex-col gap-2 max-h-[450px] overflow-y-auto pr-1">
                  {(() => {
                    const freeAgents = allPlayers
                      .filter(p => !p.isRetired && (!p.contract.parentTeamId || p.contract.parentTeamId === ""))
                      .slice()
                      .sort((a,b) => calculatePlayerValue(b) - calculatePlayerValue(a));

                    if (freeAgents.length === 0) {
                      return <span className="text-[10px] text-zinc-500 text-center py-4 uppercase font-mono">No Active Free Agents remaining on board.</span>;
                    }

                    return freeAgents.map(p => {
                      const details = calculatePlayerMarketDetails(p, gameState);
                      const signFee = Math.round(details.buyoutFee * 0.15);
                      const isMeta = (gameState.classBalance?.[p.activeClass] || 1.0) > 1.0;

                      return (
                        <div 
                          key={p.id}
                          className="p-2.5 border rounded-lg bg-zinc-900/35 border-zinc-800/80 flex items-center justify-between gap-4 hover:bg-zinc-900/60 hover:border-zinc-700 transition"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
                              <ClickablePlayerName playerId={p.id} playerName={p.name} />
                              {isMeta && (
                                <span className="text-[7px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1 rounded uppercase font-mono font-bold font-black">
                                  Meta Class
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-2 font-mono text-[9px] text-zinc-400">
                              <span className="text-zinc-500">Val:</span> <strong className="text-teal-400">{details.valuationScore} PRS</strong>
                              <span>•</span>
                              <span><RoleIcon role={p.activeClass} size={18}/> Role: {p.activeClass}</span>
                              <span>•</span>
                              <span>Age: {p.age}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right shrink-0 flex flex-col font-mono">
                              <span className="text-[8px] text-zinc-500 uppercase font-black">Sign-on fee</span>
                              <span className="text-xs text-zinc-200 font-bold">${signFee.toLocaleString()}</span>
                            </div>
                            <button 
                              onClick={() => {
                                setSigningPlayerId(p.id);
                                setReleasingPlayerId("");
                              }}
                              className="px-2.5 py-1 bg-teal-500/10 border border-teal-500/20 text-teal-400 hover:bg-teal-500 hover:text-black rounded text-[9px] font-mono font-bold uppercase tracking-wider transition"
                            >
                              Sign
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

            {/* COLUMN 2: CONTRACT BUYOUTS MARKET */}
            <div className="flex flex-col gap-4 border p-4 rounded-xl bg-black/10 border-zinc-800">
              <div className="flex items-center justify-between border-b pb-2.5 border-zinc-800">
                <h4 className="text-[11px] font-black uppercase font-mono tracking-wider text-amber-500 flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4" /> 2. Tactical Opponent Buyouts ({allPlayers.filter(p => !p.isRetired && p.contract.parentTeamId && p.contract.parentTeamId !== "").length} Active roster players)
                </h4>
                <span className="text-[9px] font-mono text-zinc-500 uppercase font-bold font-black">Uncapped buyout fee scales</span>
              </div>

              {buyoutSuccessMsg && (
                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded text-[10px] font-mono">
                  ✓ SUCCESS: {buyoutSuccessMsg}
                </div>
              )}

              {/* STAGING PANEL */}
              {buyoutPlayerId ? (() => {
                const targetPlayer = gameState.players[buyoutPlayerId];
                const team = allTeams.find(t => t.id === selectedMyTeamId);
                if (!targetPlayer || !team) return null;

                const sellerTeamId = targetPlayer.contract.parentTeamId;
                const sellerTeam = allTeams.find(t => t.id === sellerTeamId);
                const details = calculatePlayerMarketDetails(targetPlayer, gameState);
                const buyoutPrice = details.buyoutFee;
                const canAfford = (team.finances?.balance ?? 0) >= buyoutPrice;

                return (
                  <div className="p-4 border rounded-xl bg-zinc-900/60 border-amber-500/30 flex flex-col gap-3 font-mono text-[10px]">
                    <div className="flex justify-between items-center bg-black/40 p-2 rounded">
                      <span className="text-zinc-500 font-bold">Target Player:</span>
                      <strong className="text-amber-500 text-xs">{targetPlayer.name} ({details.valuationScore} PRS)</strong>
                    </div>

                    <div className="flex justify-between items-center bg-black/20 p-2 rounded text-[9px]">
                      <span className="text-zinc-500">Contracted Owner:</span>
                      <span className="text-zinc-300 font-bold">{sellerTeam?.name ?? "Unknown Seller"}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-500">Estimated Buyout Cost ($):</span>
                      <strong className="text-emerald-400 font-black">${buyoutPrice.toLocaleString()}</strong>
                    </div>

                    <div className="mt-2 text-[9px] text-zinc-400 bg-black/20 p-2 rounded leading-relaxed border border-zinc-800">
                      ⚠️ <strong>ROSTER Swaps RECONCILIATION:</strong> Transferring {targetPlayer.name} into your active roster requires demoting/swapping an active starter from {team.name} back to {sellerTeam?.name ?? "Unknown Seller"} to preserve 3-spot limits. Select player to swap:
                    </div>

                    <select 
                      value={buyoutReleaseId} 
                      onChange={(e) => setBuyoutReleaseId(e.target.value)}
                      className="bg-zinc-950 border border-zinc-800 text-zinc-100 px-2 py-1.5 rounded text-[10px] focus:outline-none mt-1"
                    >
                      <option value="">-- Choose starter to transfer --</option>
                      {team.roster.map(id => {
                        const p = gameState.players[id];
                        if (!p) return null;
                        return (
                          <option key={id} value={id}>
                            {p.name} ({p.activeClass} - {calculatePlayerValue(p)} PRS)
                          </option>
                        );
                      })}
                    </select>

                    <div className="flex gap-2 mt-2 pt-2 border-t border-zinc-800">
                      <button 
                        onClick={() => {
                          if (!buyoutReleaseId) {
                            alert("Please choose a player to swap back.");
                            return;
                          }

                          // Execute state update
                          onUpdateState(prev => {
                            const nextPlayers = { ...prev.players };
                            const nextProTeams = { ...prev.proTeams };
                            const nextJuniorTeams = { ...prev.juniorTeams };
                            const nextLogs = [...prev.logs];

                            const nextTeam = nextProTeams[selectedMyTeamId] || nextJuniorTeams[selectedMyTeamId];
                            const nextSellerTeam = nextProTeams[sellerTeamId] || nextJuniorTeams[sellerTeamId];
                            if (!nextTeam || !nextSellerTeam) return prev;

                            // Process financials
                            if (nextTeam.finances) nextTeam.finances.balance -= buyoutPrice;
                            if (nextSellerTeam.finances) nextSellerTeam.finances.balance += buyoutPrice;

                            // Transfer incoming target player
                            const boughtStar = nextPlayers[buyoutPlayerId];
                            if (boughtStar) {
                              boughtStar.contract.parentTeamId = selectedMyTeamId;
                              boughtStar.contract.duration = 2; // Renew contracted duration
                              boughtStar.contract.value = Math.max(30000, Math.round(details.buyoutFee / 4.0));
                              boughtStar.circuit = nextTeam.circuit;
                            }

                            // Demote/Swap outgoing player to opponent seller roster
                            const demotedStar = nextPlayers[buyoutReleaseId];
                            if (demotedStar) {
                              demotedStar.contract.parentTeamId = sellerTeamId;
                              demotedStar.contract.duration = 1; // shorter demotion duration terms
                              demotedStar.circuit = nextSellerTeam.circuit;
                            }

                            // Reconstruct active rosters arrays
                            nextTeam.roster = nextTeam.roster.filter(id => id !== buyoutReleaseId);
                            nextTeam.roster.push(buyoutPlayerId);

                            nextSellerTeam.roster = nextSellerTeam.roster.filter(id => id !== buyoutPlayerId);
                            nextSellerTeam.roster.push(buyoutReleaseId);

                            // Recalculate chemistry penalty due to transfer swap restructuring
                            nextTeam.teamChemistry = Math.max(40, (nextTeam.teamChemistry ?? 65) - 15);
                            nextSellerTeam.teamChemistry = Math.max(40, (nextSellerTeam.teamChemistry ?? 65) - 15);

                            const sellerNameStr = nextSellerTeam.name;
                            const buyerNameStr = nextTeam.name;
                            nextLogs.push(`[TRANSFER] User Buyout: '${buyerNameStr}' paid $${buyoutPrice.toLocaleString()} to purchase contracted player '${boughtStar?.name}' from '${sellerNameStr}', exchanging '${demotedStar?.name}' in return to fulfill team balance safety guidelines.`);

                            prev.lastTransferSummary = [
                              ...(prev.lastTransferSummary || []),
                              {
                                playerName: boughtStar?.name || "Unknown",
                                fromTeamName: sellerNameStr,
                                toTeamName: buyerNameStr,
                                type: "buyout",
                                fee: buyoutPrice,
                                details: `Off-season buyout contract. Swapped with outgoing player ${demotedStar?.name}.`,
                                kills: boughtStar?.history?.seasonal?.kills || 0,
                                damage: boughtStar?.history?.seasonal?.damage || 0,
                              },
                              {
                                playerName: demotedStar?.name || "Unknown",
                                fromTeamName: buyerNameStr,
                                toTeamName: sellerNameStr,
                                type: "demoted",
                                fee: 0,
                                details: `Transferred to ${sellerNameStr} to facilitate the buyout of ${boughtStar?.name}.`,
                                kills: demotedStar?.history?.seasonal?.kills || 0,
                                damage: demotedStar?.history?.seasonal?.damage || 0,
                              }
                            ];

                            return {
                              ...prev,
                              players: nextPlayers,
                              proTeams: nextProTeams,
                              juniorTeams: nextJuniorTeams,
                              logs: nextLogs
                            };
                          });

                          setBuyoutSuccessMsg(`Bought out ${targetPlayer.name} successfully! Transferred ${gameState.players[buyoutReleaseId]?.name} to ${sellerTeam?.name}.`);
                          setBuyoutPlayerId(null);
                        }}
                        disabled={!canAfford || !buyoutReleaseId}
                        className={`flex-1 py-1.5 rounded font-black uppercase text-[10px] tracking-widest text-center ${(!canAfford || !buyoutReleaseId) ? "bg-zinc-800 text-zinc-500 cursor-not-allowed" : "bg-amber-500 hover:bg-amber-400 text-black cursor-pointer active:scale-95 transition"}`}
                      >
                        Finalize Buyout Deal
                      </button>
                      <button 
                        onClick={() => setBuyoutPlayerId(null)}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded uppercase font-black tracking-widest"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              })() : (
                <div className="flex flex-col gap-2 max-h-[450px] overflow-y-auto pr-1">
                  {(() => {
                    const opponentPlayers = allPlayers
                      .filter(p => !p.isRetired && p.contract.parentTeamId && p.contract.parentTeamId !== "" && p.contract.parentTeamId !== selectedMyTeamId)
                      .slice()
                      .sort((a,b) => calculatePlayerValue(b) - calculatePlayerValue(a));

                    if (opponentPlayers.length === 0) {
                      return <span className="text-[10px] text-zinc-500 text-center py-4 uppercase font-mono">No opponent players to scout.</span>;
                    }

                    return opponentPlayers.map(p => {
                      const details = calculatePlayerMarketDetails(p, gameState);
                      const buyoutCost = details.buyoutFee;
                      const ownerTeam = allTeams.find(t => t.id === p.contract.parentTeamId);
                      const isMeta = (gameState.classBalance?.[p.activeClass] || 1.0) > 1.0;

                      return (
                        <div 
                          key={p.id}
                          className="p-2.5 border rounded-lg bg-zinc-900/35 border-zinc-800/80 flex items-center justify-between gap-4 hover:bg-zinc-900/60 hover:border-zinc-700 transition"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
                              <ClickablePlayerName playerId={p.id} playerName={p.name} />
                              {isMeta && (
                                <span className="text-[7px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1 rounded uppercase font-mono font-bold font-black">
                                  Meta Class
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-2 font-mono text-[9px] text-zinc-400">
                              <span className="text-zinc-500">Val:</span> <strong className="text-amber-400">{details.valuationScore} PRS</strong>
                              <span>•</span>
                              <span className="text-zinc-500 font-bold bg-zinc-800 px-1 rounded truncate max-w-[80px] text-[8px] uppercase">{ownerTeam?.name}</span>
                              <span>•</span>
                              <span><RoleIcon role={p.activeClass} size={18}/> Role: {p.activeClass}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right shrink-0 flex flex-col font-mono">
                              <span className="text-[8px] text-zinc-500 uppercase font-black">Buyout Fee</span>
                              <span className="text-xs text-emerald-400 font-bold">${buyoutCost.toLocaleString()}</span>
                            </div>
                            <button 
                              onClick={() => {
                                setBuyoutPlayerId(p.id);
                                setBuyoutReleaseId("");
                              }}
                              className="px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-500 hover:bg-amber-500 hover:text-black rounded text-[9px] font-mono font-bold uppercase tracking-wider transition"
                            >
                              Buyout
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
