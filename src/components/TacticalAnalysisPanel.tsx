/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from "react";
import { motion } from "motion/react";
import { SimulatedMatchResult, TeamState, PlayerState, ClassType, getClassAbbrev, TeamMatchResult } from "../types";
import { 
  ShieldAlert, Crosshair, Zap, Activity, Users, Flame, Percent, 
  TrendingUp, HelpCircle, Swords, Award, Trophy, Eye 
} from "lucide-react";

interface TacticalAnalysisPanelProps {
  proTeams: TeamState[];
  juniorTeams: TeamState[];
  players: { [id: string]: PlayerState };
  playedWeeksResults?: { [weekId: string]: SimulatedMatchResult[] };
  playoffResult?: SimulatedMatchResult[] | null;
  onInspectMatch?: (match: SimulatedMatchResult) => void;
}

// H2H statistics interface
interface H2HRecord {
  pairKey: string;
  teamAId: string;
  teamBId: string;
  teamAName: string;
  teamBName: string;
  encounters: number;
  teamAWins: number; // A had pointsEarned > B
  teamBWins: number; // B had pointsEarned > A
  draws: number;
  teamAPoints: number;
  teamBPoints: number;
  teamAKills: number;
  teamBKills: number;
  teamAExtractions: number;
  teamBExtractions: number;
  matches: { weekId: string; match: SimulatedMatchResult }[];
}

const getClassStyle = (cls: ClassType) => {
  switch (cls) {
    case ClassType.ASSAULT:
      return { color: "text-rose-500", barColor: "bg-rose-500", icon: "💥", title: "Assault" };
    case ClassType.RECON:
      return { color: "text-amber-500", barColor: "bg-amber-500", icon: "📡", title: "Recon" };
    case ClassType.ASSASSIN:
      return { color: "text-purple-400", barColor: "bg-purple-500", icon: "⚡", title: "Assassin" };
    case ClassType.GLITCH:
      return { color: "text-cyan-400", barColor: "bg-cyan-500", icon: "👾", title: "Glitch" };
    case ClassType.BANDAGE:
      return { color: "text-emerald-400", barColor: "bg-emerald-500", icon: "🩹", title: "Bandage" };
    case ClassType.SENTINEL:
      return { color: "text-blue-400", barColor: "bg-blue-500", icon: "🛡️", title: "Sentinel" };
    default:
      return { color: "text-zinc-400", barColor: "bg-zinc-500", icon: "⚖️", title: String(cls) };
  }
};

