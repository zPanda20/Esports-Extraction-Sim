/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from "react";
import { SimulatedMatchResult, TeamMatchResult, MatchEvent, TeamState, PlayerState, ClassType } from "../types";
import { Crosshair, Skull, Award, Sparkles, Flame, ShieldAlert, CircleDot, Layers, Box, HelpCircle, Navigation, Info } from "lucide-react";

interface LiveMapViewerProps {
  activeMatch: SimulatedMatchResult;
  currentEventIndex: number;
  proTeams?: { [id: string]: TeamState };
  juniorTeams?: { [id: string]: TeamState };
  players?: { [id: string]: PlayerState };
}

interface PlayerMapState {
  playerId: string;
  name: string;
  initials: string;
  classType: ClassType;
  classEmoji: string;
  teamId: string;
  teamName: string;
  color: string;
  x: number;
  y: number;
  hp: number;
  isDead: boolean;
  isExtracted: boolean;
}

export default function LiveMapViewer({ 
  activeMatch, 
  currentEventIndex,
  proTeams = {},
  juniorTeams = {},
  players = {}
}: LiveMapViewerProps) {
  // 1. Assign professional, futuristic colors to teams
  const teamColorMap = useMemo(() => {
    const colors = [
      "#3b82f6", // Celestial Indigo (Blue)
      "#ef4444", // Crimson Laser (Red)
      "#10b981", // Matrix Emerald (Green)
      "#f59e0b", // Solar Amber (Amber)
      "#8b5cf6", // Cyber Violet (Purple)
      "#06b6d4", // Radiant Aqua (Cyan)
      "#ec4899", // Carbon Rose (Pink)
      "#14b8a6", // Holo Teal (Teal)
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
        initials = t.teamName.substring(0, 2).toUpperCase();
      }

      result[t.teamId] = { color, initials };
    });

    return result;
  }, [activeMatch.teamResults]);

  // 2. Fetch the actual rosters of the participating teams to render individual players!
  const matchRosterPlayers = useMemo(() => {
    const playerList: PlayerMapState[] = [];
    const teams = Object.values(activeMatch.teamResults) as TeamMatchResult[];

    // Grid distribution factor
    const teamCount = teams.length;

    teams.forEach((t, teamIdx) => {
      // Find full team state in game database
      const fullTeam = proTeams[t.teamId] || juniorTeams[t.teamId];
      const rosterIds = fullTeam?.roster || [];
      const teamColor = teamColorMap[t.teamId]?.color || "#ffffff";

      // 3 players default per active roster
      const activeIds = rosterIds.slice(0, 3);
      
      // Fallback setup if no database is found
      if (activeIds.length === 0) {
        // Create 3 synthetic players representing the classes
        const classes = [ClassType.ASSAULT, ClassType.SENTINEL, ClassType.GLITCH];
        classes.forEach((c, playerIdx) => {
          const name = `Operative ${playerIdx + 1}`;
          playerList.push({
            playerId: `p_${t.teamId}_${playerIdx}`,
            name,
            initials: `OP${playerIdx + 1}`,
            classType: c,
            classEmoji: getClassEmoji(c),
            teamId: t.teamId,
            teamName: t.teamName,
            color: teamColor,
            x: 0,
            y: 0,
            hp: 100,
            isDead: false,
            isExtracted: false
          });
        });
      } else {
        activeIds.forEach((pId, playerIdx) => {
          const dbPlayer = players[pId];
          const classType = dbPlayer?.activeClass || ClassType.ASSAULT;
          const name = dbPlayer?.name || `Agent ${playerIdx + 1}`;
          
          const nameParts = name.split(" ");
          const initials = nameParts.length >= 2 
            ? `${nameParts[0][0]}.${nameParts[1][0]}` 
            : name.slice(0, 3);

          playerList.push({
            playerId: pId,
            name,
            initials,
            classType,
            classEmoji: getClassEmoji(classType),
            teamId: t.teamId,
            teamName: t.teamName,
            color: teamColor,
            x: 0,
            y: 0,
            hp: 100,
            isDead: false,
            isExtracted: false
          });
        });
      }
    });

    return playerList;
  }, [activeMatch.teamResults, proTeams, juniorTeams, players, teamColorMap]);

  // 3. Define fixed coordinates for Loot Caches in the extraction sector
  const lootCaches = useMemo(() => {
    return [
      { id: "cache_a", x: 25, y: 30, name: "Alpha Weapon Crate", tier: 3, looted: false },
      { id: "cache_b", x: 75, y: 25, name: "Bravo Armor Locker", tier: 4, looted: false },
      { id: "cache_c", x: 20, y: 70, name: "Charlie Cargo Locker", tier: 3, looted: false },
      { id: "cache_d", x: 80, y: 75, name: "Delta Tech Vault", tier: 5, looted: false },
      { id: "cache_e", x: 45, y: 15, name: "Echo Medical Station", tier: 2, looted: false },
      { id: "cache_f", x: 55, y: 85, name: "Foxtrot Weapon drop", tier: 4, looted: false }
    ];
  }, []);

  // 4. Compute tick positions chronologically up to selectedEventIndex
  const { teamPositions, mappedPlayers, activeLasers, legendaryWeaponState, combatFlares, cacheStates } = useMemo(() => {
    const teams = Object.values(activeMatch.teamResults) as TeamMatchResult[];
    const N = teams.length;

    // Initialize positions in a clean circular tactical outer-ring spread
    const teamCenters: { [teamId: string]: { x: number; y: number; isDead: boolean; isExtracted: boolean } } = {};
    teams.forEach((t, idx) => {
      const angle = (idx * 2 * Math.PI) / N - Math.PI / 2;
      const x = 50 + 35 * Math.cos(angle);
      const y = 50 + 35 * Math.sin(angle);
      teamCenters[t.teamId] = { x, y, isDead: false, isExtracted: false };
    });

    const activePlayersState = matchRosterPlayers.map(p => ({ ...p }));
    const activeCacheStates = lootCaches.map(c => ({ ...c }));

    const lasers: Array<{ fromX: number; fromY: number; toX: number; toY: number; teamColor: string }> = [];
    const combatRings: Array<{ x: number; y: number; scale: number; intensity: "high" | "medium" }> = [];

    const wpnState = {
      x: 50,
      y: 50,
      carrierTeamId: null as string | null,
      carrierPlayerName: "",
      isExtracted: false,
    };

    // Iterate events sequentially
    const currentEvents = activeMatch.events.slice(0, currentEventIndex + 1);

    currentEvents.forEach((evt, evIdx) => {
      const isLatestEvent = evIdx === currentEventIndex;

      // Reset team engagement indicators
      const message = evt.message || "";
      const affectedTeams = Object.keys(teamCenters).filter(tId => {
        const teamName = activeMatch.teamResults[tId]?.teamName || "";
        return message.includes(teamName);
      });

      // Simple time offset jitter generator
      const timeParts = evt.timeOffset.split(":");
      const minutes = parseInt(timeParts[0], 10) || 0;
      const seconds = parseInt(timeParts[1], 10) || 0;
      const seed = minutes * 60 + seconds + evIdx;

      // PROCESS EVENTS
      if (evt.type === "loot" && affectedTeams.length > 0) {
        affectedTeams.forEach(tId => {
          const center = teamCenters[tId];
          if (!center.isDead && !center.isExtracted) {
            // Find closest loot cache to pull the center point toward it
            const closest = activeCacheStates.reduce((prev, curr) => {
              const dPrev = Math.hypot(prev.x - center.x, prev.y - center.y);
              const dCurr = Math.hypot(curr.x - center.x, curr.y - center.y);
              return dPrev < dCurr ? prev : curr;
            });
            
            center.x = Math.max(12, Math.min(88, center.x + (closest.x - center.x) * 0.45));
            center.y = Math.max(12, Math.min(88, center.y + (closest.y - center.y) * 0.45));
            
            if (Math.hypot(closest.x - center.x, closest.y - center.y) < 12) {
              closest.looted = true;
            }
          }
        });
      }

      if ((evt.type === "combat" || evt.type === "third_party" || evt.type === "encounter") && affectedTeams.length >= 2) {
        const t1 = affectedTeams[0];
        const t2 = affectedTeams[1];
        const center1 = teamCenters[t1];
        const center2 = teamCenters[t2];

        if (!center1.isDead && !center2.isDead && !center1.isExtracted && !center2.isExtracted) {
          // Mid skirmish collision core
          const midX = (center1.x + center2.x) / 2;
          const midY = (center1.y + center2.y) / 2;

          // Drag squad centers toward regional clash epicenter
          center1.x = Math.max(15, Math.min(85, center1.x + (midX - center1.x) * 0.35 + (Math.sin(seed * 0.7) * 3)));
          center1.y = Math.max(15, Math.min(85, center1.y + (midY - center1.y) * 0.35 + (Math.cos(seed * 0.7) * 3)));

          center2.x = Math.max(15, Math.min(85, center2.x + (midX - center2.x) * 0.35 - (Math.sin(seed * 0.7) * 3)));
          center2.y = Math.max(15, Math.min(85, center2.y + (midY - center2.y) * 0.35 - (Math.cos(seed * 0.7) * 3)));

          // On latest event, queue dynamic visual firing laser lines and pings
          if (isLatestEvent) {
            const playersTeam1 = activePlayersState.filter(p => p.teamId === t1 && !p.isDead);
            const playersTeam2 = activePlayersState.filter(p => p.teamId === t2 && !p.isDead);

            if (playersTeam1.length > 0 && playersTeam2.length > 0) {
              // Take 1 random living shooter from each team and record crossfire laser
              const p1 = playersTeam1[seed % playersTeam1.length];
              const p2 = playersTeam2[(seed + 1) % playersTeam2.length];

              // Set shooter offsets
              const p1X = center1.x + ((seed % 3) - 1) * 3.5;
              const p1Y = center1.y + (((seed + 1) % 3) - 1) * 3.5;
              const p2X = center2.x + (((seed + 2) % 3) - 1) * 3.5;
              const p2Y = center2.y + (((seed + 3) % 3) - 1) * 3.5;

              lasers.push({
                fromX: p1X,
                fromY: p1Y,
                toX: p2X,
                toY: p2Y,
                teamColor: p1.color
              });

              combatRings.push({
                x: midX,
                y: midY,
                scale: evt.type === "third_party" ? 8 : 5,
                intensity: evt.type === "third_party" ? "high" : "medium"
              });
            }
          }
        }
      }

      // Check for death/injuries logs
      if (evt.type === "death" || message.includes("ELIMINATED") || message.includes("died") || message.includes("slain")) {
        // Find if an individual player name from our roster is in the log
        activePlayersState.forEach(p => {
          if (message.includes(p.name)) {
            p.isDead = true;
            p.hp = 0;
          }
        });

        // If whole team wiped
        Object.keys(teamCenters).forEach(tId => {
          const teamName = activeMatch.teamResults[tId]?.teamName || "";
          if (message.includes(`Team ${teamName} has been completely wiped`)) {
            teamCenters[tId].isDead = true;
            // Kill any lingering players
            activePlayersState.forEach(p => {
              if (p.teamId === tId) {
                p.isDead = true;
                p.hp = 0;
              }
            });
          }
        });
      }

      // Check exfil completions
      if (evt.type === "extraction" || message.includes("secured helicopter pickup") || message.includes("EXFIL")) {
        affectedTeams.forEach(tId => {
          const center = teamCenters[tId];
          center.x = 50;
          center.y = 50;
          center.isExtracted = true;

          // Update player statuses to extracted
          activePlayersState.forEach(p => {
            if (p.teamId === tId) {
              p.isExtracted = true;
            }
          });
        });
      }

      // Track Legendary item carrying
      if (activeMatch.legendaryWeaponName && message.includes(activeMatch.legendaryWeaponName)) {
        if (message.includes("Secured by") || message.includes("looted") || message.includes("claims") || message.includes("equipped")) {
          // Identify claimant team
          affectedTeams.forEach(tId => {
            wpnState.carrierTeamId = tId;
            // Identify player
            const claimsPlayer = activePlayersState.find(p => p.teamId === tId && message.includes(p.name));
            if (claimsPlayer) {
              wpnState.carrierPlayerName = claimsPlayer.name;
            }
          });
        }
      }
    });

    // 5. Scatter players smoothly around their squad's centers of gravity
    activePlayersState.forEach((p, idx) => {
      const center = teamCenters[p.teamId];
      if (center) {
        if (center.isDead) {
          p.isDead = true;
          p.hp = 0;
        }
        if (center.isExtracted) {
          p.isExtracted = true;
        }

        // Determistic triangular offset around team center
        let scatterX = 0;
        let scatterY = 0;
        
        const slot = idx % 3;
        if (slot === 0) {
          scatterX = -4; scatterY = 3.5;
        } else if (slot === 1) {
          scatterX = 4; scatterY = 3.5;
        } else {
          scatterX = 0; scatterY = -4.5;
        }

        p.x = Math.max(8, Math.min(92, center.x + scatterX));
        p.y = Math.max(8, Math.min(92, center.y + scatterY));
      }
    });

    return {
      teamPositions: teamCenters,
      mappedPlayers: activePlayersState,
      activeLasers: lasers,
      legendaryWeaponState: wpnState,
      combatFlares: combatRings,
      cacheStates: activeCacheStates
    };
  }, [activeMatch, currentEventIndex, matchRosterPlayers, lootCaches]);

  return (
    <div 
      className="bg-slate-950 border border-zinc-800 rounded flex flex-col justify-between overflow-hidden relative"
      style={{ minHeight: "360px", height: "100%", width: "100%" }}
      id="tactical_live_map_parent"
    >
      {/* Top Header Tactical Stats Bar */}
      <div className="absolute top-2 left-2 z-10 flex flex-col gap-1.5 pointer-events-none">
        <div className="flex items-center gap-1.5 bg-black/65 backdrop-blur border border-zinc-800/80 rounded px-2.5 py-1">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
          <span className="text-[9px] font-extrabold font-mono text-zinc-200 tracking-wider uppercase flex items-center gap-1">
            <span>GRID SYSTEM ACTIVE</span> 
            <span className="text-emerald-400">| S-GPS DIRECTED</span>
          </span>
        </div>

        {/* Selected Event details overlay inside map */}
        {activeMatch.events[currentEventIndex] && (
          <div className="bg-black/80 backdrop-blur border border-zinc-900/90 rounded p-2.5 text-[10px] font-mono text-zinc-300 max-w-[260px] leading-snug animate-fade-in shadow-xl">
            <span className="text-zinc-500 font-extrabold block text-[8px] tracking-widest uppercase mb-0.5">
              CURRENT ADVISORY TIME: {activeMatch.events[currentEventIndex].timeOffset}
            </span>
            <span>
              {activeMatch.events[currentEventIndex].message}
            </span>
          </div>
        )}
      </div>

      {/* Dynamic Map Modifier Status Card (Right aligned) */}
      <div className="absolute top-2 right-2 z-10 flex flex-col gap-1 max-w-[200px] pointer-events-none">
        {activeMatch.mapModifier ? (
          <div className="bg-slate-900/95 border border-amber-500/30 rounded p-2 text-[10px] font-mono text-zinc-200/90 shadow-2xl flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-amber-400 font-black uppercase text-[9px] border-b border-amber-500/20 pb-1">
              <span>{activeMatch.mapModifier.emoji}</span>
              <span className="truncate">{activeMatch.mapModifier.name}</span>
            </div>
            <p className="text-[9px] text-zinc-400 font-sans leading-normal">
              {activeMatch.mapModifier.description}
            </p>
          </div>
        ) : (
          <div className="bg-slate-900/95 border border-zinc-800 rounded p-2 text-[10px] font-mono text-zinc-400 shadow-xl">
            <div className="flex items-center gap-1.5 font-bold uppercase text-[9px] border-b border-zinc-805/30 pb-0.5 mb-1 text-zinc-300">
              🛡️ COMPILING SECTOR
            </div>
            <p className="text-[8px] leading-relaxed">
              Standard operations are in effect.
            </p>
          </div>
        )}
      </div>

      {/* Main SVG Grid Map Surface */}
      <div className="flex-1 w-full h-full min-h-[380px] relative bg-[#07060d]">
        
        {/* SVG Tactical Drawing Panel */}
        <svg 
          className="w-full h-full select-none" 
          viewBox="0 0 100 100" 
          id="tactical_live_map_render"
        >
          {/* Grid lines (10x10) with grid coordinates overlay labels */}
          <g opacity="0.1" stroke="#4f46e5" strokeWidth="0.12">
            {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((coord) => (
              <line key={`v_${coord}`} x1={coord} y1="0" x2={coord} y2="100" />
            ))}
            {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((coord) => (
              <line key={`h_${coord}`} x1="0" y1={coord} x2="100" y2={coord} />
            ))}
          </g>

          {/* Central Heli Exfil Landing Pad */}
          <g transform="translate(50, 50)">
            <circle r="9" fill="none" stroke="#10b981" strokeWidth="0.32" strokeDasharray="1.5,1.5" className="animate-spin" style={{ transformOrigin: "center center", animationDuration: "12s" }} />
            <circle r="6" fill="rgba(16,185,129,0.04)" stroke="#10b981" strokeWidth="0.4" />
            <polygon points="0,-3 2.5,2 -2.5,2" fill="#10b981" opacity="0.3" />
            <text 
              y="1" 
              fontSize="2.4" 
              fontFamily="monospace" 
              fontWeight="black" 
              fill="#10b981" 
              textAnchor="middle"
            >
              H-DZ
            </text>
          </g>

          {/* Active Combat Shockwaves / Flares */}
          {combatFlares.map((flare, idx) => (
            <g key={`flare_${idx}`}>
              <circle 
                cx={flare.x} 
                cy={flare.y} 
                r={flare.scale} 
                fill="none" 
                stroke="#ef4444" 
                strokeWidth="0.5" 
                className="animate-ping" 
                opacity="0.85"
              />
              <circle 
                cx={flare.x} 
                cy={flare.y} 
                r={flare.scale / 2} 
                fill="rgba(239, 68, 68, 0.15)" 
                stroke="#ef4444" 
                strokeWidth="0.25"
                opacity="0.6"
              />
              <text 
                x={flare.x} 
                y={flare.y - flare.scale - 1} 
                fontSize="2" 
                fontFamily="monospace" 
                fill="#ef4444" 
                fontWeight="bold" 
                textAnchor="middle"
              >
                ⚠ SKIRMISH ZONE
              </text>
            </g>
          ))}

          {/* Active Lasers / Fire lines */}
          {activeLasers.map((las, idx) => (
            <g key={`las_${idx}`}>
              <line
                x1={las.fromX}
                y1={las.fromY}
                x2={las.toX}
                y2={las.toY}
                stroke={las.teamColor}
                strokeWidth="0.45"
                opacity="0.9"
              />
              <line
                x1={las.fromX}
                y1={las.fromY}
                x2={las.toX}
                y2={las.toY}
                stroke="#ffffff"
                strokeWidth="0.15"
                strokeDasharray="1.5,1.5"
                className="animate-pulse"
              />
            </g>
          ))}

          {/* Loot Caches */}
          {cacheStates.map((cache) => (
            <g 
              key={cache.id} 
              transform={`translate(${cache.x}, ${cache.y})`}
            >
              {cache.looted ? (
                // Opened empty crate
                <g opacity="0.3">
                  <rect x="-1.8" y="-1.8" width="3.6" height="3.6" rx="0.5" fill="#1e293b" stroke="#64748b" strokeWidth="0.25" />
                  <line x1="-1.8" y1="-1.8" x2="1.8" y2="1.8" stroke="#64748b" strokeWidth="0.2" />
                </g>
              ) : (
                // Unlooted closed glowing supply crate
                <g>
                  <rect 
                    x="-1.8" 
                    y="-1.8" 
                    width="3.6" 
                    height="3.6" 
                    rx="0.5" 
                    fill="#0f172a" 
                    stroke={cache.tier === 5 ? "#f59e0b" : "#3b82f6"} 
                    strokeWidth="0.4" 
                  />
                  {/* Subtle inner signal dot */}
                  <circle cx="0" cy="0" r="0.6" fill={cache.tier === 5 ? "#f59e0b" : "#3b82f6"} className="animate-pulse" />
                  <text 
                    y="-2.6" 
                    fontSize="1.6" 
                    fontFamily="monospace" 
                    fill={cache.tier === 5 ? "#f59e0b" : "#93c5fd"} 
                    fontWeight="black" 
                    textAnchor="middle"
                  >
                    T{cache.tier}
                  </text>
                </g>
              )}
            </g>
          ))}

          {/* Legendary Weapon dropped or carried */}
          {activeMatch.legendaryWeaponName && (
            <g>
              {!legendaryWeaponState.carrierTeamId && !legendaryWeaponState.isExtracted && (
                // Raw weapon loot beacon on floor
                <g transform={`translate(${legendaryWeaponState.x}, ${legendaryWeaponState.y + 1.2})`} className="animate-bounce">
                  <polygon points="0,-3.5 2.5,-1 1.5,2 -1.5,2 -2.5,-1" fill="none" stroke="#f59e0b" strokeWidth="0.45" />
                  <circle r="4" fill="none" stroke="#f59e0b" strokeWidth="0.15" strokeDasharray="1,1" className="animate-pulse" />
                  <text y="0.8" fontSize="2" fill="#f59e0b" textAnchor="middle" fontFamily="sans-serif">
                    🔱
                  </text>
                  <text y="-4.2" fontSize="1.8" fill="#f59e0b" fontStyle="italic" fontWeight="bold" textAnchor="middle" fontFamily="monospace">
                    MYTHIC DROP
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Individual Players */}
          {mappedPlayers.map((p) => {
            if (p.isExtracted) return null; // Extracted players leave the play coordinate grid

            return (
              <g 
                key={p.playerId}
                transform={`translate(${p.x}, ${p.y})`}
              >
                {/* Visual health tag dot or skull */}
                {p.isDead ? (
                  <g>
                    <line x1="-1.2" y1="-1.2" x2="1.2" y2="1.2" stroke="#ef4444" strokeWidth="0.35" />
                    <line x1="1.2" y1="-1.2" x2="-1.2" y2="1.2" stroke="#ef4444" strokeWidth="0.35" />
                    <text 
                      y="3.2" 
                      fontSize="1.4" 
                      fill="#94a3b8" 
                      fontFamily="monospace" 
                      fontWeight="bold" 
                      textAnchor="middle"
                    >
                      {p.initials}💀
                    </text>
                  </g>
                ) : (
                  <g className="transition-all duration-300">
                    {/* Ring showing active sector team alliance color */}
                    <circle 
                      r="2.2" 
                      fill="#030712" 
                      stroke={p.color} 
                      strokeWidth="0.5" 
                    />
                    
                    {/* Tiny Class Indicator inside circle */}
                    <text 
                      y="0.75" 
                      fontSize="1.6" 
                      fontFamily="monospace" 
                      fill="#ffffff" 
                      fontWeight="black" 
                      textAnchor="middle"
                    >
                      {p.classEmoji}
                    </text>

                    {/* Compact Athlete name hover tags */}
                    <text 
                      y="-2.8" 
                      fontSize="1.6" 
                      fontFamily="monospace" 
                      fill="#e2e8f0" 
                      fontWeight="black" 
                      textAnchor="middle"
                      opacity="0.85"
                    >
                      {p.initials}
                    </text>

                    {/* Small visual green healthbar beneath active player */}
                    <rect x="-2" y="2.8" width="4" height="0.5" rx="0.1" fill="rgba(0,0,0,0.5)" />
                    <rect x="-2" y="2.8" width="4" height="0.5" rx="0.1" fill="#10b981" />
                  </g>
                )}
              </g>
            );
          })}

        </svg>

        {/* Diagonal sector coordinate indicators (e.g. A1, I7) */}
        <div className="absolute top-3 left-10 pointer-events-none font-mono text-[9px] text-[#4f46e5]/40 uppercase tracking-widest gap-8 flex">
          <span>SECTOR A-J</span>
          <span>RANGE: Core-Contract [A1-J10]</span>
        </div>
      </div>

      {/* Bottom map telemetry status readouts */}
      <div className="bg-slate-900 border-t border-zinc-800 p-2 text-[9px] font-mono flex justify-between items-center px-4">
        <span className="uppercase opacity-40">System Grid:</span>
        <div className="flex gap-4">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" /> EXFIL HELIPAD CAPABLE
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded bg-blue-500 inline-block" /> WEAPON LOCKERS CARGO
          </span>
        </div>
      </div>

    </div>
  );
}

// Map player class to representative visual emoji abbreviations
function getClassEmoji(c: ClassType): string {
  switch (c) {
    case ClassType.ASSAULT:
      return "⚔";
    case ClassType.SENTINEL:
      return "🛡";
    case ClassType.GLITCH:
      return "👾";
    case ClassType.BANDAGE:
      return "🩹";
    case ClassType.RECON:
      return "👁";
    case ClassType.ASSASSIN:
      return "🎯";
    default:
      return "⚔";
  }
}
