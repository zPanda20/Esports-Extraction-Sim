import { useState, useEffect, useRef } from "react";
import { 
  Trophy, 
  Play, 
  Pause, 
  RotateCcw, 
  Zap, 
  Award, 
  ChevronRight, 
  Activity, 
  Skull, 
  Heart, 
  TrendingUp, 
  Clock, 
  Flame, 
  Compass, 
  ChevronLeft,
  X
} from "lucide-react";
import { SimulatedMatchResult, TeamState, PlayerState } from "../types";

interface PlayoffsHubProps {
  playoffResult: SimulatedMatchResult[] | null;
  proTeams: { [id: string]: TeamState };
  juniorTeams: { [id: string]: TeamState };
  players: { [id: string]: PlayerState };
  season: number;
  split: number;
  phase: string;
  onClose?: () => void;
}

export default function PlayoffsHub({
  playoffResult,
  proTeams,
  juniorTeams,
  players,
  season,
  split,
  phase,
  onClose
}: PlayoffsHubProps) {
  const [activeTab, setActiveTab] = useState<"standings" | "feed">("standings");
  const [selectedMatchIdx, setSelectedMatchIdx] = useState<number>(0);
  const [tickerSpeed, setTickerSpeed] = useState<number>(500); // ms per event
  const [isLivePlaying, setIsLivePlaying] = useState<boolean>(false);
  const [playbackIdx, setPlaybackIdx] = useState<number>(0);
  const [feedFilter, setFeedFilter] = useState<"all" | "combat" | "zone">("all");
  
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Compile Cumulative Scores
  interface TeamCumulativeRow {
    teamId: string;
    teamName: string;
    scoresPerMatch: number[]; // points earned per match
    totalPoints: number;
    matchPointReachedAtMatchIdx: number | null; // which match index they crossed 50
    hasMatchPointStatusBeforeLastMatch: boolean;
  }

  const cumulativeStandings: TeamCumulativeRow[] = [];

  if (playoffResult && playoffResult.length > 0) {
    const allTeamsInPlayoffs = playoffResult[0].teamsIncluded;
    
    allTeamsInPlayoffs.forEach(tId => {
      const teamObj = proTeams[tId] || juniorTeams[tId];
      const teamName = teamObj ? teamObj.name : "Unknown Team";
      const scoresPerMatch: number[] = [];
      let total = 0;
      let mpIdx: number | null = null;

      playoffResult.forEach((match, mIdx) => {
        const matchScore = match.teamResults[tId]?.pointsEarned || 0;
        scoresPerMatch.push(matchScore);
        
        // If they had NOT reached Match Point before, but this match pushes them over 50:
        if (total < 50 && total + matchScore >= 50 && mpIdx === null) {
          mpIdx = mIdx;
        }
        total += matchScore;
      });

      cumulativeStandings.push({
        teamId: tId,
        teamName,
        scoresPerMatch,
        totalPoints: total,
        matchPointReachedAtMatchIdx: mpIdx,
        hasMatchPointStatusBeforeLastMatch: (mpIdx !== null && mpIdx < playoffResult.length - 1)
      });
    });

    cumulativeStandings.sort((a, b) => b.totalPoints - a.totalPoints);
  }

  // Live simulation play control
  const activeMatch = playoffResult && playoffResult[selectedMatchIdx] ? playoffResult[selectedMatchIdx] : null;
  const rawEvents = activeMatch ? activeMatch.events : [];
  
  // Filter events
  const filteredEvents = rawEvents.filter(evt => {
    if (feedFilter === "all") return true;
    if (feedFilter === "combat") {
      return evt.type === "combat" || evt.type === "death" || evt.type === "downed" || evt.type === "revive" || evt.message.includes("knocked") || evt.message.includes("revived") || evt.message.includes("Duel");
    }
    if (feedFilter === "zone") {
      return evt.type === "extraction" || evt.message.includes("Ring") || evt.message.includes("ZONE_WARNING") || evt.message.includes("ELITE_ENDGAME") || evt.message.includes("Champions");
    }
    return true;
  });

  // Ticker Interval
  useEffect(() => {
    let intervalId: any = null;
    if (isLivePlaying) {
      intervalId = setInterval(() => {
        setPlaybackIdx(prev => {
          if (prev >= filteredEvents.length - 1) {
            setIsLivePlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, tickerSpeed);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isLivePlaying, tickerSpeed, filteredEvents.length]);

  // Scroll to bottom of terminal feed on expansion
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [playbackIdx, activeTab]);

  const handleMatchSelect = (idx: number) => {
    setSelectedMatchIdx(idx);
    setPlaybackIdx(0);
    setIsLivePlaying(false);
  };

  const handleSkipToEnd = () => {
    setPlaybackIdx(filteredEvents.length - 1);
    setIsLivePlaying(false);
  };

  const handleRestart = () => {
    setPlaybackIdx(0);
    setIsLivePlaying(true);
  };

  // Render Single Ticker Log Line nicely
  const renderLogLine = (evt: any, index: number) => {
    const isKill = evt.type === "death" || evt.message.includes("wiped") || evt.message.includes("KIA");
    const isZone = evt.message.includes("Ring") || evt.message.includes("ZONE_WARNING");
    const isEndgame = evt.message.includes("ELITE_ENDGAME");
    const isRevive = evt.message.includes("revived") || evt.message.includes("bandage");
    const isMatchPoint = evt.message.includes("MATCH_POINT_ACTIVATED") || evt.message.includes("PLAYOFF_CHAMPION");

    let borderClass = "border-l-2 border-zinc-700 bg-black/15";
    let icon = "⚙️";
    let textClass = "text-zinc-300";

    if (isKill) {
      borderClass = "border-l-2 border-red-500 bg-red-950/15";
      icon = "💀";
      textClass = "text-red-205 font-medium";
    } else if (isRevive) {
      borderClass = "border-l-2 border-emerald-500 bg-emerald-950/15";
      icon = "🩹";
      textClass = "text-emerald-300 font-medium";
    } else if (isZone) {
      borderClass = "border-l-2 border-amber-500 bg-amber-950/10";
      icon = "⭕";
      textClass = "text-amber-300 font-sans";
    } else if (isEndgame) {
      borderClass = "border-l-2 border-orange-500 bg-orange-950/20 animate-pulse";
      icon = "⚠️";
      textClass = "text-orange-400 font-black";
    } else if (isMatchPoint) {
      borderClass = "border-l-2 border-amber-400 bg-amber-400/10";
      icon = "⚡";
      textClass = "text-amber-400 font-extrabold";
    }

    return (
      <div 
        key={index} 
        id={`log_line_${index}`}
        className={`p-2 rounded font-mono text-[10px] leading-relaxed flex items-start gap-2.5 transition-all duration-300 transform scale-98 hover:scale-100 ${borderClass}`}
      >
        <span className="text-zinc-505 shrink-0 select-none bg-black/30 px-1 py-0.5 rounded text-[9px] font-semibold">{evt.timeOffset}</span>
        <span className="shrink-0 select-none">{icon}</span>
        <div className={`flex-1 ${textClass}`}>{evt.message}</div>
      </div>
    );
  };

  if (!playoffResult || playoffResult.length === 0) {
    return (
      <div className="p-8 border border-zinc-800 rounded bg-black/15 flex flex-col items-center justify-center text-center gap-2" id="playoffs_hub_fallback">
        <Trophy className="w-12 h-12 text-zinc-650 animate-pulse" />
        <h3 className="text-sm font-black uppercase tracking-wider text-zinc-400">PLAYOFF BRACKET IS VACANT</h3>
        <p className="text-xs text-zinc-505 max-w-sm font-sans lead-relaxed">
          The Split playoffs are locked. Complete current regular split games to secure berths, then simulate playoffs inside the dashboard control interface!
        </p>
      </div>
    );
  }

  const latestHistory = playoffResult ? playoffResult[playoffResult.length - 1] : null;
  const isFinished = cumulativeStandings.some(c => c.totalPoints >= 50 && latestHistory?.events.some(e => e.message.includes("SECURED THE GRAND CHAMPION BANNER") && e.message.includes(c.teamName)));

  // Identify leading teams
  const championshipWinnerName = latestHistory?.events.find(e => e.message.includes("SECURED THE GRAND CHAMPION BANNER"))?.message.match(/\[PLAYOFF_CHAMPION\] (.*?) HAS SECURED/)?.[1] || "Finalist";

  return (
    <div className="flex flex-col gap-4 border border-zinc-800 rounded-xl p-5 shadow-inner" style={{ backgroundColor: "var(--container)" }} id="playoffs_grand_hub">
      
      {/* Title Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 border-b border-zinc-800 pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-zinc-505 font-mono text-[9px] uppercase tracking-widest font-black leading-none">
            <Trophy className="w-4 h-4 text-amber-500 animate-bounce" /> METRICS ESPORTS CHAMPIONSHIPS
          </div>
          <h2 className="text-lg font-black uppercase tracking-tight text-white mt-1">
            Season {season} | Split {split} playoffs Headquarters
          </h2>
          <p className="text-[10px] text-zinc-400 font-sans leading-none mt-1">
            Apex Legends competitive format: First team to win a match *after* reaching 50 cumulative points is crowned Split Champion!
          </p>
        </div>

        {onClose && (
          <button 
            onClick={onClose}
            className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-rose-500 bg-rose-500/15 hover:bg-rose-500 hover:text-slate-900 border border-rose-500/20 rounded px-2 py-1 cursor-pointer transition"
          >
            <X className="w-3 h-3" /> Close Portal
          </button>
        )}
      </div>

      {/* Hero Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-black/20 p-3 rounded" id="playoff_hero_metrics">
        <div className="flex items-center gap-3 border-r border-zinc-800/40 p-1">
          <TrendingUp className="w-5 h-5 text-emerald-400" />
          <div className="flex flex-col font-mono text-[9px] uppercase leading-tight">
            <span className="text-zinc-505">Playoffs Series Duration</span>
            <strong className="text-sm font-black text-white">{playoffResult.length} Matches</strong>
          </div>
        </div>

        <div className="flex items-center gap-3 border-r border-zinc-800/40 p-1">
          <Zap className="w-5 h-5 text-amber-400" />
          <div className="flex flex-col font-mono text-[9px] uppercase leading-tight">
            <span className="text-zinc-505">Match Point Contenders</span>
            <strong className="text-sm font-black text-amber-400">
              {cumulativeStandings.filter(c => c.totalPoints - (playoffResult[playoffResult.length-1].teamResults[c.teamId]?.pointsEarned || 0) >= 50).length} Teams
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-3 border-r border-zinc-800/40 p-1">
          <Flame className="w-5 h-5 text-orange-400 animate-pulse" />
          <div className="flex flex-col font-mono text-[9px] uppercase leading-tight">
            <span className="text-zinc-505">Series Top Fragging Team</span>
            <strong className="text-sm font-black text-zinc-100 truncate max-w-[130px]">
              {(() => {
                let topFragTeam = "None";
                let maxKills = -1;
                cumulativeStandings.forEach(c => {
                  let totalKills = 0;
                  playoffResult.forEach(m => {
                    totalKills += m.teamResults[c.teamId]?.kills || 0;
                  });
                  if (totalKills > maxKills) {
                    maxKills = totalKills;
                    topFragTeam = c.teamName;
                  }
                });
                return `${topFragTeam} (${maxKills} Kills)`;
              })()}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2 p-1">
          <Award className="w-5 h-5 text-amber-500 animate-spin" style={{ animationDuration: "12s" }} />
          <div className="flex flex-col font-mono text-[9px] uppercase leading-tight">
            <span className="text-zinc-505">Crowned Split Victor</span>
            <strong className="text-sm font-black text-amber-500 truncate max-w-[130px]">{championshipWinnerName}</strong>
          </div>
        </div>
      </div>

      {/* Tabs Selectors */}
      <div className="flex border-b border-zinc-800 gap-1.5" id="playoffs_hub_tabs_container">
        <button 
          onClick={() => setActiveTab("standings")}
          className={`px-4 py-2 text-[10px] uppercase font-black tracking-wider cursor-pointer rounded-t-lg transition ${activeTab === "standings" ? "bg-zinc-800 text-amber-400 font-extrabold border-t border-x border-zinc-700" : "text-zinc-400 hover:bg-white/5"}`}
          id="playoffs_tab_standings"
        >
          📊 Cumulative Standings Matrix
        </button>
        <button 
          onClick={() => setActiveTab("feed")}
          className={`px-4 py-2 text-[10px] uppercase font-black tracking-wider cursor-pointer rounded-t-lg transition relative ${activeTab === "feed" ? "bg-zinc-800 text-amber-400 font-extrabold border-t border-x border-zinc-700" : "text-zinc-400 hover:bg-white/5"}`}
          id="playoffs_tab_feed"
        >
          📟 Match Log & Live Ticker Feed
          {!isLivePlaying && playbackIdx === 0 && (
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping" />
          )}
        </button>
      </div>

      {/* TAB CONTENTS 1: CUMULATIVE MATRIX */}
      {activeTab === "standings" && (
        <div className="flex flex-col gap-4 animate-fade-in" id="standings_tab_sub">
          
          <div className="overflow-x-auto border border-zinc-800 rounded">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-[9px] uppercase font-bold text-zinc-400" style={{ backgroundColor: 'rgba(0,0,0,0.25)' }}>
                  <th className="p-2.5 font-mono">Rank</th>
                  <th className="p-2.5">Team Franchise</th>
                  <th className="p-2.5 font-mono text-center">Eligibility Status</th>
                  {playoffResult.map((_, idx) => (
                    <th key={idx} className="p-2.5 font-mono text-center">G{idx+1} Pts</th>
                  ))}
                  <th className="p-2.5 font-mono text-right text-amber-400">Total Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {cumulativeStandings.map((team, rank) => {
                  const hasChampionshipBanner = team.teamName === championshipWinnerName;
                  const pointsOnMatchPointThreshold = team.totalPoints >= 50;

                  return (
                    <tr 
                      key={team.teamId} 
                      className={`hover:bg-white/[0.04] transition ${hasChampionshipBanner ? "bg-amber-500/10 font-bold border-l-2 border-l-amber-500" : ""}`}
                    >
                      <td className="p-2.5 font-mono text-zinc-505 font-bold">
                        {hasChampionshipBanner ? "🏆" : `#${rank + 1}`}
                      </td>
                      <td className="p-2.5 font-bold text-zinc-100">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate max-w-[140px] md:max-w-[200px]">{team.teamName}</span>
                          {hasChampionshipBanner && (
                            <span className="px-1.5 py-0.2 bg-amber-500 text-slate-900 border border-amber-600 rounded text-[8px] font-black uppercase animate-bounce">
                              CHAMPION
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-2.5 text-center font-mono">
                        {pointsOnMatchPointThreshold ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded text-[8px] font-extrabold uppercase animate-pulse">
                            ⚡ MATCH POINT APPROVED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-zinc-850 text-zinc-500 rounded text-[8px] font-bold uppercase">
                            {team.totalPoints}/50 Pts
                          </span>
                        )}
                      </td>
                      {team.scoresPerMatch.map((score, mIdx) => {
                        // Calculate score up to this point
                        let prevTotal = 0;
                        for (let i = 0; i < mIdx; i++) {
                          prevTotal += team.scoresPerMatch[i];
                        }
                        const wasOnMatchPointPreviously = prevTotal >= 50;

                        return (
                          <td 
                            key={mIdx} 
                            className={`p-2.5 text-center font-mono ${wasOnMatchPointPreviously ? "text-amber-400 font-extrabold bg-amber-500/[0.02]" : "text-zinc-400"}`}
                          >
                            {score}
                          </td>
                        );
                      })}
                      <td className={`p-2.5 text-right font-mono font-extrabold ${pointsOnMatchPointThreshold ? "text-amber-400 text-sm" : "text-zinc-200"}`}>
                        {team.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-4 border border-amber-500/20 rounded-lg bg-amber-500/[0.02] text-[11px] leading-relaxed text-zinc-400 font-sans flex items-start gap-2">
            <span className="text-base select-none">📣</span>
            <div>
              <strong className="text-amber-400 uppercase">Tournament Recap Verdict:</strong>
              <p className="mt-0.5">
                The grand championship series executed through {playoffResult.length} matches. 
                {cumulativeStandings.filter(c => c.totalPoints >= 50).map(c => c.teamName).join(", ")} crossed the high stakes 50-point Match Point barrier during cumulative play. 
                Ultimately, <strong className="text-amber-500">{championshipWinnerName}</strong> snatched the definitive 1st place champion position in Match #{playoffResult.length}, triggering the end of the Split matches and booking their glory credentials in league archives.
              </p>
            </div>
          </div>

        </div>
      )}

      {/* TAB CONTENTS 2: LOG TICKER FEED */}
      {activeTab === "feed" && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 animate-fade-in" id="feed_tab_sub">
          
          {/* Match Navigator Pane (4-span) */}
          <div className="md:col-span-3 flex flex-col gap-2">
            <span className="text-[9px] font-black uppercase text-zinc-505 font-mono tracking-wider flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-zinc-400" /> SELECT PLAYOFFS MATCH ({playoffResult.length})
            </span>
            <div className="flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto max-h-[380px] pb-2 md:pb-0 pr-1">
              {playoffResult.map((match, idx) => {
                const isSelected = selectedMatchIdx === idx;
                
                // Find victor in this match
                let matchVictor = "Unknown";
                Object.entries(match.teamResults).forEach(([tId, tr]) => {
                  if (tr.placement === 1) {
                    const teamObj = proTeams[tId] || juniorTeams[tId];
                    if (teamObj) matchVictor = teamObj.name;
                  }
                });

                return (
                  <button
                    key={match.matchId}
                    onClick={() => handleMatchSelect(idx)}
                    className={`w-full text-left p-2.5 rounded border transition-all cursor-pointer flex flex-col gap-1 shrink-0 max-w-[150px] md:max-w-none ${
                      isSelected 
                        ? "bg-zinc-800 border-amber-500 text-amber-500" 
                        : "bg-black/15 border-zinc-800 text-zinc-400 hover:bg-black/30 hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px] font-mono leading-none">
                      <span className="font-bold">MATCH #{idx+1}</span>
                      <span className="text-[8px] bg-black/40 px-1 py-0.2 rounded uppercase font-semibold text-zinc-500">{match.mode}</span>
                    </div>
                    <div className="text-[10px] font-black truncate max-w-[120px] md:max-w-none">{matchVictor}</div>
                    <div className="text-[8px] text-zinc-505 font-sans leading-none truncate md:block">
                      {match.events.filter(e => e.type === "death" || e.message.includes("knocked")).length} Combat Frag logs
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Simulation Feed (9-span) */}
          <div className="md:col-span-9 flex flex-col gap-3">
            
            {/* Simulation Playback controls panel */}
            <div className="p-3 bg-zinc-950/45 border border-zinc-850 rounded-lg flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsLivePlaying(!isLivePlaying)}
                  disabled={filteredEvents.length === 0}
                  className={`px-3 py-1.5 text-[9px] uppercase font-black rounded cursor-pointer transition flex items-center gap-1 ${
                    isLivePlaying 
                      ? "bg-amber-500 text-slate-950 font-black animate-pulse" 
                      : "bg-[#1C1A27] text-white hover:bg-zinc-800 border border-zinc-700"
                  }`}
                  id="log_playback_toggle_btn"
                >
                  {isLivePlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Pause simulation
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-amber-500 animate-bounce" /> Simulate Live Combat Feed
                    </>
                  )}
                </button>

                <button
                  onClick={handleRestart}
                  className="p-1.5 bg-black/30 hover:bg-black/50 border border-zinc-800 text-zinc-400 rounded cursor-pointer"
                  title="Replay from start"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={handleSkipToEnd}
                  className="px-2 py-1 bg-black/20 hover:bg-zinc-850 border border-zinc-850 rounded text-[8px] font-mono font-bold text-zinc-400 cursor-pointer"
                  title="Flash final recap"
                >
                  Skip To End &rarr;
                </button>
              </div>

              {/* speed selectors */}
              <div className="flex items-center gap-2 font-mono text-[9px] uppercase">
                <span className="text-zinc-505">Interval:</span>
                <div className="inline-flex border border-zinc-800 rounded bg-black/20 overflow-hidden">
                  {[
                    { value: 1000, label: "0.5x" },
                    { value: 500, label: "1.0x" },
                    { value: 200, label: "2.0x" },
                    { value: 50, label: "Instant" }
                  ].map(sp => (
                    <button
                      key={sp.value}
                      onClick={() => setTickerSpeed(sp.value)}
                      className={`px-2 py-1 text-[8px] font-semibold cursor-pointer transition ${tickerSpeed === sp.value ? "bg-amber-500 text-slate-950 font-bold" : "text-zinc-400 hover:bg-white/5"}`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* filters log options */}
              <div className="flex items-center gap-1.5 font-mono text-[9px]">
                <span className="text-zinc-505 uppercase">Feed Filter:</span>
                <div className="inline-flex border border-zinc-800 rounded bg-black/25 overflow-hidden">
                  {(["all", "combat", "zone"] as const).map(flt => (
                    <button
                      key={flt}
                      onClick={() => { setFeedFilter(flt); setPlaybackIdx(0); }}
                      className={`px-2 py-1 text-[8px] font-bold uppercase cursor-pointer transition ${feedFilter === flt ? "bg-zinc-805 text-zinc-100 font-extrabold" : "text-zinc-505 hover:bg-white/5"}`}
                    >
                      {flt}
                    </button>
                  ))}
                </div>
              </div>

            </div>

            {/* Simulated Stream Feed Window panel */}
            <div className="border border-zinc-900 rounded-lg overflow-hidden flex flex-col h-[350px]" style={{ backgroundColor: "#0C0A12" }}>
              <div className="bg-zinc-900/40 p-2 border-b border-zinc-900 flex justify-between items-center text-[9px] uppercase font-mono text-zinc-505">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-ping" />
                  <span>Interactive Combat Ticker Stream</span>
                </div>
                <span>
                  Lobby Progress: {Math.round((playbackIdx / Math.max(1, filteredEvents.length - 1)) * 100)}% ({playbackIdx}/{filteredEvents.length} logs)
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-1.5" ref={containerRef}>
                {filteredEvents.length > 0 ? (
                  filteredEvents.slice(0, playbackIdx + 1).map((evt, idx) => renderLogLine(evt, idx))
                ) : (
                  <div className="flex-1 flex items-center justify-center text-zinc-500 italic text-[10px]">
                    No simulated log entries match the current feed filter requirements.
                  </div>
                )}
                {playbackIdx === filteredEvents.length - 1 && filteredEvents.length > 0 && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/25 rounded-md text-center mt-3 animate-fade-in" id="feed_finished_recap">
                    <span className="text-lg">👑</span>
                    <h4 className="text-[10px] font-black uppercase text-amber-500 font-mono tracking-wider mt-1">SIMULATION SEQUENCE COMPLETE</h4>
                    <p className="text-[9px] text-zinc-400 font-sans leading-none mt-1">All Arena logs resolved successfully for this match.</p>
                  </div>
                )}
                <div ref={bottomRef} className="h-4" />
              </div>
            </div>

            {/* Status ticker detail bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center" id="active_match_counters">
              <div className="bg-black/20 p-2 rounded border border-zinc-850 flex flex-col items-center">
                <span className="text-[8px] font-mono text-zinc-505 uppercase">Initial Participants</span>
                <strong className="text-xs text-white font-mono mt-0.5">{activeMatch?.teamsIncluded.length} squads / {activeMatch ? activeMatch.teamsIncluded.length * 3 : 0} players</strong>
              </div>
              <div className="bg-black/20 p-2 rounded border border-zinc-850 flex flex-col items-center">
                <span className="text-[8px] font-mono text-zinc-505 uppercase">Combat Duels Played</span>
                <strong className="text-xs text-rose-400 font-mono mt-0.5">
                  {rawEvents.filter(e => e.type === "combat" || e.message.includes("Duel")).length} fights
                </strong>
              </div>
              <div className="bg-black/20 p-2 rounded border border-zinc-850 flex flex-col items-center">
                <span className="text-[8px] font-mono text-zinc-505 uppercase">Total Match Frags</span>
                <strong className="text-xs text-red-400 font-mono mt-0.5">
                  {rawEvents.filter(e => e.type === "death" || e.message.includes("wiped") || e.message.includes("KIA")).length} kills
                </strong>
              </div>
              <div className="bg-black/20 p-2 rounded border border-zinc-850 flex flex-col items-center key-moment-panel">
                <span className="text-[8px] font-mono text-zinc-505 uppercase">Key Event Moment</span>
                <strong className="text-[9px] text-amber-500 truncate max-w-[150px] font-sans mt-1" title={activeMatch?.keyMoment || "Standard Duel Progression"}>
                  {activeMatch?.keyMoment || "Standard Match Duel"}
                </strong>
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
