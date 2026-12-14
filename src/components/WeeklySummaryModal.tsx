import { useMemo } from "react";
import { SimulatedMatchResult, TeamMatchResult } from "../types";
import { X, Swords, ArrowRight, DoorOpen, Trophy, ShieldAlert, Activity, Award } from "lucide-react";

interface WeeklySummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  weekId: string | null;
  playedWeeksResults: { [weekId: string]: SimulatedMatchResult[] } | null;
  onGoToLedger: (weekId: string) => void;
}

export default function WeeklySummaryModal({
  isOpen,
  onClose,
  weekId,
  playedWeeksResults,
  onGoToLedger
}: WeeklySummaryModalProps) {
  if (!isOpen || !weekId || !playedWeeksResults) return null;

  const matchesOfAttachedWeek = playedWeeksResults[weekId] || [];

  // Compute aggregated stats for the week
  const weekStats = useMemo(() => {
    let totalKills = 0;
    let totalExtractions = 0;
    let totalDeployments = 0;
    const teamAggrs: { [teamId: string]: { teamName: string; kills: number; extractions: number; pts: number } } = {};

    matchesOfAttachedWeek.forEach(match => {
      Object.keys(match.teamResults).forEach(tId => {
        const res = match.teamResults[tId];
        totalKills += res.kills;
        totalExtractions += res.extractedPlayers;
        totalDeployments += 1;

        if (!teamAggrs[tId]) {
          teamAggrs[tId] = { teamName: res.teamName, kills: 0, extractions: 0, pts: 0 };
        }
        teamAggrs[tId].kills += res.kills;
        teamAggrs[tId].extractions += res.extractedPlayers;
        teamAggrs[tId].pts += res.pointsEarned;
      });
    });

    const teamList = Object.values(teamAggrs);
    // Sort by points to find top performing teams of the week
    const topTeams = [...teamList]
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 8);

    // Find highest individual kills & extractions of the week for max value normalization in progress bars
    const maxKills = Math.max(...teamList.map(t => t.kills), 1);
    const maxExtractions = Math.max(...teamList.map(t => t.extractions), 1);

    return {
      totalKills,
      totalExtractions,
      avgKills: totalDeployments > 0 ? (totalKills / totalDeployments).toFixed(1) : "0",
      topTeams,
      maxKills,
      maxExtractions
    };
  }, [matchesOfAttachedWeek]);

  const parsedWeek = (() => {
    const splitMatch = weekId.match(/s(\d+)_w(\d+)/);
    if (splitMatch) {
      return `Split ${splitMatch[1]} - Week ${splitMatch[2]}`;
    }
    return weekId === "playoffs" ? "Split Playoffs Match" : weekId;
  })();

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      id="weekly_summary_popover"
    >
      <div 
        className="w-full max-w-2xl border-2 rounded-xl flex flex-col overflow-hidden max-h-[90vh] shadow-2xl font-mono"
        style={{ borderColor: "var(--text)", backgroundColor: "#0F0D19", color: "var(--text)" }}
      >
        {/* Header banner */}
        <div className="flex justify-between items-center px-6 py-4 border-b bg-black/40" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-amber-400 font-extrabold tracking-widest flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 animate-pulse text-emerald-500" /> NEW SIMULATED RESULTS BROADCAST
            </span>
            <h2 className="text-lg font-black text-white uppercase tracking-tight">
              Weekly Performance Digest: {parsedWeek}
            </h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1 text-zinc-450 hover:text-white rounded hover:bg-black/20 cursor-pointer transition"
            id="close_weekly_summary_badge"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Container */}
        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {/* Quick Stats Cards Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-3 bg-black/30 border rounded-lg flex flex-col gap-1 text-center" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
              <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest flex items-center justify-center gap-1">
                <Swords className="w-3 h-3 text-rose-500" /> Cumulative Kills
              </span>
              <strong className="text-xl font-black text-rose-400 font-mono">
                {weekStats.totalKills}
              </strong>
              <span className="text-[8.5px] text-zinc-550">Registered server-wide</span>
            </div>

            <div className="p-3 bg-black/30 border rounded-lg flex flex-col gap-1 text-center" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
              <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest flex items-center justify-center gap-1">
                <DoorOpen className="w-3 h-3 text-emerald-400" /> Successful Exfils
              </span>
              <strong className="text-xl font-black text-emerald-400 font-mono">
                {weekStats.totalExtractions}
              </strong>
              <span className="text-[8.5px] text-zinc-550">Athletes safely returned</span>
            </div>

            <div className="p-3 bg-black/30 border rounded-lg flex flex-col gap-1 text-center" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
              <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-widest flex items-center justify-center gap-1">
                <Trophy className="w-3 h-3 text-amber-400" /> Best Contenders
              </span>
              <strong className="text-sm font-black text-zinc-200 uppercase truncate mt-1">
                {weekStats.topTeams[0]?.teamName || "N/A"}
              </strong>
              <span className="text-[8.5px] text-zinc-550">Highest weekly split pts</span>
            </div>
          </div>

          {/* Bar Chart Header */}
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-zinc-400 font-bold uppercase">📊 OUTCOME COMPARATIVES: TOP SQUADS OF THE WEEK</span>
            <p className="text-[11px] text-zinc-500 leading-normal font-sans">
              Dynamic tracking matrix depicting accumulated hostiles eliminated (Kills) vs squad members safely extracted (Exfils).
            </p>
          </div>

          {/* Graphical rows */}
          <div className="flex flex-col gap-4">
            {weekStats.topTeams.map((team, idx) => {
              const killPct = Math.max(10, Math.min(100, (team.kills / weekStats.maxKills) * 100));
              const exfilPct = Math.max(10, Math.min(100, (team.extractions / weekStats.maxExtractions) * 100));

              return (
                <div 
                  key={team.teamName} 
                  className="p-3 bg-black/25 border rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative overflow-hidden transition hover:bg-black/40" 
                  style={{ borderColor: "rgba(255,255,255,0.04)" }}
                >
                  {/* Team badge / name */}
                  <div className="flex items-center gap-2 min-w-[160px] max-w-[180px]">
                    <span className="w-5 h-5 flex items-center justify-center text-[10px] font-black bg-zinc-800 text-zinc-300 rounded border border-zinc-700">
                      #{idx + 1}
                    </span>
                    <strong className="text-xs text-zinc-200 truncate uppercase tracking-tight" title={team.teamName}>
                      {team.teamName}
                    </strong>
                  </div>

                  {/* Dual Bar Graphs */}
                  <div className="flex-1 flex flex-col gap-2">
                    {/* Kills progress */}
                    <div className="flex items-center gap-2">
                      <div className="w-12 text-[9px] text-zinc-500 font-mono text-left flex items-center gap-0.5">
                        <Swords className="w-2.5 h-2.5 text-rose-500" /> KLS: {team.kills}
                      </div>
                      <div className="flex-1 h-2 bg-zinc-950 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-rose-800 to-rose-500 rounded-full transition-all duration-1000 ease-out"
                          style={{ width: `${killPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Extractions progress */}
                    <div className="flex items-center gap-2">
                      <div className="w-12 text-[9px] text-zinc-500 font-mono text-left flex items-center gap-0.5">
                        <DoorOpen className="w-2.5 h-2.5 text-emerald-400" /> EXF: {team.extractions}
                      </div>
                      <div className="flex-1 h-2 bg-zinc-950 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-emerald-800 to-emerald-400 rounded-full transition-all duration-1000 ease-out"
                          style={{ width: `${exfilPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Points value */}
                  <div className="text-right sm:pl-3 flex flex-col items-end justify-center min-w-[70px]">
                    <span className="text-[8px] text-zinc-500 uppercase tracking-wider font-bold">WEEK PTS</span>
                    <strong className="text-sm font-black text-amber-500 font-mono">+{team.pts}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t bg-black/45 flex justify-between items-center" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <button 
            onClick={onClose}
            className="px-4 py-2 hover:bg-black/20 text-zinc-400 hover:text-white font-bold text-xs uppercase cursor-pointer rounded transition border border-zinc-850"
            id="acknowledge_digest_btn"
          >
            DISMISS DIGEST
          </button>
          
          <button 
            onClick={() => onGoToLedger(weekId)}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer rounded transition flex items-center gap-1 shadow-lg shadow-emerald-500/10"
            id="redirect_to_ledger_btn"
          >
            <span>GO TO FULL LEDGER</span> <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