export default function TacticalAnalysisPanel({
  proTeams,
  juniorTeams,
  players,
  playedWeeksResults,
  playoffResult,
  onInspectMatch
}: TacticalAnalysisPanelProps) {
  const [selectedWeekFilter, setSelectedWeekFilter] = useState<string>("all");
  const [selectedSeriesFilter, setSelectedSeriesFilter] = useState<"all" | "pro" | "junior">("all");
  const [activeSubTab, setActiveSubTab] = useState<"classification" | "rivalry" | "synergy">("classification");
  const [selectedTeamAId, setSelectedTeamAId] = useState<string>("");
  const [selectedTeamBId, setSelectedTeamBId] = useState<string>("");
  const [heatmapSelectedTeamAId, setHeatmapSelectedTeamAId] = useState<string>("");
  const [heatmapSelectedTeamBId, setHeatmapSelectedTeamBId] = useState<string>("");
  const [classPickFilter, setClassPickFilter] = useState<"all" | "pro" | "junior">("all");

  // Compile all matches
  const allMatches = useMemo<{ weekId: string; match: SimulatedMatchResult }[]>(() => {
    const list: { weekId: string; match: SimulatedMatchResult }[] = [];
    if (playedWeeksResults) {
      Object.entries(playedWeeksResults).forEach(([weekId, matches]) => {
        matches.forEach(m => {
          list.push({ weekId, match: m });
        });
      });
    }
    if (playoffResult) {
      playoffResult.forEach(m => {
        list.push({ weekId: "playoffs", match: m });
      });
    }
    return list;
  }, [playedWeeksResults, playoffResult]);

  // Filter matches if requested
  const filteredMatches = useMemo<{ weekId: string; match: SimulatedMatchResult }[]>(() => {
    let list = selectedWeekFilter === "all"
      ? allMatches
      : allMatches.filter(m => m.weekId === selectedWeekFilter);

    if (selectedSeriesFilter !== "all") {
      list = list.filter(({ match }) => {
        const isProMatch = match.teamsIncluded.some(tId => tId.startsWith("team_pro_"));
        return selectedSeriesFilter === "pro" ? isProMatch : !isProMatch;
      });
    }
    return list;
  }, [allMatches, selectedWeekFilter, selectedSeriesFilter]);

  // Calculate pairwise H2H encounters from the filteredMatches
  const h2hMap: { [pairKey: string]: H2HRecord } = {};

  filteredMatches.forEach(({ weekId, match }) => {
    const teams = match.teamsIncluded;
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const idA = teams[i];
        const idB = teams[j];
        const isALessThanB = idA < idB;
        const tA = isALessThanB ? idA : idB;
        const tB = isALessThanB ? idB : idA;
        const pairKey = `${tA}_${tB}`;

        const teamAObj = proTeams.find(t => t.id === tA) || juniorTeams.find(t => t.id === tA);
        const teamBObj = proTeams.find(t => t.id === tB) || juniorTeams.find(t => t.id === tB);
        if (!teamAObj || !teamBObj) continue;

        if (!h2hMap[pairKey]) {
          h2hMap[pairKey] = {
            pairKey,
            teamAId: tA,
            teamBId: tB,
            teamAName: teamAObj.name,
            teamBName: teamBObj.name,
            encounters: 0,
            teamAWins: 0,
            teamBWins: 0,
            draws: 0,
            teamAPoints: 0,
            teamBPoints: 0,
            teamAKills: 0,
            teamBKills: 0,
            teamAExtractions: 0,
            teamBExtractions: 0,
            matches: [],
          };
        }

        const rec = h2hMap[pairKey];
        rec.encounters += 1;
        rec.matches.push({ weekId, match });

        const resA = match.teamResults[tA];
        const resB = match.teamResults[tB];
        if (resA && resB) {
          if (resA.pointsEarned > resB.pointsEarned) {
            rec.teamAWins += 1;
          } else if (resB.pointsEarned > resA.pointsEarned) {
            rec.teamBWins += 1;
          } else {
            rec.draws += 1;
          }
          rec.teamAPoints += resA.pointsEarned;
          rec.teamBPoints += resB.pointsEarned;
          rec.teamAKills += resA.kills;
          rec.teamBKills += resB.kills;
          
          const aExt = resA.isExtracted || (match.mode === "Battle Royale" && resA.extractedPlayers > 0);
          const bExt = resB.isExtracted || (match.mode === "Battle Royale" && resB.extractedPlayers > 0);
          if (aExt) rec.teamAExtractions += 1;
          if (bExt) rec.teamBExtractions += 1;
        }
      }
    }
  });

  const h2hList = Object.values(h2hMap);

  // Top 5 seasonal/filtered rivalries by encounters count
  const topRivalries = [...h2hList]
    .sort((a, b) => b.encounters - a.encounters)
    .slice(0, 5);

  const allTeams = [...proTeams, ...juniorTeams].sort((a, b) => a.name.localeCompare(b.name));

  const activeSeriesTeams = useMemo(() => {
    if (selectedSeriesFilter === "pro") {
      return [...proTeams].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (selectedSeriesFilter === "junior") {
      return [...juniorTeams].sort((a, b) => a.name.localeCompare(b.name));
    }
    return allTeams;
  }, [proTeams, juniorTeams, selectedSeriesFilter, allTeams]);

  // Compute rich team-wide playstyle profiles based on active character classes and attributes
  const teamPlaystyleProfiles = useMemo(() => {
    const profiles: {
      [teamId: string]: {
        teamId: string;
        name: string;
        circuit: "pro" | "junior";
        classCounts: { [key in ClassType]: number };
        attributesAvg: { aim: number; movement: number; decision_making: number; teamwork: number };
        scores: { aggressive: number; defensive: number; tactical: number };
        primaryPlaystyle: "Aggressive" | "Defensive" | "Tactical" | "Balanced";
        playstyleTheme: { title: string; color: string; bg: string; border: string; icon: string; desc: string };
        playerDetails: { name: string; activeClass: ClassType; rating: number }[];
        winRate: number;
        killsAvg: number;
        chemistry: number;
      };
    } = {};

    allTeams.forEach(t => {
      const activePlayers = (t.roster || []).map(pId => players[pId]).filter(Boolean);
      
      const counts: { [key in ClassType]: number } = {
        [ClassType.ASSAULT]: 0,
        [ClassType.RECON]: 0,
        [ClassType.ASSASSIN]: 0,
        [ClassType.GLITCH]: 0,
        [ClassType.BANDAGE]: 0,
        [ClassType.SENTINEL]: 0,
      };

      let sumAim = 0;
      let sumMvmt = 0;
      let sumDm = 0;
      let sumTw = 0;

      activePlayers.forEach(p => {
        counts[p.activeClass] = (counts[p.activeClass] || 0) + 1;
        sumAim += p.aim || 50;
        sumMvmt += p.movement || 50;
        sumDm += p.decision_making || 50;
        sumTw += p.teamwork || 50;
      });

      const playerLength = activePlayers.length || 1;
      const avgAim = sumAim / playerLength;
      const avgMvmt = sumMvmt / playerLength;
      const avgDm = sumDm / playerLength;
      const avgTw = sumTw / playerLength;

      // Class-based playstyle weighting:
      // Assault & Assassin: Aggressive focus
      // Sentinel & Bandage: Defensive focus
      // Recon & Glitch: Tactical focus
      const assaultCount = counts[ClassType.ASSAULT] || 0;
      const assassinCount = counts[ClassType.ASSASSIN] || 0;
      const sentinelCount = counts[ClassType.SENTINEL] || 0;
      const bandageCount = counts[ClassType.BANDAGE] || 0;
      const reconCount = counts[ClassType.RECON] || 0;
      const glitchCount = counts[ClassType.GLITCH] || 0;

      // Factor in player-by-player preferred playbook tactics
      let preAggressive = 0;
      let preDefensive = 0;
      let preTactical = 0;
      activePlayers.forEach(p => {
        if (p.preferredTactic === "Aggressive") preAggressive += 20;
        else if (p.preferredTactic === "Defensive") preDefensive += 20;
        else if (p.preferredTactic === "Tactical") preTactical += 20;
      });

      const rawAggressive = (assaultCount + assassinCount) * 35 + (avgAim * 0.4) + preAggressive;
      const rawDefensive = (sentinelCount + bandageCount) * 35 + (avgTw * 0.3 + avgDm * 0.1) + preDefensive;
      const rawTactical = (reconCount + glitchCount) * 35 + (avgMvmt * 0.3 + avgDm * 0.2) + preTactical;

      const totalRaw = Math.max(1, rawAggressive + rawDefensive + rawTactical);
      const aggressivePct = Math.round((rawAggressive / totalRaw) * 100);
      const defensivePct = Math.round((rawDefensive / totalRaw) * 100);
      const tacticalPct = Math.round((rawTactical / totalRaw) * 100);

      let primary: "Aggressive" | "Defensive" | "Tactical" | "Balanced" = "Balanced";
      const maxVal = Math.max(aggressivePct, defensivePct, tacticalPct);
      
      if (maxVal - Math.min(aggressivePct, defensivePct, tacticalPct) < 8) {
        primary = "Balanced";
      } else if (maxVal === aggressivePct) {
        primary = "Aggressive";
      } else if (maxVal === defensivePct) {
        primary = "Defensive";
      } else {
        primary = "Tactical";
      }

      let theme = {
        title: "Balanced Assembly",
        color: "text-zinc-400",
        bg: "bg-zinc-500/10",
        border: "border-zinc-500/25",
        icon: "⚖️",
        desc: "Maintains a versatility-focused balance, blending defensive zoning with calculated strike windows."
      };

      if (primary === "Aggressive") {
        theme = {
          title: "Hyper-Offensive Vanguard",
          color: "text-rose-500",
          bg: "bg-rose-500/10",
          border: "border-rose-500/25",
          icon: "💥",
          desc: "Heavy reliance on Assault and Assassin roles. Driven to trigger instant high-stakes gunfights and duel setups."
        };
      } else if (primary === "Defensive") {
        theme = {
          title: "Fortified Turtledome",
          color: "text-emerald-400",
          bg: "bg-emerald-500/10",
          border: "border-emerald-500/25",
          icon: "🛡️",
          desc: "Prioritizes area-denial Sentinels and healing support. Out-sustains enemies to force late standoff failures."
        };
      } else if (primary === "Tactical") {
        theme = {
          title: "Disruptive Intelligence",
          color: "text-amber-500",
          bg: "bg-amber-500/10",
          border: "border-amber-500/25",
          icon: "📡",
          desc: "Employs high Glitch and Recon coverage. Excels at signal scrambling, ambush angles, and sensor checks."
        };
      }

      let wins = 0;
      let totalPlayed = 0;
      let killsSum = 0;
      
      if (playedWeeksResults) {
        Object.values(playedWeeksResults).forEach(matches => {
          matches.forEach(m => {
            if (m.teamsIncluded.includes(t.id)) {
              totalPlayed++;
              const res = m.teamResults[t.id];
              if (res) {
                killsSum += res.kills || 0;
                const otherTeamId = m.teamsIncluded.find(id => id !== t.id);
                if (otherTeamId) {
                  const otherRes = m.teamResults[otherTeamId];
                  if (otherRes && res.pointsEarned > otherRes.pointsEarned) {
                    wins++;
                  }
                }
              }
            }
          });
        });
      }

      profiles[t.id] = {
        teamId: t.id,
        name: t.name,
        circuit: t.circuit,
        classCounts: counts,
        attributesAvg: {
          aim: Math.round(avgAim),
          movement: Math.round(avgMvmt),
          decision_making: Math.round(avgDm),
          teamwork: Math.round(avgTw),
        },
        scores: {
          aggressive: aggressivePct,
          defensive: defensivePct,
          tactical: tacticalPct
        },
        primaryPlaystyle: primary,
        playstyleTheme: theme,
        playerDetails: activePlayers.map(p => ({
          name: p.name,
          activeClass: p.activeClass,
          rating: (p.aim + p.movement + (p.decision_making || 50) + p.teamwork) / 4
        })),
        winRate: totalPlayed > 0 ? Math.round((wins / totalPlayed) * 100) : 50,
        killsAvg: totalPlayed > 0 ? (killsSum / totalPlayed) : 0,
        chemistry: t.teamChemistry || 65,
      };
    });

    return profiles;
  }, [allTeams, players, playedWeeksResults]);

  // Compute dynamic matchup synergy probabilities with standard counters model
  const getMatchupWinProbability = (teamAId: string, teamBId: string) => {
    if (teamAId === teamBId) return 50;

    const pA = teamPlaystyleProfiles[teamAId];
    const pB = teamPlaystyleProfiles[teamBId];
    if (!pA || !pB) return 50;

    const ratingA = (pA.attributesAvg.aim + pA.attributesAvg.movement + pA.attributesAvg.decision_making + pA.attributesAvg.teamwork) / 4;
    const ratingB = (pB.attributesAvg.aim + pB.attributesAvg.movement + pB.attributesAvg.decision_making + pB.attributesAvg.teamwork) / 4;

    const rawPowerA = ratingA + pA.chemistry * 0.15;
    const rawPowerB = ratingB + pB.chemistry * 0.15;

    // Tactical counters cycle:
    // Aggressive beats Tactical (+ tactical vs defensive)
    let synergyA = 0;
    let synergyB = 0;

    const aggA_vs_tactB = (pA.scores.aggressive * pB.scores.tactical) / 100;
    const aggB_vs_tactA = (pB.scores.aggressive * pA.scores.tactical) / 100;

    const tactA_vs_defB = (pA.scores.tactical * pB.scores.defensive) / 100;
    const tactB_vs_defA = (pB.scores.tactical * pA.scores.defensive) / 100;

    const defA_vs_aggB = (pA.scores.defensive * pB.scores.aggressive) / 100;
    const defB_vs_aggA = (pB.scores.defensive * pA.scores.aggressive) / 100;

    synergyA += aggA_vs_tactB * 0.15;
    synergyA += tactA_vs_defB * 0.15;
    synergyA += defA_vs_aggB * 0.15;

    synergyB += aggB_vs_tactA * 0.15;
    synergyB += tactB_vs_defA * 0.15;
    synergyB += defB_vs_aggA * 0.15;

    const totalPowerA = rawPowerA + synergyA;
    const totalPowerB = rawPowerB + synergyB;

    const diff = totalPowerA - totalPowerB;
    let probA = 50 + diff * 1.5;

    // Slight leverage adjustment using actual historical wins in selected filters
    const activeH2H = h2hList.find(r => 
      (r.teamAId === teamAId && r.teamBId === teamBId) ||
      (r.teamAId === teamBId && r.teamBId === teamAId)
    );
    if (activeH2H && activeH2H.encounters > 0) {
      const isRecordA = activeH2H.teamAId === teamAId;
      const winsA = isRecordA ? activeH2H.teamAWins : activeH2H.teamBWins;
      const h2hWinRateA = winsA / activeH2H.encounters;
      const h2hDiff = (h2hWinRateA - 0.5) * 20; 
      probA += h2hDiff;
    }

    return Math.max(15, Math.min(85, Math.round(probA)));
  };

  // Memoized character class pick rates based on match history and roster deployment
  const classPickRates = useMemo(() => {
    const counts: { [key in ClassType]: number } = {
      [ClassType.ASSAULT]: 0,
      [ClassType.RECON]: 0,
      [ClassType.ASSASSIN]: 0,
      [ClassType.GLITCH]: 0,
      [ClassType.BANDAGE]: 0,
      [ClassType.SENTINEL]: 0,
    };

    let totalMatchPicks = 0;

    const targetMatches = allMatches.filter(({ match }) => {
      const isProMatch = match.teamsIncluded.some(tId => tId.startsWith("team_pro_"));
      if (classPickFilter === "pro") return isProMatch;
      if (classPickFilter === "junior") return !isProMatch;
      return true;
    });

    targetMatches.forEach(({ match }) => {
      match.teamsIncluded.forEach(tId => {
        const team = proTeams.find(t => t.id === tId) || juniorTeams.find(t => t.id === tId);
        if (!team) return;
        (team.roster || []).forEach(pId => {
          const player = players[pId];
          if (player && player.activeClass) {
            counts[player.activeClass] = (counts[player.activeClass] || 0) + 1;
            totalMatchPicks++;
          }
        });
      });
    });

    return { counts, totalMatchPicks };
  }, [allMatches, proTeams, juniorTeams, players, classPickFilter]);

  const sortedClassPicks = useMemo(() => {
    return Object.values(ClassType).map((cls) => {
      const pCount = classPickRates.counts[cls] || 0;
      const pct = classPickRates.totalMatchPicks > 0 
        ? Math.round((pCount / classPickRates.totalMatchPicks) * 1000) / 10 
        : 0;
      return {
        cls,
        count: pCount,
        percent: pct,
      };
    }).sort((a, b) => b.count - a.count);
  }, [classPickRates]);

  // Determine selector defaults in render if not set
  let currentTeamAId = selectedTeamAId;
  let currentTeamBId = selectedTeamBId;

  if (activeSeriesTeams.length >= 2) {
    const isAValid = activeSeriesTeams.some(t => t.id === currentTeamAId);
    const isBValid = activeSeriesTeams.some(t => t.id === currentTeamBId);

    if (!isAValid || !isBValid || currentTeamAId === currentTeamBId) {
      const validRivalries = topRivalries.filter(r => 
        activeSeriesTeams.some(t => t.id === r.teamAId) && activeSeriesTeams.some(t => t.id === r.teamBId)
      );
      if (validRivalries.length > 0) {
        currentTeamAId = validRivalries[0].teamAId;
        currentTeamBId = validRivalries[0].teamBId;
      } else {
        currentTeamAId = activeSeriesTeams[0].id;
        currentTeamBId = activeSeriesTeams[1].id;
      }
    }
  }

  // Find active head to head record
  const activeRecord = h2hList.find(r => 
    (r.teamAId === currentTeamAId && r.teamBId === currentTeamBId) ||
    (r.teamAId === currentTeamBId && r.teamBId === currentTeamAId)
  );

  const teamAObj = activeSeriesTeams.find(t => t.id === currentTeamAId);
  const teamBObj = activeSeriesTeams.find(t => t.id === currentTeamBId);

  // Normalize stats regarding dropdown orientation: Team A is always the one selected as selectedTeamAId
  const encounters = activeRecord ? activeRecord.encounters : 0;
  const matchesList = activeRecord ? activeRecord.matches : [];

  let tAWins = 0;
  let tBWins = 0;
  let draws = 0;
  let tAPoints = 0;
  let tBPoints = 0;
  let tAKills = 0;
  let tBKills = 0;
  let tAExfil = 0;
  let tBExfil = 0;

  if (activeRecord) {
    const isARecordA = activeRecord.teamAId === currentTeamAId;
    tAWins = isARecordA ? activeRecord.teamAWins : activeRecord.teamBWins;
    tBWins = isARecordA ? activeRecord.teamBWins : activeRecord.teamAWins;
    draws = activeRecord.draws;
    tAPoints = isARecordA ? activeRecord.teamAPoints : activeRecord.teamBPoints;
    tBPoints = isARecordA ? activeRecord.teamBPoints : activeRecord.teamAPoints;
    tAKills = isARecordA ? activeRecord.teamAKills : activeRecord.teamBKills;
    tBKills = isARecordA ? activeRecord.teamBKills : activeRecord.teamAKills;
    tAExfil = isARecordA ? activeRecord.teamAExtractions : activeRecord.teamBExtractions;
    tBExfil = isARecordA ? activeRecord.teamBExtractions : activeRecord.teamAExtractions;
  }

  // Engagement Counts
  let ambushCount = 0;
  let thirdPartyCount = 0;
  let extractionCount = 0;
  let duelCount = 0;

  // Track player class involved in kills/deaths if we parse names
  const classKills: { [key in ClassType]?: number } = {};
  const classDeaths: { [key in ClassType]?: number } = {};

  // Initialize class counts
  Object.values(ClassType).forEach(c => {
    classKills[c] = 0;
    classDeaths[c] = 0;
  });

  // Calculate stats
  filteredMatches.forEach(({ match }) => {
    (match.events || []).forEach(ev => {
      const msg = ev.message || "";
      const lower = msg.toLowerCase();

      // Categorize event types
      const isSystemEvent = lower.includes("match started") || lower.includes("sim complete");
      
      if (!isSystemEvent && ev.type !== "loot" && ev.type !== "death" && ev.type !== "revive") {
        if (ev.type === "third_party" || lower.includes("third_party") || lower.includes("third-party") || lower.includes("interrupted") || lower.includes("thermal chaos")) {
          thirdPartyCount++;
        } else if (lower.includes("ambush") || lower.includes("surprise") || lower.includes("stealthily") || lower.includes("sniped")) {
          ambushCount++;
        } else if (ev.type === "extraction" || lower.includes("extraction") || lower.includes("exfil") || lower.includes("evac")) {
          extractionCount++;
        } else if (ev.type === "combat" || ev.type === "encounter" || lower.includes("clash") || lower.includes("crossfire") || lower.includes("exchange") || lower.includes("duel")) {
          duelCount++;
        }
      }

      // Advanced analysis: parse player kills in log
      // Typically: "[COMBAT] PlayerA (Assault) downed PlayerB" or standard format
      // Let's sweep names to tally class roles
      Object.values(players).forEach(p => {
        if (msg.includes(p.name)) {
          // Check if this player was the killer or the casualty
          // Let's check common patterns: "PlayerName killed", "PlayerName downed", "downed PlayerName", "by PlayerName"
          const idx = msg.indexOf(p.name);
          const precedingText = msg.substring(Math.max(0, idx - 15), idx).toLowerCase();
          const succeedingText = msg.substring(idx + p.name.length, idx + p.name.length + 20).toLowerCase();

          const isCasualty = precedingText.includes("downed") || precedingText.includes("neutralized") || precedingText.includes("eliminated") || succeedingText.includes("was killed") || succeedingText.includes("downed") || msg.includes(`eliminated ${p.name}`);
          
          if (isCasualty) {
            classDeaths[p.activeClass] = (classDeaths[p.activeClass] || 0) + 1;
          } else {
            // Assume aggressor or helper
            classKills[p.activeClass] = (classKills[p.activeClass] || 0) + 1;
          }
        }
      });
    });
  });

  const totalEngagements = ambushCount + thirdPartyCount + extractionCount + duelCount;

  // Top aggressive teams in this filtered list
  const teamAggressionScores: { [teamId: string]: { name: string; kills: number; damage: number; occurrences: number } } = {};
  filteredMatches.forEach(({ match }) => {
    Object.entries(match.teamResults).forEach(([teamId, anyRes]) => {
      const res = anyRes as TeamMatchResult;
      if (!teamAggressionScores[teamId]) {
        teamAggressionScores[teamId] = { name: res.teamName, kills: 0, damage: 0, occurrences: 0 };
      }
      teamAggressionScores[teamId].kills += res.kills || 0;
      teamAggressionScores[teamId].damage += res.damageDealt || 0;
      teamAggressionScores[teamId].occurrences += 1;
    });
  });

  const sortedAggressiveTeams = Object.values(teamAggressionScores)
    .sort((a, b) => b.kills - a.kills)
    .slice(0, 5);

  const matrixStats = useMemo(() => {
    const stats: {
      [teamId: string]: {
        teamId: string;
        name: string;
        circuit: "pro" | "junior";
        thirdPartyInvolvement: number;
        thirdPartySuccess: number;
        thirdPartyDefendSuccess: number;
        thirdPartyDefendAttempts: number;
        ambushInvolvement: number;
        ambushSuccess: number;
        ambushDefendSuccess: number;
        ambushDefendAttempts: number;
        extractionInvolvement: number;
        extractionSuccess: number;
        extractionBlocked: number;
        duelInvolvement: number;
        duelSuccess: number;
      }
    } = {};

    allTeams.forEach(t => {
      stats[t.id] = {
        teamId: t.id,
        name: t.name,
        circuit: t.circuit,
        thirdPartyInvolvement: 0,
        thirdPartySuccess: 0,
        thirdPartyDefendSuccess: 0,
        thirdPartyDefendAttempts: 0,
        ambushInvolvement: 0,
        ambushSuccess: 0,
        ambushDefendSuccess: 0,
        ambushDefendAttempts: 0,
        extractionInvolvement: 0,
        extractionSuccess: 0,
        extractionBlocked: 0,
        duelInvolvement: 0,
        duelSuccess: 0,
      };
    });

    const sortedTeams = [...allTeams].sort((a, b) => b.name.length - a.name.length);

    filteredMatches.forEach(({ match }) => {
      (match.events || []).forEach(ev => {
        const msg = ev.message || "";
        const lower = msg.toLowerCase();

        const isThirdParty = ev.type === "third_party" || lower.includes("third_party") || lower.includes("third-party") || lower.includes("interrupted") || lower.includes("thermal chaos");
        
        if (isThirdParty) {
          const mentioned = sortedTeams.filter(t => msg.includes(t.name));
          mentioned.forEach(t => {
            if (stats[t.id]) stats[t.id].thirdPartyInvolvement++;
          });

          if (lower.includes("tactical_situational_preparedness")) {
            const partAg = sortedTeams.find(t => msg.startsWith(`[TACTICAL_SITUATIONAL_PREPAREDNESS] ${t.name}`));
            const partDf = sortedTeams.find(t => t.id !== partAg?.id && msg.includes(`ambush on ${t.name}`));
            
            if (partDf && stats[partDf.id]) {
              stats[partDf.id].thirdPartyDefendAttempts++;
              stats[partDf.id].thirdPartyDefendSuccess++;
            }
          } else if (lower.includes("loot_ambush")) {
            const partAg = sortedTeams.find(t => msg.includes(`Critical Danger! ${t.name} AMBUSHED`));
            const partDf = sortedTeams.find(t => t.id !== partAg?.id && msg.includes(`AMBUSHED ${t.name} while`));
            
            if (partAg && stats[partAg.id]) {
              stats[partAg.id].thirdPartySuccess++;
            }
            if (partDf && stats[partDf.id]) {
              stats[partDf.id].thirdPartyDefendAttempts++;
            }
          }
        }

        const isAmbush = lower.includes("ambush") || lower.includes("surprise") || lower.includes("stealthily") || lower.includes("sniped");
        if (isAmbush && !isThirdParty) {
          const mentioned = sortedTeams.filter(t => msg.includes(t.name));
          mentioned.forEach(t => {
            if (stats[t.id]) stats[t.id].ambushInvolvement++;
          });

          const ambusher = sortedTeams.find(t => 
            msg.includes(`Tactical Ambush: ${t.name} caught`) || 
            msg.includes(`Stealth Surprise: ${t.name} stealthily sniped`) || 
            msg.includes(`Sniped Sector: ${t.name} sniped down`)
          );
          const target = sortedTeams.find(t => 
            t.id !== ambusher?.id && (
              msg.includes(`caught ${t.name} off guard`) ||
              msg.includes(`vanguard of ${t.name}!`) ||
              msg.includes(`down upon ${t.name} with`)
            )
          );

          if (ambusher && stats[ambusher.id]) {
            stats[ambusher.id].ambushSuccess++;
          }
          if (target && stats[target.id]) {
            stats[target.id].ambushDefendAttempts++;
            const res = match.teamResults[target.id];
            if (res && res.kills > 0) {
              stats[target.id].ambushDefendSuccess++;
            }
          }
        }

        const isExtraction = ev.type === "extraction" || lower.includes("extraction") || lower.includes("exfil") || lower.includes("evac");
        if (isExtraction) {
          const mentioned = sortedTeams.filter(t => msg.includes(t.name));
          mentioned.forEach(t => {
            if (stats[t.id]) stats[t.id].extractionInvolvement++;
          });

          const activeExfilTeam = sortedTeams.find(t => msg.includes(`Team ${t.name} secured`) || msg.includes(`Team ${t.name} attempted exfil`));
          if (activeExfilTeam && stats[activeExfilTeam.id]) {
            if (lower.includes("secured helicopter pickup")) {
              stats[activeExfilTeam.id].extractionSuccess++;
            } else if (lower.includes("locked in a high-stakes")) {
              stats[activeExfilTeam.id].extractionBlocked++;
            }
          }
        }

        const isDuel = (ev.type === "combat" || ev.type === "encounter" || lower.includes("clash") || lower.includes("crossfire") || lower.includes("exchange") || lower.includes("duel")) && !isThirdParty && !isAmbush;
        if (isDuel) {
          const mentioned = sortedTeams.filter(t => msg.includes(t.name));
          mentioned.forEach(t => {
            if (stats[t.id]) stats[t.id].duelInvolvement++;
          });

          mentioned.forEach(t => {
            const res = match.teamResults[t.id];
            if (res && res.pointsEarned > 5 && stats[t.id]) {
              stats[t.id].duelSuccess++;
            }
          });
        }
      });
    });

    return Object.values(stats);
  }, [allTeams, filteredMatches]);

  // Calculate engagement percentages
  const getPercentage = (count: number) => {
    if (totalEngagements === 0) return 0;
    return (count / totalEngagements) * 100;
  };

  const engagementTypes = [
    {
      id: "third_party",
      name: "Third-Party Conflict",
      count: thirdPartyCount,
      percent: getPercentage(thirdPartyCount),
      color: "from-amber-600 to-amber-500",
      textColor: "text-amber-400",
      description: "Opportunistic secondary squad interventions interrupting pre-existing firefights.",
      advice: "Squads running low Stealth attributes or high Noise output should disengage immediately upon detecting secondary tracers."
    },
    {
      id: "ambush",
      name: "Tactical Ambush",
      count: ambushCount,
      percent: getPercentage(ambushCount),
      color: "from-rose-600 to-rose-500",
      textColor: "text-rose-400",
      description: "Unanticipated strike operations initiating from stealth cover or high ground visibility.",
      advice: "Recon class athletes are primary safeguards. Their motion sensors and thermal sweeps prevent unexpected high-ground containment."
    },
    {
      id: "extraction",
      name: "Extraction Stand-off",
      count: extractionCount,
      percent: getPercentage(extractionCount),
      color: "from-emerald-600 to-emerald-500",
      textColor: "text-emerald-400",
      description: "Critical choke friction during evacuation procedures at coordinates containment sites.",
      advice: "Sentinel barricades and Glitch system scramblers should be reserved specifically for active extraction timers."
    },
    {
      id: "duel",
      name: "Direct CQB Duel",
      count: duelCount,
      percent: getPercentage(duelCount),
      color: "from-indigo-600 to-indigo-500",
      textColor: "text-indigo-400",
      description: "Standard, mutual squad-on-squad engagements resolved via raw micro aiming and movement.",
      advice: "High Aim parameters are decisive. Assault and Assassin roles enjoy substantial advantage during mutual line-of-sight grid tests."
    }
  ].sort((a, b) => b.count - a.count);

  // Available unique weeks for filter dropdown
  const uniqueWeeks: string[] = Array.from(new Set(allMatches.map(m => m.weekId))).sort() as string[];

  return (
    <div className="flex flex-col gap-6" id="tactical_analysis_board">
      
      {/* Tactical HUD Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4 shrink-0" style={{ borderColor: 'var(--text)' }}>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-amber-500 font-extrabold tracking-widest uppercase">★ SEASONAL LOGISTICS METRIC ANALYZER</span>
          <h2 className="text-2xl font-black text-zinc-100 uppercase tracking-tight flex items-center gap-2">
            <Activity className="w-6 h-6 text-[var(--accent)] shrink-0 animate-pulse" /> TACTICAL ENCOUNTER REPORT
          </h2>
        </div>

        {/* Filter Week Dropdown */}
        {/* Filters Container */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Series Filter */}
          <div className="flex items-center gap-2 font-mono" id="series_field_wrapper">
            <span className="text-[10px] text-zinc-400 uppercase font-bold shrink-0">SERIES FILTER:</span>
            <select
              value={selectedSeriesFilter}
              onChange={(e) => setSelectedSeriesFilter(e.target.value as "all" | "pro" | "junior")}
              className="p-2 border text-xs outline-none rounded font-bold uppercase cursor-pointer"
              style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}
              id="series_analysis_filter"
            >
              <option value="all">ALL SERIES</option>
              <option value="pro">PRO SERIES ONLY</option>
              <option value="junior">JUNIOR SERIES ONLY</option>
            </select>
          </div>

          {/* Filter Week Dropdown */}
          {uniqueWeeks.length > 0 && (
            <div className="flex items-center gap-2 font-mono" id="week_field_wrapper">
              <span className="text-[10px] text-zinc-400 uppercase font-bold shrink-0">CHRONOLOGY WAVE:</span>
              <select
                value={selectedWeekFilter}
                onChange={(e) => setSelectedWeekFilter(e.target.value)}
                className="p-2 border text-xs outline-none rounded font-bold uppercase cursor-pointer"
                style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}
                id="weekly_analysis_filter"
              >
                <option value="all">ALL SIMULATED WAVES</option>
                {uniqueWeeks.map(wk => {
                  const parts = wk.split("_");
                  const label = parts.length === 2 
                    ? `${parts[0].replace("s", "SPLIT ").toUpperCase()}, ${parts[1].replace("w", "WEEK ").toUpperCase()}`
                    : wk.toUpperCase();
                  return (
                    <option key={wk} value={wk}>{label}</option>
                  );
                })}
              </select>
            </div>
          )}
        </div>
      </div>

      {allMatches.length > 0 && (
        <div className="flex border-b border-zinc-800 gap-1 pb-px" id="analysis_subtabs">
          <button
            onClick={() => setActiveSubTab("classification")}
            className={`px-4 py-2.5 text-xs font-bold uppercase transition-all border-b-2 tracking-wider font-mono cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === "classification"
                ? "border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/5 font-black"
                : "border-transparent text-zinc-400 hover:text-zinc-250"
            }`}
            id="subtab_classification_btn"
          >
            <Activity className="w-4 h-4" /> Typology & Deployment
          </button>
          <button
            onClick={() => setActiveSubTab("rivalry")}
            className={`px-4 py-2.5 text-xs font-bold uppercase transition-all border-b-2 tracking-wider font-mono cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === "rivalry"
                ? "border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/5 font-black"
                : "border-transparent text-zinc-400 hover:text-zinc-250"
            }`}
            id="subtab_rivalry_btn"
          >
            <Swords className="w-4 h-4 animate-pulse text-red-500" /> Rivalry Intelligence
          </button>
          <button
            onClick={() => setActiveSubTab("synergy")}
            className={`px-4 py-2.5 text-xs font-bold uppercase transition-all border-b-2 tracking-wider font-mono cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === "synergy"
                ? "border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/5 font-black"
                : "border-transparent text-zinc-400 hover:text-zinc-250"
            }`}
            id="subtab_synergy_btn"
          >
            <Flame className="w-4 h-4 animate-pulse text-amber-500" /> Synergy Heatmap
          </button>
        </div>
      )}

      {allMatches.length === 0 ? (
        <div className="p-12 border-2 border-dashed border-zinc-800 rounded-lg text-center font-bold text-xs" style={{ color: "var(--text)" }}>
          [NO HISTORICAL COMBAT LOGS READABLE inside split. EXECUTE REGULAR WEEK ENCOUNTERS FROM THE CONTROL ROOM DASHBOARD TO STREAM REAL-TIME GRID REPORT METRICS]
        </div>
      ) : activeSubTab === "classification" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="tactical_grid_analytics_grid">

          {/* Left Column: Engagement Typology Share */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            
            <div className="flex flex-col gap-1.5 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
              <div className="text-xs font-bold uppercase text-zinc-400 font-mono tracking-widest">TACTICAL ENGAGEMENT MATRIX</div>
              <p className="text-[11px] text-zinc-500 leading-snug">
                Processed <span className="font-extrabold text-zinc-300">{totalEngagements} individual combat actions</span> across <span className="font-extrabold text-zinc-300">{filteredMatches.length} simulated squads deployments</span> inside selected wave index.
              </p>
            </div>

            {/* Engagement Cards Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {engagementTypes.map((type) => {
                const statsForType = (() => {
                  if (type.id === "third_party") {
                    const active = [...matrixStats]
                      .filter(s => s.thirdPartyInvolvement > 0)
                      .sort((a, b) => b.thirdPartyInvolvement - a.thirdPartyInvolvement)
                      .slice(0, 3);
                    const successful = [...matrixStats]
                      .filter(s => s.thirdPartySuccess > 0)
                      .sort((a, b) => b.thirdPartySuccess - a.thirdPartySuccess)
                      .slice(0, 3);
                    const defending = [...matrixStats]
                      .filter(s => s.thirdPartyDefendAttempts > 0)
                      .sort((a, b) => {
                        if (b.thirdPartyDefendSuccess !== a.thirdPartyDefendSuccess) {
                          return b.thirdPartyDefendSuccess - a.thirdPartyDefendSuccess;
                        }
                        return (b.thirdPartyDefendAttempts > 0 ? (b.thirdPartyDefendSuccess / b.thirdPartyDefendAttempts) : 0) - (a.thirdPartyDefendAttempts > 0 ? (a.thirdPartyDefendSuccess / a.thirdPartyDefendAttempts) : 0);
                      })
                      .slice(0, 3);
                    return { active, successful, defending };
                  } else if (type.id === "ambush") {
                    const active = [...matrixStats]
                      .filter(s => s.ambushInvolvement > 0)
                      .sort((a, b) => b.ambushInvolvement - a.ambushInvolvement)
                      .slice(0, 3);
                    const successful = [...matrixStats]
                      .filter(s => s.ambushSuccess > 0)
                      .sort((a, b) => b.ambushSuccess - a.ambushSuccess)
                      .slice(0, 3);
                    const defending = [...matrixStats]
                      .filter(s => s.ambushDefendAttempts > 0)
                      .sort((a, b) => {
                        if (b.ambushDefendSuccess !== a.ambushDefendSuccess) {
                          return b.ambushDefendSuccess - a.ambushDefendSuccess;
                        }
                        return (b.ambushDefendAttempts > 0 ? (b.ambushDefendSuccess / b.ambushDefendAttempts) : 0) - (a.ambushDefendAttempts > 0 ? (a.ambushDefendSuccess / a.ambushDefendAttempts) : 0);
                      })
                      .slice(0, 3);
                    return { active, successful, defending };
                  } else if (type.id === "extraction") {
                    const active = [...matrixStats]
                      .filter(s => s.extractionInvolvement > 0)
                      .sort((a, b) => b.extractionInvolvement - a.extractionInvolvement)
                      .slice(0, 3);
                    const successful = [...matrixStats]
                      .filter(s => s.extractionSuccess > 0)
                      .sort((a, b) => b.extractionSuccess - a.extractionSuccess)
                      .slice(0, 3);
                    return { active, successful, defending: [] as typeof active };
                  } else { // duel
                    const active = [...matrixStats]
                      .filter(s => s.duelInvolvement > 0)
                      .sort((a, b) => b.duelInvolvement - a.duelInvolvement)
                      .slice(0, 3);
                    const successful = [...matrixStats]
                      .filter(s => s.duelSuccess > 0)
                      .sort((a, b) => b.duelSuccess - a.duelSuccess)
                      .slice(0, 3);
                    return { active, successful, defending: [] as typeof active };
                  }
                })();

                return (
                  <div 
                    key={type.id}
                    className="p-5 border flex flex-col justify-between gap-4 rounded-lg hover:shadow-lg transition-all hover:bg-black/10 duration-200"
                    style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.1)" }}
                    id={`tactical_card_${type.id}`}
                  >
                    <div className="flex flex-col gap-1.5 font-mono">
                      <div className="flex justify-between items-center">
                        <span className={`text-xs font-black uppercase tracking-wider ${type.textColor}`}>
                          {type.name}
                        </span>
                        <span className="text-zinc-500 text-[10px] font-extrabold">
                          {type.count} ENCOUNTERS
                        </span>
                      </div>

                      <div className="w-full bg-zinc-800 h-2 rounded mt-1 overflow-hidden relative border border-black/20">
                        <div 
                          className={`h-full bg-gradient-to-r ${type.color} rounded transition-all duration-500`}
                          style={{ width: `${type.percent}%` }}
                        />
                      </div>

                      <div className="flex justify-between items-center mt-1 text-[10px]">
                        <span className="text-zinc-400 font-semibold uppercase font-sans">TYPOLOGY SHARE:</span>
                        <span className="text-zinc-200 font-black">{type.percent.toFixed(1)}%</span>
                      </div>

                      <p className="text-[11px] text-zinc-400 font-sans leading-relaxed mt-2.5">
                        {type.description}
                      </p>

                      {/* Squad matrix performance ledgers */}
                      <div className="border-t border-zinc-800/80 pt-3.5 mt-2.5 flex flex-col gap-2.5 font-mono">
                        <span className="text-[9px] text-[#A7F3D0] tracking-wider font-extrabold uppercase flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5 text-emerald-400 font-bold" /> CO-SQUAD LEDGER (TOP PERFORMERS)
                        </span>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[9.5px]">
                          {/* Engaged */}
                          <div className="flex flex-col gap-1 p-2 rounded bg-zinc-950/45 border border-zinc-900/80">
                            <span className="text-zinc-500 font-extrabold uppercase text-[8px] tracking-wide block">Most Engaged</span>
                            {statsForType.active.length === 0 ? (
                              <span className="text-zinc-650 italic text-[9px]">No logs</span>
                            ) : (
                              statsForType.active.map((s, rank) => (
                                <div key={s.teamId} className="flex justify-between items-center text-[9px] truncate">
                                  <span className="text-zinc-300 font-bold truncate max-w-[70px]" title={s.name}>
                                    {rank + 1}. {s.name}
                                  </span>
                                  <span className="text-zinc-400 font-black shrink-0">
                                    {type.id === "third_party" ? s.thirdPartyInvolvement :
                                     type.id === "ambush" ? s.ambushInvolvement :
                                     type.id === "extraction" ? s.extractionInvolvement :
                                     s.duelInvolvement}x
                                  </span>
                                </div>
                              ))
                            )}
                          </div>

                          {/* Successful */}
                          <div className="flex flex-col gap-1 p-2 rounded bg-zinc-950/45 border border-zinc-900/80">
                            <span className="text-emerald-400 font-extrabold uppercase text-[8px] tracking-wide block">Most Successful</span>
                            {statsForType.successful.length === 0 ? (
                              <span className="text-zinc-650 italic text-[9px]">No logs</span>
                            ) : (
                              statsForType.successful.map((s, rank) => {
                                const successVal = type.id === "third_party" ? s.thirdPartySuccess :
                                                   type.id === "ambush" ? s.ambushSuccess :
                                                   type.id === "extraction" ? s.extractionSuccess :
                                                   s.duelSuccess;
                                                   
                                const attempts = type.id === "third_party" ? s.thirdPartyInvolvement :
                                                   type.id === "ambush" ? s.ambushInvolvement :
                                                   type.id === "extraction" ? s.extractionInvolvement :
                                                   s.duelInvolvement;
                                                   
                                const pct = attempts > 0 ? Math.round((successVal / attempts) * 100) : 0;
                                
                                return (
                                  <div key={s.teamId} className="flex justify-between items-center text-[9px] truncate">
                                    <span className="text-zinc-350 font-bold truncate max-w-[70px]" title={s.name}>
                                      {rank + 1}. {s.name}
                                    </span>
                                    <span className="text-emerald-400 font-black shrink-0" title={`${successVal} out of ${attempts}`}>
                                      {successVal} <span className="text-[7.5px] text-zinc-500 font-medium">({pct}%)</span>
                                    </span>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          {/* Defending (or alternative customized Stat) */}
                          {(type.id === "third_party" || type.id === "ambush") ? (
                            <div className="flex flex-col gap-1 p-2 rounded bg-zinc-950/45 border border-zinc-900/80">
                              <span className="text-rose-400 font-extrabold uppercase text-[8px] tracking-wide block">Ambush Shield</span>
                              {statsForType.defending.length === 0 ? (
                                <span className="text-zinc-650 italic text-[9px]">No logs</span>
                              ) : (
                                statsForType.defending.map((s, rank) => {
                                  const defSuccess = type.id === "third_party" ? s.thirdPartyDefendSuccess : s.ambushDefendSuccess;
                                  const defAttempts = type.id === "third_party" ? s.thirdPartyDefendAttempts : s.ambushDefendAttempts;
                                  const pct = defAttempts > 0 ? Math.round((defSuccess / defAttempts) * 100) : 0;

                                  return (
                                    <div key={s.teamId} className="flex justify-between items-center text-[9px] truncate">
                                      <span className="text-zinc-350 font-bold truncate max-w-[70px]" title={s.name}>
                                        {rank + 1}. {s.name}
                                      </span>
                                      <span className="text-rose-400 font-black shrink-0" title={`${defSuccess}/${defAttempts} defended`}>
                                        {defSuccess}/{defAttempts} <span className="text-[7px] text-zinc-500 font-medium font-normal">({pct}%)</span>
                                      </span>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          ) : type.id === "extraction" ? (
                            <div className="flex flex-col gap-1 p-2 rounded bg-zinc-950/45 border border-zinc-900/80">
                              <span className="text-pink-400 font-extrabold uppercase text-[8px] tracking-wide block">Hot Standoffs</span>
                              {[...matrixStats]
                                .filter(s => s.extractionBlocked > 0)
                                .sort((a,b) => b.extractionBlocked - a.extractionBlocked)
                                .slice(0, 3)
                                .length === 0 ? (
                                  <span className="text-zinc-650 italic text-[9px]">None</span>
                                ) : (
                                  [...matrixStats]
                                    .filter(s => s.extractionBlocked > 0)
                                    .sort((a,b) => b.extractionBlocked - a.extractionBlocked)
                                    .slice(0, 3)
                                    .map((s, rank) => (
                                      <div key={s.teamId} className="flex justify-between items-center text-[9px] truncate">
                                        <span className="text-zinc-350 font-bold truncate max-w-[70px]" title={s.name}>
                                          {rank + 1}. {s.name}
                                        </span>
                                        <span className="text-pink-400 font-black shrink-0">
                                          {s.extractionBlocked}x
                                        </span>
                                      </div>
                                    ))
                                )
                              }
                            </div>
                          ) : (
                            // Duels - High Tier DMG
                            <div className="flex flex-col gap-1 p-2 rounded bg-zinc-950/45 border border-zinc-900/80">
                              <span className="text-cyan-400 font-extrabold uppercase text-[8px] tracking-wide block">Apex Gunfight</span>
                              {[...matrixStats]
                                .map(s => {
                                  let totalDmgInDuels = 0;
                                  let matchCount = 0;
                                  filteredMatches.forEach(({ match }) => {
                                    if (match.teamResults[s.teamId]) {
                                      totalDmgInDuels += match.teamResults[s.teamId].damageDealt || 0;
                                      matchCount++;
                                    }
                                  });
                                  const avgDmg = matchCount > 0 ? Math.round(totalDmgInDuels / matchCount) : 0;
                                  return { ...s, avgDmg };
                                })
                                .filter(s => s.avgDmg > 0)
                                .sort((a,b) => b.avgDmg - a.avgDmg)
                                .slice(0, 3)
                                .length === 0 ? (
                                  <span className="text-zinc-650 italic text-[9px]">No data</span>
                                ) : (
                                  [...matrixStats]
                                    .map(s => {
                                      let totalDmgInDuels = 0;
                                      let matchCount = 0;
                                      filteredMatches.forEach(({ match }) => {
                                        if (match.teamResults[s.teamId]) {
                                          totalDmgInDuels += match.teamResults[s.teamId].damageDealt || 0;
                                          matchCount++;
                                        }
                                      });
                                      const avgDmg = matchCount > 0 ? Math.round(totalDmgInDuels / matchCount) : 0;
                                      return { ...s, avgDmg };
                                    })
                                    .filter(s => s.avgDmg > 0)
                                    .sort((a,b) => b.avgDmg - a.avgDmg)
                                    .slice(0, 3)
                                    .map((s, rank) => (
                                      <div key={s.teamId} className="flex justify-between items-center text-[9px] truncate">
                                        <span className="text-zinc-350 font-bold truncate max-w-[70px]" title={s.name}>
                                          {rank + 1}. {s.name}
                                        </span>
                                        <span className="text-cyan-400 font-black shrink-0">
                                          {(s.avgDmg / 1000).toFixed(1)}k
                                        </span>
                                      </div>
                                    ))
                                )
                              }
                            </div>
                          )}
                        </div>
                      </div>

                    </div>

                    <div className="p-3 bg-zinc-950/45 border-l-2 border-dashed border-zinc-800 rounded text-[10px] text-zinc-500 leading-relaxed font-sans">
                      <span className="font-mono text-zinc-300 font-black tracking-wider uppercase block mb-1">CO-ORDINATORS ADVISORY</span>
                      {type.advice}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Aggregated Class Efficiency Heatmap */}
            <div className="p-5 border rounded-lg flex flex-col gap-4" style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.15)" }}>
              <div className="flex justify-between items-center border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-zinc-300 font-mono">CLASS DEPLOYMENT INVOLVEMENT SCALING</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">Aggregated kill-vs-death frequency ratios parsed within active combat strings.</div>
                </div>
                <Flame className="w-4 h-4 text-orange-500 animate-pulse shrink-0" />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                {Object.values(ClassType).map((cClass) => {
                  const kills = classKills[cClass] || 0;
                  const deaths = classDeaths[cClass] || 0;
                  const ratio = deaths > 0 ? (kills / deaths) : kills;
                  const isPositive = ratio >= 1.0;

                  return (
                    <div 
                      key={cClass}
                      className="p-3 border rounded-md flex flex-col items-center justify-center text-center gap-1 font-mono hover:scale-[1.02] transition-transform duration-100"
                      style={{ backgroundColor: "rgba(0,0,0,0.15)", borderColor: "rgba(255,255,255,0.08)" }}
                    >
                      <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none block">{getClassAbbrev(cClass)}</span>
                      <span className="text-xs font-bold text-zinc-300 uppercase leading-snug truncate max-w-full" title={cClass}>
                        {cClass}
                      </span>
                      
                      <div className="text-[14px] mt-1 font-black text-white">
                        {kills}<span className="text-[9px] text-zinc-500 font-medium font-sans"> / </span>{deaths}
                      </div>
                      
                      <span className={`text-[8.5px] px-1 rounded font-black mt-1 ${isPositive ? "text-emerald-400 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10"}`}>
                        K/D: {ratio.toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Right Column: Strategic Hotspots & Leaderboard */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            
            {/* Character Class Pick Rates Tile */}
            <div className="p-5 border flex flex-col gap-4 rounded-lg" style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.15)" }} id="class_pick_rates_tile">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                <div>
                  <span className="text-[8.5px] text-indigo-400 font-extrabold tracking-widest uppercase block font-mono">⚡ META METRICS</span>
                  <h3 className="text-xs font-black uppercase text-zinc-100 font-mono mt-0.5">CLASS DEPLOYMENT PERCENT</h3>
                </div>
                
                {/* League Segment Selector */}
                <div className="flex bg-zinc-950 p-[3px] rounded border border-zinc-900 text-[10px] uppercase font-bold font-mono self-start sm:self-center">
                  <button
                    onClick={() => setClassPickFilter("all")}
                    className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                      classPickFilter === "all" ? "bg-indigo-500/10 text-indigo-400 font-extrabold" : "text-zinc-500 hover:text-zinc-350"
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setClassPickFilter("pro")}
                    className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                      classPickFilter === "pro" ? "bg-indigo-500/10 text-indigo-400 font-extrabold" : "text-zinc-500 hover:text-zinc-350"
                    }`}
                  >
                    Pro
                  </button>
                  <button
                    onClick={() => setClassPickFilter("junior")}
                    className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                      classPickFilter === "junior" ? "bg-indigo-500/10 text-indigo-400 font-extrabold" : "text-zinc-500 hover:text-zinc-350"
                    }`}
                  >
                    Junior
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 font-mono text-xs">
                {classPickRates.totalMatchPicks === 0 ? (
                  <div className="py-8 text-center text-zinc-500 text-[11px] leading-relaxed">
                    [NO SQUAD PICKS RECORDED FOR THE ELECTED COMBAT FILTER]
                  </div>
                ) : (
                  sortedClassPicks.map(({ cls, count, percent }) => {
                    const style = getClassStyle(cls);
                    
                    return (
                      <div key={cls} className="flex flex-col gap-1.5" id={`pick_rate_row_${cls.toLowerCase()}`}>
                        <div className="flex justify-between items-center text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs">{style.icon}</span>
                            <span className={`font-bold uppercase ${style.color} truncate`}>
                              {style.title}
                            </span>
                            <span className="text-[9px] text-zinc-500 font-semibold uppercase block px-1 bg-zinc-900 border border-zinc-950/80 rounded">
                              {getClassAbbrev(cls)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-[10px] shrink-0 text-zinc-400">
                            <span className="font-bold text-zinc-200">{count}</span>
                            <span className="text-zinc-650">picks</span>
                            <span className="text-zinc-650 px-0.5">&bull;</span>
                            <span className="font-extrabold text-[var(--accent)]">{percent.toFixed(1)}%</span>
                          </div>
                        </div>

                        {/* Progress visualizer */}
                        <div className="w-full bg-zinc-950 h-2 rounded overflow-hidden relative border border-zinc-900">
                          <motion.div 
                            className={`h-full ${style.barColor} rounded scale-y-[1.02]`}
                            initial={{ width: 0 }}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              
              <div className="p-2.5 bg-zinc-950/50 border border-zinc-900 rounded text-[9px] text-zinc-450 leading-relaxed font-sans text-zinc-400">
                <span className="font-mono text-indigo-400 font-black tracking-wider uppercase block mb-0.5">META INTELLIGENCE</span>
                Showing distribution out of <span className="font-semibold text-zinc-200">{classPickRates.totalMatchPicks} player class placements</span> based on live team setups under the selected filter.
              </div>
            </div>

            {/* Tactical Aggression Leaderboard */}
            <div className="p-5 border flex flex-col gap-4 rounded-lg" style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.15)" }}>
              <div>
                <span className="text-[8px] text-rose-500 font-extrabold tracking-widest uppercase block font-mono">★ FIREPOWER LEDGER</span>
                <h3 className="text-sm font-black uppercase text-zinc-100 font-mono mt-0.5">MOST COMBAT-ACTIVE FRANCHISES</h3>
                <p className="text-[10px] text-zinc-500 mt-1">Aggressive rosters account for largest grid friction occurrences.</p>
              </div>

              <div className="flex flex-col gap-2">
                {sortedAggressiveTeams.map((t, idx) => (
                  <div 
                    key={t.name}
                    className="p-3 border rounded-md flex items-center justify-between gap-2 font-mono text-xs"
                    style={{ backgroundColor: "rgba(0,0,0,0.1)", borderColor: "rgba(255,255,255,0.06)" }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-black text-rose-500 opacity-85">#0{idx + 1}</span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-zinc-200 uppercase truncate leading-tight font-sans">{t.name}</span>
                        <span className="text-[9px] text-zinc-500 block">{t.occurrences} matches logs</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <span className="text-zinc-100 font-black text-sm">{t.kills} Kills</span>
                      <span className="text-[9px] text-zinc-500 font-sans tracking-wide">{(t.damage / 1000).toFixed(1)}k DMG</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tactical Grid Safety Guide */}
            <div className="p-5 border-2 border-dashed rounded-lg flex flex-col gap-3 font-mono text-xs" style={{ borderColor: "var(--text)" }}>
              <div className="flex items-center gap-1.5 text-zinc-300 font-extrabold">
                <HelpCircle className="w-4 h-4 shrink-0 text-amber-500" />
                <span>GRID INTEL TERMINAL RE-ROUTE</span>
              </div>
              <p className="text-zinc-400 font-sans text-[11px] leading-relaxed">
                Firefight typology determines contract survival rate indices. Third parties represent the single greatest variable component.
              </p>
              <div className="flex flex-col gap-1.5 text-[10px] text-zinc-400 border-t border-dashed border-zinc-800 pt-2.5">
                <div className="flex items-start gap-1">
                  <span className="text-amber-500 shrink-0 font-extrabold">&bull;</span>
                  <span><strong>Grid Noise Calibration:</strong> Keep firefights under 45 seconds to bypass third-party intercepts.</span>
                </div>
                <div className="flex items-start gap-1">
                  <span className="text-amber-500 shrink-0 font-extrabold">&bull;</span>
                  <span><strong>Exfil Evac Protocol:</strong> Initiate signal flare from high ground to track extraction standby ambushes.</span>
                </div>
              </div>
            </div>

          </div>

        </div>
      ) : activeSubTab === "synergy" ? (
        <div className="flex flex-col gap-6 animate-fade-in" id="team_synergy_heatmap_tab">
          
          {/* Section Indicator */}
          <div className="flex flex-col gap-1.5 border-b pb-3" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
            <div className="text-xs font-bold uppercase text-zinc-400 font-mono tracking-widest flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-500 animate-pulse" /> 
              TEAM CO-EFFICIENCY CLUSTERED HEATMAP
            </div>
            <p className="text-[11px] text-zinc-500 leading-snug">
              Analytically maps roster interactions based on active character classes, average combat attributes, and team cohesiveness profiles. Click raw cell coords to run simulated face-off forecasts.
            </p>
          </div>

          {/* Interactive Guide / Legend Box */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-lg bg-zinc-950/40 border border-zinc-900 border-dashed text-xs">
            <div className="flex flex-col gap-1.5">
              <span className="font-extrabold text-rose-500 uppercase tracking-widest text-[9px] font-mono flex items-center gap-1">
                💥 HYPER-OFFENSIVE (AGGR)
              </span>
              <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                Driven by <strong>Assault & Assassin</strong> roles. Excels in rapid engagement pressure and direct 1-on-1 firefights.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-extrabold text-emerald-400 uppercase tracking-widest text-[9px] font-mono flex items-center gap-1">
                🛡️ FORTIFIED (DEF)
              </span>
              <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                Anchored by <strong>Sentinel & Bandage</strong> profiles. Prioritizes shield absorption, health recovery, and late evacuations.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-extrabold text-amber-500 uppercase tracking-widest text-[9px] font-mono flex items-center gap-1">
                📡 SURVEILLANCE Intel (TACT)
              </span>
              <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                Enabled by <strong>Recon & Glitch</strong> units. Exploits electronic interference, ambush coordinates, and rotation denial.
              </p>
            </div>
            <div className="flex flex-col justify-center border-l border-zinc-850 pl-3 md:pl-4">
              <span className="font-bold text-zinc-300 font-mono text-[9px] uppercase tracking-wide">HEATMAP SHADING REFERENCE:</span>
              <div className="flex flex-wrap gap-2.5 mt-2 font-mono text-[9px] text-zinc-400">
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-emerald-700 border border-emerald-600 rounded"></span>
                  <span>Row Win Favored (&gt;55%)</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-neutral-800 rounded"></span>
                  <span>Stalemate (50%)</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-rose-900 border border-rose-850 rounded"></span>
                  <span>Row Down Odds (&lt;45%)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Matrix & Double-sided Dashboard Split */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            
            {/* Heatmap Matrix Block */}
            <div className="xl:col-span-12 p-5 border rounded-lg flex flex-col gap-5 bg-black/20" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
              <div className="flex justify-between items-center border-b border-zinc-900 pb-2">
                <span className="font-mono text-xs font-extrabold uppercase tracking-wide text-zinc-300">
                  GRID MATRIX: ROW VS COLUMN FACE-OFF ODDS
                </span>
                <span className="text-[9.5px] font-mono text-zinc-500 font-medium">
                  Respects active '{selectedSeriesFilter.toUpperCase()}' Series criteria in real-time.
                </span>
              </div>

              {/* Matrix Layout */}
              <div className="overflow-x-auto scrollbar-thin pb-2" id="heatmap_grid_scroll_container">
                <div className="min-w-[700px] flex flex-col font-mono text-[10px]">
                  
                  {/* Column Header Row */}
                  <div className="flex items-center text-center">
                    {/* Dummy corner cell */}
                    <div className="w-[140px] text-left shrink-0 text-zinc-500 text-[9px] uppercase font-bold tracking-wider">
                      ROW VS COL
                    </div>
                    <div className="flex flex-1 justify-around">
                      {activeSeriesTeams.map(tCol => (
                        <div key={tCol.id} className="w-[60px] truncate text-center font-bold text-zinc-400 uppercase text-[9px] select-none" title={tCol.name}>
                          {tCol.abbreviation || tCol.name.substring(0, 4)}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rows Grid */}
                  <div className="flex flex-col gap-1.5 mt-2">
                    {activeSeriesTeams.map((tRow) => {
                      const pRow = teamPlaystyleProfiles[tRow.id];
                      return (
                        <div key={tRow.id} className="flex items-center select-none py-1 hover:bg-white/5 rounded transition-all">
                          
                          {/* Row Team Label */}
                          <div className="w-[140px] font-bold text-zinc-200 uppercase truncate shrink-0 pr-2 flex items-center gap-1.5" title={tRow.name}>
                            <span className="text-[9px] shrink-0 opacity-80" style={{ color: pRow?.playstyleTheme.color }}>
                              {pRow?.playstyleTheme.icon}
                            </span>
                            <span className="truncate text-zinc-300 font-bold">{tRow.name}</span>
                          </div>

                          {/* Columns */}
                          <div className="flex flex-1 justify-around">
                            {activeSeriesTeams.map((tCol) => {
                              const isSelf = tRow.id === tCol.id;
                              const probRow = isSelf ? 50 : getMatchupWinProbability(tRow.id, tCol.id);
                              
                              // Shading logic
                              let bgClass = "bg-zinc-900/60 text-zinc-500 border-zinc-950";
                              let borderClass = "border border-zinc-950/40";
                              let hoveredBorder = "hover:border-zinc-300 hover:scale-105 cursor-pointer";

                              if (!isSelf) {
                                if (probRow > 62) {
                                  bgClass = "bg-emerald-700 text-emerald-100 font-extrabold border-emerald-600";
                                  borderClass = "border border-emerald-600";
                                } else if (probRow > 52) {
                                  bgClass = "bg-teal-900 text-teal-200 font-bold border-teal-800";
                                  borderClass = "border border-teal-800";
                                } else if (probRow >= 48) {
                                  bgClass = "bg-neutral-800 text-zinc-300 border-neutral-700";
                                  borderClass = "border border-neutral-700";
                                } else if (probRow >= 38) {
                                  bgClass = "bg-rose-950 text-rose-300 border-rose-900";
                                  borderClass = "border border-rose-900/40";
                                } else {
                                  bgClass = "bg-rose-900 text-rose-100 font-extrabold border-rose-800";
                                  borderClass = "border border-rose-800";
                                }
                              }

                              const currentAId = heatmapSelectedTeamAId && activeSeriesTeams.some(t => t.id === heatmapSelectedTeamAId)
                                ? heatmapSelectedTeamAId
                                : (activeSeriesTeams[0]?.id || "");
                              const currentBId = heatmapSelectedTeamBId && activeSeriesTeams.some(t => t.id === heatmapSelectedTeamBId)
                                ? heatmapSelectedTeamBId
                                : (activeSeriesTeams[1]?.id || "");

                              const isActiveSelection = (tRow.id === currentAId && tCol.id === currentBId);

                              if (isActiveSelection) {
                                bgClass += " ring-2 ring-amber-500 scale-105 z-10";
                              }

                              return (
                                <button
                                  key={tCol.id}
                                  onClick={() => {
                                    if (!isSelf) {
                                      setHeatmapSelectedTeamAId(tRow.id);
                                      setHeatmapSelectedTeamBId(tCol.id);
                                    }
                                  }}
                                  disabled={isSelf}
                                  className={`w-[60px] py-1.5 text-center text-[10.5px] rounded transition-all duration-150 ${bgClass} ${borderClass} ${isSelf ? "opacity-35 cursor-not-allowed" : hoveredBorder}`}
                                  id={`heatmap_cell_${tRow.id}_${tCol.id}`}
                                  title={isSelf ? "Self alignment matrix" : `${tRow.name} has ${probRow}% chance to beat ${tCol.name}`}
                                >
                                  {isSelf ? "—" : `${probRow}%`}
                                </button>
                              );
                            })}
                          </div>

                        </div>
                      );
                    })}
                  </div>

                </div>
              </div>

              <div className="text-[10px] text-zinc-500 leading-snug font-mono italic">
                💡 Tip: Click any win probability cell with percentages to lock that direct matchup into the Detailed Face-off Synergy Analyzer below.
              </div>
            </div>

            {/* Dynamic Forecast Analyzer Dashboard Side-by-Side Panel */}
            {(() => {
              const activeIdA = heatmapSelectedTeamAId && activeSeriesTeams.some(t => t.id === heatmapSelectedTeamAId)
                ? heatmapSelectedTeamAId
                : (activeSeriesTeams[0]?.id || "");
              const activeIdB = heatmapSelectedTeamBId && activeSeriesTeams.some(t => t.id === heatmapSelectedTeamBId)
                ? heatmapSelectedTeamBId
                : (activeSeriesTeams[1]?.id || "");

              const pA = teamPlaystyleProfiles[activeIdA];
              const pB = teamPlaystyleProfiles[activeIdB];

              if (!pA || !pB) {
                return (
                  <div className="xl:col-span-12 p-6 border rounded-lg text-center font-bold text-zinc-400 bg-zinc-950/20">
                    [PLEASE SELECT VALID ROW AND COLUMN COORDINATES FROM THE HEATMATRIX ABOVE TO STREAM FACE-OFF FORECAST DATA]
                  </div>
                );
              }

              const probA = getMatchupWinProbability(activeIdA, activeIdB);
              const probB = 100 - probA;

              // Generate a dynamic strategy advisory paragraph based on classes
              const getAdvisoryText = (profA: typeof pA, profB: typeof pB) => {
                const subAdv: string[] = [];
                
                // Check class counters
                const sentA = profA.classCounts[ClassType.SENTINEL] || 0;
                const assB = profB.classCounts[ClassType.ASSAULT] || 0;
                const asisB = profB.classCounts[ClassType.ASSASSIN] || 0;

                if (sentA > 0 && (assB > 0 || asisB > 0)) {
                  subAdv.push(`[SENTINEL BARRIER CONTROLS]: ${profA.name}'s Sentinel barricades can absorb and blunt ${profB.name}'s brute force dual-Assault entry angles.`);
                }

                const recB = profB.classCounts[ClassType.RECON] || 0;
                const gltA = profA.classCounts[ClassType.GLITCH] || 0;
                if (gltA > 0 && recB > 0) {
                  subAdv.push(`[INTERFACE DECRYPTION]: ${profA.name}'s Glitch scramblers can neutralize and override ${profB.name}'s Recon coordinate radars.`);
                }

                const assA = profA.classCounts[ClassType.ASSAULT] || 0;
                const bndB = profB.classCounts[ClassType.BANDAGE] || 0;
                if (assA > 1 && bndB > 0) {
                  subAdv.push(`[VANGUARD INITIATIVE]: ${profA.name}'s multi-Assault line-up can aggressively pierce ${profB.name}'s defensive medic recovery grids.`);
                }

                if (subAdv.length === 0) {
                  subAdv.push(`Standard tactical roster confrontation. Performance depends heavily on micro movement parameters and coordinate placement.`);
                }

                return subAdv.join(" ");
              };

              const getPlaystyleName = (pType: string) => {
                if (pType === "Aggressive") return "Hyper-Offensive Vanguard";
                if (pType === "Defensive") return "Fortified Turtledome";
                if (pType === "Tactical") return "Disruptive Intelligence";
                return "Balanced Assembly";
              };

              return (
                <div 
                  className="xl:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5 p-6 border rounded-lg bg-zinc-950/60 shadow-xl"
                  style={{ borderColor: "rgba(255,255,255,0.12)" }}
                  id="dashboard_feud_synergy_hud"
                >
                  
                  {/* Detailed Team A Slot (Left) */}
                  <div className="lg:col-span-4 p-4 border rounded bg-zinc-950/80 flex flex-col gap-4 border-zinc-900" id={"synergy_slot_" + activeIdA}>
                    <div className="flex items-center gap-2 border-b border-zinc-900 pb-2">
                      <span className="text-xl">{pA.playstyleTheme.icon}</span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs text-zinc-550 font-mono tracking-widest uppercase font-extrabold">TEAM ALPHA (ROW)</span>
                        <h4 className="text-base font-black text-zinc-100 uppercase truncate leading-tight tracking-tight">
                          {pA.name}
                        </h4>
                      </div>
                    </div>

                    {/* Playstyle Tag */}
                    <div className={`p-2.5 rounded border text-[10.5px] leading-relaxed ${pA.playstyleTheme.color} ${pA.playstyleTheme.bg} ${pA.playstyleTheme.border}`}>
                      <span className="font-extrabold uppercase font-mono block mb-1">
                        ★ {getPlaystyleName(pA.primaryPlaystyle)}
                      </span>
                      <span className="font-sans text-zinc-400 font-normal leading-relaxed">{pA.playstyleTheme.desc}</span>
                    </div>

                    {/* Class metrics split */}
                    <div className="flex flex-col gap-1.5 font-mono text-[9px] bg-black/40 p-2.5 rounded border border-zinc-900/60">
                      <span className="font-bold text-zinc-400 uppercase tracking-wide block mb-1">TACTICAL CLASS INTENSITY</span>
                      {Object.entries(pA.classCounts).map(([cl, count]) => {
                        const cnt = Number(count);
                        if (cnt === 0) return null;
                        return (
                          <div key={cl} className="flex justify-between items-center py-0.5 text-zinc-350">
                            <span className="uppercase text-[9.5px] font-semibold">{cl}:</span>
                            <span className="font-bold bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 text-[10px]">
                              {cnt} unit{cnt > 1 ? "s" : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Attributes list */}
                    <div className="flex flex-col gap-2 font-mono text-[10px]">
                      <span className="font-bold text-zinc-450 uppercase tracking-widest block text-[9px]">TACTICAL PROFILE SCORES</span>
                      
                      {/* Aggression bar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[9px] text-zinc-500">
                          <span>AGGRESSIVE FREQ:</span>
                          <span className="text-rose-450 text-rose-500 font-black">{pA.scores.aggressive}%</span>
                        </div>
                        <div className="w-full bg-zinc-900 h-1 mt-0.5 rounded overflow-hidden">
                          <div className="h-full bg-rose-500" style={{ width: `${pA.scores.aggressive}%` }} />
                        </div>
                      </div>

                      {/* Defense bar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[9px] text-zinc-500">
                          <span>DEFENSIVE STABILITY:</span>
                          <span className="text-emerald-400 font-black">{pA.scores.defensive}%</span>
                        </div>
                        <div className="w-full bg-zinc-900 h-1 mt-0.5 rounded overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${pA.scores.defensive}%` }} />
                        </div>
                      </div>

                      {/* Tactical bar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[9px] text-zinc-500">
                          <span>INTEL DISRUPTION:</span>
                          <span className="text-amber-500 font-black">{pA.scores.tactical}%</span>
                        </div>
                        <div className="w-full bg-zinc-900 h-1 mt-0.5 rounded overflow-hidden">
                          <div className="h-full bg-amber-500" style={{ width: `${pA.scores.tactical}%` }} />
                        </div>
                      </div>
                    </div>

                    {/* Core stats average */}
                    <div className="grid grid-cols-2 gap-2 font-mono text-[9px] pt-2 border-t border-zinc-900">
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">AVG AIM:</span>
                        <span className="text-zinc-300 font-black">{pA.attributesAvg.aim}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">AVG COORD:</span>
                        <span className="text-zinc-300 font-black">{pA.attributesAvg.teamwork}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">AVG DEPLOY:</span>
                        <span className="text-zinc-300 font-black">{pA.attributesAvg.movement}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">CHEMISTRY:</span>
                        <span className="text-zinc-300 font-black">{pA.chemistry}</span>
                      </div>
                    </div>

                  </div>

                  {/* Clash Synergy Midpoint (Center) */}
                  <div className="lg:col-span-4 flex flex-col items-center justify-between gap-5 p-4 bg-zinc-950/20 border border-zinc-900 rounded select-none text-center">
                    
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-mono text-[9px] font-extrabold text-amber-500 uppercase tracking-widest leading-none animate-pulse">
                        ★ DIRECT FORECAST RATINGS ★
                      </span>
                      <h4 className="font-mono text-[10px] text-zinc-500 uppercase font-bold tracking-wide mt-1">
                        SYNERGY COEFFICIENT MODEL
                      </h4>
                    </div>

                    {/* Circular Comparison Bar layout */}
                    <div className="w-full flex flex-col gap-3 font-mono">
                      
                      <div className="relative flex justify-center items-center py-2">
                        {/* Comparison display */}
                        <div className="flex items-baseline gap-1.5 bg-black/50 px-6 py-2.5 border border-zinc-900 rounded-full shadow-inner z-10">
                          <span className="text-2xl font-black text-emerald-400" id="chance_a">{probA}%</span>
                          <span className="text-xs text-zinc-550 font-semibold uppercase">vs</span>
                          <span className="text-2xl font-black text-rose-500 inline-block scale-95 opacity-85" id="chance_b">{probB}%</span>
                        </div>
                      </div>

                      {/* Combined probability bar */}
                      <div className="w-full bg-rose-600 h-2.5 rounded-full overflow-hidden border border-black/50 relative flex mt-1">
                        <div 
                          className="h-full bg-emerald-500 transition-all duration-300 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                          style={{ width: `${probA}%` }}
                        />
                      </div>

                      <div className="flex justify-between items-center text-[9px] text-zinc-500 font-bold px-1 uppercase mt-1">
                        <span className="text-emerald-400">Alpha Win Probability</span>
                        <span className="text-rose-450 text-rose-500">Beta Win Probability</span>
                      </div>
                    </div>

                    {/* Detailed Synergy Clash explanation text block */}
                    <div className="py-3 px-3.5 border border-dashed border-zinc-850 bg-black/45 rounded text-[11.5px] leading-relaxed font-sans text-zinc-400 text-left">
                      <span className="font-mono text-[9px] font-extrabold tracking-widest uppercase text-zinc-200 block mb-1 border-b border-zinc-900 pb-1">
                        CLASH METRIC SYNERGY ANALYSIS
                      </span>
                      {(() => {
                        // Custom Rock-Paper-Scissors cycle text
                        const getSynergyInteractionText = (profA: typeof pA, profB: typeof pB) => {
                          if (profA.primaryPlaystyle === "Aggressive" && profB.primaryPlaystyle === "Defensive") {
                            return `Sustained Siege: The high burst damage of ${profA.name}'s Assault/Assassin roles clashing against the resilient, fortified shells of ${profB.name}'s Sentinels and Medics. ${profB.name} will look to absorb the opening salvo to force a late, utility-drained extraction check, while ${profA.name} attempts instant squad wipeouts.`;
                          }
                          if (profA.primaryPlaystyle === "Defensive" && profB.primaryPlaystyle === "Aggressive") {
                            return `Fortress vs Storm: ${profA.name} anchors their coordinates with sturdy Sentinels and support healing, looking to blunt the aggressive, fast-paced duels of ${profB.name}'s dual Assault units. Direct 1v1 gunfights heavily favor ${profB.name}, but prolonged standoffs and escape checks favor ${profA.name}.`;
                          }
                          if (profA.primaryPlaystyle === "Aggressive" && profB.primaryPlaystyle === "Tactical") {
                            return `Stealth Traps: ${profA.name} seeks straight, direct firefight duels, but ${profB.name}'s heavy Recon surveillance and Glitch system scramblers allow them to predict rotative lines, avoid direct line-of-sight exposure, and execute surgical third-party ambushes.`;
                          }
                          if (profA.primaryPlaystyle === "Tactical" && profB.primaryPlaystyle === "Aggressive") {
                            return `Tracer Countermeasures: ${profA.name} deploys Recon sensors and Glitch decrypters to read movement indicators and delay direct clash engagements. ${profB.name}'s dominant Assault classes want to force immediate close-quarters battles where stealth tools are rendered useless.`;
                          }
                          if (profA.primaryPlaystyle === "Defensive" && profB.primaryPlaystyle === "Tactical") {
                            return `Cold War: A highly methodological standoff match. ${profA.name} establishes defensive bunkers and slow recovery cycles, while ${profB.name} uses Glitch nodes to blind sensors and Recon sweeps to pick apart coverage pockets. It will come down to critical extraction timing.`;
                          }
                          if (profA.primaryPlaystyle === "Tactical" && profB.primaryPlaystyle === "Defensive") {
                            return `Sensor Disruption: ${profA.name} uses hackers and movement trackers to scout out the rigid, fortified defenses of ${profB.name}. By disabling bunker traps with Glitch nodes and picking off rotation angles, ${profA.name} attempts to dismantle the fortress piecemeal.`;
                          }
                          if (profA.primaryPlaystyle === profB.primaryPlaystyle) {
                            if (profA.primaryPlaystyle === "Aggressive") {
                              return `Volatile Shootout: Both rosters employ raw firepower. Expect highly explosive, rapid engagements with little defensive cover. The team with superior Aim and cleaner weapon hardware will completely dominate the lobby.`;
                            }
                            if (profA.primaryPlaystyle === "Defensive") {
                              return `Attrition War: A slow, high-shield, low-kill encounter. Both squads prioritize holding secure choke chokepoints and healing. Rounds will consistently trigger deep, late standoffs with wins decided by tiny margin differentials.`;
                            }
                            if (profA.primaryPlaystyle === "Tactical") {
                              return `Cybernetic Chess: A battle of pure information. Both teams rely on heavy sensor coverage and electronic disruption. Expect early rotation decoys, constant radar sweeping, and sudden stealth ambushes.`;
                            }
                          }
                          return "Balanced Strategic Engagement: Both squads possess highly versatile configurations. The battle will be decided by standard combat mechanics, tactical coordination, and situational map modifiers.";
                        };
                        return getSynergyInteractionText(pA, pB);
                      })()}
                    </div>

                    {/* Advisors recommended countermeasures */}
                    <div className="p-3 bg-rose-500/5 text-rose-450 border border-rose-500/10 rounded-md text-[10.5px] leading-relaxed text-left font-sans">
                      <span className="font-mono text-[9px] font-black text-rose-400 tracking-wider uppercase block mb-1">
                        ADVISORS CORE TACTICS RECOMMENDED:
                      </span>
                      {getAdvisoryText(pA, pB)}
                    </div>

                  </div>

                  {/* Detailed Team B Slot (Right) */}
                  <div className="lg:col-span-4 p-4 border rounded bg-zinc-950/80 flex flex-col gap-4 border-zinc-900" id={"synergy_slot_" + activeIdB}>
                    <div className="flex items-center gap-2 border-b border-zinc-900 pb-2">
                      <span className="text-xl">{pB.playstyleTheme.icon}</span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs text-zinc-550 font-mono tracking-widest uppercase font-extrabold">TEAM BETA (COLUMN)</span>
                        <h4 className="text-base font-black text-zinc-100 uppercase truncate leading-tight tracking-tight">
                          {pB.name}
                        </h4>
                      </div>
                    </div>

                    {/* Playstyle Tag */}
                    <div className={`p-2.5 rounded border text-[10.5px] leading-relaxed ${pB.playstyleTheme.color} ${pB.playstyleTheme.bg} ${pB.playstyleTheme.border}`}>
                      <span className="font-extrabold uppercase font-mono block mb-1">
                        ★ {getPlaystyleName(pB.primaryPlaystyle)}
                      </span>
                      <span className="font-sans text-zinc-400 font-normal leading-relaxed">{pB.playstyleTheme.desc}</span>
                    </div>

                    {/* Class metrics split */}
                    <div className="flex flex-col gap-1.5 font-mono text-[9px] bg-black/40 p-2.5 rounded border border-zinc-900/60">
                      <span className="font-bold text-zinc-400 uppercase tracking-wide block mb-1">TACTICAL CLASS INTENSITY</span>
                      {Object.entries(pB.classCounts).map(([cl, count]) => {
                        const cnt = Number(count);
                        if (cnt === 0) return null;
                        return (
                          <div key={cl} className="flex justify-between items-center py-0.5 text-zinc-350">
                            <span className="uppercase text-[9.5px] font-semibold">{cl}:</span>
                            <span className="font-bold bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 text-[10px]">
                              {cnt} unit{cnt > 1 ? "s" : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Attributes list */}
                    <div className="flex flex-col gap-2 font-mono text-[10px]">
                      <span className="font-bold text-zinc-450 uppercase tracking-widest block text-[9px]">TACTICAL PROFILE SCORES</span>
                      
                      {/* Aggression bar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[9px] text-zinc-500">
                          <span>AGGRESSIVE FREQ:</span>
                          <span className="text-rose-450 text-rose-500 font-black">{pB.scores.aggressive}%</span>
                        </div>
                        <div className="w-full bg-zinc-900 h-1 mt-0.5 rounded overflow-hidden">
                          <div className="h-full bg-rose-500" style={{ width: `${pB.scores.aggressive}%` }} />
                        </div>
                      </div>

                      {/* Defense bar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[9px] text-zinc-500">
                          <span>DEFENSIVE STABILITY:</span>
                          <span className="text-emerald-400 font-black">{pB.scores.defensive}%</span>
                        </div>
                        <div className="w-full bg-zinc-900 h-1 mt-0.5 rounded overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${pB.scores.defensive}%` }} />
                        </div>
                      </div>

                      {/* Tactical bar */}
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between items-center text-[9px] text-zinc-500">
                          <span>INTEL DISRUPTION:</span>
                          <span className="text-amber-500 font-black">{pB.scores.tactical}%</span>
                        </div>
                        <div className="w-full bg-zinc-900 h-1 mt-0.5 rounded overflow-hidden">
                          <div className="h-full bg-amber-500" style={{ width: `${pB.scores.tactical}%` }} />
                        </div>
                      </div>
                    </div>

                    {/* Core stats average */}
                    <div className="grid grid-cols-2 gap-2 font-mono text-[9px] pt-2 border-t border-zinc-900">
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">AVG AIM:</span>
                        <span className="text-zinc-300 font-black">{pB.attributesAvg.aim}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">AVG COORD:</span>
                        <span className="text-zinc-300 font-black">{pB.attributesAvg.teamwork}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">AVG DEPLOY:</span>
                        <span className="text-zinc-300 font-black">{pB.attributesAvg.movement}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-black/25">
                        <span className="text-zinc-550">CHEMISTRY:</span>
                        <span className="text-zinc-300 font-black">{pB.chemistry}</span>
                      </div>
                    </div>

                  </div>

                </div>
              );
            })()}

          </div>

        </div>
      ) : (
        /* Rivalry Intelligence Section */
        <div className="flex flex-col gap-6 animate-fade-in" id="rivalry_intelligence_tab">
          
          {/* Section Sub-Header */}
          <div className="flex flex-col gap-1.5 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
            <div className="text-xs font-bold uppercase text-zinc-400 font-mono tracking-widest flex items-center gap-1">
              <Swords className="w-4 h-4 text-red-500 animate-pulse" /> 
              GRID COUNTERPARTY HEAD-TO-HEAD DIRECTIVES
            </div>
            <p className="text-[11px] text-zinc-500 leading-snug">
              Detailed tactical records comparing direct interactions, score aggregates, and win multipliers between specific rosters.
            </p>
          </div>

          {/* Top Rivalries Marquee Row */}
          <div>
            <div className="text-[10px] uppercase font-black text-rose-500 tracking-wider mb-2.5 font-mono">
              ★ TOP ACTIVE ENCOUNTERS (CLICK CARD TO VIEW DETAILED ANALYSIS)
            </div>
            
            {topRivalries.length === 0 ? (
              <div className="text-xs p-4 bg-black/10 border font-bold text-center border-zinc-800 text-zinc-500 rounded">
                [NO SQUAD-ON-SQUAD ENCOUNTERS FOUND IN THIS FILTER WAVE]
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {topRivalries.map((r) => {
                  const isActive = (r.teamAId === currentTeamAId && r.teamBId === currentTeamBId) ||
                                  (r.teamAId === currentTeamBId && r.teamBId === currentTeamAId);
                  
                  const isCurA = r.teamAId === currentTeamAId;
                  const firstTeamName = isCurA ? r.teamAName : r.teamBName;
                  const secTeamName = isCurA ? r.teamBName : r.teamAName;
                  const firstTeamWins = isCurA ? r.teamAWins : r.teamBWins;
                  const secTeamWins = isCurA ? r.teamBWins : r.teamAWins;

                  return (
                    <div
                      key={r.pairKey}
                      onClick={() => {
                        setSelectedTeamAId(r.teamAId);
                        setSelectedTeamBId(r.teamBId);
                      }}
                      className={`p-3.5 rounded border transition-all duration-150 cursor-pointer flex flex-col gap-2 relative overflow-hidden select-none ${
                        isActive 
                          ? "border-red-500 bg-red-950/20 shadow-md shadow-red-900/10 scale-[1.02]" 
                          : "border-zinc-850 bg-black/25 hover:border-zinc-700 hover:bg-black/40"
                      }`}
                      id={`top_rivalry_card_${r.pairKey}`}
                    >
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="font-mono text-[9px] text-zinc-500 font-extrabold uppercase">
                          {r.encounters} MATCHES
                        </span>
                        <span className="px-1 py-0.2 text-[8.5px] bg-red-500/20 text-red-400 font-black rounded uppercase font-mono tracking-wider">
                          🔥 RIVALRY
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5 mt-1">
                        <div className="text-[11px] font-black text-white truncate uppercase">{r.teamAName}</div>
                        <div className="text-[9px] font-bold text-rose-500 tracking-wider">VS</div>
                        <div className="text-[11px] font-black text-white truncate uppercase">{r.teamBName}</div>
                      </div>

                      {/* Stacked split outcomes mini visual */}
                      <div className="w-full bg-zinc-850 h-1.5 rounded overflow-hidden flex mt-2">
                        <div className="bg-emerald-500 h-full" style={{ width: `${(r.teamAWins / r.encounters) * 100}%` }} />
                        <div className="bg-zinc-650 h-full" style={{ width: `${(r.draws / r.encounters) * 100}%` }} />
                        <div className="bg-violet-500 h-full" style={{ width: `${(r.teamBWins / r.encounters) * 100}%` }} />
                      </div>

                      <div className="flex justify-between items-center text-[8.5px] text-zinc-500 font-mono mt-0.5">
                        <span className="text-emerald-450 font-bold">{r.teamAWins}W</span>
                        <span>{r.draws}D</span>
                        <span className="text-violet-400 font-bold">{r.teamBWins}W</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* H2H Interactive Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="h2h_workspace_grid">
            
            {/* H2H Selectors & Scoreboard Panel (Left 7 Columns) */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              
              {/* Lookup Card */}
              <div 
                className="p-5 border rounded-lg flex flex-col gap-5 leading-relaxed"
                style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.12)" }}
              >
                <div className="text-xs font-black uppercase text-zinc-300 font-mono tracking-widest border-b pb-2 flex justify-between items-center" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  <span>INTEL HEAD-TO-HEAD CALCULATOR</span>
                  <span className="text-[9px] text-zinc-500 tracking-normal font-normal">SELECT ANY SQUAD CO-COUNTERS</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 items-center gap-4">
                  {/* Selector Team Alpha */}
                  <div className="md:col-span-2 flex flex-col gap-1.5 font-mono">
                    <label className="text-[9px] font-black tracking-widest text-[#10B981] uppercase">CO-ORDINATOR ALPHA</label>
                    <select
                      value={currentTeamAId}
                      onChange={(e) => setSelectedTeamAId(e.target.value)}
                      className="p-2 border text-xs outline-none rounded font-bold uppercase cursor-pointer w-full text-white bg-zinc-900 border-zinc-700"
                      id="h2h_select_alpha"
                    >
                      {activeSeriesTeams.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* VS Indicator */}
                  <div className="flex items-center justify-center font-mono font-black text-rose-500 text-sm py-1">
                    VS
                  </div>

                  {/* Selector Team Beta */}
                  <div className="md:col-span-2 flex flex-col gap-1.5 font-mono">
                    <label className="text-[9px] font-black tracking-widest text-[#8B5CF6] uppercase">CO-ORDINATOR BETA</label>
                    <select
                      value={currentTeamBId}
                      onChange={(e) => setSelectedTeamBId(e.target.value)}
                      className="p-2 border text-xs outline-none rounded font-bold uppercase cursor-pointer w-full text-white bg-zinc-900 border-zinc-700"
                      id="h2h_select_beta"
                    >
                      {activeSeriesTeams.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {currentTeamAId === currentTeamBId && (
                  <div className="p-3 text-rose-400 bg-rose-950/15 border border-rose-500/25 rounded text-xs leading-normal font-mono">
                    ⚠️ PLEASE SELECT TWO DIFFERENT TEAMS TO ANALYZE THEIR HEAD-TO-HEAD BALANCE OF FIGHTING INVOLVEMENTS.
                  </div>
                )}
              </div>

              {/* H2H Balance Indicator Column */}
              {currentTeamAId !== currentTeamBId && (
                <div 
                  className="p-6 border rounded-lg flex flex-col gap-5"
                  style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.12)" }}
                  id="h2h_scoreboard_panel"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                    <div>
                      <span className="text-[9px] text-[#A7F3D0] bg-[#10B981]/10 px-1.5 py-0.5 rounded font-black tracking-widest uppercase font-mono">STANDINGS BALANCE</span>
                      <h3 className="text-sm font-black text-zinc-100 uppercase font-mono mt-1.5">ENCOUNTER DISTRIBUTION</h3>
                    </div>
                    <div className="text-right font-mono text-zinc-400 text-[10px] uppercase font-bold">
                      {encounters} TOTAL COLLISION RECORDS
                    </div>
                  </div>

                  {encounters === 0 ? (
                    <div className="p-8 border border-dashed border-zinc-800 bg-black/10 text-center rounded text-xs gap-1.5 flex flex-col font-mono">
                      <ShieldAlert className="w-6 h-6 text-amber-500 mx-auto animate-bounce" />
                      <div className="font-extrabold text-zinc-350 uppercase">NO TELEMETRY RECORD DETECTED</div>
                      <p className="text-[11px] text-zinc-500 max-w-sm mx-auto font-sans leading-relaxed">
                        These squads have not been dropped into the same match grid parameters inside the selected wave filter scope. Simulate weeks to record outcomes.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-4 font-mono">
                      
                      {/* Stacked Percentage Visual Bar */}
                      <div>
                        <div className="flex justify-between items-center text-[10px] font-bold text-zinc-400 mb-1.5 font-sans uppercase">
                          <span>Alpha Domination</span>
                          <span>Mutual Draws</span>
                          <span>Beta Domination</span>
                        </div>
                        
                        <div className="w-full h-5 bg-zinc-900 rounded overflow-hidden flex relative border border-black/30">
                          {tAWins > 0 && (
                            <div 
                              className="bg-emerald-500 h-full transition-all duration-300 flex items-center justify-center font-black text-[9px] text-black"
                              style={{ width: `${(tAWins / encounters) * 100}%` }}
                              title={`${teamAObj?.name} wins: ${tAWins}`}
                            >
                              {((tAWins / encounters) * 100) >= 12 && `${((tAWins / encounters) * 100).toFixed(0)}%`}
                            </div>
                          )}
                          {draws > 0 && (
                            <div 
                              className="bg-zinc-650 h-full transition-all duration-300 flex items-center justify-center font-black text-[9px] text-zinc-200"
                              style={{ width: `${(draws / encounters) * 100}%` }}
                              title={`draws: ${draws}`}
                            >
                              {((draws / encounters) * 100) >= 12 && `${((draws / encounters) * 100).toFixed(0)}%`}
                            </div>
                          )}
                          {tBWins > 0 && (
                            <div 
                              className="bg-violet-500 h-full transition-all duration-300 flex items-center justify-center font-black text-[9px] text-white"
                              style={{ width: `${(tBWins / encounters) * 100}%` }}
                              title={`${teamBObj?.name} wins: ${tBWins}`}
                            >
                              {((tBWins / encounters) * 100) >= 12 && `${((tBWins / encounters) * 100).toFixed(0)}%`}
                            </div>
                          )}
                        </div>

                        {/* Labels row */}
                        <div className="flex gap-4 flex-wrap text-[10px] justify-center mt-3 text-zinc-300">
                          <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                            <span className="w-2.5 h-2.5 rounded bg-emerald-500 shrink-0"></span>
                            {teamAObj?.name} WINS: {tAWins}
                          </span>
                          <span className="flex items-center gap-1.5 text-zinc-400 font-bold">
                            <span className="w-2.5 h-2.5 rounded bg-zinc-600 shrink-0"></span>
                            DRAWS: {draws}
                          </span>
                          <span className="flex items-center gap-1.5 text-violet-400 font-bold">
                            <span className="w-2.5 h-2.5 rounded bg-violet-500 shrink-0"></span>
                            {teamBObj?.name} WINS: {tBWins}
                          </span>
                        </div>
                      </div>

                      {/* Head to Head Side-by-Side Statistics Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-zinc-850 pt-4 mt-2">
                        
                        {/* Avg Points */}
                        <div className="p-3 rounded bg-black/25 border border-zinc-900 flex flex-col justify-between items-center text-center gap-1">
                          <span className="text-[8.5px] uppercase font-black text-zinc-500 font-sans">DEPLOYMENT POINTS</span>
                          <div className="flex justify-between items-baseline gap-4 w-full px-2 mt-2">
                            <div className="flex flex-col items-start">
                              <span className="text-[10px] text-emerald-400 font-semibold uppercase">{teamAObj?.circuit.substring(0, 3)}</span>
                              <span className="text-sm font-black text-white">{(tAPoints).toFixed(0)}</span>
                            </div>
                            <span className="text-[10px] text-zinc-650 font-bold uppercase">VS</span>
                            <div className="flex flex-col items-end">
                              <span className="text-[10px] text-violet-400 font-semibold uppercase">{teamBObj?.circuit.substring(0, 3)}</span>
                              <span className="text-sm font-black text-white">{(tBPoints).toFixed(0)}</span>
                            </div>
                          </div>
                          <span className="text-[8.5px] text-zinc-500 font-mono mt-1.5 uppercase tracking-tight block">
                            AVG: {(tAPoints / encounters).toFixed(1)} vs {(tBPoints / encounters).toFixed(1)}
                          </span>
                        </div>

                        {/* Total Kills */}
                        <div className="p-3 rounded bg-black/25 border border-zinc-900 flex flex-col justify-between items-center text-center gap-1">
                          <span className="text-[8.5px] uppercase font-black text-zinc-500 font-sans">TACTICAL KILLS</span>
                          <div className="flex justify-between items-baseline gap-4 w-full px-2 mt-2">
                            <div className="flex flex-col items-start">
                              <span className="text-[10px] text-emerald-400 font-semibold">KILLS</span>
                              <span className="text-sm font-black text-white">{tAKills}</span>
                            </div>
                            <span className="text-[10px] text-zinc-650 font-bold uppercase">VS</span>
                            <div className="flex flex-col items-end">
                              <span className="text-[10px] text-violet-400 font-semibold">KILLS</span>
                              <span className="text-sm font-black text-white">{tBKills}</span>
                            </div>
                          </div>
                          <span className="text-[8.5px] text-zinc-500 font-mono mt-1.5 uppercase tracking-tight block">
                            AGGREGATED REGULAR HIT LOGS
                          </span>
                        </div>

                        {/* Exfil Counts */}
                        <div className="p-3 rounded bg-black/25 border border-zinc-900 flex flex-col justify-between items-center text-center gap-1">
                          <span className="text-[8.5px] uppercase font-black text-zinc-500 font-sans">EXTRACTIONS CONF</span>
                          <div className="flex justify-between items-baseline gap-4 w-full px-2 mt-2">
                            <div className="flex flex-col items-start">
                              <span className="text-[10px] text-emerald-400 font-semibold font-mono">EXFILS</span>
                              <span className="text-sm font-black text-white">{tAExfil}</span>
                            </div>
                            <span className="text-[10px] text-zinc-650 font-bold uppercase">VS</span>
                            <div className="flex flex-col items-end">
                              <span className="text-[10px] text-violet-400 font-semibold font-mono">EXFILS</span>
                              <span className="text-sm font-black text-white">{tBExfil}</span>
                            </div>
                          </div>
                          <span className="text-[8.5px] text-zinc-500 font-mono mt-1.5 uppercase tracking-tight block">
                            SUCCESS RATE: {((tAExfil / encounters) * 100).toFixed(0)}% vs {((tBExfil / encounters) * 100).toFixed(0)}%
                          </span>
                        </div>

                      </div>

                      {/* RIVALRY TROPHIES & LORE SECTION */}
                      {encounters >= 3 && (
                        <div className="border-t border-dashed border-zinc-800 pt-4 mt-2 flex flex-col gap-4" id="rivalry_trophies_cabinet_view">
                          <div className="flex items-center gap-2">
                            <Trophy className="w-5.5 h-5.5 text-amber-500 animate-pulse" />
                            <div>
                              <h4 className="text-xs font-black uppercase text-zinc-150 font-mono">
                                UNLOCKED RIVALRY TROPHIES
                              </h4>
                              <p className="text-[10px] text-zinc-500 leading-none mt-0.5">
                                Earned through intense, frequent, direct multi-wave contact on the cyber grid.
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {/* Tier 1 Grudge Cup (3+ Matches) */}
                            {encounters >= 3 && (
                              <div className="p-3 border rounded-md flex flex-col gap-2 relative overflow-hidden bg-amber-950/10 border-amber-800/30" id="trophy_tier_1_badge">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-full bg-amber-900/15 border border-amber-700/30 flex items-center justify-center text-amber-500 text-sm font-black">
                                    🥉
                                  </div>
                                  <div>
                                    <span className="text-[8px] font-black uppercase text-amber-500 tracking-wider font-mono">TIER-1 • 3+ COLLISIONS</span>
                                    <h5 className="text-[11px] font-extrabold text-zinc-100 uppercase font-sans">THE GRUDGE CUP</h5>
                                  </div>
                                </div>
                                <p className="text-[10.5px] text-zinc-400 font-sans leading-relaxed">
                                  Awarded for consistent friction inside the extraction zone. The rivalry is heated, making match planners hyper-fixate on coordinate overlap.
                                </p>
                              </div>
                            )}

                            {/* Tier 2 Apex Derby Shield (5+ Matches) */}
                            {encounters >= 5 ? (
                              <div className="p-3 border rounded-md flex flex-col gap-2 relative overflow-hidden bg-zinc-900/40 border-zinc-650/30" id="trophy_tier_2_badge">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-full bg-zinc-800/15 border border-zinc-650/30 flex items-center justify-center text-zinc-300 text-sm font-black">
                                    🥈
                                  </div>
                                  <div>
                                    <span className="text-[8px] font-black uppercase text-zinc-300 tracking-wider font-mono">TIER-2 • 5+ COLLISIONS</span>
                                    <h5 className="text-[11px] font-extrabold text-zinc-100 uppercase font-sans">THE APEX DERBY SHIELD</h5>
                                  </div>
                                </div>
                                <p className="text-[10.5px] text-zinc-400 font-sans leading-relaxed">
                                  An established classic collision profile. Media anchors are hyper-focused on this pairing, filling coverage with endless highlight tracers.
                                </p>
                              </div>
                            ) : (
                              <div className="p-3 border border-dashed rounded-md flex flex-col justify-center items-center text-center opacity-40 border-zinc-800 bg-black/5" id="trophy_tier_2_locked">
                                <span className="text-xl">🔒</span>
                                <span className="text-[9px] font-black font-mono text-zinc-500 mt-1 uppercase">SILVER SHIELD LOCKED</span>
                                <span className="text-[8px] text-zinc-600 mt-0.5 font-sans">Requires 5 encounters ({encounters}/5)</span>
                              </div>
                            )}

                            {/* Tier 3 Eternal Sovereignty Urn (8+ Matches) */}
                            {encounters >= 8 ? (
                              <div className="p-3 border rounded-md flex flex-col gap-2 relative overflow-hidden bg-yellow-950/10 border-yellow-700/30" id="trophy_tier_3_badge">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-full bg-yellow-900/10 border border-yellow-750/30 flex items-center justify-center text-yellow-500 text-sm font-black">
                                    🥇
                                  </div>
                                  <div>
                                    <span className="text-[8px] font-black uppercase text-yellow-500 tracking-wider font-mono">TIER-3 • 8+ COLLISIONS</span>
                                    <h5 className="text-[11px] font-extrabold text-zinc-100 uppercase font-sans">THE SOVEREIGNTY RELIC</h5>
                                  </div>
                                </div>
                                <p className="text-[10.5px] text-zinc-405 font-sans leading-relaxed">
                                  A legendary, historic matchup. Both coordinators play with ultimate pride, risking high-grade roster assets to cement their dominance in league history.
                                </p>
                              </div>
                            ) : (
                              <div className="p-3 border border-dashed rounded-md flex flex-col justify-center items-center text-center opacity-40 border-zinc-800 bg-black/5" id="trophy_tier_3_locked">
                                <span className="text-xl">🔒</span>
                                <span className="text-[9px] font-black font-mono text-zinc-500 mt-1 uppercase">GOLDEN RELIC LOCKED</span>
                                <span className="text-[8px] text-zinc-600 mt-0.5 font-sans">Requires 8 encounters ({encounters}/8)</span>
                              </div>
                            )}
                          </div>

                          {/* Dynamic Lore & Prestige Boost Presentation */}
                          <div className="p-3.5 bg-black/30 border rounded border-zinc-900 flex flex-col gap-2.5 font-mono" id="rivalry_lore_and_prestige_summary">
                            <div className="flex justify-between items-center border-b border-zinc-850 pb-1.5">
                              <span className="text-[9px] text-zinc-500 tracking-widest uppercase font-black">🏆 COUNTER-INTEL ACTIVE REPORT</span>
                              <span className="text-[9.5px] px-1.5 py-0.5 bg-rose-500/10 text-rose-400 font-extrabold uppercase rounded">
                                Prestige Impact Validated
                              </span>
                            </div>

                            {/* Prestige Boost Explanation */}
                            {tAWins !== tBWins ? (
                              (() => {
                                const leads = tAWins > tBWins;
                                const victor = leads ? teamAObj : teamBObj;
                                const loserObj = leads ? teamBObj : teamAObj;
                                const wins = leads ? tAWins : tBWins;
                                const losses = leads ? tBWins : tAWins;
                                
                                // Calculate appropriate prestige boost value based on tiers
                                const boostVal = encounters >= 8 ? 8 : (encounters >= 5 ? 5 : 2);
                                const newPrestige = (victor?.prestige || 50) + boostVal;

                                return (
                                  <div className="flex flex-col gap-2" id="prestige_h2h_victor_card">
                                    <p className="text-[11px] font-sans text-zinc-350 leading-relaxed">
                                      With <strong className="font-extrabold text-zinc-100">{wins} match points</strong> compared to {loserObj?.name}&apos;s {losses}, the analytical terminal crowns <strong className="font-extrabold text-[var(--accent)]">{victor?.name}</strong> the dominant coordinator of this collision segment. Their fans enjoy supreme bragging rights, sparking an active wave boost!
                                    </p>
                                    <div className="p-2.5 bg-[#10B981]/15 border border-[#10B981]/25 rounded flex items-center justify-between text-xs" id="prestige_indicator_display">
                                      <div className="flex flex-col gap-0.5">
                                        <span className="text-[9px] text-[#22C55E] uppercase font-black tracking-widest">ACTIVE PRESTIGE MULTIPLIER</span>
                                        <span className="font-extrabold text-white text-xs">{victor?.name}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-zinc-400 text-[10px] line-through font-bold">{victor?.prestige} PRS</span>
                                        <span className="text-xl text-[#22C55E] font-black">&rarr;</span>
                                        <span className="text-[#22C55E] text-sm font-black uppercase tracking-wider">{newPrestige} PRS (+{boostVal} Boost)</span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })()
                            ) : (
                              <div className="flex flex-col gap-1 text-[11px] font-sans text-zinc-350 leading-relaxed" id="prestige_h2h_draw_card">
                                <p>
                                  The rivalry between <strong className="font-extrabold text-zinc-200">{teamAObj?.name}</strong> and <strong className="font-extrabold text-zinc-200">{teamBObj?.name}</strong> is currently locked in a perfect <strong className="font-extrabold text-amber-500">{tAWins} to {tBWins}</strong> standings stalemate. No extra prestige boost is awarded until someone breaks the deadlock!
                                </p>
                                <div className="p-2.5 bg-zinc-900/50 border border-zinc-800 rounded flex items-center justify-center text-center font-mono text-[9px] font-bold text-zinc-450 uppercase tracking-widest mt-1">
                                  ⚔️ STALEMATE • CLASH TO BREAK THE BALANCE OF CODES
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                    </div>
                  )}

                </div>
              )}

            </div>

            {/* H2H Match Ledgers Column (Right 5 Columns) */}
            <div className="lg:col-span-12 xl:col-span-5 flex flex-col gap-6">
              
              <div 
                className="p-5 border rounded-lg flex flex-col gap-4 overflow-hidden"
                style={{ backgroundColor: "var(--container)", borderColor: "rgba(255,255,255,0.12)" }}
              >
                <div>
                  <span className="text-[8px] text-rose-500 font-extrabold tracking-widest uppercase block font-mono">★ CHRONICLE ARCHIVE</span>
                  <h3 className="text-sm font-black uppercase text-zinc-100 font-mono mt-0.5">DIRECT ENCOULTER DEPLOYMENTS</h3>
                  <p className="text-[10px] text-zinc-500 mt-1">Specific matches containing both roster telemetry signatures.</p>
                </div>

                {matchesList.length === 0 ? (
                  <div className="p-6 border border-dashed border-zinc-850 bg-black/10 rounded font-bold text-[10px] text-zinc-500 text-center uppercase font-mono">
                    [NO DIRECT SQUAD TELEMETRY SIGNED]
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 max-h-[460px] overflow-y-auto pr-1">
                    {matchesList.map(({ weekId, match }) => {
                      const resA = match.teamResults[currentTeamAId];
                      const resB = match.teamResults[currentTeamBId];
                      if (!resA || !resB) return null;

                      const isExtA = resA.isExtracted || (match.mode === "Battle Royale" && resA.extractedPlayers > 0);
                      const isExtB = resB.isExtracted || (match.mode === "Battle Royale" && resB.extractedPlayers > 0);

                      const deltaPts = resA.pointsEarned - resB.pointsEarned;
                      const parts = weekId.split("_");
                      const weekLabel = parts.length === 2 
                        ? `S${parts[0].replace("s", "")} W${parts[1].replace("w", "")}`
                        : weekId.toUpperCase();

                      return (
                        <div 
                          key={match.matchId}
                          className="p-3 border rounded-md flex flex-col gap-2.5 font-mono text-xs bg-zinc-950/40 relative hover:bg-zinc-900/60 transition border-zinc-900"
                        >
                          <div className="flex justify-between items-center border-b border-zinc-900/55 pb-1.5">
                            <span className="text-[10px] font-black text-zinc-400">{weekLabel}</span>
                            <span className="text-[8px] px-1 bg-zinc-850 rounded text-zinc-400 font-extrabold uppercase">
                              {match.mode}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pb-1">
                            {/* Team Alpha Mini Info */}
                            <div className="flex flex-col border-r border-zinc-900 pr-1 select-none">
                              <span className="text-[9px] text-[#10B981] font-extrabold truncate max-w-full uppercase">{teamAObj?.name}</span>
                              <div className="flex justify-between items-center mt-1">
                                <span className="text-white font-black text-sm">{resA.pointsEarned} pts</span>
                                <span className={`text-[8.5px] px-1 rounded font-bold ${isExtA ? "text-emerald-400 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10"}`}>
                                  {isExtA ? "EXFIL ✓" : "LOST ✗"}
                                </span>
                              </div>
                              <span className="text-[9.5px] text-zinc-500 mt-1">{resA.kills} Kills &bull; {(resA.damageDealt/1000).toFixed(1)}k dmg</span>
                            </div>

                            {/* Team Beta Mini Info */}
                            <div className="flex flex-col pl-1 select-none">
                              <span className="text-[9px] text-[#8B5CF6] font-extrabold truncate max-w-full uppercase">{teamBObj?.name}</span>
                              <div className="flex justify-between items-center mt-1">
                                <span className="text-white font-black text-sm">{resB.pointsEarned} pts</span>
                                <span className={`text-[8.5px] px-1 rounded font-bold ${isExtB ? "text-emerald-400 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10"}`}>
                                  {isExtB ? "EXFIL ✓" : "LOST ✗"}
                                </span>
                              </div>
                              <span className="text-[9.5px] text-zinc-500 mt-1">{resB.kills} Kills &bull; {(resB.damageDealt/1000).toFixed(1)}k dmg</span>
                            </div>
                          </div>

                          <div className="flex justify-between items-center bg-black/35 p-1.5 rounded border border-zinc-900 mt-1">
                            <span className="text-[9px] text-zinc-500 font-sans uppercase">
                              Outcome Spread:
                            </span>
                            <span className={`text-[9px] font-black ${deltaPts > 0 ? "text-emerald-405" : deltaPts < 0 ? "text-violet-405" : "text-zinc-400"}`}>
                              {deltaPts > 0 
                                ? `+${deltaPts} pts ALPHA` 
                                : deltaPts < 0 
                                  ? `+${Math.abs(deltaPts)} pts BETA` 
                                  : "EVEN TIED SCORE"}
                            </span>
                            
                            {onInspectMatch && (
                              <button
                                onClick={() => onInspectMatch(match)}
                                className="px-1.5 py-0.5 text-[8.5px] hover:text-[var(--accent)] font-bold text-zinc-400 items-center gap-1 cursor-pointer flex"
                                title="Click to view full match logs ledger"
                              >
                                INSPECT &rarr;
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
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
