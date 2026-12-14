/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useMemo } from "react";
import { SimulatedMatchResult, TeamMatchResult, MatchEvent } from "../types";
import { Crosshair, Skull, Award, Sparkles, Flame, ShieldAlert, Navigation } from "lucide-react";

interface LiveGridMapProps {
  activeMatch: SimulatedMatchResult;
  currentEventIndex: number;
}

interface TeamMapState {
  teamId: string;
  name: string;
  initials: string;
  color: string;
  x: number; // 0 - 100 percentage
  y: number; // 0 - 100 percentage
  isDead: boolean;
  isExtracted: boolean;
  hasLegendary: boolean;
  isRecentCombat: boolean;
  combatTargetId: string | null;
  killsCount: number;
}

export default function LiveGridMap({ activeMatch, currentEventIndex }: LiveGridMapProps) {
  // 1. Map team names to deterministic colors and initials
  const teamColorMap = useMemo(() => {
    const colors = [
      "#3B82F6", // Celestial Indigo (Blue)
      "#EF4444", // Crimson Laser (Red)
      "#10B981", // Matrix Emerald (Green)
      "#F59E0B", // Solar Amber (Amber)
      "#8B5CF6", // Cyber Violet (Purple)
      "#06B6D4", // Radiant Aqua (Cyan)
      "#EC4899", // Carbon Rose (Pink)
      "#14B8A6", // Holo Teal (Teal)
    ];

    const result: { [id: string]: { color: string; initials: string } } = {};
    const teams = Object.values(activeMatch.teamResults) as TeamMatchResult[];

    teams.forEach((t, i) => {
      const hash = t.teamName.split("").reduce((acc, char) => char.charCodeAt(0) + acc, 0);
      const color = colors[hash % colors.length];
      
      const parts = t.teamName.split(" ");
      let initials = "";
      if (parts.length >= 2) {
        initials = (parts[0][0] + parts[1][0]).toUpperCase();
      } else {
        initials = t.teamName.substring(0, 3).toUpperCase();
      }

      result[t.teamId] = { color, initials };
    });

    return result;
  }, [activeMatch.teamResults]);

  // 2. Compute dynamic team coordinate and state history up to currentEventIndex
  const { teamPositions, activeLasers, legendaryWeaponState } = useMemo(() => {
    const teams = Object.values(activeMatch.teamResults) as TeamMatchResult[];
    const N = teams.length;

    // Initialize positions in a clean outer ring circle
    const positions: { [teamId: string]: TeamMapState } = {};
    teams.forEach((t, idx) => {
      // Circle spacing
      const angle = (idx * 2 * Math.PI) / N - Math.PI / 2;
      const x = 50 + 33 * Math.cos(angle);
      const y = 50 + 33 * Math.sin(angle);

      positions[t.teamId] = {
        teamId: t.teamId,
        name: t.teamName,
        initials: teamColorMap[t.teamId]?.initials || t.teamName.substring(0, 2),
        color: teamColorMap[t.teamId]?.color || "#FFFFFF",
        x,
        y,
        isDead: false,
        isExtracted: false,
        hasLegendary: false,
        isRecentCombat: false,
        combatTargetId: null,
        killsCount: 0,
      };
    });

    // Track state of legendary weapon
    const wpnState = {
      x: 50,
      y: 50,
      isCarrierKilled: false,
      carrierTeamId: null as string | null,
      carrierPlayerName: "",
      isExtracted: false,
    };

    const lasers: Array<{ fromId: string; toId: string; type: "combat" | "encounter" }> = [];

    // Slice active events to parse chronologically
    const sliceEvents = activeMatch.events.slice(0, currentEventIndex + 1);

    sliceEvents.forEach((evt, evIdx) => {
      const isLatestEvent = evIdx === currentEventIndex;

      // Reset recent combat indicators
      if (isLatestEvent) {
        Object.values(positions).forEach(p => {
          p.isRecentCombat = false;
          p.combatTargetId = null;
        });
      }

      const activeInMsg = Object.values(positions).filter(p => evt.message.includes(p.name));

      // Coordinate shift/jitter seed based on timing offsets
      const partsOfTime = evt.timeOffset.split(":");
      const minutes = parseInt(partsOfTime[0], 10) || 0;
      const seconds = parseInt(partsOfTime[1], 10) || 0;
      const seed = minutes * 60 + seconds + evIdx;

      // Handle custom event types
      if (evt.type === "loot" && activeInMsg.length > 0) {
        activeInMsg.forEach(t => {
          // Loot actions make teams wander around slightly
          const dx = (Math.sin(seed * 0.73) * 6);
          const dy = (Math.cos(seed * 0.81) * 6);
          t.x = Math.max(12, Math.min(88, t.x + dx));
          t.y = Math.max(12, Math.min(88, t.y + dy));
        });
      }

      if ((evt.type === "combat" || evt.type === "third_party" || evt.type === "encounter") && activeInMsg.length > 0) {
        // Teams converge toward battle epicenter
        if (activeInMsg.length >= 2) {
          const t1 = activeInMsg[0];
          const t2 = activeInMsg[1];

          const midX = (t1.x + t2.x) / 2;
          const midY = (t1.y + t2.y) / 2;

          // Pull them 30% towards center of skirmish plus some high friction jitter
          const pull = 0.35;
          const jitterX = (Math.sin(seed * 1.5) * 4);
          const jitterY = (Math.cos(seed * 1.5) * 4);

          t1.x = Math.max(15, Math.min(85, t1.x + (midX - t1.x) * pull + jitterX));
          t1.y = Math.max(15, Math.min(85, t1.y + (midY - t1.y) * pull + jitterY));

          t2.x = Math.max(15, Math.min(85, t2.x + (midX - t2.x) * pull - jitterX));
          t2.y = Math.max(15, Math.min(85, t2.y + (midY - t2.y) * pull - jitterY));

          if (isLatestEvent) {
            t1.isRecentCombat = true;
            t1.combatTargetId = t2.teamId;
            t2.isRecentCombat = true;
            t2.combatTargetId = t1.teamId;

            lasers.push({
              fromId: t1.teamId,
              toId: t2.teamId,
              type: evt.type === "encounter" ? "encounter" : "combat"
            });
          }
        } else {
          // Single team combat/encounter - move slightly towards extraction zone (50, 50)
          const t = activeInMsg[0];
          const pull = 0.12;
          t.x += (50 - t.x) * pull + (Math.sin(seed) * 3);
          t.y += (50 - t.y) * pull + (Math.cos(seed) * 3);
        }
      }

      // Check for extraction logs
      if (evt.type === "extraction" || evt.message.includes("successfully extracted") || evt.message.includes("EXFIL")) {
        activeInMsg.forEach(t => {
          t.x = 50;
          t.y = 50;
          t.isExtracted = true;

          if (t.hasLegendary) {
            wpnState.isExtracted = true;
            wpnState.x = 50;
            wpnState.y = 50;
          }
        });
      }

      // Tracking player and squad deaths
      if (evt.type === "death") {
        // Individual player kills count tracking
        activeInMsg.forEach(team => {
          // If message contains killer info, register kills
          if (evt.message.includes(`${team.name} ELIMINATED`) || evt.message.includes(`secured by ${team.name}`)) {
            team.killsCount += 1;
          }
        });

        // Team wipe detection
        Object.values(positions).forEach(p => {
          if (evt.message.includes(`Team ${p.name} has been completely wiped`)) {
            p.isDead = true;
            p.x = Math.max(10, Math.min(90, p.x));
            p.y = Math.max(10, Math.min(90, p.y));

            // Drop weapon
            if (p.hasLegendary) {
              p.hasLegendary = false;
              wpnState.carrierTeamId = null;
              wpnState.isCarrierKilled = true;
              wpnState.x = p.x;
              wpnState.y = p.y;
            }
          }
        });
      }

      // Track Legendary weapon claims
      if (activeMatch.legendaryWeaponName) {
        if (evt.message.includes(activeMatch.legendaryWeaponName)) {
          // If claimed/looted
          if (evt.message.includes("Secured by") || evt.message.includes("looted") || evt.message.includes("salvaged")) {
            // Find who claimed it
            const claimers = Object.values(positions).filter(p => evt.message.includes(p.name));
            if (claimers.length > 0) {
              // Clear previous
              Object.values(positions).forEach(p => p.hasLegendary = false);
              
              const claimer = claimers[0];
              claimer.hasLegendary = true;
              wpnState.carrierTeamId = claimer.teamId;
              wpnState.isCarrierKilled = false;
            }
          }
        }
      }
    });

    return {
      teamPositions: Object.values(positions),
      activeLasers: lasers,
      legendaryWeaponState: wpnState,
    };
  }, [activeMatch, currentEventIndex, teamColorMap]);

  return (
    <div 
      className="bg-slate-950 border border-zinc-800 rounded flex flex-col justify-between overflow-hidden relative ratio-square"
      style={{ minHeight: "260px" }}
      id="live_grid_map_box"
    >
      {/* Top Header Label */}
      <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 bg-black/60 backdrop-blur border border-zinc-800/80 rounded px-2 py-0.5 pointer-events-none">
        <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping" />
        <span className="text-[8.5px] font-black font-mono text-zinc-300 tracking-wider uppercase">
          TACTICAL RADAR FIELD VIEW
        </span>
      </div>

      {/* Target Crosshair HUD indicators */}
      <div className="absolute bottom-2 left-2 z-10 font-mono text-[8px] opacity-50 uppercase pointer-events-none flex flex-col gap-0.5">
        <span>GRID RANGE: 500m</span>
        <span>SECTOR: GRID-Z-CORE</span>
      </div>

      {/* SVG Canvas Map */}
      <div className="flex-1 w-full h-full min-h-[190px] relative mt-1 bg-[#090812]">
        
        {/* Radar Sweep Rotator overlay (Using pure SVG lines) */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.08]" id="radar_rotating_sweep">
          <svg className="w-full h-full" viewBox="0 0 100 100">
            <defs>
              <linearGradient id="radarSweepGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="red" stopOpacity="1" />
                <stop offset="100%" stopColor="transparent" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5" />
            <circle cx="50" cy="50" r="30" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
            <circle cx="50" cy="50" r="15" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
          </svg>
        </div>

        {/* The Live Interactive SVG Overlay */}
        <svg 
          className="w-full h-full select-none" 
          viewBox="0 0 100 100" 
          id="tactical_grid_canvas"
        >
          {/* Subtle Grid Lines */}
          <g opacity="0.08" stroke="#FFFFFF" strokeWidth="0.15" strokeDasharray="1,1">
            <line x1="10" y1="0" x2="10" y2="100" />
            <line x1="20" y1="0" x2="20" y2="100" />
            <line x1="30" y1="0" x2="30" y2="100" />
            <line x1="40" y1="0" x2="40" y2="100" />
            <line x1="50" y1="0" x2="50" y2="100" strokeWidth="0.4" strokeDasharray="none" stroke="#EF4444" opacity="0.4" />
            <line x1="60" y1="0" x2="60" y2="100" />
            <line x1="70" y1="0" x2="70" y2="100" />
            <line x1="80" y1="0" x2="80" y2="100" />
            <line x1="90" y1="0" x2="90" y2="100" />

            <line x1="0" y1="10" x2="100" y2="10" />
            <line x1="0" y1="20" x2="100" y2="20" />
            <line x1="0" y1="30" x2="100" y2="30" />
            <line x1="0" y1="40" x2="100" y2="40" />
            <line x1="0" y1="50" x2="100" y2="50" strokeWidth="0.4" strokeDasharray="none" stroke="#EF4444" opacity="0.4" />
            <line x1="0" y1="60" x2="100" y2="60" />
            <line x1="0" y1="70" x2="100" y2="70" />
            <line x1="0" y1="80" x2="100" y2="80" />
            <line x1="0" y1="90" x2="100" y2="90" />
          </g>

          {/* Radar sweeping rotative pointer line */}
          <line
            x1="50"
            y1="50"
            x2={50 + 44 * Math.cos((currentEventIndex * 0.12) % (2 * Math.PI))}
            y2={50 + 44 * Math.sin((currentEventIndex * 0.12) % (2 * Math.PI))}
            stroke="red"
            strokeWidth="0.25"
            opacity="0.25"
            strokeDasharray="2,1"
          />

          {/* Central Heli / Extraction Site Pad */}
          <g transform="translate(50, 50)">
            <circle r="7.5" fill="none" stroke="#10B981" strokeWidth="0.4" strokeDasharray="1,1" className="animate-pulse" />
            <circle r="4.5" fill="rgba(16,185,129,0.06)" stroke="#10B981" strokeWidth="0.3" />
            <text 
              y="1" 
              fontSize="3.2" 
              fontFamily="monospace" 
              fontWeight="black" 
              fill="#10B981" 
              textAnchor="middle" 
              className="opacity-90"
            >
              EXFIL
            </text>
          </g>

          {/* Active Lasers connections during combat */}
          {activeLasers.map((las, idx) => {
            const fromTeam = teamPositions.find(p => p.teamId === las.fromId);
            const toTeam = teamPositions.find(p => p.teamId === las.toId);

            if (!fromTeam || !toTeam || fromTeam.isDead || toTeam.isDead) return null;

            return (
              <g key={idx}>
                <line
                  x1={fromTeam.x}
                  y1={fromTeam.y}
                  x2={toTeam.x}
                  y2={toTeam.y}
                  stroke={las.type === "combat" ? "#EF4444" : "#F59E0B"}
                  strokeWidth="0.75"
                  strokeDasharray="1,1"
                  className="animate-pulse"
                />
                
                {/* Laser intersection spark */}
                <circle 
                  cx={(fromTeam.x + toTeam.x) / 2} 
                  cy={(fromTeam.y + toTeam.y) / 2} 
                  r="1.8" 
                  fill={las.type === "combat" ? "#EF4444" : "#F59E0B"}
                  className="animate-pulse" 
                />
              </g>
            );
          })}

          {/* Legendary Weapon dropped or carried */}
          {activeMatch.legendaryWeaponName && (
            <g>
              {/* Carrier representation */}
              {legendaryWeaponState.carrierTeamId ? (() => {
                const carrierTeam = teamPositions.find(p => p.teamId === legendaryWeaponState.carrierTeamId);
                if (!carrierTeam || carrierTeam.isDead) return null;
                return (
                  <g transform={`translate(${carrierTeam.x}, ${carrierTeam.y - 4})`}>
                    <polygon points="0,-1.8 1.5,-0.6 0.9,1.2 -0.9,1.2 -1.5,-0.6" fill="#F59E0B" className="animate-pulse" />
                    <circle r="2.2" fill="none" stroke="#F59E0B" strokeWidth="0.2" />
                  </g>
                );
              })() : legendaryWeaponState.isExtracted ? null : (
                // On ground at carcass/drop location
                <g transform={`translate(${legendaryWeaponState.x}, ${legendaryWeaponState.y})`} className="animate-bounce">
                  <polygon points="0,-2.5 2,-0.8 1.2,1.6 -1.2,1.6 -2,-0.8" fill="none" stroke="#F59E0B" strokeWidth="0.3" />
                  <circle cx="0" cy="0" r="3.5" fill="none" stroke="#F59E0B" strokeWidth="0.25" strokeDasharray="1,1" />
                  <text y="0.8" fontSize="2.5" fill="#F59E0B" textAnchor="middle" fontWeight="black" fontFamily="monospace">
                    👑
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Render Participating Team Nodes */}
          {teamPositions.map((t) => {
            if (t.isExtracted) return null; // Extracted nodes exit visual map

            const isCurrentInvolved = activeMatch.events[currentEventIndex]?.message.includes(t.name);

            return (
              <g 
                key={t.teamId}
                transform={`translate(${t.x}, ${t.y})`}
              >
                {/* Visual pulse rings if recently involved in events */}
                {isCurrentInvolved && (
                  <circle 
                    r="6" 
                    fill="none" 
                    stroke={t.color} 
                    strokeWidth="0.3" 
                    className="animate-ping" 
                    opacity="0.7"
                  />
                )}

                {t.isDead ? (
                  // Dead state skull marker
                  <g>
                    <circle r="2.4" fill="#1C0E16" stroke="#EF4444" strokeWidth="0.45" />
                    <text 
                      y="1.1" 
                      fontSize="3.8" 
                      fontFamily="sans-serif" 
                      textAnchor="middle" 
                      fill="#EF4444"
                      fontWeight="bold"
                    >
                      💀
                    </text>
                    <text 
                      y="5.5" 
                      fontSize="2.4" 
                      fontFamily="monospace" 
                      textAnchor="middle" 
                      fill="#8F8F9F"
                      fontWeight="bold"
                    >
                      {t.initials}
                    </text>
                  </g>
                ) : (
                  // Active state circle marker
                  <g className="cursor-pointer">
                    <circle 
                      r="2.8" 
                      fill="rgba(10,10,20,0.92)" 
                      stroke={t.color} 
                      strokeWidth={t.isRecentCombat ? "0.8" : "0.5"} 
                    />
                    
                    {/* Glowing outer core for legendary holder */}
                    {t.hasLegendary && (
                      <circle 
                        r="4" 
                        fill="none" 
                        stroke="#F59E0B" 
                        strokeWidth="0.3" 
                        strokeDasharray="1,1"
                      />
                    )}

                    {/* Team Initials centered */}
                    <text 
                      y="0.8" 
                      fontSize="2.2" 
                      fontFamily="monospace" 
                      fontWeight="black" 
                      fill="white" 
                      textAnchor="middle"
                    >
                      {t.initials}
                    </text>

                    {/* Team Name tag above dot */}
                    <text 
                      y="-4" 
                      fontSize="2.4" 
                      fontFamily="monospace" 
                      fontWeight="bold" 
                      fill="rgba(230, 230, 245, 0.9)" 
                      textAnchor="middle"
                    >
                      {t.name.split(" ")[0]}
                    </text>

                    {/* Live score/kills status below dot */}
                    {t.killsCount > 0 && (
                      <text 
                        y="6.2" 
                        fontSize="2.1" 
                        fontFamily="monospace" 
                        fontWeight="semibold" 
                        fill="#EF4444" 
                        textAnchor="middle"
                      >
                        {t.killsCount}K
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}

        </svg>

      </div>

      {/* Bottom telemetry readout banner */}
      {(() => {
        const currentEvent = activeMatch.events[currentEventIndex];
        let alertContext = "System Normal";
        let statusColor = "text-zinc-500";

        if (currentEvent) {
          if (currentEvent.type === "combat" || currentEvent.type === "third_party") {
            alertContext = "FIRE COLLISION REPORTED";
            statusColor = "text-red-400";
          } else if (currentEvent.type === "death") {
            alertContext = "ATHLETE ASSET DEFICIT REGISTERED";
            statusColor = "text-rose-500";
          } else if (currentEvent.type === "extraction") {
            alertContext = "PORTAL ENVELOPE SECURED";
            statusColor = "text-emerald-400";
          } else if (currentEvent.type === "loot") {
            alertContext = "GEAR DEPLOYMENT LOCK";
            statusColor = "text-sky-400";
          }
        }

        return (
          <div className="bg-black/80 border-t border-zinc-800/60 p-2 text-[9px] font-mono flex justify-between items-center px-3" id="live_grid_map_readout">
            <span className="uppercase opacity-60">Status readout:</span>
            <span className={`font-black uppercase tracking-wider ${statusColor}`}>{alertContext}</span>
          </div>
        );
      })()}

    </div>
  );
}
