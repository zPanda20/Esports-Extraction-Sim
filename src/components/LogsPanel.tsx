/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { ListFilter, Search, RefreshCw, Settings, ShieldAlert, Award, Activity } from "lucide-react";
import { motion } from "motion/react";

interface LogsPanelProps {
  logs: string[];
  onResetSim: () => void;
  onResetSeasonProgress: () => void;
}

export default function LogsPanel({ logs, onResetSim, onResetSeasonProgress }: LogsPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const [alertSettings, setAlertSettings] = useState(() => {
    const saved = localStorage.getItem("sim_alert_settings");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return { injuries: true, upsets: true, legendaries: true };
  });

  const handleToggle = (key: "injuries" | "upsets" | "legendaries") => {
    const nextVal = !alertSettings[key];
    const updated = { ...alertSettings, [key]: nextVal };
    setAlertSettings(updated);
    localStorage.setItem("sim_alert_settings", JSON.stringify(updated));
    // Dispatch a virtual event in case sibling components need real-time sync with localStorage
    window.dispatchEvent(new Event("sim_alert_settings_updated"));
  };

  const filteredLogs = logs
    .filter(log => {
      if (log.includes("[ALERT.INJURY]")) {
        return alertSettings.injuries;
      }
      if (log.includes("[ALERT.UPSET]")) {
        return alertSettings.upsets;
      }
      if (log.includes("[ALERT.LEGENDARY]") || log.includes("[LEGENDARY_")) {
        return alertSettings.legendaries;
      }
      return true;
    })
    .filter(log => 
      log.toLowerCase().includes(searchQuery.toLowerCase())
    );

  return (
    <div className="flex flex-col gap-4 font-mono text-xs" id="logs_panel_root" style={{ color: "var(--text)" }}>
      
      {/* Prominent Database Calibration Hub */}
      <div 
        className="p-5 border-2 border-dashed rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-6" 
        style={{ borderColor: "rgba(239, 68, 68, 0.4)", backgroundColor: "rgba(239, 68, 68, 0.03)" }}
        id="db_calibration_hero_card"
      >
        <div className="flex flex-col gap-2 max-w-xl">
          <div className="flex items-center gap-2 text-rose-500 font-extrabold text-[10px] tracking-widest uppercase">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            SYS.ADMIN CENTRAL CORE CALIBRATION
          </div>
          <h4 className="text-sm font-black uppercase text-zinc-100 font-mono tracking-tight">
            SYSTEM TELEMETRY ENGINE CONTROL OPERATIONS
          </h4>
          <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
            Executing a <strong className="text-rose-400 font-semibold font-mono">Hard Reset</strong> deletes all chronological match logs, resets active rosters, and cleanses the local simulation database to factory specifications. 
            A <strong className="text-amber-400 font-semibold font-mono">Seasonal Reset</strong> wipes current seasonal standings, points, and active match results, allowing a clean seasonal transition restart while keeping all historic career statistics and player archives intact.
          </p>
          <div className="flex flex-wrap gap-4 mt-1">
            <div className="flex flex-col">
              <span className="text-[8px] uppercase tracking-widest text-zinc-500">MEMORY SECTORS</span>
              <span className="font-bold text-zinc-300 font-mono text-[10px]">{logs.length} RECORDS</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[8px] uppercase tracking-widest text-zinc-500">SECTOR INTEGRITY</span>
              <span className="font-bold text-emerald-400 font-mono text-[10px]">100% NOMINAL</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[8px] uppercase tracking-widest text-zinc-500">SECURITY CLEARANCE</span>
              <span className="font-bold text-amber-400 font-mono text-[10px]">LEVEL-A SUPERINTENDENT</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 shrink-0 w-full md:w-auto">
          <button
            onClick={onResetSeasonProgress}
            className="px-5 py-2.5 border-2 border-amber-500 hover:bg-amber-950/40 text-amber-500 hover:text-white transition-all duration-200 cursor-pointer font-black text-xs flex items-center gap-2 uppercase rounded-lg tracking-widest font-mono shadow-[0_0_15px_rgba(245,158,11,0.15)] hover:shadow-[0_0_20px_rgba(245,158,11,0.3)] w-full justify-center"
            id="system_soft_reset_btn"
            title="Reset only seasonal points, standings and matches"
          >
            <RefreshCw className="w-4 h-4 text-amber-500" /> RESET SEASON PROGRESS
          </button>

          <button
            onClick={onResetSim}
            className="px-5 py-2.5 border-2 border-rose-600 hover:bg-rose-950/40 text-rose-500 hover:text-white transition-all duration-200 cursor-pointer font-black text-xs flex items-center gap-2 uppercase rounded-lg tracking-widest font-mono shadow-[0_0_15px_rgba(239,68,68,0.15)] hover:shadow-[0_0_20px_rgba(239,68,68,0.3)] w-full justify-center"
            id="system_hard_reset_btn"
            title="Reset system state database completely"
          >
            <RefreshCw className="w-4 h-4 text-rose-500" /> HARD RESET DATABASE
          </button>
        </div>
      </div>

      {/* Simulation Alerts Settings Panel */}
      <div 
        className="p-4 border rounded-lg flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
        style={{ borderColor: "var(--text)", backgroundColor: "var(--container)" }}
        id="sim_alerts_customizer_panel"
      >
        <div className="flex flex-col gap-1">
          <div className="text-[10px] uppercase font-bold tracking-widest text-amber-500 flex items-center gap-1.5">
            <Settings className="w-3.5 h-3.5 text-amber-500" />
            SIMULATION ALERTS HUB
          </div>
          <div className="text-xs font-black uppercase text-zinc-300">
            LOGS TELEMETRY STREAM CUSTOMIZATION
          </div>
          <p className="text-[10px] text-zinc-500 font-sans">
            Toggle notification triggers in real-time. Unchecked alert classes are dynamically parsed out of the terminal stream.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          {/* Injuries Toggle Button */}
          <button
            onClick={() => handleToggle("injuries")}
            className={`px-3 py-1.5 border font-semibold flex items-center gap-1.5 rounded cursor-pointer transition text-[10px] font-mono tracking-wide ${alertSettings.injuries ? "bg-amber-500/10 text-amber-400 border-amber-500" : "bg-black/30 text-zinc-600 border-zinc-900"}`}
            id="toggle_alert_injuries"
          >
            <Activity className="w-3 h-3" />
            INJURIES: {alertSettings.injuries ? "ACTIVE" : "MUTED"}
          </button>

          {/* Upsets Toggle Button */}
          <button
            onClick={() => handleToggle("upsets")}
            className={`px-3 py-1.5 border font-semibold flex items-center gap-1.5 rounded cursor-pointer transition text-[10px] font-mono tracking-wide ${alertSettings.upsets ? "bg-rose-500/10 text-rose-400 border-rose-500" : "bg-black/30 text-zinc-600 border-zinc-900"}`}
            id="toggle_alert_upsets"
          >
            <ShieldAlert className="w-3 h-3" />
            UPSETS: {alertSettings.upsets ? "ACTIVE" : "MUTED"}
          </button>

          {/* Legendaries Toggle Button */}
          <button
            onClick={() => handleToggle("legendaries")}
            className={`px-3 py-1.5 border font-semibold flex items-center gap-1.5 rounded cursor-pointer transition text-[10px] font-mono tracking-wide ${alertSettings.legendaries ? "bg-teal-500/10 text-teal-400 border-teal-500" : "bg-black/30 text-zinc-600 border-zinc-900"}`}
            id="toggle_alert_legendaries"
          >
            <Award className="w-3 h-3" />
            LEGENDARY: {alertSettings.legendaries ? "ACTIVE" : "MUTED"}
          </button>
        </div>
      </div>

      {/* Search Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2 border-b pb-3 sm:pb-2" style={{ borderColor: "var(--text)" }}>
        <div className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
          <ListFilter className="w-3.5 h-3.5" /> SYSTEM LOGISTICS TELEMETRY ({logs.length} RECORDS)
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <input
              type="text"
              placeholder="Search records..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="p-1.5 pl-6 border text-[10px] outline-none w-48 tracking-wider uppercase rounded font-bold"
              style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}
              id="logs_search_input"
            />
            <Search className="w-3 h-3 absolute left-1.5 top-2.5" style={{ color: "var(--text)" }} />
          </div>
        </div>
      </div>

      {/* Industrial logs terminal box */}
      <div className="p-4 rounded-lg bg-black border border-zinc-900 shadow-inner h-[400px] overflow-y-auto flex flex-col gap-2 scrollbar-thin">
        {filteredLogs.map((log, index) => {
          let color = "text-slate-300";
          if (log.includes("[TRANSFER]")) color = "text-amber-400";
          else if (log.includes("[CHAMPION_BANNER]") || log.includes("[SYS.CHAMPION]")) color = "text-teal-300 font-black";
          else if (log.includes("[KILLED]")) color = "text-red-400";
          else if (log.includes("[DEV_BALANCE]")) color = "text-pink-400 font-bold";
          else if (log.includes("[W_TICK]")) color = "text-blue-400";
          else if (log.includes("[PHASE_SHIFT]")) color = "text-indigo-400";
          else if (log.includes("[BOARD_ROOM]")) color = "text-slate-400";

          // Use a combination of log string and index as a descriptive key
          const itemKey = `${log}_${index}`;

          return (
            <motion.div 
              key={itemKey} 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className={`font-mono text-[11px] leading-relaxed select-text py-0.5 border-b border-zinc-950 ${color}`}
            >
              {log}
            </motion.div>
          );
        })}
        {filteredLogs.length === 0 && (
          <div className="text-zinc-600 italic text-center mt-10">No matching system logs recorded in memory.</div>
        )}
      </div>

    </div>
  );
}
