import React, { useMemo } from "react";
import { TransferRecord, PlayerState, TeamState } from "../types";
import { X, DollarSign, Swords, TrendingUp, Sparkles, HelpCircle, Award, ShieldAlert, Cpu } from "lucide-react";

interface OffSeasonSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  transfers: TransferRecord[];
  currentSeason: number;
  players: { [id: string]: PlayerState };
  proTeams: { [id: string]: TeamState };
  juniorTeams: { [id: string]: TeamState };
}

export default function OffSeasonSummaryModal({
  isOpen,
  onClose,
  transfers,
  currentSeason,
  players,
  proTeams,
  juniorTeams
}: OffSeasonSummaryModalProps) {
  if (!isOpen) return null;

  // 1. Top Money Transfers (Sorted by fee DESC, fee > 0)
  const topMoneyTransfers = useMemo(() => {
    return [...transfers]
      .filter((t) => t.fee > 0)
      .sort((a, b) => b.fee - a.fee)
      .slice(0, 5);
  }, [transfers]);

  // 2. Highest Kill Players Who Moved (Sorted by kills DESC)
  const highestKillTransfers = useMemo(() => {
    return [...transfers]
      .filter((t) => t.kills !== undefined && t.kills > 0)
      .sort((a, b) => (b.kills || 0) - (a.kills || 0))
      .slice(0, 5);
  }, [transfers]);

  // 3. Highest Damage Players Who Moved (Sorted by damage DESC)
  const highestDamageTransfers = useMemo(() => {
    return [...transfers]
      .filter((t) => t.damage !== undefined && t.damage > 0)
      .sort((a, b) => (b.damage || 0) - (a.damage || 0))
      .slice(0, 5);
  }, [transfers]);

  // 4. Rookie Watch: Top 3 newly generated rookies with the highest potential
  const topRookies = useMemo(() => {
    const prevSeason = currentSeason - 1;
    return Object.values(players || {})
      .filter((p) => {
        // Must be a freshman rookie generated in the offseason transition
        const isFreshmanRookie = p.id.startsWith("rookie_") && p.id.includes(`_${prevSeason}_`);
        const behavesLikeRookie = p.id.startsWith("rookie_") && p.history.career.kills === 0;
        return !p.isRetired && (isFreshmanRookie || behavesLikeRookie);
      })
      .sort((a, b) => (b.potential || 0) - (a.potential || 0))
      .slice(0, 3);
  }, [players, currentSeason]);

  const getTeamName = (teamId: string) => {
    if (!teamId) return "Free Agent Pool";
    const team = proTeams[teamId] || juniorTeams[teamId];
    return team ? team.name : "Free Agent";
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
      id="off_season_summary_viewport"
    >
      <div
        className="w-full max-w-5xl border-2 rounded-xl flex flex-col overflow-hidden max-h-[92vh] shadow-2xl font-mono"
        style={{ borderColor: "var(--text)", backgroundColor: "#0F0D19", color: "var(--text)" }}
      >
        {/* Top Header */}
        <div className="flex justify-between items-center px-6 py-5 border-b bg-black/50" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-amber-400 font-extrabold tracking-widest flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 animate-pulse text-yellow-500" /> CONSOLIDATED RETAIL OFF-SEASON SUMMARY
            </span>
            <h2 className="text-xl font-black text-white uppercase tracking-tight">
              Season {currentSeason - 1} ➔ Season {currentSeason} Corporate Transfer Ledger
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded hover:bg-black/30 cursor-pointer transition"
            id="close_off_season_summary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-6 overflow-y-auto flex-1 flex flex-col gap-6 bg-black/[0.15]">
          <p className="text-xs text-zinc-400 leading-relaxed max-w-3xl">
            Corporate scouts and franchise owners have concluded annual roster adjustments. Below represents the official financial buyouts, pro promotions, and player trade deals archived before Season {currentSeason} kickoff. All statistics are verified across secure ledger contracts.
          </p>

          {/* ----------------- ROOKIE WATCH SECTION (PROMINENT AT TOP) ----------------- */}
          <div className="flex flex-col border border-yellow-500/30 rounded-lg p-5 bg-yellow-500/[0.02]" id="scouting_rookie_watch_panel">
            <div className="flex items-center gap-2 border-b border-yellow-500/10 pb-3 mb-4">
              <Award className="w-5 h-5 text-yellow-500 animate-pulse" />
              <div className="flex flex-col">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">🌟 PROSPECT RADAR: ROOKIE WATCH</h3>
                <span className="text-[9px] text-yellow-500 font-extrabold uppercase">Top 3 high-potential scouts of the newly generated cohort</span>
              </div>
            </div>

            {topRookies.length === 0 ? (
              <p className="text-xs text-zinc-550 italic">No incoming freshman rookies recorded in this scouting block.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {topRookies.map((r, idx) => {
                  const assignedTeam = getTeamName(r.contract.parentTeamId);
                  const potColor = r.potential >= 85 ? "text-yellow-400 border-yellow-500/40" : r.potential >= 75 ? "text-emerald-400 border-emerald-500/40" : "text-cyan-400 border-cyan-500/40";
                  
                  return (
                    <div key={r.id} className="border border-zinc-800 bg-zinc-950/65 rounded-lg p-4 flex flex-col gap-3 transition hover:border-yellow-500/35">
                      {/* Name & Class / Potential Header */}
                      <div className="flex justify-between items-start border-b border-zinc-900 pb-2">
                        <div className="flex flex-col">
                          <span className="font-extrabold text-white text-xs">{r.name}</span>
                          <span className="text-[9px] text-zinc-500 uppercase font-bold">{r.activeClass}</span>
                        </div>
                        <div className={`px-1.5 py-0.5 border text-[9.5px] font-black rounded ${potColor}`}>
                          POT: {r.potential}%
                        </div>
                      </div>

                      {/* Stat Grid */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px]">
                        <div className="flex justify-between">
                          <span className="text-zinc-500">AIM:</span>
                          <span className="text-zinc-200 font-bold">{r.aim}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">MVMT:</span>
                          <span className="text-zinc-200 font-bold">{r.movement}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">TMWK:</span>
                          <span className="text-zinc-200 font-bold">{r.teamwork}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">DECSN:</span>
                          <span className="text-zinc-200 font-bold">{r.decision_making}</span>
                        </div>
                      </div>

                      {/* Contract Info / Location */}
                      <div className="mt-2 pt-2 border-t border-zinc-900 flex flex-col gap-1 text-[9.5px]">
                        <div className="flex items-center gap-1 text-zinc-400">
                          <Cpu className="w-3 h-3 text-cyan-400" />
                          <span className="truncate">Affiliation: <span className="font-bold text-zinc-100">{assignedTeam}</span></span>
                        </div>
                        <div className="flex items-center gap-1 text-zinc-400">
                          <DollarSign className="w-3 h-3 text-emerald-400" />
                          <span>Terms: <span className="font-bold text-zinc-100">${r.contract.value.toLocaleString()}/split</span> <span className="text-[8px] text-zinc-550">({r.contract.duration}s)</span></span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ----------------- SECTIONS GRID (TRANSFERS LISTS) ----------------- */}
          {transfers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 border border-zinc-800 rounded bg-black/20 text-center">
              <HelpCircle className="w-8 h-8 text-zinc-600 mb-2" />
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">No active roster transfers recorded</p>
              <p className="text-[11px] text-zinc-650 max-w-sm mt-1">
                All teams proceeded with their legacy roster assets without executing buyouts or trade deals.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Card 1: Top Money Transfers */}
              <div className="flex flex-col border border-zinc-800/85 rounded-lg overflow-hidden bg-black/30">
                <div className="px-4 py-3 bg-black/45 border-b border-zinc-800/60 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-xs font-black text-white uppercase tracking-wider">Top Money Transfers</h3>
                </div>
                <div className="p-3 flex flex-col gap-2.5">
                  {topMoneyTransfers.length === 0 ? (
                    <span className="text-[10px] text-zinc-550 italic p-3">No financial transfers registered</span>
                  ) : (
                    topMoneyTransfers.map((t, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-zinc-950/70 border border-zinc-900 flex flex-col gap-1 text-[11px]">
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-white">{t.playerName}</span>
                          <span className="text-emerald-400 font-extrabold">${t.fee.toLocaleString()}</span>
                        </div>
                        <div className="text-[10px] text-zinc-450 mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="text-zinc-350">{t.fromTeamName}</span>
                          <span className="text-zinc-600">➔</span>
                          <span className="text-zinc-200">{t.toTeamName}</span>
                        </div>
                        <p className="text-[9.5px] text-zinc-500 italic mt-1 leading-snug border-t border-zinc-900 pt-1">
                          {t.details}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Card 2: Highest Kills Relocated */}
              <div className="flex flex-col border border-zinc-800/85 rounded-lg overflow-hidden bg-black/30">
                <div className="px-4 py-3 bg-black/45 border-b border-zinc-800/60 flex items-center gap-2">
                  <Swords className="w-4 h-4 text-rose-500" />
                  <h3 className="text-xs font-black text-white uppercase tracking-wider">Highest Kill Performers</h3>
                </div>
                <div className="p-3 flex flex-col gap-2.5">
                  {highestKillTransfers.length === 0 ? (
                    <span className="text-[10px] text-zinc-550 italic p-3">No stats-tracked relocations registered</span>
                  ) : (
                    highestKillTransfers.map((t, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-zinc-950/70 border border-zinc-900 flex flex-col gap-1 text-[11px]">
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-white">{t.playerName}</span>
                          <span className="text-rose-400 font-extrabold">{t.kills} KILLS</span>
                        </div>
                        <div className="text-[10px] text-zinc-450 mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="text-zinc-350">{t.fromTeamName}</span>
                          <span className="text-zinc-600">➔</span>
                          <span className="text-zinc-200">{t.toTeamName}</span>
                        </div>
                        <p className="text-[9.5px] text-zinc-500 italic mt-1 leading-snug border-t border-zinc-900 pt-1">
                          Type: <span className="uppercase text-amber-500/85 font-black">{t.type}</span>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Card 3: Highest Damage Relocated */}
              <div className="flex flex-col border border-zinc-800/85 rounded-lg overflow-hidden bg-black/30">
                <div className="px-4 py-3 bg-black/45 border-b border-zinc-800/60 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-xs font-black text-white uppercase tracking-wider">Highest Damage Heavyweights</h3>
                </div>
                <div className="p-3 flex flex-col gap-2.5">
                  {highestDamageTransfers.length === 0 ? (
                    <span className="text-[10px] text-zinc-550 italic p-3">No stats-tracked relocations registered</span>
                  ) : (
                    highestDamageTransfers.map((t, idx) => (
                      <div key={idx} className="p-2.5 rounded bg-zinc-950/70 border border-zinc-900 flex flex-col gap-1 text-[11px]">
                        <div className="flex justify-between items-start">
                          <span className="font-extrabold text-white">{t.playerName}</span>
                          <span className="text-cyan-400 font-extrabold">{t.damage?.toLocaleString()} DMG</span>
                        </div>
                        <div className="text-[10px] text-zinc-450 mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="text-zinc-350">{t.fromTeamName}</span>
                          <span className="text-zinc-600">➔</span>
                          <span className="text-zinc-200">{t.toTeamName}</span>
                        </div>
                        <p className="text-[9.5px] text-zinc-500 italic mt-1 leading-snug border-t border-zinc-900 pt-1">
                          Type: <span className="uppercase text-amber-500/85 font-black">{t.type}</span>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t bg-black/40 flex justify-end" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-black uppercase text-zinc-950 bg-amber-400 border border-amber-600 hover:bg-amber-350 transition rounded-md cursor-pointer"
            id="acknowledge_off_season_summary"
          >
            Acknowledge Directives
          </button>
        </div>
      </div>
    </div>
  );
}
