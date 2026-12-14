/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";

export interface ColorPalette {
  id: string;
  name: string;
  background: string;
  container: string;
  baseText: string;
  accent: string;
}

export const TERMINAL_THEMES: ColorPalette[] = [
  {
    id: "theme-pale-pastel",
    name: "Pale Pastel Tech",
    background: "#E2E5FF",
    container: "#9D8FEF",
    baseText: "#2A1A5E",
    accent: "#00FFCC"
  },
  {
    id: "theme-kinetic-acid",
    name: "Kinetic Acid",
    background: "#39FF14",
    container: "#000000",
    baseText: "#FFFFFF",
    accent: "#FFB300"
  },
  {
    id: "theme-solar-flare",
    name: "Solar Flare",
    background: "#4A00E0",
    container: "#004BFF",
    baseText: "#FFFFFF",
    accent: "#FF5722"
  },
  {
    id: "theme-high-vis",
    name: "Clean Minimalism",
    background: "#E0E4E3",
    container: "#F5F5F7",
    baseText: "#1C1A27",
    accent: "#CCFF00"
  },
  {
    id: "theme-deep-velvet",
    name: "Deep Velvet Nocturne",
    background: "#1A1A1C",
    container: "#2D2D30",
    baseText: "#FFFFFF",
    accent: "#A020F0"
  },
  {
    id: "theme-overclocked",
    name: "Overclocked Industrial",
    background: "#2B2C2C",
    container: "#1C1C1E",
    baseText: "#ECEFF1",
    accent: "#FF0033"
  },
  {
    id: "theme-editorial",
    name: "Editorial Cyber-Chic",
    background: "#CCCCCC",
    container: "#FF007F",
    baseText: "#050505",
    accent: "#660066"
  }
];

interface ThemeSelectorProps {
  currentIndex: number;
  onThemeSelect: (index: number) => void;
}

export default function ThemeSelector({ currentIndex, onThemeSelect }: ThemeSelectorProps) {
  const currentPalette = TERMINAL_THEMES[currentIndex];

  return (
    <div 
      className="p-4 border-2 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 font-mono select-none"
      style={{ 
        borderColor: "var(--accent)", 
        backgroundColor: "var(--container)",
        color: "var(--text)"
      }}
      id="theme_console_card"
    >
      <div className="flex flex-col gap-1">
        <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1">
          <span className="inline-block w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: "var(--accent)" }}></span>
          [SYS_PROT: MATRIX STATUS]
        </div>
        <div className="text-xl font-black uppercase tracking-tight">
          MATRIX_CALIBRATOR_V7.2
        </div>
        <div className="text-xs opacity-75 flex flex-wrap gap-2 items-center">
          <span>ACTIVE THEME: <strong className="underline">{currentPalette.name}</strong></span>
          <span>|</span>
          <span className="flex items-center gap-0.5">
            [COLOR_CALIBRATION:
            <span style={{ color: currentPalette.background }}>■</span>
            <span style={{ color: currentPalette.container }}>■</span>
            <span style={{ color: currentPalette.baseText }}>■</span>
            <span style={{ color: currentPalette.accent }}>■</span>]
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TERMINAL_THEMES.map((theme, index) => {
          const isActive = index === currentIndex;
          return (
            <button
              key={theme.id}
              onClick={() => onThemeSelect(index)}
              className="px-3 py-1 text-xs border uppercase font-bold transition-all duration-200 cursor-pointer"
              style={{
                borderColor: isActive ? "var(--accent)" : "rgba(255,255,255,0.2)",
                backgroundColor: isActive ? "var(--bg)" : "transparent",
                color: isActive ? "var(--text)" : "var(--text)",
                opacity: isActive ? 1 : 0.75,
                boxShadow: isActive ? "0px 0px 8px var(--accent)" : "none"
              }}
              id={`theme_btn_${index}`}
            >
              {index + 1}: {theme.name.split(" ")[0]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
