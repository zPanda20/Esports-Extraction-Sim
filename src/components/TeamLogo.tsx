/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {getTeamColors,inkForColor} from '../data/teamColors';
import React, { useState, useEffect, useMemo } from "react";
import { getTeamLogo, getTeamLogoBackground } from "../data/teamLogos";

interface TeamLogoProps {
  logoUrl?: string;
  teamName: string;
  abbreviation?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

export default function TeamLogo({ 
  logoUrl, 
  teamName, 
  abbreviation, 
  size = "md",
  className = "" 
}: TeamLogoProps) {
  const [failedSources,setFailedSources]=useState<string[]>([]);
  // Existing saves contain generated /logos paths. Resolve those by organization name.
  // An explicitly customized URL still takes precedence, with the bundled crest as fallback.
  const palette=getTeamColors(teamName);
  const bundled=getTeamLogo(teamName);
  const custom=logoUrl&&!logoUrl.startsWith('/logos/')?logoUrl:undefined;
  const currentSrc=[custom,bundled].find((src):src is string=>!!src&&!failedSources.includes(src));
  useEffect(()=>setFailedSources([]),[teamName,logoUrl]);
  const handleImageError=()=>{if(currentSrc)setFailedSources(previous=>[...previous,currentSrc]);};

  // Parse initials
  const initials = useMemo(() => {
    if (abbreviation) return abbreviation.toUpperCase();
    const parts = teamName.split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return teamName.substring(0, 2).toUpperCase();
  }, [teamName, abbreviation]);

  // Deterministic professional cyber background gradient
  const hexColor = useMemo(() => {
    const defaultColors = [
      "from-blue-600 to-indigo-900 border-blue-500/50 text-blue-100",
      "from-red-600 to-rose-900 border-red-500/50 text-red-100",
      "from-emerald-600 to-teal-900 border-emerald-500/50 text-emerald-100",
      "from-amber-500 to-yellow-800 border-amber-500/50 text-amber-100",
      "from-purple-600 to-indigo-950 border-purple-500/50 text-purple-100",
      "from-cyan-500 to-blue-800 border-cyan-500/50 text-cyan-100",
      "from-rose-500 to-pink-800 border-rose-500/50 text-rose-100"
    ];
    let hash = 0;
    for (let i = 0; i < teamName.length; i++) {
      hash = teamName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return defaultColors[Math.abs(hash) % defaultColors.length];
  }, [teamName]);

  // Handle dimensions based on size presets
  const sizeClasses = {
    xs: "w-5 h-5 text-[8px] border-px",
    sm: "w-7 h-7 text-[10px] border",
    md: "w-10 h-10 text-xs border-2",
    lg: "w-14 h-14 text-sm border-2",
    xl: "w-20 h-20 text-lg border-[3px]"
  }[size];

  // Render original logo if url is active
  if (currentSrc) {
    return (
      <div 
        className={`team-logo relative inline-flex items-center justify-center shrink-0 rounded bg-slate-900/40 p-1 border border-zinc-800/40 ${sizeClasses} ${className}`}
        id={`team_logo_${teamName.replace(/\s+/g, "_")}`}
        style={{background:currentSrc===bundled?getTeamLogoBackground(teamName):undefined,borderColor:palette[0]}}
      >
        <img 
          src={currentSrc} 
          alt={`${teamName} Logo`}
          className="w-full h-full object-contain"
          onError={handleImageError}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
        />
      </div>
    );
  }

  // Render elegant placeholder layout (Cyber Esports Badge frame)
  return (
    <div 
      className={`team-logo relative inline-flex items-center justify-center shrink-0 rounded-md font-mono font-black select-none overflow-hidden bg-gradient-to-br shadow-md ${hexColor} ${sizeClasses} ${className}`}
      id={`team_logo_placeholder_${teamName.replace(/\s+/g, "_")}`}
      title={`${teamName} team badge`}
      style={{background:palette[0],color:inkForColor(palette[0]),borderColor:palette[1]}}
    >
      {/* Decorative geometric details */}
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.15),transparent)] pointer-events-none" />
      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-white/5 rotate-45 transform translate-x-1.5 translate-y-1.5" />
      
      {/* Initials letters */}
      <span className="relative z-10 tracking-tighter">{initials}</span>

      {/* Futuristic scanner line */}
      <span className="absolute left-0 right-0 top-0 h-[1.5px] bg-white/20 animate-pulse pointer-events-none" />
    </div>
  );
}
