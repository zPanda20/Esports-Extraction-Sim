import LeadershipPanel from './LeadershipPanel';
import RoleIcon from './RoleIcon';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, Fragment, useEffect } from "react";
import { TeamState, PlayerState, ItemState, Sponsor, SimulatedMatchResult, getClassAbbrev, HistoricalSplitSummary, TransferRecord, ClassType } from "../types";
import { 
  ChevronDown, ChevronUp, Briefcase, Key, ShieldAlert, Award, DollarSign, 
  Archive, Eye, Activity, Swords, ArrowLeft, Trophy, Users, Shield, Clock, ArrowRight, Settings, CheckCircle,
  TrendingUp, Target, CircleDollarSign
} from "lucide-react";
import { ClickablePlayerName } from "./PlayerDetailModal";
import { ValidationService } from "../services/validationService";
import TeamLogo from "./TeamLogo";
import TeamColors from "./TeamColors";
import {getTeamColors} from "../data/teamColors";

interface StandingsPanelProps {
  proTeams: TeamState[];
  juniorTeams: TeamState[];
  players: { [id: string]: PlayerState };
  playedWeeksResults?: { [weekId: string]: SimulatedMatchResult[] };
  playoffResult?: SimulatedMatchResult[] | null;
  onInspectMatch?: (match: SimulatedMatchResult) => void;
  season?: number;
  split?: number;
  historicalSplits?: HistoricalSplitSummary[];
  lastTransferSummary?: TransferRecord[];
  onUpdateGameState?: (state: any) => void;
}

export default function StandingsPanel({ 
  proTeams, 
  juniorTeams, 
  players,
  playedWeeksResults,
  playoffResult,
  onInspectMatch,
  season,
  split = 1,
  historicalSplits = [],
  lastTransferSummary = [],
  onUpdateGameState
}: StandingsPanelProps) {
  const [circuitTab, setCircuitTab] = useState<"pro" | "junior">("pro");
  const [viewMode, setViewMode] = useState<"standard" | "synergy">("standard");
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<"points" | "prestige" | "esr">("points");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Full franchise page state
  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string | null>(null);
  const [franchiseTab, setFranchiseTab] = useState<"standings" | "matches" | "playoffs" | "seasons" | "roster" | "editor">("standings");
  const [activeEditingPlayerId, setActiveEditingPlayerId] = useState<string | null>(null);
  const [editorFeedback, setEditorFeedback] = useState<{ type: "success" | "error" | "warning"; message: string } | null>(null);

  // Franchise operations training local state
  const [trainingFocus, setTrainingFocus] = useState<"aim" | "tactics" | "survival">("aim");
  const [trainingWeeks, setTrainingWeeks] = useState<number>(1);

  // Local Editor Draft States
  const [draftTeamName, setDraftTeamName] = useState<string | null>(null);
  const [draftTeamBalance, setDraftTeamBalance] = useState<number | null>(null);
  const [draftTeamPrestige, setDraftTeamPrestige] = useState<number | null>(null);
  const [draftAffiliation, setDraftAffiliation] = useState<string | null>(null);
  const [draftPlayers, setDraftPlayers] = useState<{
    [playerId: string]: {
      name?: string;
      age?: number;
      potential?: number;
      contractValue?: number;
      aim?: number;
      movement?: number;
      decision_making?: number;
      teamwork?: number;
      aggression?: number;
      activeClass?: ClassType;
      classSkills?: { [role: string]: number };
    };
  }>({});
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Clear draft on team selection change
  useEffect(() => {
    setDraftTeamName(null);
    setDraftTeamBalance(null);
    setDraftTeamPrestige(null);
    setDraftAffiliation(null);
    setDraftPlayers({});
  }, [selectedFranchiseId]);

  const updateDraftPlayer = (pId: string, field: string, val: any) => {
    setDraftPlayers(prev => {
      const existing = prev[pId] || {};
      return {
        ...prev,
        [pId]: {
          ...existing,
          [field]: val
        }
      };
    });
  };

  const [expandedSlot, setExpandedSlot] = useState<{ playerId: string; slot: "weapon1" | "weapon2" | "armor" | "backpack" } | null>(null);

  const handleEquipItem = (playerId: string, teamId: string, itemCategory: string, itemId: string | null) => {
    const updatedPlayers = { ...players };
    const player = updatedPlayers[playerId];
    if (!player) return;

    if (itemId === null) {
      if (itemCategory === "weapon1") {
        player.equippedWeapon1Id = undefined;
        player.equippedWeapon1 = undefined;
      } else if (itemCategory === "weapon2") {
        player.equippedWeapon2Id = undefined;
        player.equippedWeapon2 = undefined;
      } else if (itemCategory === "armor") {
        player.equippedArmorId = undefined;
        player.equippedArmor = undefined;
      } else if (itemCategory === "backpack") {
        player.equippedBackpackId = undefined;
        player.equippedBackpack = undefined;
      }
    } else {
      const team = proTeams.find(t => t.id === teamId) || juniorTeams.find(t => t.id === teamId);
      if (!team) return;
      const item = team.inventoryVault.find(i => i.id === itemId);
      if (!item) return;

      team.roster.forEach(pId => {
        const pState = updatedPlayers[pId];
        if (pState) {
          if (pState.equippedWeapon1Id === itemId) {
            pState.equippedWeapon1Id = undefined;
            pState.equippedWeapon1 = undefined;
          }
          if (pState.equippedWeapon2Id === itemId) {
            pState.equippedWeapon2Id = undefined;
            pState.equippedWeapon2 = undefined;
          }
          if (pState.equippedArmorId === itemId) {
            pState.equippedArmorId = undefined;
            pState.equippedArmor = undefined;
          }
          if (pState.equippedBackpackId === itemId) {
            pState.equippedBackpackId = undefined;
            pState.equippedBackpack = undefined;
          }
        }
      });

      if (itemCategory === "weapon1") {
        player.equippedWeapon1Id = itemId;
        player.equippedWeapon1 = item;
      } else if (itemCategory === "weapon2") {
        player.equippedWeapon2Id = itemId;
        player.equippedWeapon2 = item;
      } else if (itemCategory === "armor") {
        player.equippedArmorId = itemId;
        player.equippedArmor = item;
      } else if (itemCategory === "backpack") {
        player.equippedBackpackId = itemId;
        player.equippedBackpack = item;
      }
    }

    if (onUpdateGameState) {
      onUpdateGameState({
        proTeams,
        juniorTeams,
        players: updatedPlayers
      });
    }

    setExpandedSlot(null);
  };

  const updateDraftPlayerClassSkill = (pId: string, role: string, val: number) => {
    setDraftPlayers(prev => {
      const existing = prev[pId] || {};
      const existingSkills = existing.classSkills || {};
      return {
        ...prev,
        [pId]: {
          ...existing,
          classSkills: {
            ...existingSkills,
            [role]: val
          }
        }
      };
    });
  };

  const handleResetDraft = () => {
    setDraftTeamName(null);
    setDraftTeamBalance(null);
    setDraftTeamPrestige(null);
    setDraftAffiliation(null);
    setDraftPlayers({});
    setEditorFeedback({ type: "warning", message: "Draft modifications discarded." });
  };

  const getPendingChangesSummary = () => {
    const summary: string[] = [];
    const selectedTeam = proTeams.find(t => t.id === selectedFranchiseId) || juniorTeams.find(t => t.id === selectedFranchiseId);
    if (!selectedTeam) return summary;

    if (draftTeamName !== null && draftTeamName !== selectedTeam.name) {
      summary.push(`Organization Name: changed from "${selectedTeam.name}" to "${draftTeamName}"`);
    }
    if (draftTeamBalance !== null && draftTeamBalance !== selectedTeam.finances.balance) {
      summary.push(`Financial Capital Budget: changed from $${selectedTeam.finances.balance.toLocaleString()} to $${draftTeamBalance.toLocaleString()}`);
    }
    if (draftTeamPrestige !== null && draftTeamPrestige !== selectedTeam.prestige) {
      summary.push(`Prestige Rating: changed from ${Number(selectedTeam.prestige.toFixed(1))} to ${draftTeamPrestige}`);
    }
    if (draftAffiliation !== null) {
      const oldAffId = getAffiliatedClubId(selectedTeam) || "";
      if (draftAffiliation !== oldAffId) {
        const oldAffName = oldAffId ? (selectedTeam.circuit === "pro" ? juniorTeams.find(t=>t.id === oldAffId)?.name : proTeams.find(t=>t.id === oldAffId)?.name) || oldAffId : "None";
        const newAffName = draftAffiliation ? (selectedTeam.circuit === "pro" ? juniorTeams.find(t=>t.id === draftAffiliation)?.name : proTeams.find(t=>t.id === draftAffiliation)?.name) || draftAffiliation : "None";
        summary.push(`Affiliate Link: changed from "${oldAffName}" to "${newAffName}"`);
      }
    }

    Object.keys(draftPlayers).forEach((pId) => {
      const originalPlayer = players[pId];
      if (!originalPlayer) return;

      const draftP = draftPlayers[pId];
      if (draftP.name !== undefined && draftP.name !== originalPlayer.name) {
        summary.push(`Player [${originalPlayer.name}] Name: changed from "${originalPlayer.name}" to "${draftP.name}"`);
      }
      if (draftP.age !== undefined && draftP.age !== originalPlayer.age) {
        summary.push(`Player [${originalPlayer.name}] Age: changed from ${originalPlayer.age} to ${draftP.age}`);
      }
      if (draftP.potential !== undefined && draftP.potential !== originalPlayer.potential) {
        summary.push(`Player [${originalPlayer.name}] Potential: changed from ${originalPlayer.potential} to ${draftP.potential}`);
      }
      if (draftP.contractValue !== undefined && draftP.contractValue !== originalPlayer.contract.value) {
        summary.push(`Player [${originalPlayer.name}] Valuation: changed from $${originalPlayer.contract.value.toLocaleString()} to $${draftP.contractValue.toLocaleString()}`);
      }
      if (draftP.aim !== undefined && draftP.aim !== originalPlayer.aim) {
        summary.push(`Player [${originalPlayer.name}] Combat Rating (Aim): changed from ${originalPlayer.aim} to ${draftP.aim}`);
      }
      if (draftP.movement !== undefined && draftP.movement !== originalPlayer.movement) {
        summary.push(`Player [${originalPlayer.name}] Positioning Rating (Movement): changed from ${originalPlayer.movement} to ${draftP.movement}`);
      }
      if (draftP.decision_making !== undefined && draftP.decision_making !== originalPlayer.decision_making) {
        summary.push(`Player [${originalPlayer.name}] Mind Tactics Rating (Decision Making): changed from ${originalPlayer.decision_making} to ${draftP.decision_making}`);
      }
      if (draftP.teamwork !== undefined && draftP.teamwork !== originalPlayer.teamwork) {
        summary.push(`Player [${originalPlayer.name}] Synergy Core Rating (Teamwork): changed from ${originalPlayer.teamwork} to ${draftP.teamwork}`);
      }
      if (draftP.aggression !== undefined && draftP.aggression !== originalPlayer.aggression) {
        summary.push(`Player [${originalPlayer.name}] Aggro Engagement: changed from ${(originalPlayer.aggression * 100).toFixed(0)}% to ${(draftP.aggression * 100).toFixed(0)}%`);
      }
      if (draftP.activeClass !== undefined && draftP.activeClass !== originalPlayer.activeClass) {
        summary.push(`Player [${originalPlayer.name}] Selected Active Class: changed from ${originalPlayer.activeClass} to ${draftP.activeClass}`);
      }
      if (draftP.classSkills !== undefined) {
        Object.keys(draftP.classSkills).forEach((role) => {
          const oldSkill = originalPlayer.classSkills?.[role] !== undefined 
            ? originalPlayer.classSkills[role]! 
            : (originalPlayer.activeClass === role ? 80 : 50);
          const newSkill = draftP.classSkills![role];
          if (oldSkill !== newSkill) {
            summary.push(`Player [${originalPlayer.name}] ${role.toUpperCase()} Class Skill: changed from ${oldSkill} to ${newSkill}`);
          }
        });
      }
    });

    return summary;
  };

  const handleCommitChanges = () => {
    if (!onUpdateGameState) return;
    const selectedTeam = proTeams.find(t => t.id === selectedFranchiseId) || juniorTeams.find(t => t.id === selectedFranchiseId);
    if (!selectedTeam) return;

    // Validate using central validation service
    const teamValidation = ValidationService.validateTeamDraft(
      selectedTeam.id,
      draftTeamName,
      draftTeamBalance,
      draftTeamPrestige,
      selectedTeam
    );

    if (!teamValidation.success) {
      setEditorFeedback({ type: "error", message: `Validation Denied: ${teamValidation.errors[0]}` });
      setShowConfirmDialog(false);
      return;
    }

    let playerValidationError: string | null = null;
    const warningsAccumulator: string[] = [...teamValidation.warnings];

    for (const pId of Object.keys(draftPlayers)) {
      const draftP = draftPlayers[pId];
      const originalPlayer = players[pId];
      const playerVal = ValidationService.validatePlayerDraft(pId, draftP, originalPlayer);
      if (!playerVal.success) {
        playerValidationError = playerVal.errors[0];
        break;
      }
      warningsAccumulator.push(...playerVal.warnings);
    }

    if (playerValidationError) {
      setEditorFeedback({ type: "error", message: `Validation Denied: ${playerValidationError}` });
      setShowConfirmDialog(false);
      return;
    }

    const finalBalancedVal = draftTeamBalance;
    const isPro = selectedTeam.circuit === "pro";

    onUpdateGameState((prev: any) => {
      const next = JSON.parse(JSON.stringify(prev));
      const targetTeam = isPro ? next.proTeams[selectedTeam.id] : next.juniorTeams[selectedTeam.id];

      if (targetTeam) {
        if (draftTeamName !== null) {
          targetTeam.name = draftTeamName.trim();
        }
        if (finalBalancedVal !== null) {
          targetTeam.finances = {
            ...targetTeam.finances,
            balance: finalBalancedVal
          };
        }
        if (draftTeamPrestige !== null) {
          targetTeam.prestige = draftTeamPrestige;
          targetTeam.prestigeContributions = [{
            id: `manual_adjustment_${Date.now()}`,
            type: 'match',
            value: draftTeamPrestige,
            season: next.season,
            split: next.split,
            description: `Manual admin adjustment to baseline scores`
          }];
        }
      }

      // Affiliation mapping
      if (draftAffiliation !== null) {
        if (isPro) {
          const teamObj = next.proTeams[selectedTeam.id];
          if (teamObj) {
            const prevAffId = teamObj.juniorTeamId || `team_jun_${selectedTeam.id.replace("team_pro_", "")}`;
            if (next.juniorTeams[prevAffId]) {
              next.juniorTeams[prevAffId].parentTeamId = undefined;
            }
            if (draftAffiliation) {
              Object.keys(next.proTeams).forEach((pId) => {
                if (pId !== selectedTeam.id && next.proTeams[pId].juniorTeamId === draftAffiliation) {
                  next.proTeams[pId].juniorTeamId = undefined;
                }
              });
              teamObj.juniorTeamId = draftAffiliation;
              if (next.juniorTeams[draftAffiliation]) {
                next.juniorTeams[draftAffiliation].parentTeamId = selectedTeam.id;
              }
            } else {
              teamObj.juniorTeamId = undefined;
            }
          }
        } else {
          const teamObj = next.juniorTeams[selectedTeam.id];
          if (teamObj) {
            const prevAffId = teamObj.parentTeamId || `team_pro_${selectedTeam.id.replace("team_jun_", "")}`;
            if (next.proTeams[prevAffId]) {
              next.proTeams[prevAffId].juniorTeamId = undefined;
            }
            if (draftAffiliation) {
              Object.keys(next.juniorTeams).forEach((jId) => {
                if (jId !== selectedTeam.id && next.juniorTeams[jId].parentTeamId === draftAffiliation) {
                  next.juniorTeams[jId].parentTeamId = undefined;
                }
              });
              teamObj.parentTeamId = draftAffiliation;
              if (next.proTeams[draftAffiliation]) {
                next.proTeams[draftAffiliation].juniorTeamId = selectedTeam.id;
              }
            } else {
              teamObj.parentTeamId = undefined;
            }
          }
        }
      }

      // Players attributes
      Object.keys(draftPlayers).forEach((playerId) => {
        const draftP = draftPlayers[playerId];
        const player = next.players[playerId];
        if (player) {
          if (draftP.name !== undefined) player.name = draftP.name;
          if (draftP.age !== undefined) player.age = draftP.age;
          if (draftP.potential !== undefined) player.potential = draftP.potential;
          if (draftP.contractValue !== undefined) {
            player.contract = {
              ...player.contract,
              value: draftP.contractValue
            };
          }
          if (draftP.aim !== undefined) player.aim = draftP.aim;
          if (draftP.activeClass !== undefined) player.activeClass = draftP.activeClass;
          if (draftP.movement !== undefined) player.movement = draftP.movement;
          if (draftP.decision_making !== undefined) player.decision_making = draftP.decision_making;
          if (draftP.teamwork !== undefined) player.teamwork = draftP.teamwork;
          if (draftP.aggression !== undefined) player.aggression = draftP.aggression;
          if (draftP.classSkills !== undefined) {
            player.classSkills = {
              ...(player.classSkills || {}),
              ...draftP.classSkills
            };
          }
        }
      });

      // Synchronize All organization financials perfectly to uphold covenants
      const syncedBalances = ValidationService.preserveFinancialRelationships(next.proTeams, next.juniorTeams);
      next.proTeams = syncedBalances.pro;
      next.juniorTeams = syncedBalances.junior;

      return next;
    });

    setDraftTeamName(null);
    setDraftTeamBalance(null);
    setDraftTeamPrestige(null);
    setDraftAffiliation(null);
    setDraftPlayers({});

    // Display robust audit summaries and warnings if they occurred
    if (warningsAccumulator.length > 0) {
      setEditorFeedback({ 
        type: "warning", 
        message: `Committed with ${warningsAccumulator.length} Logical Warnings: ${warningsAccumulator[0]}` 
      });
    } else {
      setEditorFeedback({ 
        type: "success", 
        message: "All modifications successfully validated & applied to live register!" 
      });
    }
    
    setShowConfirmDialog(false);
  };

  const handleTabChange = (tab: "standings" | "matches" | "playoffs" | "seasons" | "roster" | "editor") => {
    setFranchiseTab(tab);
    if (tab !== "editor") {
      setDraftTeamName(null);
      setDraftTeamBalance(null);
      setDraftTeamPrestige(null);
      setDraftAffiliation(null);
      setDraftPlayers({});
    }
  };

  const handleUpdateTeamAttribute = (teamId: string, isPro: boolean, field: string, newValue: any) => {
    if (!onUpdateGameState) return;

    if (field === "name") {
      const trimmed = (newValue || "").trim();
      if (trimmed.length < 3) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Organization Name must be at least 3 characters." });
        return;
      }
      if (trimmed.length > 30) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Organization Name must not exceed 30 characters." });
        return;
      }
      setEditorFeedback({ type: "success", message: `Organization name updated to "${trimmed}".` });
    }

    if (field === "prestige") {
      const val = parseInt(newValue, 10);
      if (isNaN(val) || val < 0 || val > 100) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Prestige rating must be between 0 and 100." });
        return;
      }
      setEditorFeedback({ type: "success", message: `Prestige rating configured to ${val}%.` });
    }

    if (field === "finances") {
      if (newValue && typeof newValue.balance === "number") {
        if (newValue.balance < 0) {
          setEditorFeedback({ type: "warning", message: "Financial Balance cannot be negative. Clamped to $0." });
          newValue.balance = 0;
        } else if (newValue.balance > 100000000) {
          setEditorFeedback({ type: "warning", message: "Financial Balance exceeds logical limits. Capped at $100,000,000." });
          newValue.balance = 100000000;
        } else {
          setEditorFeedback({ type: "success", message: `Capital balance set to $${newValue.balance.toLocaleString()}.` });
        }
      }
    }

    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      if (isPro) {
        next.proTeams[teamId] = {
          ...next.proTeams[teamId],
          [field]: newValue,
        };
        // Keep junior financial links intact
        if (field === "finances") {
          const juniorId = next.proTeams[teamId].juniorTeamId;
          if (juniorId && next.juniorTeams[juniorId]) {
            next.juniorTeams[juniorId] = {
              ...next.juniorTeams[juniorId],
              finances: newValue,
            };
          }
        }
      } else {
        next.juniorTeams[teamId] = {
          ...next.juniorTeams[teamId],
          [field]: newValue,
        };
        // Keep junior financial links intact
        if (field === "finances") {
          const proId = next.juniorTeams[teamId].parentTeamId;
          if (proId && next.proTeams[proId]) {
            next.proTeams[proId] = {
              ...next.proTeams[proId],
              finances: newValue,
            };
          }
        }
      }
      return next;
    });
  };

  const handleUpdatePlayerAttribute = (playerId: string, field: string, newValue: any) => {
    if (!onUpdateGameState) return;

    if (field === "name") {
      const trimmed = (newValue || "").trim();
      if (trimmed.length < 2) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Athlete Legal Name must be at least 2 characters." });
        return;
      }
      if (trimmed.length > 30) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Athlete Legal Name must not exceed 30 characters." });
        return;
      }
    }

    if (field === "age") {
      const val = parseInt(newValue, 10);
      if (isNaN(val) || val < 15 || val > 45) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Athlete age must be between 15 and 45. Clamped at safety bounds." });
        return;
      }
    }

    if (field === "potential") {
      const val = parseInt(newValue, 10);
      if (isNaN(val) || val < 10 || val > 99) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Potential must be between 10 and 99." });
        return;
      }
    }

    if (["aim", "movement", "decision_making", "teamwork"].includes(field)) {
      const val = parseInt(newValue, 10);
      if (isNaN(val) || val < 10 || val > 100) {
        setEditorFeedback({ type: "error", message: `Validation Denied: Skill attribute ${field.toUpperCase()} must be between 10 and 100.` });
        return;
      }
    }

    if (field === "aggression") {
      const val = parseFloat(newValue);
      if (isNaN(val) || val < 0.10 || val > 0.90) {
        setEditorFeedback({ type: "error", message: "Validation Denied: Aggression engagement ratio must be between 10% (0.10) and 90% (0.90)." });
        return;
      }
    }

    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      next.players[playerId] = {
        ...next.players[playerId],
        [field]: newValue,
      };
      return next;
    });
  };

  const handleUpdatePlayerContractValue = (playerId: string, newValue: number) => {
    if (!onUpdateGameState) return;

    let val = Math.max(0, newValue);
    if (val > 10000000) {
      setEditorFeedback({ type: "warning", message: "Valuation capped at maximum threshold of $10,000,000." });
      val = 10000000;
    } else {
      setEditorFeedback({ type: "success", message: `Asset valuation adjusted to $${val.toLocaleString()} USD.` });
    }

    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      next.players[playerId] = {
        ...next.players[playerId],
        contract: {
          ...next.players[playerId].contract,
          value: val,
        }
      };
      return next;
    });
  };

  const handleUpdatePlayerClassSkill = (playerId: string, role: ClassType, newValue: number) => {
    if (!onUpdateGameState) return;

    let val = Math.max(0, Math.min(100, newValue));
    if (isNaN(val)) val = 50;

    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      const player = next.players[playerId];
      const skills = { ...(player.classSkills || {}) };
      skills[role] = val;
      next.players[playerId] = {
        ...player,
        classSkills: skills,
      };
      return next;
    });
  };

  const handleUpdateAffiliation = (teamId: string, isPro: boolean, targetAffiliatedTeamId: string) => {
    if (!onUpdateGameState) return;

    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      if (isPro) {
        const team = next.proTeams[teamId];
        const prevAffId = team.juniorTeamId || `team_jun_${teamId.replace("team_pro_", "")}`;
        
        // Remove backlinks on old aff first
        if (next.juniorTeams[prevAffId]) {
          next.juniorTeams[prevAffId] = { ...next.juniorTeams[prevAffId], parentTeamId: undefined };
        }

        // Clean any overlapping links pointing to the target team to enforce clean 1-to-1 relationships
        if (targetAffiliatedTeamId) {
          Object.keys(next.proTeams).forEach((pId) => {
            if (pId !== teamId && next.proTeams[pId].juniorTeamId === targetAffiliatedTeamId) {
              next.proTeams[pId] = { ...next.proTeams[pId], juniorTeamId: undefined };
            }
          });
        }
        
        // Set new connections
        next.proTeams[teamId] = { ...next.proTeams[teamId], juniorTeamId: targetAffiliatedTeamId };
        if (next.juniorTeams[targetAffiliatedTeamId]) {
          next.juniorTeams[targetAffiliatedTeamId] = { ...next.juniorTeams[targetAffiliatedTeamId], parentTeamId: teamId };
        }
      } else {
        const team = next.juniorTeams[teamId];
        const prevAffId = team.parentTeamId || `team_pro_${teamId.replace("team_jun_", "")}`;
        
        // Remove backlinks on old parent first
        if (next.proTeams[prevAffId]) {
          next.proTeams[prevAffId] = { ...next.proTeams[prevAffId], juniorTeamId: undefined };
        }

        // Clean any overlapping links pointing to the target team to enforce clean 1-to-1 relationships
        if (targetAffiliatedTeamId) {
          Object.keys(next.juniorTeams).forEach((jId) => {
            if (jId !== teamId && next.juniorTeams[jId].parentTeamId === targetAffiliatedTeamId) {
              next.juniorTeams[jId] = { ...next.juniorTeams[jId], parentTeamId: undefined };
            }
          });
        }
        
        // Set new connections
        next.juniorTeams[teamId] = { ...next.juniorTeams[teamId], parentTeamId: targetAffiliatedTeamId };
        if (next.proTeams[targetAffiliatedTeamId]) {
          next.proTeams[targetAffiliatedTeamId] = { ...next.proTeams[targetAffiliatedTeamId], juniorTeamId: teamId };
        }
      }
      return next;
    });

    setEditorFeedback({ type: "success", message: "Organisation affiliation mapped bidirectionally. Disrupted connections corrected." });
  };

  const handleTransferPlayerToTeam = (pId: string, targetTeamId: string, isTargetPro: boolean) => {
    if (!onUpdateGameState) return;

    let preCheckSuccess = true;
    let preCheckError = "";

    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      const player = next.players[pId];
      if (!player) {
        preCheckSuccess = false;
        preCheckError = "Unable to process: Player profile has expired or is invalid.";
        return prev;
      }

      const oldTeamId = player.contract.parentTeamId;
      if (oldTeamId) {
        const oldTeam = next.proTeams[oldTeamId] || next.juniorTeams[oldTeamId];
        if (oldTeam) {
          const size = oldTeam.roster.length + oldTeam.benched.length;
          if (size <= 3) {
            preCheckSuccess = false;
            preCheckError = `❌ Transfer Aborted: Crucial relationship protection triggered. Source organization '${oldTeam.name}' has only 3 total players (roster + bench). Taking '${player.name}' away is blocked as it would reduce them to ${size - 1} athletes, leaving them unable to compete in matchmaking loops (requires exactly 3 active).`;
            return prev;
          }
        }
      }

      const targetTeam = isTargetPro ? next.proTeams[targetTeamId] : next.juniorTeams[targetTeamId];
      if (!targetTeam) {
        preCheckSuccess = false;
        preCheckError = "Unable to process: Target team resolves to a non-existent division entity.";
        return prev;
      }

      // 1. Remove from old team roster/bench
      if (oldTeamId) {
        let proOld = next.proTeams[oldTeamId];
        let junOld = next.juniorTeams[oldTeamId];
        if (proOld) {
          next.proTeams[oldTeamId] = {
            ...proOld,
            roster: proOld.roster.filter((id: string) => id !== pId),
            benched: proOld.benched.filter((id: string) => id !== pId),
          };
        }
        if (junOld) {
          next.juniorTeams[oldTeamId] = {
            ...junOld,
            roster: junOld.roster.filter((id: string) => id !== pId),
            benched: junOld.benched.filter((id: string) => id !== pId),
          };
        }
      }

      // 2. Add to target team benched
      if (isTargetPro) {
        next.proTeams[targetTeamId] = {
          ...next.proTeams[targetTeamId],
          benched: [...next.proTeams[targetTeamId].benched.filter((id: string) => id !== pId), pId],
        };
      } else {
        next.juniorTeams[targetTeamId] = {
          ...next.juniorTeams[targetTeamId],
          benched: [...next.juniorTeams[targetTeamId].benched.filter((id: string) => id !== pId), pId],
        };
      }

      // 3. Update player parent pointers and circuit
      next.players[pId] = {
        ...player,
        circuit: targetTeam.circuit,
        contract: {
          ...player.contract,
          parentTeamId: targetTeamId,
        }
      };

      // 4. Fallback: If old team has less than 3 active players, automatically move someone from benched to active roster!
      const finalOldTeam = next.proTeams[oldTeamId] || next.juniorTeams[oldTeamId];
      if (finalOldTeam && finalOldTeam.roster.length < 3) {
        const extraNeeded = 3 - finalOldTeam.roster.length;
        const availableBenched = [...finalOldTeam.benched];
        const movedToActive = availableBenched.slice(0, extraNeeded);
        const remainingBenched = availableBenched.slice(extraNeeded);
        
        const updatedOldTeam = {
          ...finalOldTeam,
          roster: [...finalOldTeam.roster, ...movedToActive],
          benched: remainingBenched,
        };

        if (finalOldTeam.circuit === "pro") {
          next.proTeams[oldTeamId] = updatedOldTeam;
        } else {
          next.juniorTeams[oldTeamId] = updatedOldTeam;
        }
      }

      // Ensure junior-to-pro financial links remain intact after transfers
      Object.keys(next.juniorTeams).forEach((jId) => {
        const parentId = next.juniorTeams[jId].parentTeamId;
        if (parentId && next.proTeams[parentId]) {
          next.juniorTeams[jId] = {
            ...next.juniorTeams[jId],
            finances: next.proTeams[parentId].finances,
          };
        }
      });

      return next;
    });

    if (!preCheckSuccess) {
      setEditorFeedback({ type: "error", message: preCheckError });
    } else {
      setEditorFeedback({ type: "success", message: `Repositioning complete. Athlete has been fully transferred and linked matching division contract guidelines.` });
    }
  };

  const handleToggleRosterBench = (teamId: string, isPro: boolean, playerId: string, toActive: boolean) => {
    if (!onUpdateGameState) return;
    onUpdateGameState((prev: any) => {
      const next = { ...prev };
      const team = isPro ? next.proTeams[teamId] : next.juniorTeams[teamId];
      if (!team) return prev;

      let roster = [...team.roster];
      let benched = [...team.benched];

      if (toActive) {
        if (benched.includes(playerId)) {
          if (roster.length < 3) {
            roster.push(playerId);
            benched = benched.filter((id) => id !== playerId);
          } else {
            // swap with the first roster player
            const popped = roster[0];
            roster[0] = playerId;
            benched = benched.filter((id) => id !== playerId);
            benched.push(popped);
          }
        }
      } else {
        if (roster.includes(playerId)) {
          if (roster.length > 1) { // prevent empty rosters entirely
            roster = roster.filter((id) => id !== playerId);
            benched.push(playerId);
          }
        }
      }

      const updatedTeam = {
        ...team,
        roster,
        benched,
      };

      if (isPro) {
        next.proTeams[teamId] = updatedTeam;
      } else {
        next.juniorTeams[teamId] = updatedTeam;
      }

      return next;
    });
  };

  const activeTeamsList = circuitTab === "pro" ? proTeams : juniorTeams;

  // Retro fallback splits just in case the history has no elements yet
  const retroSplits: HistoricalSplitSummary[] = [
    { 
      season: 0, 
      split: 3, 
      winnerName: "SoloMID Syndicate", 
      totalMatches: 90, 
      avgExtractionRate: 75.3,
      topTeams: [
        { teamName: "SoloMID Syndicate", points: 195 },
        { teamName: "BLVKHVND Reapers", points: 182 },
        { teamName: "Blue Trinity Strikers", points: 174 }
      ]
    },
    { 
      season: 0, 
      split: 2, 
      winnerName: "BLVKHVND Reapers", 
      totalMatches: 92, 
      avgExtractionRate: 71.9,
      topTeams: [
        { teamName: "BLVKHVND Reapers", points: 202 },
        { teamName: "SoloMID Syndicate", points: 191 },
        { teamName: "Orca Panthera Gaming", points: 179 }
      ]
    },
    { 
      season: 0, 
      split: 1, 
      winnerName: "Blue Trinity Strikers", 
      totalMatches: 88, 
      avgExtractionRate: 74.2,
      topTeams: [
        { teamName: "Blue Trinity Strikers", points: 188 },
        { teamName: "BLVKHVND Reapers", points: 180 },
        { teamName: "Riddle Esports", points: 175 }
      ]
    },
  ];

  const displaySplits = [...(historicalSplits || []), ...retroSplits];

  const retroTransfers: TransferRecord[] = [
    { 
      playerName: "DizzyX", 
      fromTeamName: "Apex Prodigies Academy", 
      toTeamName: "SoloMID Syndicate", 
      type: "promoted", 
      fee: 80000, 
      details: "Promoted from Academy squad. Contract upgraded to Pro standards at Season 1 Offseason." 
    },
    { 
      playerName: "Nightmare", 
      fromTeamName: "SoloMID Syndicate", 
      toTeamName: "Apex Prodigies Academy", 
      type: "demoted", 
      fee: 0, 
      details: "Roster optimization: demoted to Academy squad for skill cultivation." 
    },
    { 
      playerName: "Knoqd", 
      fromTeamName: "BLVKHVND Reapers", 
      toTeamName: "Blue Trinity Strikers", 
      type: "traded", 
      fee: 45005, 
      details: "Traded to Blue Trinity Strikers in exchange for Reptar plus $45,000." 
    },
    { 
      playerName: "Reptar", 
      fromTeamName: "Blue Trinity Strikers", 
      toTeamName: "BLVKHVND Reapers", 
      type: "traded", 
      fee: 0, 
      details: "Traded to BLVKHVND Reapers as part of the Knoqd block trade deal." 
    }
  ];

  const displayTransfers = lastTransferSummary && lastTransferSummary.length > 0 ? lastTransferSummary : retroTransfers;

  // Compute team rank
  const getTeamRank = (teamId: string, circuit: "pro" | "junior") => {
    const list = circuit === "pro" ? proTeams : juniorTeams;
    const sorted = [...list].sort((a, b) => b.seasonalPoints - a.seasonalPoints);
    const idx = sorted.findIndex(t => t.id === teamId);
    return idx !== -1 ? idx + 1 : null;
  };

  // Compute affiliated club mapping
  const getAffiliatedClubId = (team: TeamState): string | null => {
    if (team.circuit === "pro" && team.juniorTeamId) return team.juniorTeamId;
    if (team.circuit === "junior" && team.parentTeamId) return team.parentTeamId;
    return null;
  };

  // Find rivals for the current circuit
  const getRivalryInfo = () => {
    const matchupCounts: { [pairKey: string]: number } = {};
    const teamsInCurrentCircuit = new Set(activeTeamsList.map(t => t.id));

    // Gather matches
    const allMatches: SimulatedMatchResult[] = [];
    if (playedWeeksResults) {
      Object.values(playedWeeksResults).forEach((matches) => {
        allMatches.push(...matches);
      });
    }
    if (playoffResult) {
      allMatches.push(...playoffResult);
    }

    allMatches.forEach((m) => {
      const teams = m.teamsIncluded.filter(tid => teamsInCurrentCircuit.has(tid));
      for (let i = 0; i < teams.length; i++) {
        for (let j = i + 1; j < teams.length; j++) {
          const tA = teams[i];
          const tB = teams[j];
          const k = tA < tB ? `${tA}|${tB}` : `${tB}|${tA}`;
          matchupCounts[k] = (matchupCounts[k] || 0) + 1;
        }
      }
    });

    let maxCount = 0;
    const rivalries: { teamAId: string; teamBId: string; count: number }[] = [];
    Object.entries(matchupCounts).forEach(([key, count]) => {
      if (count > maxCount) {
        maxCount = count;
      }
    });

    if (maxCount >= 1) {
      Object.entries(matchupCounts).forEach(([key, count]) => {
        if (count === maxCount) {
          const [tA, tB] = key.split("|");
          rivalries.push({ teamAId: tA, teamBId: tB, count });
        }
      });
    }

    // Also get the top matchup per team
    const teamTopMatchup: { [teamId: string]: { opponentId: string; count: number } } = {};
    const teamOpponentCounts: { [teamId: string]: { [oppId: string]: number } } = {};

    Object.entries(matchupCounts).forEach(([key, count]) => {
      const [tA, tB] = key.split("|");
      if (!teamOpponentCounts[tA]) teamOpponentCounts[tA] = {};
      if (!teamOpponentCounts[tB]) teamOpponentCounts[tB] = {};

      teamOpponentCounts[tA][tB] = count;
      teamOpponentCounts[tB][tA] = count;
    });

    Object.keys(teamOpponentCounts).forEach((tId) => {
      let bestOppId = "";
      let bestCount = 0;
      Object.entries(teamOpponentCounts[tId]).forEach(([oppId, count]) => {
        if (count > bestCount) {
          bestCount = count;
          bestOppId = oppId;
        }
      });
      if (bestCount >= 1) {
        teamTopMatchup[tId] = { opponentId: bestOppId, count: bestCount };
      }
    });

    return { maxCount, rivalries, teamTopMatchup };
  };

  const { maxCount, rivalries, teamTopMatchup } = getRivalryInfo();

  // Compute stats including appearances, successful extractions, and success rate for a team
  const getTeamStats = (teamId: string) => {
    const matches=Object.values(playedWeeksResults??{}).flat().filter(m=>m.mode==='Extraction'&&m.teamsIncluded.includes(teamId));
    const appearances=matches.length,successfulExtractions=matches.filter(m=>m.teamResults[teamId]?.isExtracted).length;
    return {appearances,successfulExtractions,rate:appearances?successfulExtractions/appearances*100:0};
  };

  // Get roster average stats for heatmap
  const getTeamHeatmapVal = (team: TeamState) => {
    let totalAim = 0;
    let totalMovement = 0;
    let count = 0;
    team.roster.forEach(pid => {
      const p = players[pid];
      if (p) {
        totalAim += p.aim;
        totalMovement += p.movement;
        count++;
      }
    });
    if (count === 0) return 0;
    return (totalAim + totalMovement) / (count * 2);
  };

  const getHeatmapColor = (val: number) => {
    if (val >= 75) return { text: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/30", label: "APEX ROSTER" };
    if (val >= 60) return { text: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/30", label: "STABLE COMBAT" };
    if (val >= 45) return { text: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30", label: "MID GRADE" };
    return { text: "text-rose-400", bg: "bg-rose-500/10", border: "border-rose-500/30", label: "LOW CAPACITY" };
  };

  const getTeamSynergyScore = (team: TeamState): number => {
    let score = 0;
    const tactics: string[] = [];
    team.roster.forEach(pid => {
      const p = players[pid];
      if (p) {
        score += p.teamwork;
        if (p.preferredTactic) {
          tactics.push(p.preferredTactic);
        }
      }
    });

    // Add tactical synergy bonus for matching preferred playstyles
    const counts: { [t: string]: number } = {};
    tactics.forEach(t => { counts[t] = (counts[t] || 0) + 1; });
    const maxCount = tactics.length > 0 ? Math.max(...Object.values(counts)) : 0;

    if (maxCount === 3) {
      score += 45;
    } else if (maxCount === 2) {
      score += 15;
    }
    return score;
  };

  const getTeamSynergyTier = (score: number) => {
    if (score >= 250) return { label: "IMPERIAL COHESION", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" };
    if (score >= 210) return { label: "FLUID SYNCHRONY", color: "text-green-400 bg-green-500/10 border-green-500/20" };
    if (score >= 170) return { label: "MUTUAL ASSENT", color: "text-amber-400 bg-amber-500/10 border-amber-500/20" };
    return { label: "UNALIGNED SQUAD", color: "text-rose-400 bg-rose-500/10 border-rose-500/20" };
  };

  const handleSort = (field: "points" | "prestige" | "esr") => {
    if (sortField === field) {
      setSortDirection(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  // Sort and filter using state parameters
  const filteredTeams = activeTeamsList
    .filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      if (viewMode === "synergy") {
        const synB = getTeamSynergyScore(b);
        const synA = getTeamSynergyScore(a);
        if (synB !== synA) {
          return synB - synA;
        }
        return b.seasonalPoints - a.seasonalPoints;
      }
      let valA = 0;
      let valB = 0;
      
      if (sortField === "points") {
        valA = a.seasonalPoints;
        valB = b.seasonalPoints;
      } else if (sortField === "prestige") {
        valA = a.prestige;
        valB = b.prestige;
      } else if (sortField === "esr") {
        valA = getTeamStats(a.id).rate;
        valB = getTeamStats(b.id).rate;
      }
      
      if (valA === valB) {
        return b.seasonalPoints - a.seasonalPoints;
      }
      return sortDirection === "desc" ? valB - valA : valA - valB;
    });

  const handleToggleTeam = (id: string) => {
    setSelectedTeamId(prev => (prev === id ? null : id));
  };

  const getTeamMatches = (teamId: string) => {
    const list: { weekLabel: string; match: SimulatedMatchResult }[] = [];
    if (!playedWeeksResults) return list;
    
    Object.entries(playedWeeksResults).forEach(([weekId, matches]) => {
      const parts = weekId.split("_");
      let weekLabel = weekId;
      if (parts.length === 2) {
        const s = parts[0].replace("s", "Split ");
        const w = parts[1].replace("w", "Week ");
        weekLabel = `${s}, ${w}`;
      }
      matches.forEach(m => {
        if (m.teamsIncluded.includes(teamId)) {
          list.push({ weekLabel, match: m });
        }
      });
    });
    
    if (playoffResult) {
      playoffResult.forEach(m => {
        if (m.teamsIncluded.includes(teamId)) {
          list.push({ weekLabel: "Playoffs", match: m });
        }
      });
    }
    
    return list.reverse(); // Latest matches first
  };

  const renderSortIndicator = (field: "points" | "prestige" | "esr") => {
    if (sortField !== field) {
      return <span className="opacity-30 ml-1 text-[8px]" style={{ fontFamily: "sans-serif" }}>⇅</span>;
    }
    return sortDirection === "desc" 
      ? <span className="text-[var(--accent)] ml-1 font-bold text-[8px]" style={{ fontFamily: "sans-serif" }}>▼</span> 
      : <span className="text-[var(--accent)] ml-1 font-bold text-[8px]" style={{ fontFamily: "sans-serif" }}>▲</span>;
  };

  // Render solid character bars for visual stats
  const renderStatBar = (val: number, max: number = 100) => {
    const blocksCount = Math.round((val / max) * 10);
    const filled = "█".repeat(Math.max(0, Math.min(10, blocksCount)));
    const empty = "░".repeat(Math.max(0, Math.min(10, 10 - blocksCount)));
    return `${filled}${empty}`;
  };

  const renderGearSlot = (player: any, slotKey: "weapon1" | "weapon2" | "armor" | "backpack", label: string, currentItem: any, category: string, team: any) => {
    const eligibleItems = team.inventoryVault.filter((item: any) => item.category === category);
    const equippedItemIds = new Set<string>();
    team.roster.forEach((pId: string) => {
      const p = players[pId];
      if (p) {
        if (p.equippedWeapon1Id) equippedItemIds.add(p.equippedWeapon1Id);
        if (p.equippedWeapon2Id) equippedItemIds.add(p.equippedWeapon2Id);
        if (p.equippedArmorId) equippedItemIds.add(p.equippedArmorId);
        if (p.equippedBackpackId) equippedItemIds.add(p.equippedBackpackId);
      }
    });

    const unequippedItems = eligibleItems.filter((i: any) => !equippedItemIds.has(i.id) || (currentItem && i.id === currentItem.id));
    const isExpanded = expandedSlot && expandedSlot.playerId === player.id && expandedSlot.slot === slotKey;

    return (
      <div className="flex flex-col bg-slate-900 border border-zinc-900 rounded p-2 text-[10px]" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
        <div className="flex justify-between items-center text-[9px] mb-1">
          <span className="text-zinc-400 font-bold uppercase">{label}</span>
          {currentItem ? (
            <button
              onClick={() => handleEquipItem(player.id, team.id, slotKey, null)}
              className="text-[8px] font-black text-rose-500 hover:underline cursor-pointer uppercase font-mono"
            >
              [Unequip]
            </button>
          ) : (
            <button
              onClick={() => {
                if (isExpanded) {
                  setExpandedSlot(null);
                } else {
                  setExpandedSlot({ playerId: player.id, slot: slotKey });
                }
              }}
              className="text-[8px] font-black text-cyan-400 hover:underline cursor-pointer uppercase font-mono"
            >
              {isExpanded ? "[Cancel]" : "[Equip]"}
            </button>
          )}
        </div>
        
        {currentItem ? (
          <div className="flex justify-between items-center select-none">
            <span className="font-bold text-zinc-100 text-[10px] truncate max-w-[150px]">
              {currentItem.name} 
              {currentItem.isLegendary && (
                <span className="ml-1 text-[8px] px-1 bg-amber-500 text-slate-950 font-black rounded uppercase">L</span>
              )}
            </span>
            <span className="text-[9px] px-1 bg-slate-950 text-emerald-400 font-bold border border-zinc-800 rounded font-mono">
              +{currentItem.modifier} MOD (T{currentItem.tier})
            </span>
          </div>
        ) : (
          <div className="text-[9px] text-slate-500 italic flex justify-between items-center selection:bg-transparent">
            <span>[Slot Empty - Field Auto-Filled]</span>
            <button
              onClick={() => setExpandedSlot({ playerId: player.id, slot: slotKey })}
              className="text-[8px] text-[var(--accent)] hover:underline font-bold uppercase font-mono"
            >
              CHOOSE INSTANTLY
            </button>
          </div>
        )}

        {isExpanded && (
          <div className="mt-2 pt-1.5 border-t border-zinc-850 flex flex-col gap-1 max-h-[140px] overflow-y-auto pr-1 scrollbar-thin">
            {unequippedItems.length === 0 ? (
              <span className="text-[8px] italic text-zinc-500">[No applicable {category}s available in vault!]</span>
            ) : (
              unequippedItems.map((item: any) => (
                <button
                  key={item.id}
                  onClick={() => handleEquipItem(player.id, team.id, slotKey, item.id)}
                  className="w-full p-1 text-left bg-slate-950 text-[9px] hover:bg-slate-800 border border-zinc-850 rounded text-zinc-300 hover:text-white flex justify-between items-center cursor-pointer transition"
                >
                  <span className="truncate max-w-[130px] font-bold text-slate-205">
                    {item.name} {item.isLegendary && "⭐"}
                  </span>
                  <span className="text-emerald-400 font-bold font-mono">+{item.modifier} (T{item.tier})</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  const handleLocalExecuteTrainingFocus = (teamId: string, focusClass: "aim" | "tactics" | "survival", weeks: number) => {
    if (!onUpdateGameState) return;

    const costMap = { 1: 15000, 2: 25000, 3: 35000 };
    const cost = costMap[weeks as 1 | 2 | 3] || 15000;

    // Outer check
    const outerTeam = proTeams.find(t => t.id === teamId) || juniorTeams.find(t => t.id === teamId);
    if (!outerTeam) return;

    if (outerTeam.finances.balance < cost) {
      alert(`Insufficient funds. Choosing ${weeks}-week training requires $${cost.toLocaleString()} but this squad only possesses $${outerTeam.finances.balance.toLocaleString()}.`);
      return;
    }

    onUpdateGameState((prev: any) => {
      const nextState = { ...prev };
      const nextProTeams = { ...nextState.proTeams };
      const nextJuniorTeams = { ...nextState.juniorTeams };
      
      const isPro = !!nextProTeams[teamId];
      const teamToTrain = isPro ? { ...nextProTeams[teamId] } : { ...nextJuniorTeams[teamId] };

      if (!teamToTrain) return prev;

      // Deduct cost and save
      teamToTrain.finances = {
        ...teamToTrain.finances,
        balance: teamToTrain.finances.balance - cost
      };

      if (isPro) {
        nextProTeams[teamId] = teamToTrain;
      } else {
        nextJuniorTeams[teamId] = teamToTrain;
      }

      // Boost mechanics
      const boostMap = { 1: 2, 2: 4, 3: 5 };
      const boostAmt = boostMap[weeks as 1 | 2 | 3] || 2;

      const nextPlayers = { ...nextState.players };
      const affectedPlayers: string[] = [];

      teamToTrain.roster.forEach((pId: string) => {
        const p = nextPlayers[pId];
        if (p) {
          const up = { ...p };
          affectedPlayers.push(up.name);
          if (focusClass === "aim") {
            up.aim = Math.min(100, up.aim + boostAmt);
          } else if (focusClass === "tactics") {
            up.decision_making = Math.min(100, up.decision_making + boostAmt);
          } else if (focusClass === "survival") {
            up.movement = Math.min(100, up.movement + boostAmt);
            up.teamwork = Math.min(100, up.teamwork + boostAmt);
          }
          up.potential = Math.max(up.potential, Math.max(up.aim, up.movement, up.decision_making, up.teamwork));
          nextPlayers[pId] = up;
        }
      });

      const focusNames = {
        aim: "Aim & Precision Reflexes",
        tactics: "Tactics & Decisive Map Roaming",
        survival: "Survival Mechanics & Team Sparring"
      };

      const logs = [...(nextState.logs || [])];
      logs.push(`[ALERT.TRAINING] SUCCESS: Team '${teamToTrain.name}' dedicated $${cost.toLocaleString()} out of seasonal budgets to execute a ${weeks}-week focus on ${focusNames[focusClass]}. Active roster athletes saw immediate telemetry improvements: ${affectedPlayers.join(", ")}.`);

      nextState.proTeams = nextProTeams;
      nextState.juniorTeams = nextJuniorTeams;
      nextState.players = nextPlayers;
      nextState.logs = logs;

      // Re-link junior/academy finances reference to parent pro team's finances
      if (nextState.juniorTeams && nextState.proTeams) {
        Object.keys(nextState.juniorTeams).forEach((juniorTeamId) => {
          const index = parseInt(juniorTeamId.replace("team_jun_", ""), 10);
          const parentProTeamId = nextState.juniorTeams[juniorTeamId].parentTeamId || `team_pro_${index}`;
          const parentPro = nextState.proTeams[parentProTeamId];
          if (parentPro) {
            nextState.juniorTeams[juniorTeamId].finances = parentPro.finances;
          }
        });
      }

      return nextState;
    });

    alert(`Training successfully completed! Spent $${cost.toLocaleString()} of team reserves to boost active roster attributes.`);
  };

  if (selectedFranchiseId) {
    const selectedTeam = proTeams.find(t => t.id === selectedFranchiseId) || juniorTeams.find(t => t.id === selectedFranchiseId);
    if (!selectedTeam) {
      setSelectedFranchiseId(null);
      return null;
    }

    const { appearances, successfulExtractions, rate } = getTeamStats(selectedTeam.id);
    const heatmapVal = getTeamHeatmapVal(selectedTeam);
    const heatmapColorInfo = getHeatmapColor(heatmapVal);
    const synergyScore = getTeamSynergyScore(selectedTeam);
    const synergyTier = getTeamSynergyTier(synergyScore);
    const rank = getTeamRank(selectedTeam.id, selectedTeam.circuit);

    // Connected club
    const affKey = getAffiliatedClubId(selectedTeam);
    const affiliatedClub = affKey ? (proTeams.find(t => t.id === affKey) || juniorTeams.find(t => t.id === affKey)) : null;

    // Split Playoffs History
    const pHistory = displaySplits.filter(split => {
      if (split.placements && split.placements[selectedTeam.id] !== undefined) {
        return true;
      }
      const isWinner = split.winnerName.toLowerCase() === selectedTeam.name.toLowerCase();
      const isTop = split.topTeams?.some(t => t.teamName.toLowerCase() === selectedTeam.name.toLowerCase());
      return isWinner || isTop;
    });

    // Transfers
    const tHistory = displayTransfers.filter(tr => 
      tr.fromTeamName.toLowerCase() === selectedTeam.name.toLowerCase() ||
      tr.toTeamName.toLowerCase() === selectedTeam.name.toLowerCase()
    );

    return (
      <div className="flex flex-col gap-6 font-mono border-2 p-6 rounded-lg animate-fade-in" style={{ borderColor: "var(--text)", backgroundColor: "var(--container)", color: "var(--text)" }} id="franchise_page_root">
        {/* Navigation / Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4" style={{ borderColor: getTeamColors(selectedTeam.name)[0],background:`linear-gradient(110deg,${getTeamColors(selectedTeam.name)[0]}22,transparent)` }}>
          <button 
            onClick={() => setSelectedFranchiseId(null)}
            className="flex items-center gap-1.5 px-3 py-1.5 border hover:bg-black/10 text-xs font-bold uppercase cursor-pointer rounded"
            style={{ borderColor: "var(--text)" }}
            id="back_to_standings_btn"
          >
            <ArrowLeft className="w-4 h-4" /> BACK TO STANDINGS
          </button>

          <div className="text-right flex flex-col items-end">
            <span className="text-[10px] tracking-widest uppercase opacity-75">[ FRANCHISE INTEGRATED DOSSIER ]</span>
            <div className="text-xs opacity-60 font-semibold font-mono">ID: {selectedTeam.id.toUpperCase()}</div>
          </div>
        </div>

        {/* Brand Banner Block */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 p-5 bg-black/15 border-l-4 border-y rounded-r" style={{ borderColor: "var(--text)" }}>
          <div className="flex flex-row items-center gap-4">
            <TeamLogo 
              logoUrl={selectedTeam.logoUrl} 
              teamName={selectedTeam.name} 
              abbreviation={selectedTeam.abbreviation} 
              size="lg" 
            />
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-black uppercase tracking-tight">
                  {selectedTeam.name}
                  {selectedTeam.abbreviation && <span className="text-sm text-zinc-400 font-mono ml-2">({selectedTeam.abbreviation})</span>}
                </h1>
                <span className={`px-2 py-0.5 text-[9px] font-black tracking-widest rounded border uppercase ${
                  selectedTeam.circuit === "pro" 
                    ? "bg-amber-500/10 text-amber-500 border-amber-500/20" 
                    : "bg-purple-500/10 text-purple-400 border-purple-500/20"
                }`}>
                  {selectedTeam.circuit === "pro" ? "PRO CHAMPIONSHIP" : "ACADEMY CIRCUIT"}
                </span>
                {selectedTeam.country && (
                  <span className="text-[10px] text-zinc-400 font-mono ml-2 border border-zinc-800 px-1.5 py-0.5 rounded bg-zinc-950/20" title={`Representing ${selectedTeam.country}`}>
                    📍 {selectedTeam.country}
                  </span>
                )}
              </div>
              
              <TeamColors teamName={selectedTeam.name}/>
              <p className="text-xs opacity-75 font-sans leading-normal max-w-xl">
                Professional athletic gaming franchise actively deployed in the Antigravity simulated extraction matrix. Configured for maximum attrition resistance.
              </p>
            </div>
          </div>

          {/* Affiliated Club Bridge Banner */}
          {affiliatedClub ? (
            <div 
              onClick={() => {
                setSelectedFranchiseId(affiliatedClub.id);
                setFranchiseTab("standings");
              }}
              className="p-3 border rounded bg-black/25 hover:bg-black/40 transition cursor-pointer flex flex-col gap-1 text-left min-w-[240px] select-none"
              style={{ borderColor: "rgba(255,255,255,0.08)" }}
              id="navigation_affiliated_club_link"
            >
              <div className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest flex items-center justify-between">
                <span>{selectedTeam.circuit === "pro" ? "⚜ AFFILIATED ACADEMY" : "🏛 PARENT ORGANIZATION"}</span>
                <ArrowRight className="w-3 h-3 text-[var(--accent)]" />
              </div>
              <strong className="text-xs text-[var(--accent)] hover:underline truncate">{affiliatedClub.name}</strong>
              <span className="text-[10px] opacity-75 font-mono">{affiliatedClub.seasonalPoints} seasonally accumulated pts</span>
            </div>
          ) : (
            <div className="p-3 border rounded opacity-50 bg-black/5 min-w-[240px] text-left text-[10px] select-none leading-normal">
              <span className="text-[9px] font-bold text-zinc-350 block uppercase">⚜ CLUB AFFILIATION</span>
              No active affiliation mapping for this squad.
            </div>
          )}
        </div>

        {/* Franchise Stats Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="p-3 bg-black/10 border rounded text-center flex flex-col justify-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span className="text-[9px] text-zinc-500 uppercase font-black">CHAMPIONSHIP RANK</span>
            <strong className="text-lg font-black text-[var(--accent)] mt-0.5">#{rank || "N/A"}</strong>
          </div>
          <div className="p-3 bg-black/10 border rounded text-center flex flex-col justify-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span className="text-[9px] text-zinc-500 uppercase font-black">SEASONAL POINTS</span>
            <strong className="text-lg font-black text-emerald-400 mt-0.5">{selectedTeam.seasonalPoints} pts</strong>
          </div>
          <div className="p-3 bg-black/10 border rounded text-center flex flex-col justify-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span className="text-[9px] text-zinc-500 uppercase font-black">BRAND PRESTIGE</span>
            <strong className="text-lg font-black text-violet-400 mt-0.5">{Number(selectedTeam.prestige.toFixed(1))}</strong>
          </div>
          <div className="p-3 bg-black/10 border rounded text-center flex flex-col justify-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span className="text-[9px] text-zinc-500 uppercase font-black">TEAM CHEMISTRY</span>
            <strong className="text-lg font-black text-rose-400 mt-0.5">{(selectedTeam.teamChemistry ?? 65)}%</strong>
          </div>
          <div className="p-3 bg-black/10 border rounded text-center flex flex-col justify-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span className="text-[9px] text-zinc-500 uppercase font-black">EXTRACTION ESR</span>
            <strong className="text-lg font-black text-cyan-400 mt-0.5">{rate.toFixed(1)}%</strong>
          </div>
          <div className="p-3 bg-black/10 border rounded col-span-2 md:col-span-1 text-center flex flex-col justify-center" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <span className="text-[9px] text-zinc-500 uppercase font-black">CASH LIQUIDITY</span>
            <strong className="text-sm font-bold text-yellow-500 mt-1">${selectedTeam.finances.balance.toLocaleString()}</strong>
          </div>
        </div>

        {/* FRANCHISE TROPHY WALL CABINET */}
        {(() => {
          // 1. Playoff Wins
          const playoffWinsList = displaySplits.filter(split => 
            split.winnerName.toLowerCase() === selectedTeam.name.toLowerCase()
          );

          // 2. Regular Season Standings Wins
          const standingsWinsSet = new Set<string>(); // "Season_Split"
          displaySplits.forEach(split => {
            if (split.topTeams?.[0]?.teamName.toLowerCase() === selectedTeam.name.toLowerCase()) {
              standingsWinsSet.add(`${split.season}_${split.split}`);
            }
          });
          Object.values(players || {}).forEach(pObj => {
            pObj.trophies?.forEach(tr => {
              if (tr.type === "standings_win" && tr.teamName.toLowerCase() === selectedTeam.name.toLowerCase()) {
                standingsWinsSet.add(`${tr.season}_${tr.split}`);
              }
            });
          });
          const standingsWinsList = Array.from(standingsWinsSet).map(key => {
            const [seasonVal, splitVal] = key.split("|").map(Number);
            return { season: seasonVal, split: splitVal };
          }).sort((a, b) => b.season === a.season ? b.split - a.split : b.season - a.season);

          // 3. Playoff Appearances
          const playoffAppearancesList = displaySplits.filter(split => {
            if (selectedTeam.circuit === "pro") {
              return true;
            }
            const isWinner = split.winnerName.toLowerCase() === selectedTeam.name.toLowerCase();
            const isTop = split.topTeams?.some(t => t.teamName.toLowerCase() === selectedTeam.name.toLowerCase());
            return isWinner || isTop;
          });

          // 4. Rivalry Victories: Dynamic + Retro
          const allMatchesList: SimulatedMatchResult[] = [];
          if (playedWeeksResults) {
            Object.values(playedWeeksResults).forEach((matches) => {
              allMatchesList.push(...matches);
            });
          }
          if (playoffResult) {
            allMatchesList.push(...playoffResult);
          }
          const h2hMatchups: { [opponentId: string]: { opponentName: string, encounters: number, wins: number, losses: number } } = {};
          allMatchesList.forEach(m => {
            if (m.teamsIncluded.includes(selectedTeam.id)) {
              const ourResult = m.teamResults[selectedTeam.id];
              if (!ourResult) return;
              m.teamsIncluded.forEach(oppId => {
                if (oppId === selectedTeam.id) return;
                const oppResult = m.teamResults[oppId];
                if (!oppResult) return;
                if (!h2hMatchups[oppId]) {
                  const oppTeamObj = proTeams.find(t => t.id === oppId) || juniorTeams.find(t => t.id === oppId);
                  h2hMatchups[oppId] = {
                    opponentName: oppTeamObj ? oppTeamObj.name : "Unknown Rival",
                    encounters: 0,
                    wins: 0,
                    losses: 0
                  };
                }
                h2hMatchups[oppId].encounters += 1;
                if (ourResult.pointsEarned > oppResult.pointsEarned) {
                  h2hMatchups[oppId].wins += 1;
                } else if (oppResult.pointsEarned > ourResult.pointsEarned) {
                  h2hMatchups[oppId].losses += 1;
                }
              });
            }
          });
          const activeRivalryWins = Object.entries(h2hMatchups)
            .filter(([id, rec]) => rec.encounters >= 2 && rec.wins > rec.losses)
            .map(([id, rec]) => ({
              opponentName: rec.opponentName,
              ourWins: rec.wins,
              losses: rec.losses,
              encounters: rec.encounters,
              title: "Simulation Series"
            }));

          const retroRivalries: { opponentName: string, ourWins: number, losses: number, encounters: number, title: string }[] = [];
          if (selectedTeam.name === "SoloMID Syndicate") {
            retroRivalries.push({ opponentName: "BLVKHVND Reapers", ourWins: 5, losses: 4, encounters: 9, title: "Season 0 Grudge Series" });
            retroRivalries.push({ opponentName: "Blue Trinity Strikers", ourWins: 6, losses: 3, encounters: 9, title: "Season 0 Cyber Duel" });
          } else if (selectedTeam.name === "BLVKHVND Reapers") {
            retroRivalries.push({ opponentName: "SoloMID Syndicate", ourWins: 5, losses: 3, encounters: 8, title: "Season 0 Grudge Series" });
            retroRivalries.push({ opponentName: "Blue Trinity Strikers", ourWins: 4, losses: 3, encounters: 7, title: "Season 0 Apex Rivalry" });
          } else if (selectedTeam.name === "Blue Trinity Strikers") {
            retroRivalries.push({ opponentName: "SoloMID Syndicate", ourWins: 4, losses: 3, encounters: 7, title: "Season 0 Cyber Duel" });
            retroRivalries.push({ opponentName: "BLVKHVND Reapers", ourWins: 5, losses: 4, encounters: 9, title: "Season 0 Apex Rivalry" });
          }

          const compiledRivalryWins = [...activeRivalryWins, ...retroRivalries];
          const totalTrophiesCount = playoffWinsList.length + standingsWinsList.length + playoffAppearancesList.length + compiledRivalryWins.length;

          return (
            <div className="p-5 border rounded-xl flex flex-col gap-4" style={{ borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(0,0,0,0.15)' }} id="franchise_trophy_wall_cabinet">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b pb-3 mb-1 gap-2" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-500 animate-pulse" />
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-100 font-mono">
                      🏛️ FRANCHISE TROPHY CABIN & HONOR WALL
                    </h3>
                    <p className="text-[10px] text-zinc-400 font-sans mt-0.5 leading-none">
                      Aggregating combat championships, regular season consistency, playoff appearances, and classic head-to-head records.
                    </p>
                  </div>
                </div>
                <div className="px-3 py-1 bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[9px] font-mono tracking-widest uppercase font-black rounded-lg">
                  Unlocked: {totalTrophiesCount} Banners
                </div>
              </div>

              {totalTrophiesCount === 0 ? (
                <div className="py-6 text-center text-zinc-500 rounded border border-dashed text-xs" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                  🔒 <span className="font-bold uppercase tracking-wider font-mono block text-[10px] text-zinc-400 mb-1">CABIN PRESENTLY UNOCCUPIED</span>
                  No historical standings championships or playoff cups. Participate in split seasons to earn recognition credentials.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Playoff Wins */}
                  {playoffWinsList.map((win, wIdx) => (
                    <div 
                      key={`playoff_win_${wIdx}`} 
                      className="p-3 border rounded-lg bg-amber-500/5 hover:bg-amber-500/10 border-amber-500/20 hover:border-amber-500/60 shadow-lg shadow-amber-500/5 hover:shadow-amber-500/15 transition-all duration-300 flex flex-col gap-1.5 relative overflow-hidden group hover:scale-[1.03]"
                      id={`trophy_card_playoff_${wIdx}`}
                    >
                      <div className="absolute -top-1 -right-1 text-3xl opacity-10 select-none group-hover:scale-125 transition-transform duration-300">👑</div>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-black text-sm">
                          🏆
                        </div>
                        <div>
                          <span className="text-[8px] font-black uppercase tracking-widest text-amber-500 font-mono">SPLIT CHAMPION</span>
                          <h4 className="text-[11px] font-black text-zinc-100 uppercase font-sans mt-0.5">S{win.season} SPLIT {win.split} CHAMP</h4>
                        </div>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                        Crowned supreme champion of the Split {win.split} Playoffs, prevailing across high-stakes Match Point lobbies.
                      </p>
                    </div>
                  ))}

                  {/* Regular Season Wins */}
                  {standingsWinsList.map((win, sIdx) => (
                    <div 
                      key={`standings_win_${sIdx}`} 
                      className="p-3 border rounded-lg bg-emerald-500/5 hover:bg-emerald-500/10 border-emerald-500/20 hover:border-emerald-500/60 shadow-lg shadow-emerald-500/5 hover:shadow-emerald-500/15 transition-all duration-300 flex flex-col gap-1.5 relative overflow-hidden group hover:scale-[1.03]"
                      id={`trophy_card_standings_${sIdx}`}
                    >
                      <div className="absolute -top-1 -right-1 text-3xl opacity-10 select-none group-hover:scale-125 transition-transform duration-300">🏅</div>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-black text-sm">
                          ⭐
                        </div>
                        <div>
                          <span className="text-[8px] font-black uppercase tracking-widest text-emerald-500 font-mono">STANDINGS PREMIERE</span>
                          <h4 className="text-[11px] font-black text-zinc-100 uppercase font-sans mt-0.5">S{win.season} SPLIT {win.split} LEADER</h4>
                        </div>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                        Finished regular season Split {win.split} ranked as the #1 elite seed, demonstrating outstanding split consistency.
                      </p>
                    </div>
                  ))}

                  {/* Rivalry Dominance */}
                  {compiledRivalryWins.map((riv, rIdx) => (
                    <div 
                      key={`rivalry_win_${rIdx}`} 
                      className="p-3 border rounded-lg bg-rose-500/5 hover:bg-rose-500/10 border-rose-500/20 hover:border-rose-500/60 shadow-lg shadow-rose-500/5 hover:shadow-rose-500/15 transition-all duration-300 flex flex-col gap-1.5 relative overflow-hidden group hover:scale-[1.03]"
                      id={`trophy_card_rivalry_${rIdx}`}
                    >
                      <div className="absolute -top-1 -right-1 text-3xl opacity-10 select-none group-hover:scale-125 transition-transform duration-300">⚔️</div>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-450 font-black text-sm">
                          🔥
                        </div>
                        <div>
                          <span className="text-[8px] font-black uppercase tracking-widest text-rose-400 font-mono">RIVALRY MASTER</span>
                          <h4 className="text-[10px] font-bold text-zinc-100 uppercase truncate max-w-[130px] font-sans mt-0.5">VS {riv.opponentName}</h4>
                        </div>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                        Held a superior winning record in {riv.title} ({riv.ourWins}W - {riv.losses}L across {riv.encounters} matches).
                      </p>
                    </div>
                  ))}

                  {/* Playoff Appearances */}
                  {playoffAppearancesList.map((app, aIdx) => (
                    <div 
                      key={`appearance_${aIdx}`} 
                      className="p-3 border rounded-lg bg-blue-500/5 hover:bg-blue-500/10 border-blue-500/20 hover:border-blue-500/60 shadow-lg shadow-blue-500/5 hover:shadow-blue-500/15 transition-all duration-300 flex flex-col gap-1.5 relative overflow-hidden group hover:scale-[1.03]"
                      id={`trophy_card_appearance_${aIdx}`}
                    >
                      <div className="absolute -top-1 -right-1 text-3xl opacity-10 select-none group-hover:scale-125 transition-transform duration-300">🛡️</div>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 font-black text-sm">
                          🎖️
                        </div>
                        <div>
                          <span className="text-[8px] font-black uppercase tracking-widest text-blue-500 font-mono">FINALS DEPLOYMENT</span>
                          <h4 className="text-[11px] font-black text-zinc-100 uppercase font-sans mt-0.5">S{app.season} SPLIT {app.split} COHORT</h4>
                        </div>
                      </div>
                      <p className="text-[10px] text-zinc-400 leading-relaxed font-sans">
                        Earned a regional playoffs berth for Season {app.season} Split {app.split} to challenge the tournament bracket.
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* INNER PAGE NAVIGATION TABS */}
        <div className="flex flex-wrap gap-1 bg-black/20 p-1 rounded border" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          <button
            onClick={() => handleTabChange("standings")}
            className={`px-3 py-1.5 text-[10px] font-black uppercase rounded cursor-pointer transition ${franchiseTab === "standings" ? "bg-[var(--text)] text-[var(--container)]" : "hover:bg-black/10"}`}
            id="franchise_tab_standings"
          >
            🏛 TEAM STANDINGS & financials
          </button>
          <button
            onClick={() => handleTabChange("matches")}
            className={`px-3 py-1.5 text-[10px] font-black uppercase rounded cursor-pointer transition ${franchiseTab === "matches" ? "bg-[var(--text)] text-[var(--container)]" : "hover:bg-black/10"}`}
            id="franchise_tab_matches"
          >
            ⚔ MATCH SUMMARIES ({getTeamMatches(selectedTeam.id).length})
          </button>
          <button
            onClick={() => handleTabChange("roster")}
            className={`px-3 py-1.5 text-[10px] font-black uppercase rounded cursor-pointer transition ${franchiseTab === "roster" ? "bg-[var(--text)] text-[var(--container)]" : "hover:bg-black/10"}`}
            id="franchise_tab_roster"
          >
            👥 ROSTER & TRANSFERS ({selectedTeam.roster.length})
          </button>
          <button
            onClick={() => handleTabChange("playoffs")}
            className={`px-3 py-1.5 text-[10px] font-black uppercase rounded cursor-pointer transition ${franchiseTab === "playoffs" ? "bg-[var(--text)] text-[var(--container)]" : "hover:bg-black/10"}`}
            id="franchise_tab_playoffs"
          >
            🏆 SPLIT PLAYOFFS HISTORY ({pHistory.length})
          </button>
          <button
            onClick={() => handleTabChange("seasons")}
            className={`px-3 py-1.5 text-[10px] font-black uppercase rounded cursor-pointer transition ${franchiseTab === "seasons" ? "bg-[var(--text)] text-[var(--container)]" : "hover:bg-black/10"}`}
            id="franchise_tab_seasons"
          >
            📖 SEASONS HISTORY
          </button>
          <button
            onClick={() => handleTabChange("editor")}
            className={`px-3 py-1.5 text-[10px] font-black uppercase rounded cursor-pointer transition ${franchiseTab === "editor" ? "bg-amber-505 text-zinc-950 font-black border border-amber-600" : "hover:bg-black/10 text-amber-500 border border-amber-500/20"}`}
            id="franchise_tab_editor"
          >
            ⚙️ IN-GAME EDITOR
          </button>
        </div>

        {/* FRANCHISE INNER CORE SUB-VIEW PANELS */}
        <div className="flex flex-col gap-4">
          
          {franchiseTab === "standings" && (() => {
            // Compute projected numbers exactly as in outer training hub
            const numWeeksInSplit = split === 1 ? 12 : split === 2 ? 10 : 6;
            const sTotalSplit = selectedTeam.finances.sponsors.reduce((sum, s) => sum + s.payoutPerSplit, 0);
            const sWeekly = Math.round(sTotalSplit / numWeeksInSplit);
            
            const merchSeasonal = Math.round((selectedTeam.prestige * 1400) + (selectedTeam.seasonalPoints * 550));
            const merchWeekly = Math.round(merchSeasonal / numWeeksInSplit);

            // Fetch sibling team (since parent Pro and Academy Junior squads share their budget)
            const siblingTeam = selectedTeam.circuit === "pro"
              ? juniorTeams.find(t => t.id === selectedTeam.id.replace("team_pro_", "team_jun_"))
              : proTeams.find(t => t.id === selectedTeam.id.replace("team_jun_", "team_pro_"));

            // Calculate total active player salaries
            const activeSalariesTotal = selectedTeam.roster.reduce((sum, pId) => {
              const p = players[pId];
              return sum + (p ? p.contract.value : 0);
            }, 0);
            const siblingActiveSalariesTotal = siblingTeam ? siblingTeam.roster.reduce((sum, pId) => {
              const p = players[pId];
              return sum + (p ? p.contract.value : 0);
            }, 0) : 0;

            const weeklyActiveSalary = Math.round((activeSalariesTotal + siblingActiveSalariesTotal) / 15);
            const splitActiveSalary = weeklyActiveSalary * numWeeksInSplit;

            // Calculate total benched player salaries
            const benchedSalariesTotal = (selectedTeam.benched || []).reduce((sum, pId) => {
              const p = players[pId];
              return sum + (p ? p.contract.value : 0);
            }, 0);
            const siblingBenchedSalariesTotal = siblingTeam ? (siblingTeam.benched || []).reduce((sum, pId) => {
              const p = players[pId];
              return sum + (p ? p.contract.value : 0);
            }, 0) : 0;

            const weeklyBenchedSalary = Math.round((benchedSalariesTotal + siblingBenchedSalariesTotal) / 15);
            const splitBenchedSalary = weeklyBenchedSalary * numWeeksInSplit;

            const totalIncomeSplit = sTotalSplit + merchSeasonal;
            const totalExpenseSplit = splitActiveSalary + splitBenchedSalary;
            const splitNetMargin = totalIncomeSplit - totalExpenseSplit;

            const currentCost = trainingWeeks === 1 ? 15000 : trainingWeeks === 2 ? 25000 : 35000;

            return (
              <div className="flex flex-col gap-6" id="fr_core_standings">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Financial Accounts Detail */}
                  <div className="p-4 border rounded flex flex-col gap-3" style={{ borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(0,0,0,0.1)' }}>
                    <span className="text-[10px] font-black text-[var(--accent)] uppercase flex items-center gap-1.5 border-b pb-2" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                      <DollarSign className="w-4 h-4 text-[var(--accent)]" /> FINANCIAL ANALYSIS & SUITE COVENANTS
                    </span>
                    
                    <div className="flex flex-col gap-2.5 text-xs font-mono">
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Cash Ledger balance:</span>
                        <strong className="font-mono text-zinc-100">${selectedTeam.finances.balance.toLocaleString()}</strong>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Total Division prestige rating:</span>
                        <strong className="font-mono text-zinc-100">{Number(selectedTeam.prestige.toFixed(1))}</strong>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Authorized Kit Manufacturer:</span>
                        <strong className="font-mono text-amber-500 uppercase">{selectedTeam.finances.kitDeal ? selectedTeam.finances.kitDeal.brandName : "NONE"}</strong>
                      </div>
                      {selectedTeam.finances.kitDeal && (
                        <div className="p-2 bg-black/20 rounded border text-[10px] text-zinc-400 leading-normal" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                          Premium equipment guarantees standard Gear Bonus Multiplier of +{((selectedTeam.finances.kitDeal.gearBonusMultiplier - 1) * 100).toFixed(0)}% to performance indicators.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sponsorship Deals */}
                  <div className="p-4 border rounded flex flex-col gap-3" style={{ borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(0,0,0,0.1)' }}>
                    <span className="text-[10px] font-black text-rose-400 uppercase flex items-center gap-1.5 border-b pb-2" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                      <Briefcase className="w-4 h-4" /> ACTIVE SPONSORSHIP CONTRACTS
                    </span>

                    <div className="flex flex-col gap-2.5">
                      {selectedTeam.finances.sponsors.length === 0 ? (
                        <span className="text-xs italic text-zinc-500 py-4 text-center">[ROSTER ACCUMULATES NO ACTIVE SPONSOR CONTRACTS]</span>
                      ) : (
                        selectedTeam.finances.sponsors.map((spon) => {
                          const weeksActive = spon.weeksActive || 0;
                          const weeksMet = spon.weeksConditionMet || 0;
                          const successPercentage = weeksActive > 0 ? Math.round((weeksMet / weeksActive) * 100) : 100;
                          const missesLimit = spon.tier === 1 ? 3 : 4;
                          const consecutiveMisses = spon.consecutiveMisses || 0;

                          return (
                            <div key={spon.id} className="p-3.5 bg-black/40 border rounded flex flex-col gap-2" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
                              <div className="flex justify-between items-start">
                                <div className="flex flex-col gap-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-black text-zinc-100 uppercase tracking-tight text-xs">{spon.name}</span>
                                    <span className="text-[8px] px-1.5 py-0.5 rounded font-extrabold bg-zinc-800 text-zinc-400 uppercase tracking-widest border border-zinc-700/50">
                                      Tier {spon.tier || 2}
                                    </span>
                                  </div>
                                  <span className="text-[9px] text-zinc-500 font-bold">Standard Demands contract</span>
                                </div>
                                <div className="flex flex-col items-end gap-0.5 font-mono">
                                  <span className="font-extrabold text-emerald-400 text-xs">+${spon.payoutPerSplit.toLocaleString()}/Split</span>
                                  <span className="text-[8px] text-emerald-500/80 font-bold tracking-tight">+20% weekly loyalty bonus</span>
                                </div>
                              </div>
                              
                              <div className="p-2 bg-black/30 border border-zinc-900 rounded flex flex-col gap-1 text-[10px]">
                                <div className="flex justify-between text-zinc-400">
                                  <span className="font-bold">Demanded Standard:</span>
                                  <span className="text-zinc-300 font-extrabold text-right">{spon.bonusCondition}</span>
                                </div>
                                
                                <div className="flex justify-between items-center mt-1 pt-1.5 border-t border-zinc-800/30">
                                  <span className="font-bold text-zinc-500 uppercase text-[8px]">Contract Adherence Ratio:</span>
                                  <div className="flex items-center gap-1.5 font-mono font-bold">
                                    <span className={successPercentage >= 70 ? "text-emerald-400" : successPercentage >= 40 ? "text-amber-400" : "text-rose-400"}>
                                      {successPercentage}%
                                    </span>
                                    <span className="text-zinc-500 text-[9px]">({weeksMet}/{weeksActive} wks)</span>
                                  </div>
                                </div>

                                {consecutiveMisses > 0 && (
                                  <div className="mt-1.5 p-1 bg-rose-950/20 border border-rose-900/35 rounded flex justify-between items-center text-[9px] text-rose-300 font-bold col-span-2">
                                    <span className="flex items-center gap-1">
                                      ⚠️ Failed demands: {consecutiveMisses} wks in a row
                                    </span>
                                    <span className="text-[8px] uppercase tracking-wider text-rose-400 font-extrabold">
                                      Terminates at {missesLimit}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* FRANCHISE OPERATIONS CONTROL & TRAINING HUB */}
                <div 
                  className="p-5 border rounded-lg flex flex-col gap-5 border-indigo-500/15" 
                  style={{ backgroundColor: "rgba(30, 27, 46, 0.25)" }} 
                  id="financial_training_operations_hub"
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-3 border-b border-indigo-500/10">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-widest text-amber-500 flex items-center gap-1">
                        <TrendingUp className="w-4 h-4 text-emerald-500" /> FRANCHISE ALIGNED BUDGET MANAGEMENT
                      </span>
                      <h3 className="text-sm font-black uppercase text-zinc-100 font-mono tracking-tight">
                        FRANCHISE OPERATIONS CONTROL & TRAINING HUB
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    
                    {/* LEFT CARD: FINANCIAL LEDGER SHEET & FORECAST */}
                    <div className="p-4 border border-zinc-850 rounded flex flex-col justify-between gap-4 bg-black/20">
                      <div className="flex flex-col gap-2">
                        <div className="flex justify-between items-center border-b border-zinc-800 pb-2 mb-1">
                          <span className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1 text-zinc-300">
                            <CircleDollarSign className="w-3.5 h-3.5 text-emerald-500" /> BUDGETARY FORECAST (SPLIT)
                          </span>
                          <span className="text-[10px] font-mono font-bold text-emerald-400">
                            Reserves: ${selectedTeam.finances.balance.toLocaleString()}
                          </span>
                        </div>
                        
                        <div className="flex flex-col gap-1.5 text-[10.5px] font-mono leading-relaxed">
                          <div className="flex justify-between items-center text-zinc-400">
                            <span>Sponsorship Earnings:</span>
                            <span className="text-emerald-500 font-bold">+${sTotalSplit.toLocaleString()} <span className="text-[8.5px] opacity-75">(${sWeekly.toLocaleString()}/wk)</span></span>
                          </div>
                          <div className="flex justify-between items-center text-zinc-400 font-mono">
                            <span>Fan Merchandise Income:</span>
                            <span className="text-emerald-500 font-bold">+${merchSeasonal.toLocaleString()} <span className="text-[8.5px] opacity-75">(${merchWeekly.toLocaleString()}/wk)</span></span>
                          </div>
                          <div className="border-t border-dashed border-zinc-800 my-1" />
                          <div className="flex justify-between items-center text-zinc-400">
                            <span>Active Player Salaries:</span>
                            <span className="text-rose-500 font-bold">-${splitActiveSalary.toLocaleString()} <span className="text-[8.5px] opacity-75">(${weeklyActiveSalary.toLocaleString()}/wk)</span></span>
                          </div>
                          <div className="flex justify-between items-center text-zinc-400">
                            <span>Bench / Academy upkeep:</span>
                            <span className="text-rose-500 font-bold">-${splitBenchedSalary.toLocaleString()} <span className="text-[8.5px] opacity-75">(${weeklyBenchedSalary.toLocaleString()}/wk)</span></span>
                          </div>
                        </div>
                      </div>

                      <div className="p-3.5 rounded bg-black/40 border border-zinc-900 flex flex-col gap-1.5">
                        <div className="flex justify-between items-center text-[11px] font-sans">
                          <strong className="uppercase font-bold text-zinc-300">NET FORECAST SUMMARY:</strong>
                          <span className={`font-black uppercase text-[10px] font-mono px-1 rounded ${splitNetMargin >= 0 ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>
                            {splitNetMargin >= 0 ? "SURPLUS" : "DEFICIT"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[9px] font-mono text-zinc-500">
                          <span>Total Estimated Costs:</span>
                          <span className="text-rose-400">-${totalExpenseSplit.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] font-mono border-t border-zinc-800/50 pt-1.5 mt-0.5">
                          <strong className={splitNetMargin >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>PROJ. IN-HAND DELTA:</strong>
                          <strong className={splitNetMargin >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                            {splitNetMargin >= 0 ? "+" : ""}${splitNetMargin.toLocaleString()}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT CARD: TRAINING FOCUS PROTOCOLS */}
                    <div className="p-4 border border-zinc-850 rounded flex flex-col justify-between gap-4 bg-black/20">
                      <div className="flex flex-col gap-2">
                        <div className="flex justify-between items-center border-b border-zinc-800 pb-2 mb-1">
                          <span className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1 text-zinc-300">
                            <Target className="w-3.5 h-3.5 text-amber-500 animate-pulse" /> CONTROL ROOM TEAM TRAINING
                          </span>
                          <span className="px-1 py-0.5 bg-amber-500/10 text-amber-500 rounded text-[8.5px] font-black font-mono">
                            BOOST MATRIX
                          </span>
                        </div>
                        
                        <p className="text-[10.5px] leading-relaxed text-zinc-400 font-sans">
                          Deduct team reserves to execute target alignment exercises. Active athletes on the roster will see permanent booster skill points:
                        </p>

                        {/* Focus selection */}
                        <div className="grid grid-cols-3 gap-2 mt-1">
                          <button 
                            onClick={() => setTrainingFocus("aim")}
                            className={`py-2 px-1 border rounded font-mono text-[9.5px] font-black uppercase transition text-center cursor-pointer ${trainingFocus === "aim" ? "bg-amber-500 text-slate-950 border-amber-500" : "bg-black/45 text-zinc-400 border-zinc-850 hover:border-zinc-500"}`}
                            id="train_focus_aim"
                          >
                            🎯 Aim
                          </button>
                          <button 
                            onClick={() => setTrainingFocus("tactics")}
                            className={`py-2 px-1 border rounded font-mono text-[9.5px] font-black uppercase transition text-center cursor-pointer ${trainingFocus === "tactics" ? "bg-amber-500 text-slate-950 border-amber-500" : "bg-black/45 text-zinc-400 border-zinc-850 hover:border-zinc-500"}`}
                            id="train_focus_tactics"
                          >
                            🧠 Tactics
                          </button>
                          <button 
                            onClick={() => setTrainingFocus("survival")}
                            className={`py-2 px-1 border rounded font-mono text-[9.5px] font-black uppercase transition text-center cursor-pointer ${trainingFocus === "survival" ? "bg-amber-500 text-slate-950 border-amber-500" : "bg-black/45 text-zinc-400 border-zinc-850 hover:border-zinc-500"}`}
                            id="train_focus_survival"
                          >
                            🏃 Survival
                          </button>
                        </div>

                        {/* Weeks Duration Selection */}
                        <div className="flex justify-between items-center mt-2 bg-black/35 p-2 border border-zinc-900 rounded">
                          <span className="text-[10px] font-bold uppercase text-zinc-450 font-mono">Booster Duration:</span>
                          <div className="flex gap-1.5">
                            {[1, 2, 3].map((weekNo) => {
                              const costs = { 1: 15000, 2: 25000, 3: 35000 };
                              return (
                                <button
                                  key={weekNo}
                                  onClick={() => setTrainingWeeks(weekNo)}
                                  className={`px-2.5 py-1 border text-[9px] font-mono font-bold uppercase rounded transition cursor-pointer ${trainingWeeks === weekNo ? "bg-emerald-500 text-slate-950 border-emerald-500" : "bg-black/40 text-zinc-500 border-zinc-800"}`}
                                  title={`Cost: $${costs[weekNo as 1|2|3].toLocaleString()}`}
                                  id={`train_weeks_${weekNo}`}
                                >
                                  {weekNo} Wk
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Action execution */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800 mt-1">
                        <div className="flex flex-col font-mono text-[9px]">
                          <span className="text-zinc-500 uppercase">FEE:</span>
                          <strong className="text-emerald-400 font-extrabold text-[13px] font-mono leading-none">
                            ${currentCost.toLocaleString()}
                          </strong>
                        </div>
                        <button
                          onClick={() => handleLocalExecuteTrainingFocus(selectedTeam.id, trainingFocus, trainingWeeks)}
                          className="px-4 py-2 bg-emerald-500 text-slate-950 font-black uppercase tracking-wider text-[10px] rounded hover:bg-emerald-400 transition cursor-pointer flex items-center gap-1 hover:shadow-lg shadow-emerald-500/10"
                          id="deploy_booster_btn"
                        >
                          DEPLOY TRAINING
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {franchiseTab === "matches" && (
            <div className="animate-fade-in flex flex-col gap-4" id="fr_core_matches">
              <span className="text-[10px] font-black text-zinc-400 uppercase flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-emerald-500" /> FULL CHRONOLOGY OF REGULAR & PLAYOFFS
              </span>

              {getTeamMatches(selectedTeam.id).length === 0 ? (
                <div className="text-xs italic text-zinc-505 p-8 border border-dashed rounded text-center" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                  [NO MATCH DEPLOYMENTS REGISTERED FOR THIS FRANCHISE]
                </div>
              ) : (
                <div className="overflow-x-auto border rounded border-zinc-800" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-850" style={{ backgroundColor: "rgba(0,0,0,0.2)" }}>
                        <th className="p-3 font-bold uppercase text-[10px]">Deployment</th>
                        <th className="p-3 font-bold uppercase text-[10px]">Format</th>
                        <th className="p-3 font-bold uppercase text-[10px] text-right">Kills/Deaths</th>
                        <th className="p-3 font-bold uppercase text-[10px] text-right">Points</th>
                        <th className="p-3 font-bold uppercase text-[10px] text-center">Outcome Status</th>
                        <th className="p-3 font-bold uppercase text-[10px]">Items Secured (Looted)</th>
                        <th className="p-3 font-bold uppercase text-[10px]">Items Fallen (Lost)</th>
                        <th className="p-3 font-bold uppercase text-[10px] text-center">Telemetry</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/20">
                      {getTeamMatches(selectedTeam.id).map(({ weekLabel, match }) => {
                        const mResult = match.teamResults[selectedTeam.id];
                        if (!mResult) return null;

                        const isExtraction = match.mode === "Extraction";
                        const statusLabel = isExtraction
                          ? (mResult.isExtracted ? "EXTRACTED ✓" : "LEFT BEHIND ✗")
                          : (mResult.extractedPlayers > 0 ? "SURVIVED ✓" : "ELIMINATED ✗");

                        const statusColor = mResult.isExtracted || (match.mode === "Battle Royale" && mResult.extractedPlayers > 0)
                          ? "text-emerald-400 font-extrabold"
                          : "text-rose-500 font-bold";

                        return (
                          <tr key={match.matchId} className="hover:bg-white/5 transition-all">
                            <td className="p-3 font-bold uppercase text-[10px] text-zinc-350">{weekLabel}</td>
                            <td className="p-3">
                              <span 
                                className="px-1.5 py-0.5 rounded text-[8px] uppercase font-black tracking-widest text-slate-950" 
                                style={{ backgroundColor: isExtraction ? "var(--accent)" : "#A020F0" }}
                              >
                                {match.mode}
                              </span>
                            </td>
                            <td className="p-3 text-right font-black font-mono">
                              {mResult.kills} K / {mResult.deaths} D
                            </td>
                            <td className="p-3 text-right font-black font-mono text-amber-400">
                              +{mResult.pointsEarned} pts
                            </td>
                            <td className={`p-3 text-center text-[10px] uppercase tracking-wider ${statusColor}`}>
                              {statusLabel}
                            </td>
                            <td className="p-3 max-w-[200px]">
                              {mResult.gearLooted.length === 0 ? (
                                <span className="opacity-50 italic text-[10px]">-</span>
                              ) : (
                                <div className="flex flex-col gap-0.5">
                                  {mResult.gearLooted.map((item, idx) => (
                                    <span key={item.id || idx} className="text-[10px] text-emerald-400 font-semibold truncate">
                                      ▪ {item.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="p-3 max-w-[200px]">
                              {mResult.gearLost.length === 0 ? (
                                <span className="opacity-50 italic text-[10px]">-</span>
                              ) : (
                                <div className="flex flex-col gap-0.5">
                                  {mResult.gearLost.map((item, idx) => (
                                    <span key={item.id || idx} className="text-[10px] text-rose-500 line-through truncate opacity-85">
                                      ▪ {item.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => onInspectMatch && onInspectMatch(match)}
                                className="px-2 py-1 text-[9px] border hover:bg-black/15 font-black uppercase cursor-pointer rounded inline-flex items-center gap-1 text-zinc-350"
                                style={{ borderColor: "rgba(255,255,255,0.15)" }}
                              >
                                <Eye className="w-3 h-3 text-[var(--accent)]" /> INSPECT LIVE LOG
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {franchiseTab === "roster" && (
            <div className="animate-fade-in flex flex-col gap-6" id="fr_core_roster">
              <LeadershipPanel team={selectedTeam} players={players} onChange={onUpdateGameState?(leaderId,style)=>onUpdateGameState((prev:any)=>{const next=structuredClone(prev);const team=next.proTeams[selectedTeam.id]??next.juniorTeams[selectedTeam.id];team.iglId=leaderId;if(style&&leaderId)next.players[leaderId].leadershipStyle=style;return next;}):undefined}/>
              {/* Squad List */}
              <div className="flex flex-col gap-3">
                <span className="text-[10px] font-black text-zinc-400 uppercase flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-cyan-500" /> ACTIVE 3-PLAYER ATHLETIC SQUAD
                </span>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {selectedTeam.roster.map(pId => {
                    const player = players[pId];
                    if (!player) return null;
                    return (
                      <div key={pId} className="p-4 bg-black/15 border border-zinc-800 rounded flex flex-col gap-3" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                        <div className="flex justify-between items-start">
                          <div>
                            <strong className="text-zinc-105 text-sm font-black flex items-center gap-1">
                              <ClickablePlayerName playerId={player.id} playerName={player.name} />
                            </strong>
                            <span className="text-[10px] mt-0.5 block text-cyan-400 font-bold uppercase tracking-wider">
                              <RoleIcon role={player.activeClass} color={getTeamColors(selectedTeam.name)[0]} size={20}/> {player.activeClass}
                            </span>
                          </div>
                          <span className="px-1.5 py-0.5 text-[9px] font-mono border border-zinc-800 text-zinc-450 rounded uppercase font-semibold">
                            Age: {player.age}
                          </span>
                        </div>

                        {/* Player attributes progression */}
                        <div className="flex flex-col gap-2 border-t border-zinc-850 pt-2.5" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                          <div className="flex justify-between items-center text-[10px] font-mono">
                            <span className="text-zinc-400 font-semibold uppercase">Aim & Precision:</span>
                            <span className="text-zinc-205 font-bold">{player.aim}/100</span>
                          </div>
                          <div className="w-full h-1 bg-zinc-950 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-500 rounded-full" style={{ width: `${player.aim}%` }} />
                          </div>

                          <div className="flex justify-between items-center text-[10px] font-mono">
                            <span className="text-zinc-400 font-semibold uppercase">Movement Athletics:</span>
                            <span className="text-zinc-205 font-bold">{player.movement}/100</span>
                          </div>
                          <div className="w-full h-1 bg-zinc-950 rounded-full overflow-hidden">
                            <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${player.movement}%` }} />
                          </div>

                          <div className="flex justify-between items-center text-[10px] font-mono">
                            <span className="text-zinc-400 font-semibold uppercase">Corporate Teamwork:</span>
                            <span className="text-zinc-205 font-bold">{player.teamwork}/100</span>
                          </div>
                          <div className="w-full h-1 bg-zinc-950 rounded-full overflow-hidden">
                            <div className="h-full bg-green-500 rounded-full" style={{ width: `${player.teamwork}%` }} />
                          </div>
                        </div>

                        {player.isLegendaryCarrier && (
                          <div className="p-2 border border-red-900/40 bg-red-950/20 rounded text-[9px] font-black uppercase text-red-405 animate-pulse text-center mt-1">
                            ⚠️ ARMED WITH LEGENDARY S-TIER WEAPON
                          </div>
                        )}

                        {/* Dynamic Equipment Loadout Displays */}
                        <div className="flex flex-col gap-1.5 mt-1 pt-2 border-t border-zinc-850" style={{ borderColor: 'rgba(255,255,255,0.04)' }}>
                          <span className="text-[9px] font-black uppercase text-slate-400 flex items-center gap-1 mb-1 font-mono">
                            🛡️ ACTIVE DEPLOYMENT LOADOUT
                          </span>
                          
                          {renderGearSlot(
                            player, 
                            "weapon1", 
                            "Primary Weapon", 
                            player.equippedWeapon1Id ? selectedTeam.inventoryVault.find(item => item.id === player.equippedWeapon1Id) : null,
                            "weapon", 
                            selectedTeam
                          )}
                          {renderGearSlot(
                            player, 
                            "weapon2", 
                            "Secondary Sidearm", 
                            player.equippedWeapon2Id ? selectedTeam.inventoryVault.find(item => item.id === player.equippedWeapon2Id) : null,
                            "weapon", 
                            selectedTeam
                          )}
                          {renderGearSlot(
                            player, 
                            "armor", 
                            "Body Armor Protection", 
                            player.equippedArmorId ? selectedTeam.inventoryVault.find(item => item.id === player.equippedArmorId) : null,
                            "armor", 
                            selectedTeam
                          )}
                          {renderGearSlot(
                            player, 
                            "backpack", 
                            "Tactical Backpack Utility", 
                            player.equippedBackpackId ? selectedTeam.inventoryVault.find(item => item.id === player.equippedBackpackId) : null,
                            "backpack", 
                            selectedTeam
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Roster Transfers History */}
              <div className="flex flex-col gap-3 border-t border-zinc-850 pt-5" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <span className="text-[10px] font-black text-amber-500 uppercase flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4" /> ROSTER HISTORY (OFFSEASON TRANSACTION LOGS)
                </span>

                <div className="overflow-x-auto border border-zinc-800 rounded">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-800" style={{ backgroundColor: 'rgba(0,0,0,0.15)' }}>
                        <th className="p-3 font-bold uppercase text-[10px]">Athlete</th>
                        <th className="p-3 font-bold uppercase text-[10px]">From</th>
                        <th className="p-3 font-bold uppercase text-[10px]">To</th>
                        <th className="p-3 font-bold uppercase text-[10px]">Category</th>
                        <th className="p-3 text-right font-bold uppercase text-[10px]">Financials / Clause</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/10">
                      {tHistory.length > 0 ? (
                        tHistory.map((tr, idx) => {
                          let typeColor = "text-zinc-400 bg-zinc-500/10 border-zinc-500/20";
                          if (tr.type === "promoted") typeColor = "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
                          if (tr.type === "demoted") typeColor = "text-rose-400 bg-rose-500/10 border-rose-500/20";
                          if (tr.type === "traded") typeColor = "text-indigo-400 bg-indigo-500/10 border-indigo-500/20";

                          return (
                            <tr key={idx} className="hover:bg-white/5">
                              <td className="p-3 font-bold text-zinc-200">{tr.playerName}</td>
                              <td className="p-3 text-zinc-400">{tr.fromTeamName}</td>
                              <td className="p-3 text-[var(--accent)] font-semibold">{tr.toTeamName}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 text-[8px] font-black tracking-widest rounded border uppercase ${typeColor}`}>
                                  {tr.type}
                                </span>
                              </td>
                              <td className="p-3 text-right font-mono font-extrabold text-emerald-400">
                                {tr.fee > 0 ? `$${tr.fee.toLocaleString()}` : "Trade Swap"}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="py-8 text-center italic text-zinc-505 font-mono">
                            No offseason transfers reported for this roster yet. Run offseason to compile transactions.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {franchiseTab === "playoffs" && (
            <div className="animate-fade-in flex flex-col gap-3" id="fr_core_playoffs">
              <span className="text-[10px] font-black text-amber-500 uppercase flex items-center gap-1.5 mb-2">
                <Trophy className="w-4 h-4 text-amber-500" /> HISTORICAL SPLIT PLAYOFFS ENGAGEMENTS
              </span>

              <div className="overflow-x-auto border border-zinc-800 rounded">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 font-bold text-[10px] uppercase tracking-wider" style={{ backgroundColor: 'rgba(0,0,0,0.15)' }}>
                      <th className="p-3">split Timeline</th>
                      <th className="p-3">Playoffs result</th>
                      <th className="p-3">Avg lobby exfil rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/10">
                    {pHistory.length > 0 ? (
                      pHistory.map((split, index) => {
                        const isWinner = split.winnerName.toLowerCase() === selectedTeam.name.toLowerCase();
                        let resultLabel = "Qualified Contender";
                        if (isWinner) resultLabel = "👑 GRAND CHAMPION";
                        else if (split.placements && split.placements[selectedTeam.id] !== undefined) {
                          const pl = split.placements[selectedTeam.id];
                          if (pl === 1) {
                            resultLabel = "👑 GRAND CHAMPION";
                          } else if (pl <= 3) {
                            resultLabel = `🥈 Podium Finisher (Rank #${pl})`;
                          } else {
                            resultLabel = `Finished Rank #${pl}`;
                          }
                        } else if (split.topTeams) {
                          const idx = split.topTeams.findIndex(t => t.teamName.toLowerCase() === selectedTeam.name.toLowerCase());
                          if (idx !== -1) {
                            resultLabel = `Finished Podium Rank #${idx + 1}`;
                          }
                        }

                        return (
                          <tr key={index} className="hover:bg-white/5">
                            <td className="p-3 font-bold text-zinc-300">
                              Season {split.season} - Split {split.split}
                              {split.split === 3 && <span className="ml-2 px-1 text-[8px] bg-yellow-500/20 text-yellow-500 font-extrabold rounded">FINALS</span>}
                            </td>
                            <td className="p-3 font-extrabold" style={{ color: isWinner ? "var(--accent)" : "var(--text)" }}>
                              {resultLabel}
                            </td>
                            <td className="p-3 font-mono text-emerald-400 font-bold">{split.avgExtractionRate.toFixed(1)}%</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-8 text-center italic text-zinc-505 font-mono">
                          No legacy playoff records mapped for this franchise yet. Simulate playoffs to register achievements!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {franchiseTab === "seasons" && (
            <div className="animate-fade-in flex flex-col gap-4" id="fr_core_seasons">
              <span className="text-[10px] font-black text-zinc-400 uppercase flex items-center gap-1.5 border-b border-zinc-800 pb-2">
                <Clock className="w-4 h-4 text-violet-500" /> FRANCHISE ANNUAL SEASONS HISTORY TRAJECTORY
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Active Year / Split running info */}
                <div className="p-4 border border-zinc-800 rounded bg-black/15 flex flex-col gap-2">
                  <div className="flex justify-between items-center text-[10px] font-bold text-[var(--accent)] uppercase font-mono mb-1">
                    <span>ACTIVE SEASON {season || 1} - SPLIT {split || 1}</span>
                    <span className="px-1.5 py-0.2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded uppercase font-black text-[9px]">ACTIVE RUN TIME</span>
                  </div>
                  <div className="text-xs space-y-2 mt-1">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Seasonal points accumulated:</span>
                      <strong className="font-mono text-emerald-400">{selectedTeam.seasonalPoints} points</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Current liquid budget capital:</span>
                      <strong className="font-mono">${selectedTeam.finances.balance.toLocaleString()} value</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Prestige Evaluation level:</span>
                      <strong className="font-mono text-violet-400">{Number(selectedTeam.prestige.toFixed(1))} PRS</strong>
                    </div>
                  </div>
                </div>

                {/* Legacy Splits / Seasons retrieved dynamically */}
                {displaySplits.map((splitItem, idx) => {
                  const hasPl = splitItem.placements && splitItem.placements[selectedTeam.id] !== undefined;
                  const pl = hasPl ? splitItem.placements?.[selectedTeam.id] : null;
                  const isWinner = splitItem.winnerName.toLowerCase() === selectedTeam.name.toLowerCase();
                  
                  let placementText = "Qualified Contender";
                  if (isWinner || pl === 1) {
                    placementText = "👑 CHAMPION (Rank #1)";
                  } else if (pl) {
                    placementText = `Finished Rank #${pl}`;
                  } else if (splitItem.topTeams) {
                    const findIdx = splitItem.topTeams.findIndex(t => t.teamName.toLowerCase() === selectedTeam.name.toLowerCase());
                    if (findIdx !== -1) {
                      placementText = `Podium Finisher (Rank #${findIdx + 1})`;
                    } else if (splitItem.season === 0) {
                      // Fallback for retro static splits
                      placementText = "Finished Rank #4";
                    }
                  }

                  const pointsVal = splitItem.topTeams?.find(t => t.teamName.toLowerCase() === selectedTeam.name.toLowerCase())?.points || 150 + (idx * 12);

                  return (
                    <div key={`season_card_${idx}`} className="p-4 border border-zinc-800 rounded bg-black/25 flex flex-col gap-2 relative">
                      <div className="flex justify-between items-center text-[10px] font-bold text-zinc-400 uppercase font-mono mb-1">
                        <span>SEASON {splitItem.season} - SPLIT {splitItem.split}</span>
                        <span className="px-1.5 py-0.2 bg-zinc-800 text-zinc-400 border border-zinc-700 rounded uppercase font-black text-[9px] italic">ARCHIVED STATIC</span>
                      </div>
                      <div className="text-xs space-y-2 mt-1">
                        <div className="flex justify-between">
                          <span className="text-zinc-505">Championship Placement:</span>
                          <strong className="font-mono text-amber-500">{placementText}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-505">Split Points Earned:</span>
                          <strong className="font-mono text-zinc-300">{pointsVal} pts</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-505">Grid Lobby Avg Exfil Rate:</span>
                          <strong className="font-mono text-emerald-400">{splitItem.avgExtractionRate.toFixed(1)}%</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {franchiseTab === "editor" && (() => {
            const currentEditingId = activeEditingPlayerId || selectedTeam.roster[0];
            const editingPlayer = players[currentEditingId];
            const isPro = selectedTeam.circuit === "pro";

            return (
              <div className="animate-fade-in flex flex-col gap-6" id="fr_core_editor">

                {/* SYSTEM FEEDBACK BANNER */}
                {editorFeedback && (
                  <div className={`p-4 rounded border flex items-start justify-between gap-3 text-xs animate-fade-in ${
                    editorFeedback.type === "error" 
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-400" 
                      : editorFeedback.type === "warning" 
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-400" 
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  }`}>
                    <div className="flex gap-2">
                       <span className="font-extrabold">{editorFeedback.type === "error" ? "❌ ERR:" : editorFeedback.type === "warning" ? "⚠️ WARN:" : "✨ CONFIRMED:"}</span>
                      <p className="font-mono">{editorFeedback.message}</p>
                    </div>
                    <button 
                      onClick={() => setEditorFeedback(null)} 
                      className="text-[10px] font-bold text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      CLEAR
                    </button>
                  </div>
                )}

                {/* DIAGNOSTIC INTEGRITY WATCHTOWER */}
                <div className="p-4 rounded border bg-[#111019]/85 flex flex-col gap-3 text-xs" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                  <div className="flex justify-between items-center border-b pb-1.5" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                    <span className="text-[10px] font-black text-amber-500 tracking-wider flex items-center gap-1.5 font-mono">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                      🔬 SYSTEM INTEGRITY CONST_VERIFICATION
                    </span>
                    <span className="text-[9px] text-zinc-500 font-mono">STRICT RELATIONSHIP VALIDATION ACTIVE</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {/* Check 1: Org Info */}
                    <div className="p-2.5 rounded bg-black/30 border border-zinc-900/50 flex flex-col gap-1.5">
                      <span className="text-[9px] font-bold text-zinc-500 uppercase font-mono">1. Org Designation</span>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        {(draftTeamName !== null ? draftTeamName : selectedTeam.name).trim().length >= 3 && (draftTeamPrestige !== null ? draftTeamPrestige : selectedTeam.prestige) >= 0 && (draftTeamPrestige !== null ? draftTeamPrestige : selectedTeam.prestige) <= 300 ? (
                          <>
                            <span className="text-emerald-400 font-bold">● ONLINE</span>
                            <span className="text-zinc-400 text-[10px]">Valid identity & prestige</span>
                          </>
                        ) : (
                          <>
                            <span className="text-rose-400 font-bold">● INVALID</span>
                            <span className="text-zinc-500 text-[10px]">Ensure name ≥ 3 chars</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Check 2: Financial Caps */}
                    <div className="p-2.5 rounded bg-black/30 border border-zinc-900/50 flex flex-col gap-1.5">
                      <span className="text-[9px] font-bold text-zinc-500 uppercase font-mono">2. Financial Capital Bounds</span>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        {(draftTeamBalance !== null ? draftTeamBalance : selectedTeam.finances.balance) >= 0 && (draftTeamBalance !== null ? draftTeamBalance : selectedTeam.finances.balance) <= 100000000 ? (
                          <>
                            <span className="text-emerald-400 font-bold">● SECURE</span>
                            <span className="text-zinc-400 text-[10px]">${(draftTeamBalance !== null ? draftTeamBalance : selectedTeam.finances.balance).toLocaleString()} budget</span>
                          </>
                        ) : (
                          <>
                            <span className="text-amber-500 font-bold">● OVER CAP</span>
                            <span className="text-zinc-500 text-[10px]">Capped range error</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Check 3: Roster Unique Roles */}
                    {(() => {
                      const activeClasses = selectedTeam.roster.map(pId => {
                        const draftClass = draftPlayers[pId]?.activeClass;
                        return draftClass !== undefined ? draftClass : players[pId]?.activeClass;
                      }).filter(Boolean);
                      const uniques = new Set(activeClasses);
                      const rolesUnique = activeClasses.length === 3 && uniques.size === 3;
                      const hasExactly3Active = selectedTeam.roster.length === 3;
                      
                      return (
                        <div className="p-2.5 rounded bg-black/30 border border-zinc-900/50 flex flex-col gap-1.5">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase font-mono">3. Squad Lineup Roles</span>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            {hasExactly3Active && rolesUnique ? (
                              <>
                                <span className="text-emerald-400 font-bold">● SYNERGIZED</span>
                                <span className="text-zinc-400 text-[10px]">3 unique active classes</span>
                              </>
                            ) : !hasExactly3Active ? (
                              <>
                                <span className="text-rose-500 font-bold">● CRITICAL</span>
                                <span className="text-zinc-500 text-[10px]">Must have 3 active players</span>
                              </>
                            ) : (
                              <>
                                <span className="text-amber-500 font-bold">● OVERLAP</span>
                                <span className="text-zinc-400 text-[10px]">Need unique classes</span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Check 4: Pro-Junior Affiliation */}
                    {(() => {
                      const affiliatedId = draftAffiliation !== null ? draftAffiliation : getAffiliatedClubId(selectedTeam);
                      let connectionText = "Bidirectional lock secured";
                      let isAffiliationValid = true;
                      
                      if (affiliatedId) {
                        const affiliate = isPro ? juniorTeams.find(t => t.id === affiliatedId) : proTeams.find(t => t.id === affiliatedId);
                        if (affiliate) {
                          const backlink = isPro ? affiliate.parentTeamId : affiliate.juniorTeamId;
                          const currentId = selectedTeam.id;
                          if (backlink !== currentId) {
                            // If user changed the draft, click validation will catch it, but we can report soft disconnected status
                            isAffiliationValid = false;
                            connectionText = "Mismatched draft link";
                          }
                        } else {
                          isAffiliationValid = false;
                          connectionText = "Orphaned endpoint";
                        }
                      } else {
                        connectionText = "No affiliate selected";
                      }

                      return (
                        <div className="p-2.5 rounded bg-black/30 border border-zinc-900/50 flex flex-col gap-1.5">
                          <span className="text-[9px] font-bold text-zinc-500 uppercase font-mono">4. Pro-Junior Affiliations</span>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono">
                            {isAffiliationValid ? (
                              <>
                                <span className="text-emerald-400 font-bold">● CONNECTED</span>
                                <span className="text-zinc-400 text-[10px]">{connectionText}</span>
                              </>
                            ) : (
                              <>
                                <span className="text-amber-500 font-bold">● DRAFT GAP</span>
                                <span className="text-zinc-500 text-[10px]">{connectionText}</span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
                
                {/* SECTION 1: TEAM SETTINGS & AFFILIATION */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* TEAM ATTRIBUTES CARD */}
                  <div className="p-5 border rounded bg-black/25 flex flex-col gap-4" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                    <span className="text-[10px] font-black text-amber-500 uppercase flex items-center gap-1.5 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                      🌐 CORE TEAM DESIGNATION & FINANCES (DRAFT WORKING CANVAS)
                    </span>
                    
                    <div className="flex flex-col gap-3 text-xs">
                      {/* Team Name Input */}
                      <div className="flex flex-col gap-1">
                        <label className="text-zinc-505 font-bold uppercase text-[9px]">Organization Name</label>
                        <input 
                          type="text"
                          value={draftTeamName !== null ? draftTeamName : selectedTeam.name}
                          onChange={(e) => setDraftTeamName(e.target.value)}
                          className="bg-black/50 border rounded p-2 text-zinc-100 font-mono focus:outline-none focus:border-amber-500"
                          style={{ borderColor: "rgba(255,255,255,0.12)" }}
                          id="edit_team_name_input"
                        />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3">
                        {/* Cash Balance */}
                        <div className="flex flex-col gap-1">
                          <label className="text-zinc-505 font-bold uppercase text-[9px]">Financial Capital Budget</label>
                          <input 
                            type="number"
                            value={draftTeamBalance !== null ? draftTeamBalance : selectedTeam.finances.balance}
                            onChange={(e) => {
                              const balance = parseInt(e.target.value, 10);
                              setDraftTeamBalance(isNaN(balance) ? 0 : balance);
                            }}
                            className="bg-black/50 border rounded p-2 text-zinc-100 font-mono focus:outline-none focus:border-amber-500"
                            style={{ borderColor: "rgba(255,255,255,0.12)" }}
                            id="edit_team_balance_input"
                          />
                        </div>

                        {/* Prestige */}
                        <div className="flex flex-col gap-1">
                          <label className="text-zinc-550 font-bold uppercase text-[9px]">Prestige Score (0-300)</label>
                          <input 
                            type="number"
                            min="0"
                            max="300"
                            value={draftTeamPrestige !== null ? draftTeamPrestige : selectedTeam.prestige}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0));
                              setDraftTeamPrestige(val);
                            }}
                            className="bg-black/50 border rounded p-2 text-zinc-100 font-mono focus:outline-none focus:border-amber-500"
                            style={{ borderColor: "rgba(255,255,255,0.12)" }}
                            id="edit_team_prestige_input"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* AFFILIATION MAP CARD */}
                  <div className="p-5 border rounded bg-black/25 flex flex-col gap-4" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                    <span className="text-[10px] font-black text-violet-400 uppercase flex items-center gap-1.5 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                      🏛 AFFILIATE ORGANIZATION MATRIX LINKS (DRAFT WORKING CANVAS)
                    </span>
                    
                    <div className="flex flex-col gap-3 text-xs">
                      <p className="text-[10px] text-zinc-400 leading-normal">
                        Academy squads dynamically map back to their corporate Parent Pro configurations and synchronize financial balances. Re-assign connections instantly:
                      </p>

                      <div className="flex flex-col gap-1">
                        <label className="text-zinc-550 font-bold uppercase text-[9px]">
                          {selectedTeam.circuit === "pro" ? "Sub-Licensed Junior Academy Team" : "Corporate Parent Pro Team"}
                        </label>
                        
                        <select
                          value={draftAffiliation !== null ? draftAffiliation : (getAffiliatedClubId(selectedTeam) || "")}
                          onChange={(e) => setDraftAffiliation(e.target.value)}
                          className="bg-black/50 border rounded p-2 text-zinc-100 font-mono focus:outline-none focus:border-amber-500 w-full"
                          style={{ borderColor: "rgba(255,255,255,0.12)", backgroundColor: "var(--container)" }}
                          id="edit_affiliation_select"
                        >
                          <option value="" style={{ backgroundColor: "var(--container)" }}>-- SELECT AFFILIATED CLUB --</option>
                          {selectedTeam.circuit === "pro" 
                            ? juniorTeams.map((jt) => (
                                <option key={jt.id} value={jt.id} style={{ backgroundColor: "var(--container)" }}>
                                  {jt.name} (ID: {jt.id})
                                </option>
                              ))
                            : proTeams.map((pt) => (
                                <option key={pt.id} value={pt.id} style={{ backgroundColor: "var(--container)" }}>
                                  {pt.name} (ID: {pt.id})
                                </option>
                              ))
                          }
                        </select>
                      </div>

                      <div className="p-2 border rounded bg-[#13121F]/40 text-[10px] text-zinc-400 leading-relaxed" style={{ borderColor: "rgba(88, 80, 236, 0.15)" }}>
                        🔒 <strong>Covenant Encryption:</strong> High-frequency financial logs are instantly bound between affiliated rosters. Adjusting connections recalculates shared balances instantly.
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 2: FORCE ROSTER TRANSFERS & LINEUP */}
                <div className="p-5 border rounded bg-black/25 flex flex-col gap-4" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                  <span className="text-[10px] font-black text-rose-400 uppercase flex items-center gap-1.5 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                    👥 ROSTER SQUAD STRUCTURE & FORCE TRANSFERS EXPERIMENT
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-mono">
                    {/* Active Roster List */}
                    <div className="flex flex-col gap-2">
                      <h4 className="text-[10px] font-black text-cyan-400 uppercase">ACTIVE ROSTER SQUAD (EXACTLY 3 TARGETS)</h4>
                      <div className="space-y-2">
                        {selectedTeam.roster.map((pId) => {
                          const p = players[pId];
                          if (!p) return null;
                          return (
                            <div key={pId} className="flex justify-between items-center p-2 rounded bg-black/30 border border-zinc-900 hover:border-zinc-700 transition">
                              <div 
                                onClick={() => setActiveEditingPlayerId(pId)}
                                className={`flex flex-col cursor-pointer hover:underline ${pId === currentEditingId ? "text-amber-400 font-bold" : ""}`}
                              >
                                <span>{draftPlayers[pId]?.name !== undefined ? draftPlayers[pId].name : p.name}</span>
                                <span className="text-[9px] text-zinc-500 uppercase"><RoleIcon role={p.activeClass} size={18}/> {p.activeClass} • Power: {(draftPlayers[pId]?.aim !== undefined ? draftPlayers[pId].aim! : p.aim) + (draftPlayers[pId]?.movement !== undefined ? draftPlayers[pId].movement! : p.movement) + (draftPlayers[pId]?.decision_making !== undefined ? draftPlayers[pId].decision_making! : p.decision_making) + (draftPlayers[pId]?.teamwork !== undefined ? draftPlayers[pId].teamwork! : p.teamwork)}</span>
                              </div>
                              
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleToggleRosterBench(selectedTeam.id, isPro, pId, false)}
                                  className="px-2 py-1 bg-zinc-800 text-zinc-300 font-black tracking-widest text-[9px] hover:bg-zinc-700 rounded uppercase cursor-pointer"
                                  title="Demote to bench lineup"
                                >
                                  BENCH
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Benched Roster List */}
                    <div className="flex flex-col gap-2">
                      <h4 className="text-[10px] font-black text-purple-400 uppercase">RESERVE BENCH SQUAD</h4>
                      {selectedTeam.benched.length === 0 ? (
                        <div className="text-zinc-500 text-center py-4 border border-dashed border-zinc-900 rounded text-[10px] italic">
                          Active roster has no reservists. Add players below to bench.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1 scrollbar-thin">
                          {selectedTeam.benched.map((pId) => {
                            const p = players[pId];
                            if (!p) return null;
                            return (
                              <div key={pId} className="flex justify-between items-center p-2 rounded bg-black/30 border border-zinc-900 hover:border-zinc-700 transition">
                                <div 
                                  onClick={() => setActiveEditingPlayerId(pId)}
                                  className={`flex flex-col cursor-pointer hover:underline ${pId === currentEditingId ? "text-amber-400 font-bold" : ""}`}
                                >
                                  <span>{draftPlayers[pId]?.name !== undefined ? draftPlayers[pId].name : p.name}</span>
                                  <span className="text-[9px] text-zinc-550 uppercase"><RoleIcon role={p.activeClass} size={18}/> {p.activeClass} • Power: {(draftPlayers[pId]?.aim !== undefined ? draftPlayers[pId].aim! : p.aim) + (draftPlayers[pId]?.movement !== undefined ? draftPlayers[pId].movement! : p.movement) + (draftPlayers[pId]?.decision_making !== undefined ? draftPlayers[pId].decision_making! : p.decision_making) + (draftPlayers[pId]?.teamwork !== undefined ? draftPlayers[pId].teamwork! : p.teamwork)}</span>
                                </div>
                                
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleToggleRosterBench(selectedTeam.id, isPro, pId, true)}
                                    className="px-2 py-1 bg-cyan-950 text-cyan-400 border border-cyan-800 font-black tracking-widest text-[9px] hover:bg-cyan-900 rounded uppercase cursor-pointer"
                                    title="Promote to active lineup"
                                  >
                                    PROMOTE
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* FORCE IMMINENT TRANSFER CONTROLS */}
                  <div className="p-3.5 border rounded bg-black/45 flex flex-col gap-3 font-mono mt-2" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] text-rose-400 font-extrabold uppercase">🛸 INSTANT DEPLOY TRANSFER BEAM</span>
                      <span className="text-[9px] text-zinc-500 italic">Forcefully pull any athlete in the league directly to this team</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="flex flex-col gap-1">
                        <label className="text-zinc-550 font-bold uppercase text-[9px]">Select League Athlete to Transfer</label>
                        <select
                          onChange={(e) => {
                            const pId = e.target.value;
                            if (pId) {
                              handleTransferPlayerToTeam(pId, selectedTeam.id, isPro);
                              setActiveEditingPlayerId(pId);
                              e.target.value = ""; // reset
                            }
                          }}
                          className="bg-black/50 border rounded p-2 text-zinc-100 font-mono focus:outline-none w-full"
                          style={{ borderColor: "rgba(255,255,255,0.12)", backgroundColor: "var(--container)" }}
                          id="force_transfer_selector"
                        >
                          <option value="">-- SEARCH & RECRUIT ANY PLAYER IN LEAGUE --</option>
                          {Object.values(players)
                            .filter((p) => p.contract.parentTeamId !== selectedTeam.id && !p.isRetired)
                            .sort((a,b) => a.name.localeCompare(b.name))
                            .map((p) => {
                              const currentTeam = proTeams.find(t=>t.id === p.contract.parentTeamId) || juniorTeams.find(t=>t.id === p.contract.parentTeamId);
                              return (
                                <option key={p.id} value={p.id} style={{ backgroundColor: "var(--container)" }}>
                                  {p.name} ({currentTeam ? currentTeam.name : "Free Agent"}) [Rating: {p.aim + p.movement + p.decision_making + p.teamwork}]
                                </option>
                              );
                            })
                          }
                        </select>
                      </div>
                      
                      <div className="text-[10px] text-zinc-500 leading-normal flex items-center bg-black/10 p-2.5 rounded border border-zinc-900">
                        ⚡ <strong>Mechanics note:</strong> Selection instantly teleports the target player out of their old organization, updates their parent contract pointers, re-allocates them to your reserve bench, and auto-promotes backup players on their old team to keep lists legal.
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 3: PLAYER / ATHLETE PROGRESSION & CLASS SKILL EDITOR */}
                {editingPlayer ? (
                  <div className="p-5 border rounded bg-black/25 flex flex-col gap-4" style={{ borderColor: "rgba(255,255,255,0.08)" }} id="athlete_editor_panel">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b pb-2" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                      <span className="text-[10px] font-black text-cyan-400 uppercase flex items-center gap-1.5">
                        👤 ACTIVE TEAM ATHLETE FOCUS: <b className="text-zinc-100 font-black">{(draftPlayers[editingPlayer.id]?.name !== undefined ? draftPlayers[editingPlayer.id].name : editingPlayer.name).toUpperCase()}</b>
                      </span>
                      <span className="text-[9px] text-zinc-500 font-mono">PLAYER ID: {editingPlayer.id}</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* CORE STATS CARD */}
                      <div className="flex flex-col gap-3 text-xs">
                        <h4 className="text-[10px] font-black text-zinc-400 uppercase border-b border-zinc-900 pb-1">BIOMETRICS & CORE ATTRIBUTES (DRAFT WORKING CANVAS)</h4>
                        
                        <div className="grid grid-cols-2 gap-3">
                          {/* Name */}
                          <div className="flex flex-col gap-1 col-span-2">
                            <label className="text-zinc-550 font-bold uppercase text-[9px]">Athlete Legal Name</label>
                            <input 
                              type="text"
                              value={draftPlayers[editingPlayer.id]?.name !== undefined ? draftPlayers[editingPlayer.id].name : editingPlayer.name}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "name", e.target.value)}
                              className="bg-black/50 border rounded p-1.5 text-zinc-100 font-mono focus:outline-none focus:border-cyan-500"
                              style={{ borderColor: "rgba(255,255,255,0.1)" }}
                            />
                          </div>

                          {/* Active Class Select Dropdown (Pick 1 for Match) */}
                          <div className="flex flex-col gap-1 col-span-2">
                            <label className="text-zinc-550 font-bold uppercase text-[9px]">Selected Active Class (1 of {1 + (editingPlayer.specializedClasses?.length || 0)} Playable Roles)</label>
                            <select
                              value={draftPlayers[editingPlayer.id]?.activeClass !== undefined ? draftPlayers[editingPlayer.id].activeClass : editingPlayer.activeClass}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "activeClass", e.target.value)}
                              className="bg-zinc-950 border rounded p-2 text-zinc-100 font-mono focus:outline-none focus:border-cyan-500 cursor-pointer"
                              style={{ borderColor: "rgba(255,255,255,0.1)" }}
                            >
                              {[editingPlayer.activeClass, ...(editingPlayer.specializedClasses || [])].map((cls) => (
                                <option key={cls} value={cls}>
                                  {cls} (Active Match Choice)
                                </option>
                              ))}
                            </select>
                            <span className="text-[9px] text-zinc-500 font-mono mt-0.5">
                              Authorized specializations: {[editingPlayer.activeClass, ...(editingPlayer.specializedClasses || [])].join(", ")}
                            </span>
                          </div>

                          {/* Age */}
                          <div className="flex flex-col gap-1">
                            <label className="text-zinc-550 font-bold uppercase text-[9px]">Age (Years)</label>
                            <input 
                              type="number"
                              min="15"
                              max="45"
                              value={draftPlayers[editingPlayer.id]?.age !== undefined ? draftPlayers[editingPlayer.id].age! : editingPlayer.age}
                              onChange={(e) => {
                                const val = Math.max(15, Math.min(45, parseInt(e.target.value, 10) || 18));
                                updateDraftPlayer(editingPlayer.id, "age", val);
                              }}
                              className="bg-black/50 border rounded p-1.5 text-zinc-100 font-mono focus:outline-none"
                              style={{ borderColor: "rgba(255,255,255,0.1)" }}
                            />
                          </div>

                          {/* Potential */}
                          <div className="flex flex-col gap-1">
                            <label className="text-zinc-550 font-bold uppercase text-[9px]">Athlete Potential (10-99)</label>
                            <input 
                              type="number"
                              min="10"
                              max="99"
                              value={draftPlayers[editingPlayer.id]?.potential !== undefined ? draftPlayers[editingPlayer.id].potential! : editingPlayer.potential}
                              onChange={(e) => {
                                const val = Math.max(10, Math.min(99, parseInt(e.target.value, 10) || 50));
                                updateDraftPlayer(editingPlayer.id, "potential", val);
                              }}
                              className="bg-black/50 border rounded p-1.5 text-zinc-100 font-mono focus:outline-none"
                              style={{ borderColor: "rgba(255,255,255,0.1)" }}
                            />
                          </div>

                          {/* Buyout Value */}
                          <div className="flex flex-col gap-1 col-span-2">
                            <label className="text-zinc-550 font-bold uppercase text-[9px]">Buyout Transfer Valuation ($ USD)</label>
                            <input 
                              type="number"
                              value={draftPlayers[editingPlayer.id]?.contractValue !== undefined ? draftPlayers[editingPlayer.id].contractValue : editingPlayer.contract.value}
                              onChange={(e) => {
                                const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                updateDraftPlayer(editingPlayer.id, "contractValue", val);
                              }}
                              className="bg-black/50 border rounded p-1.5 text-zinc-100 font-mono focus:outline-none"
                              style={{ borderColor: "rgba(255,255,255,0.1)" }}
                            />
                          </div>
                        </div>

                        {/* STAT WORK BENCH SLIDERS */}
                        <h4 className="text-[10px] font-black text-zinc-400 uppercase mt-2 border-b border-zinc-900 pb-1">COMPETENCY ATTRIBUTE AMPLIFIERS</h4>
                        
                        <div className="space-y-2.5">
                          {/* Aim */}
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="text-zinc-400 font-bold uppercase">Combat Rating (Aim: {draftPlayers[editingPlayer.id]?.aim !== undefined ? draftPlayers[editingPlayer.id].aim : editingPlayer.aim})</span>
                              <span className="font-mono text-zinc-500">{renderStatBar(draftPlayers[editingPlayer.id]?.aim !== undefined ? draftPlayers[editingPlayer.id].aim! : editingPlayer.aim)}</span>
                            </div>
                            <input 
                              type="range"
                              min="10"
                              max="100"
                              value={draftPlayers[editingPlayer.id]?.aim !== undefined ? draftPlayers[editingPlayer.id].aim : editingPlayer.aim}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "aim", parseInt(e.target.value, 10))}
                              className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>

                          {/* Movement */}
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="text-zinc-400 font-bold uppercase">Positioning Rating (Movement: {draftPlayers[editingPlayer.id]?.movement !== undefined ? draftPlayers[editingPlayer.id].movement : editingPlayer.movement})</span>
                              <span className="font-mono text-zinc-500">{renderStatBar(draftPlayers[editingPlayer.id]?.movement !== undefined ? draftPlayers[editingPlayer.id].movement! : editingPlayer.movement)}</span>
                            </div>
                            <input 
                              type="range"
                              min="10"
                              max="100"
                              value={draftPlayers[editingPlayer.id]?.movement !== undefined ? draftPlayers[editingPlayer.id].movement : editingPlayer.movement}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "movement", parseInt(e.target.value, 10))}
                              className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>

                          {/* Decision Making */}
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="text-zinc-400 font-bold uppercase">Mind Tactics Rating (Decision Making: {draftPlayers[editingPlayer.id]?.decision_making !== undefined ? draftPlayers[editingPlayer.id].decision_making : editingPlayer.decision_making})</span>
                              <span className="font-mono text-zinc-500">{renderStatBar(draftPlayers[editingPlayer.id]?.decision_making !== undefined ? draftPlayers[editingPlayer.id].decision_making! : editingPlayer.decision_making)}</span>
                            </div>
                            <input 
                              type="range"
                              min="10"
                              max="100"
                              value={draftPlayers[editingPlayer.id]?.decision_making !== undefined ? draftPlayers[editingPlayer.id].decision_making : editingPlayer.decision_making}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "decision_making", parseInt(e.target.value, 10))}
                              className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>

                          {/* Teamwork */}
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="text-zinc-400 font-bold uppercase">Synergy Core Rating (Teamwork: {draftPlayers[editingPlayer.id]?.teamwork !== undefined ? draftPlayers[editingPlayer.id].teamwork : editingPlayer.teamwork})</span>
                              <span className="font-mono text-zinc-500">{renderStatBar(draftPlayers[editingPlayer.id]?.teamwork !== undefined ? draftPlayers[editingPlayer.id].teamwork! : editingPlayer.teamwork)}</span>
                            </div>
                            <input 
                              type="range"
                              min="10"
                              max="100"
                              value={draftPlayers[editingPlayer.id]?.teamwork !== undefined ? draftPlayers[editingPlayer.id].teamwork : editingPlayer.teamwork}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "teamwork", parseInt(e.target.value, 10))}
                              className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                            />
                          </div>

                          {/* Aggression */}
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="text-zinc-400 font-bold uppercase">Aggro Engagement Ratio (Aggression: {draftPlayers[editingPlayer.id]?.aggression !== undefined ? draftPlayers[editingPlayer.id].aggression : editingPlayer.aggression})</span>
                              <span className="font-mono text-[var(--accent)] font-bold">{((draftPlayers[editingPlayer.id]?.aggression !== undefined ? draftPlayers[editingPlayer.id].aggression! : editingPlayer.aggression) * 100).toFixed(0)}%</span>
                            </div>
                            <input 
                              type="range"
                              min="0.10"
                              max="0.90"
                              step="0.01"
                              value={draftPlayers[editingPlayer.id]?.aggression !== undefined ? draftPlayers[editingPlayer.id].aggression : editingPlayer.aggression}
                              onChange={(e) => updateDraftPlayer(editingPlayer.id, "aggression", parseFloat(e.target.value))}
                              className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                            />
                          </div>
                        </div>
                      </div>

                      {/* SPECS ON CLASS TRAINING CARD */}
                      <div className="flex flex-col gap-3 text-xs">
                        <h4 className="text-[10px] font-black text-amber-500 uppercase border-b border-zinc-900 pb-1">
                          🎛️ SPECIALIZED CLASS SKILL METRICS
                        </h4>
                        
                        <p className="text-[10px] text-zinc-500 leading-relaxed">
                          Adjust the athlete's raw competence ratio (overall 0 to 100 point scale) on each class type. The rating directly scales their combat biometrics when playing this specific class in deployment rounds:
                        </p>

                        <div className="space-y-4 pt-1">
                          {Object.values(ClassType).map((role) => {
                            const skills = editingPlayer.classSkills || {};
                            const currentSkill = draftPlayers[editingPlayer.id]?.classSkills?.[role] !== undefined 
                              ? draftPlayers[editingPlayer.id].classSkills[role]! 
                              : (skills[role] !== undefined ? skills[role]! : (editingPlayer.activeClass === role ? 80 : 50));
                            
                            // Visual Rank badge
                            let rankLetter = "D";
                            let rankColor = "text-zinc-500 border-zinc-800 bg-zinc-950/20";
                            if (currentSkill >= 90) { rankLetter = "S"; rankColor = "text-amber-400 border-amber-500/20 bg-amber-500/5"; }
                            else if (currentSkill >= 80) { rankLetter = "A"; rankColor = "text-cyan-400 border-cyan-500/20 bg-cyan-500/5"; }
                            else if (currentSkill >= 70) { rankLetter = "B"; rankColor = "text-emerald-400 border-amber-500/20 bg-emerald-500/5"; }
                            else if (currentSkill >= 60) { rankLetter = "C"; rankColor = "text-violet-400 border-violet-500/20 bg-violet-500/5"; }

                            const isActiveClassOfPlayer = editingPlayer.activeClass === role;

                            return (
                              <div key={role} className={`flex flex-col gap-1 p-2 rounded border transition ${isActiveClassOfPlayer ? "bg-cyan-500/5 border-cyan-500/25" : "bg-black/15 border-zinc-950"}`}>
                                <div className="flex justify-between items-center text-[10px]">
                                  <span className="font-bold flex items-center gap-1.5">
                                    <span className={`w-1.5 h-1.5 rounded-full ${isActiveClassOfPlayer ? "bg-cyan-400 animate-ping" : "bg-zinc-600"}`} />
                                    <span className={isActiveClassOfPlayer ? "text-cyan-400 font-black uppercase" : "text-zinc-400"}>
                                      {role.toUpperCase()} {isActiveClassOfPlayer ? "[ACTIVE CLASS]" : ""}
                                    </span>
                                  </span>
                                  
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-zinc-350 bg-black/40 px-1 py-0.2 rounded border border-zinc-900 font-semibold">{currentSkill} pts</span>
                                    <span className={`px-1.5 py-0.2 rounded border font-black text-[9px] ${rankColor}`}>TIER {rankLetter}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3">
                                  <input 
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={currentSkill}
                                    onChange={(e) => updateDraftPlayerClassSkill(editingPlayer.id, role, parseInt(e.target.value, 10))}
                                    className="flex-1 accent-amber-500 cursor-pointer h-1.5 bg-zinc-900 rounded-lg appearance-none"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-8 border border-dashed border-zinc-800 rounded-lg text-zinc-550 italic text-xs">
                    Select an active or reserve athlete from the squads above to edit competency fields.
                  </div>
                )}

                {/* ACTION TRIGGER BUTTONS & PERSIST CONTROL BAR */}
                <div className="p-4 rounded border bg-black/35 flex flex-wrap gap-4 items-center justify-between mt-4" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
                  <div className="text-xs text-zinc-405 max-w-md leading-normal">
                    💡 <strong>Uncommitted Draft state active:</strong> Adjust attributes as desired above. Your edits are locally saved as draft and must be manually committed to the secure game state using the action button.
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleResetDraft}
                      className="px-4 py-2 text-xs font-black uppercase rounded border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 cursor-pointer transition"
                    >
                      Reset Draft Changes
                    </button>
                    <button
                      onClick={() => {
                        const count = getPendingChangesSummary().length;
                        if (count === 0) {
                          setEditorFeedback({ type: "warning", message: "Draft check completed: No modifications detected in workspace." });
                          return;
                        }
                        setShowConfirmDialog(true);
                      }}
                      className="px-5 py-2 text-xs font-black uppercase rounded bg-amber-500 hover:bg-amber-600 text-zinc-950 cursor-pointer shadow-lg shadow-amber-500/10 transition-all font-black border border-amber-605"
                    >
                      Apply & Commit Changes ({getPendingChangesSummary().length})
                    </button>
                  </div>
                </div>

                {/* STRICT CONFIRMATION DIALOG MODAL LAYOUT */}
                {showConfirmDialog && (() => {
                  const items = getPendingChangesSummary();
                  return (
                    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in animate-duration-150" id="editor_confirm_modal">
                      <div className="bg-[#14121F] border border-amber-500/40 rounded-lg max-w-xl w-full p-6 flex flex-col gap-4 shadow-2xl shadow-amber-500/5">
                        <div className="flex items-center gap-2 border-b border-zinc-805 pb-3 bg-transparent">
                          <CheckCircle className="w-5 h-5 text-amber-500" />
                          <h3 className="text-sm font-black text-amber-500 uppercase tracking-wider">
                            SECURE IN-GAME COMMIT AUTHORIZATION LIST
                          </h3>
                        </div>

                        <p className="text-xs text-zinc-300 leading-normal">
                          Please review the summary of edits before committing to live persistent storage. This operation modifies parameters in real-time.
                        </p>

                        <div className="max-h-64 overflow-y-auto border border-zinc-900 bg-black/25 rounded p-3 text-[11px] font-mono text-zinc-300 leading-relaxed space-y-2">
                          {items.length > 0 ? (
                            items.map((line, idx) => (
                              <div key={idx} className="flex gap-2 items-start text-zinc-300 border-b border-zinc-900/40 pb-1.5 last:border-0 last:pb-0">
                                <span className="text-amber-500 font-extrabold shrink-0">▸</span>
                                <span className="break-all">{line}</span>
                              </div>
                            ))
                          ) : (
                            <span className="text-zinc-505 italic">[No changes detected to apply]</span>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-3 mt-2 border-t border-zinc-805 pt-4">
                          <button
                            onClick={() => setShowConfirmDialog(false)}
                            className="px-4 py-2 text-xs font-bold text-zinc-400 hover:text-zinc-100 uppercase cursor-pointer transition select-none"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleCommitChanges}
                            disabled={items.length === 0}
                            className="px-5 py-2 text-xs font-black bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-zinc-900 rounded uppercase cursor-pointer shadow-md transition font-black border border-amber-600 select-none"
                          >
                            CONFIRM & APPLY CHANGES
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              </div>
            );
          })()}

        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 font-mono" id="standings_panel_root">
      
      {/* Search & Tabs Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Circuit Selection */}
          <div className="flex border rounded overflow-hidden" style={{ borderColor: "var(--text)" }}>
            <button
              onClick={() => { setCircuitTab("pro"); setSelectedTeamId(null); }}
              className={`px-4 py-1.5 text-xs font-extrabold cursor-pointer transition`}
              style={{
                backgroundColor: circuitTab === "pro" ? "var(--text)" : "transparent",
                color: circuitTab === "pro" ? "var(--container)" : "var(--text)"
              }}
              id="tab_pro_btn"
            >
              PRO CHAMPIONSHIP (100 SQUADS)
            </button>
            <button
              onClick={() => { setCircuitTab("junior"); setSelectedTeamId(null); }}
              className={`px-4 py-1.5 text-xs font-extrabold cursor-pointer transition`}
              style={{
                backgroundColor: circuitTab === "junior" ? "var(--text)" : "transparent",
                color: circuitTab === "junior" ? "var(--container)" : "var(--text)"
              }}
              id="tab_junior_btn"
            >
              JUNIOR ACADEMY (60 SQUADS)
            </button>
          </div>

          {/* Sub View Toggle: Standings vs Synergy */}
          <div className="flex border border-dashed rounded overflow-hidden p-0.5" style={{ borderColor: "rgba(255,255,255,0.2)" }}>
            <button
              onClick={() => { setViewMode("standard"); setSelectedTeamId(null); }}
              className={`px-3 py-1 text-[10px] font-black uppercase cursor-pointer rounded transition`}
              style={{
                backgroundColor: viewMode === "standard" ? "var(--text)" : "transparent",
                color: viewMode === "standard" ? "var(--container)" : "var(--text)"
              }}
              id="tab_view_standard_btn"
            >
              📊 MAIN STANDINGS
            </button>
            <button
              onClick={() => { setViewMode("synergy"); setSelectedTeamId(null); }}
              className={`px-3 py-1 text-[10px] font-black uppercase cursor-pointer rounded transition`}
              style={{
                backgroundColor: viewMode === "synergy" ? "var(--text)" : "transparent",
                color: viewMode === "synergy" ? "var(--container)" : "var(--text)"
              }}
              id="tab_view_synergy_btn"
            >
              🤝 TEAM SYNERGY
            </button>
          </div>
        </div>

        <input
          type="text"
          placeholder="SEARCH FRANCHISES..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="p-2 border text-xs outline-none w-full md:w-64 tracking-wider uppercase rounded font-bold"
          style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}
          id="team_search_input"
        />
      </div>

      {/* Narrative Rivalries Marquee / Banner */}
      {rivalries.length > 0 && (
        <div 
          className="border p-4 rounded-lg bg-red-950/15 border-red-500/30 flex flex-col gap-2.5 animate-fade-in"
          id="season_rivalries_banner"
        >
          <div className="text-[10px] uppercase font-black tracking-widest text-red-400 flex items-center gap-1.5 font-mono">
            <Swords className="w-4 h-4 text-red-500 animate-pulse shrink-0" />
            CRITICAL SEASONAL RIVALRIES DETECTED (MAX REGISTERED DEPLOYMENTS: {maxCount})
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            {rivalries.slice(0, 5).map((r, rIdx) => {
              const teamA = proTeams.find(t => t.id === r.teamAId) || juniorTeams.find(t => t.id === r.teamAId);
              const teamB = proTeams.find(t => t.id === r.teamBId) || juniorTeams.find(t => t.id === r.teamBId);
              if (!teamA || !teamB) return null;
              return (
                <div 
                  key={rIdx} 
                  className="px-3 py-1.5 rounded border bg-black/35 border-red-900/30 flex items-center gap-2 font-mono text-[11px]"
                >
                  <span 
                    className="font-extrabold text-white cursor-pointer hover:text-[var(--accent)] hover:underline" 
                    onClick={() => setSelectedFranchiseId(teamA.id)}
                    title="Click to view full franchise dossier"
                  >
                    {teamA.name}
                  </span>
                  <span className="text-red-500 font-black">✖</span>
                  <span 
                    className="font-extrabold text-white cursor-pointer hover:text-[var(--accent)] hover:underline" 
                    onClick={() => setSelectedFranchiseId(teamB.id)}
                    title="Click to view full franchise dossier"
                  >
                    {teamB.name}
                  </span>
                  <span className="ml-1 px-1.5 py-0.2 text-[9px] bg-red-500/20 text-red-400 font-extrabold rounded">
                    {r.count} matches
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="[// SYS.LOGISTICS //]===========================" style={{ opacity: 0.35 }}>
        [// DIGITAL CLASSIFIED RECORD SYSTEM //]==================================================
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Leaderboard Table */}
        <div className="lg:col-span-12 overflow-x-auto border rounded-lg" style={{ borderColor: "var(--text)" }}>
          <table className="w-full text-left border-collapse text-xs select-none">
            <thead>
              {viewMode === "standard" ? (
                <tr className="border-b font-bold uppercase tracking-widest text-[10px]" style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}>
                  <th className="p-3 text-center w-12">RANK</th>
                  <th className="p-3">FRANCHISE DETAILS</th>
                  <th 
                    onClick={() => handleSort("prestige")} 
                    className="p-3 text-center cursor-pointer select-none border-x border-zinc-800/10 hover:text-[var(--accent)] transition-colors"
                  >
                    PRESTIGE {renderSortIndicator("prestige")}
                  </th>
                  <th 
                    onClick={() => handleSort("esr")} 
                    className="p-3 text-center cursor-pointer select-none border-x border-zinc-800/10 hover:text-[var(--accent)] transition-colors"
                  >
                    ESR (SURVIVAL RATE) {renderSortIndicator("esr")}
                  </th>
                  <th className="p-3 text-right">LIQUID FUNDS</th>
                  <th className="p-3 text-center">SPONSORS</th>
                  <th 
                    onClick={() => handleSort("points")} 
                    className="p-3 text-right cursor-pointer select-none border-x border-zinc-800/10 hover:text-[var(--accent)] transition-colors"
                  >
                    SEASONAL POINTS {renderSortIndicator("points")}
                  </th>
                  <th className="p-3 text-center w-24">ACTIONS</th>
                </tr>
              ) : (
                <tr className="border-b font-bold uppercase tracking-widest text-[10px]" style={{ backgroundColor: "var(--container)", color: "var(--text)", borderColor: "var(--text)" }}>
                  <th className="p-4 text-center w-12 text-amber-500 font-black">RANK</th>
                  <th className="p-4">FRANCHISE DETAILS</th>
                  <th className="p-4">ACTIVE SQUAD ROSTER</th>
                  <th className="p-4 text-center border-l border-zinc-800/5 bg-black/10">INDIVIDUAL TEAMWORK</th>
                  <th className="p-4 text-right border-x border-zinc-800/5 bg-amber-500/5 text-amber-400">🤝 SYNERGY SCORE</th>
                  <th className="p-4 text-center bg-zinc-900/40">SYNERGY RATING</th>
                  <th className="p-4 text-center w-24">ACTIONS</th>
                </tr>
              )}
            </thead>
            <tbody>
              {filteredTeams.map((team, index) => {
                const isOpen = selectedTeamId === team.id;
                
                // Class composition labels
                const classLabel = team.roster.map(pid => {
                  const p = players[pid];
                  return p ? getClassAbbrev(p.activeClass) : "";
                }).join(" / ");

                const { appearances, successfulExtractions, rate } = getTeamStats(team.id);
                const heatmapVal = getTeamHeatmapVal(team);
                const heatmapColorInfo = getHeatmapColor(heatmapVal);
                const synergyScore = getTeamSynergyScore(team);
                const synergyTier = getTeamSynergyTier(synergyScore);

                const peerRivalInfo = teamTopMatchup[team.id];
                const isPeakRivalTeam = peerRivalInfo && rivalries?.some(r => 
                  (r.teamAId === team.id && r.teamBId === peerRivalInfo.opponentId) || 
                  (r.teamAId === peerRivalInfo.opponentId && r.teamBId === team.id)
                );

                return (
                  <Fragment key={team.id}>
                    <tr 
                      key={team.id}
                      className={`border-b transition-colors hover:bg-black/5 ${
                        isPeakRivalTeam ? "bg-red-955/5 hover:bg-red-955/10 border-l border-red-505/30" : ""
                      }`}
                      style={{ 
                        borderColor: isPeakRivalTeam ? "rgba(239, 68, 68, 0.25)" : "var(--text)", 
                        backgroundColor: isOpen ? "var(--container)" : undefined,
                        color: "var(--text)"
                      }}
                      id={`team_row_${team.id}`}
                    >
                      {viewMode === "standard" ? (
                        <>
                          <td className="p-4 text-center font-bold opacity-60">
                            #{index + 1}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <TeamLogo 
                                logoUrl={team.logoUrl} 
                                teamName={team.name} 
                                abbreviation={team.abbreviation} 
                                size="sm" 
                              />
                              <div>
                                <div 
                                  onClick={() => setSelectedFranchiseId(team.id)}
                                  className="font-bold text-sm tracking-tight cursor-pointer hover:text-[var(--accent)] hover:underline flex items-center gap-2"
                                  id={`franchise_link_${team.id}`}
                                  title="Click to view full franchise profile page"
                                >
                                  <span>{team.name}</span>
                                  {team.abbreviation && <span className="text-[10px] text-zinc-500 font-mono">({team.abbreviation})</span>}
                                  {team.country && <span className="text-[10px] text-zinc-500" title={`Representing ${team.country}`}>📍 {team.country}</span>}
                                </div>
                                <div className="text-[10px] mt-1 opacity-75 flex flex-wrap items-center gap-2">
                                  <span>Roster: <span className="font-semibold">{classLabel}</span></span>
                                  <span 
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-mono tracking-wider uppercase font-black rounded ${heatmapColorInfo.text} ${heatmapColorInfo.bg} ${heatmapColorInfo.border}`}
                                    title={`Aim + Movement Avg: ${heatmapVal.toFixed(1)}%`}
                                    id={`heatmap_indicator_${team.id}`}
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
                                    POTENTIAL: {heatmapVal.toFixed(0)}%
                                  </span>
                                  {teamTopMatchup[team.id] && (() => {
                                    const oppId = teamTopMatchup[team.id].opponentId;
                                    const count = teamTopMatchup[team.id].count;
                                    const oppTeam = proTeams.find(t => t.id === oppId) || juniorTeams.find(t => t.id === oppId);
                                    if (!oppTeam) return null;
                                    const isPeakRival = rivalries?.some(r => (r.teamAId === team.id && r.teamBId === oppId) || (r.teamAId === oppId && r.teamBId === team.id));
                                    return (
                                      <span 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedFranchiseId(oppId);
                                        }}
                                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-mono tracking-wider uppercase font-black rounded cursor-pointer hover:opacity-90 ${
                                          isPeakRival 
                                            ? "text-rose-400 bg-rose-500/10 border-rose-500/30" 
                                            : "text-amber-450 bg-amber-500/10 border-amber-500/30"
                                        }`}
                                        title={`Chief Rival: ${oppTeam.name} (has played ${count} matches matching each other this season)`}
                                        id={`rival_indicator_${team.id}`}
                                      >
                                        <Swords className="w-2.5 h-2.5 text-rose-500 shrink-0" />
                                        {isPeakRival ? "🔥 RIVAL" : "OPPONENT"}: {oppTeam.name} ({count}x)
                                      </span>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-center">
                            <div className="text-[10px]">{Number(team.prestige.toFixed(1))}</div>
                            <div className="text-[8px] font-mono opacity-60 font-semibold">{renderStatBar(team.prestige, 300)}</div>
                          </td>
                          <td className="p-4 text-center">
                            <div className="text-[10px] font-bold text-teal-400 font-mono">{rate.toFixed(1)}%</div>
                            <div className="text-[8px] font-mono opacity-65 text-zinc-400">({successfulExtractions}/{appearances})</div>
                          </td>
                          <td className="p-4 text-right font-bold font-mono">
                            ${team.finances.balance.toLocaleString()}
                          </td>
                          <td className="p-4 text-center">
                            {team.finances.sponsors.length > 0 ? (
                              <span className="px-1.5 py-0.5 border text-[10px] uppercase font-bold rounded" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)" }}>
                                {team.finances.sponsors[0].name.split(" ")[0]}
                              </span>
                            ) : (
                              <span className="opacity-50 italic">[NONE]</span>
                            )}
                          </td>
                          <td className="p-4 text-right font-black font-mono text-sm" style={{ color: "var(--text)" }}>
                            {team.seasonalPoints} pts
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="p-4 text-center font-bold text-amber-500 font-mono text-sm">
                            #{index + 1}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <TeamLogo 
                                logoUrl={team.logoUrl} 
                                teamName={team.name} 
                                abbreviation={team.abbreviation} 
                                size="sm" 
                              />
                              <div>
                                <div 
                                  onClick={() => setSelectedFranchiseId(team.id)}
                                  className="font-bold text-sm tracking-tight cursor-pointer hover:text-[var(--accent)] hover:underline flex items-center gap-2"
                                  id={`franchise_link_synergy_${team.id}`}
                                  title="Click to view full franchise profile page"
                                >
                                  <span>{team.name}</span>
                                  {team.abbreviation && <span className="text-[10px] text-zinc-400 font-mono">({team.abbreviation})</span>}
                                  {team.country && <span className="text-[10px] text-zinc-500" title={`Representing ${team.country}`}>📍 {team.country}</span>}
                                </div>
                                <div className="text-[10px] mt-1 text-zinc-500 flex flex-wrap items-center gap-2">
                                  <span>Division: <span className="font-semibold uppercase text-zinc-400">{team.circuit}</span></span>
                                  {teamTopMatchup[team.id] && (() => {
                                const oppId = teamTopMatchup[team.id].opponentId;
                                const count = teamTopMatchup[team.id].count;
                                const oppTeam = proTeams.find(t => t.id === oppId) || juniorTeams.find(t => t.id === oppId);
                                if (!oppTeam) return null;
                                const isPeakRival = rivalries?.some(r => (r.teamAId === team.id && r.teamBId === oppId) || (r.teamAId === oppId && r.teamBId === team.id));
                                return (
                                  <span 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedFranchiseId(oppId);
                                    }}
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[9px] font-mono tracking-wider uppercase font-black rounded cursor-pointer hover:opacity-90 ${
                                      isPeakRival 
                                        ? "text-rose-400 bg-rose-500/10 border-rose-500/30" 
                                        : "text-amber-450 bg-amber-500/10 border-amber-500/30"
                                    }`}
                                    title={`Chief Rival: ${oppTeam.name} (has played ${count} matches matching each other this season)`}
                                    id={`rival_indicator_syn_${team.id}`}
                                  >
                                    <Swords className="w-2.5 h-2.5 text-rose-500 shrink-0" />
                                    {isPeakRival ? "🔥 RIVAL" : "OPPONENT"}: {oppTeam.name} ({count}x)
                                  </span>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      </td>
                          <td className="p-4">
                            <div className="flex flex-col gap-1 text-[11px]">
                              {team.roster.map(pId => {
                                const p = players[pId];
                                return p ? (
                                  <div key={pId} className="flex justify-between items-center text-zinc-300 gap-1">
                                    <span className="font-semibold">
                                      <ClickablePlayerName playerId={pId} playerName={p.name} />
                                    </span>
                                    <div className="flex items-center gap-1.5 font-mono">
                                      {p.preferredTactic && (
                                        <span className={`px-1 py-0.2 text-[8px] font-extrabold uppercase rounded ${
                                          p.preferredTactic === "Aggressive" ? "bg-rose-500/15 text-rose-400 border border-rose-500/10" :
                                          p.preferredTactic === "Defensive" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/10" :
                                          p.preferredTactic === "Tactical" ? "bg-violet-500/15 text-violet-400 border border-violet-500/10" :
                                          "bg-zinc-800 text-zinc-400 border border-zinc-750"
                                        }`} title={`Preferred Tactic: ${p.preferredTactic}`}>
                                          {p.preferredTactic.substring(0, 3)}
                                        </span>
                                      )}
                                      <span className="px-1 py-0.5 text-[8px] font-extrabold uppercase rounded bg-zinc-800 text-zinc-400">
                                        <RoleIcon role={p.activeClass} size={18}/> {getClassAbbrev(p.activeClass)}
                                      </span>
                                    </div>
                                  </div>
                                ) : null;
                              })}
                            </div>
                          </td>
                          <td className="p-4 text-center border-l border-zinc-800/10 bg-black/5">
                            <div className="flex flex-col gap-1 text-[10px] font-mono text-zinc-400">
                              {team.roster.map(pId => {
                                const p = players[pId];
                                return p ? (
                                  <div key={pId} className="flex justify-center items-center gap-1.5">
                                    <span className="opacity-50 min-w-[50px] text-left">
                                      <ClickablePlayerName playerId={pId} playerName={p.name.split(" ")[0]} /> :
                                    </span>
                                    <span className="font-extrabold text-zinc-200">{p.teamwork}</span>
                                    <span className="text-[8px] text-zinc-600 hidden sm:inline">({p.preferredTactic ? p.preferredTactic.substring(0, 3) : "BAL"})</span>
                                  </div>
                                ) : null;
                              })}
                            </div>
                          </td>
                          <td className="p-4 text-right border-x border-zinc-800/10 bg-amber-500/5 font-black text-sm text-amber-400 font-mono">
                            {(() => {
                              const tacticsCount: string[] = [];
                              team.roster.forEach(pId => {
                                const p = players[pId];
                                if (p && p.preferredTactic) {
                                  tacticsCount.push(p.preferredTactic);
                                }
                              });
                              const counts: { [t: string]: number } = {};
                              tacticsCount.forEach(t => { counts[t] = (counts[t] || 0) + 1; });
                              const maxCount = tacticsCount.length > 0 ? Math.max(...Object.values(counts)) : 0;
                              const matchTactic = Object.keys(counts).find(k => counts[k] === maxCount);

                              return (
                                <>
                                  <div>{synergyScore} <span className="text-[10px] text-zinc-400 font-normal">/ 300</span></div>
                                  {maxCount === 3 && (
                                    <div className="text-[7px] text-amber-400 font-extrabold uppercase mt-1 tracking-wider leading-none">💥 +45 PERFECT ({matchTactic})</div>
                                  )}
                                  {maxCount === 2 && (
                                    <div className="text-[7px] text-emerald-400 font-extrabold uppercase mt-1 tracking-wider leading-none">🤝 +15 COHESION ({matchTactic})</div>
                                  )}
                                  {maxCount < 2 && (
                                    <div className="text-[7px] text-zinc-500 font-normal uppercase mt-1 tracking-wider leading-none">⚖️ NO PLAYBOOK BONUS</div>
                                  )}
                                </>
                              );
                            })()}
                          </td>
                          <td className="p-4 text-center bg-zinc-950/20">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[9px] font-black tracking-wider uppercase rounded ${synergyTier.color}`}>
                              {synergyTier.label}
                            </span>
                          </td>
                        </>
                      )}
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleToggleTeam(team.id)}
                          className="px-2.5 py-1.5 border hover:bg-black/5 text-[10px] font-bold uppercase cursor-pointer rounded flex items-center justify-center gap-1 w-full"
                          style={{ borderColor: "var(--text)" }}
                          id={`expand_btn_${team.id}`}
                        >
                          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          {isOpen ? "CLOSE" : "DETAILS"}
                        </button>
                      </td>
                    </tr>

                    {/* Detailed Drawer */}
                    {isOpen && (
                      <tr id={`team_drawer_${team.id}`} className="transition-all" style={{ backgroundColor: "var(--container)" }}>
                        <td colSpan={viewMode === "standard" ? 8 : 7} className="p-6 border-b" style={{ borderColor: "var(--text)" }}>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            
                            {/* Roster & Class unique verification */}
                            <div className="flex flex-col gap-4 border-r pr-4" style={{ borderColor: "var(--text)" }}>
                              <div className="text-xs uppercase tracking-wider font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                                <Award className="w-4 h-4 text-[var(--accent)]" /> Active 3-Player Squad
                              </div>

                              <div className="flex flex-col gap-3">
                                {team.roster.map(pId => {
                                  const player = players[pId];
                                  if (!player) return null;
                                  return (
                                    <div key={pId} className="p-2.5 border rounded flex justify-between items-center" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)" }} id={`expanded_player_${pId}`}>
                                      <div>
                                        <div className="text-xs font-bold flex items-center gap-1" style={{ color: "var(--text)" }}>
                                          <ClickablePlayerName playerId={player.id} playerName={player.name} />
                                          {player.isLegendaryCarrier && (
                                            <span className="px-1 text-[8px] bg-red-600 text-white font-mono uppercase font-black tracking-widest rounded animate-pulse">
                                              LEGENDARY HOLDER
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[10px] mt-0.5 opacity-75">
                                          Active Role: <span className="font-semibold"><RoleIcon role={player.activeClass} size={18}/> {player.activeClass}</span>
                                        </div>
                                      </div>

                                      <div className="text-right text-[10px] font-mono opacity-80">
                                        <div>Age: <strong>{player.age}</strong></div>
                                        <div>Aim: <strong>{player.aim}</strong></div>
                                      </div>
                                    </div>
                                  );
                                })}

                                {/* Operational Deployment Survival Stats Card */}
                                <div 
                                  className="p-3 border rounded text-[10px] flex flex-col gap-2 transition hover:bg-black/10 mt-2" 
                                  style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)", color: "var(--text)" }}
                                  id={`operational_stats_card_${team.id}`}
                                >
                                  <div className="font-bold uppercase tracking-widest text-[#13c2c2] border-b pb-1 border-dashed" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                                    Survival Operational Telemetry
                                  </div>
                                  <div className="flex justify-between items-center text-xs mt-1">
                                    <span>Squad Deployments:</span>
                                    <strong className="font-mono">{appearances} Deployments</strong>
                                  </div>
                                  <div className="flex justify-between items-center text-xs">
                                    <span>Successful Extractions:</span>
                                    <strong className="font-mono text-emerald-400 font-bold">{successfulExtractions} Exfils</strong>
                                  </div>
                                  <div className="flex justify-between items-center text-xs border-t border-dashed pt-1.5" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
                                    <span>Extraction Success Rate (ESR):</span>
                                    <strong className="font-mono text-[var(--accent)] font-extrabold text-xs">{rate.toFixed(1)}%</strong>
                                  </div>
                                </div>

                                <button
                                  onClick={() => setSelectedFranchiseId(team.id)}
                                  className="px-3 py-2 w-full mt-3 bg-[var(--text)] text-[var(--container)] hover:opacity-90 font-black text-xs uppercase rounded cursor-pointer text-center flex items-center justify-center gap-1.5 transition"
                                  id={`view_franchise_page_btn_${team.id}`}
                                >
                                  <Briefcase className="w-4 h-4 text-[var(--container)]" /> OPEN FULL FRANCHISE PROFILE &rarr;
                                </button>

                              </div>
                            </div>

                            {/* Finances & Sponsors Contracts */}
                            <div className="flex flex-col gap-4 border-r pr-4" style={{ borderColor: "var(--text)" }}>
                              <div className="text-xs uppercase tracking-wider font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                                <DollarSign className="w-4 h-4 text-[var(--accent)]" /> Financial Accounts
                              </div>

                              <div className="p-3.5 border rounded flex flex-col gap-2" style={{ backgroundColor: "var(--bg)", borderColor: "var(--text)" }}>
                                <div className="flex justify-between items-center text-xs">
                                  <span>Cash Liquidity:</span>
                                  <strong>${team.finances.balance.toLocaleString()}</strong>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                  <span>Brand Prestige Level:</span>
                                  <strong className="font-bold">{Number(team.prestige.toFixed(1))} PRS</strong>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                  <span>Kit Manufacturer:</span>
                                  <strong className="truncate max-w-[125px]">
                                    {team.finances.kitDeal ? team.finances.kitDeal.brandName : "NONE"}
                                  </strong>
                                </div>
                              </div>

                              <div className="flex flex-col gap-2 mt-1">
                                <span className="text-[10px] text-slate-400 uppercase font-bold">Active Sponsors slots (Max 3):</span>
                                {team.finances.sponsors.length === 0 ? (
                                  <span className="text-xs italic text-slate-500">[ROSTER ACCUMULATES NO ACTIVE SPONSOR]</span>
                                ) : (
                                  team.finances.sponsors.map((spon) => {
                                    const weeksActive = spon.weeksActive || 0;
                                    const weeksMet = spon.weeksConditionMet || 0;
                                    const successPercentage = weeksActive > 0 ? Math.round((weeksMet / weeksActive) * 100) : 100;

                                    return (
                                      <div key={spon.id} className="p-2.5 bg-slate-950 rounded border border-zinc-800 flex flex-col gap-1 text-[10px]">
                                        <div className="flex justify-between items-center">
                                          <span className="text-zinc-300 font-extrabold truncate max-w-[130px]">{spon.name}</span>
                                          <span className="text-emerald-400 font-black font-mono">+${spon.payoutPerSplit.toLocaleString()}/sp</span>
                                        </div>
                                        <div className="text-[9px] text-zinc-500 flex justify-between border-t border-zinc-900/50 pt-1">
                                          <span className="truncate max-w-[140px] italic">{spon.bonusCondition}</span>
                                          <span className="font-mono text-zinc-400">{successPercentage}% met</span>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>

                            {/* Inventory Vault stored components */}
                            <div className="flex flex-col gap-4">
                              <div className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                                <Archive className="w-4 h-4 text-[var(--accent)]" /> Storage Inventory Vault
                              </div>

                              <div className="h-[210px] overflow-y-auto flex flex-col gap-2 pr-1.5 scrollbar-thin">
                                {team.inventoryVault.length === 0 ? (
                                  <span className="text-xs italic text-slate-500 p-2">[VAULT CURRENTLY EMPTY]</span>
                                ) : (
                                  team.inventoryVault.map((item) => (
                                    <div 
                                      key={item.id} 
                                      className="p-2 bg-slate-900 border border-zinc-800 rounded flex justify-between items-center text-[10px] transition hover:bg-slate-800"
                                      id={`vault_item_${item.id}`}
                                    >
                                      <div>
                                        <div className="font-bold text-white flex items-center gap-1.5 select-none">
                                          {item.name}
                                          {item.isLegendary && (
                                            <span className="px-1 text-[8px] bg-amber-500 text-slate-950 font-black uppercase rounded">
                                              LEGENDARY
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[9px] text-slate-400 mt-0.5 uppercase">
                                          Category: <span className="font-semibold text-zinc-300">{item.category}</span> | Tier: <span className="font-bold text-[var(--accent)]">{item.tier}</span>
                                        </div>
                                      </div>

                                      <div className="text-right">
                                        <span className="px-1.5 py-0.5 bg-slate-950 border border-slate-700 text-slate-300 font-bold">
                                          +{item.modifier} MOD
                                        </span>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>

                          </div>

                          {/* Team Matches Ledger full width bottom section */}
                          <div className="mt-8 border-t pt-5 w-full" id={`team_ledger_container_${team.id}`}>
                            <div className="text-xs uppercase tracking-wider font-extrabold flex items-center gap-1.5 mb-4" style={{ color: "var(--text)" }}>
                              <Activity className="w-4 h-4 text-[var(--accent)] animate-pulse" /> MATCH LEDGER & DEPLOYMENT CHRONOLOGY
                            </div>

                            {getTeamMatches(team.id).length === 0 ? (
                              <div className="text-xs italic text-zinc-500 p-4 border border-zinc-800 border-dashed rounded text-center">
                                [NO MATCH DEPLOYMENTS REGISTERED FOR THIS FRANCHISE IN THE SPLIT RECORD CACHE]
                              </div>
                            ) : (
                              <div className="overflow-x-auto border rounded tracking-wide text-xs" style={{ borderColor: "var(--text)" }}>
                                <table className="w-full text-left border-collapse font-mono">
                                  <thead>
                                    <tr className="border-b" style={{ borderColor: "var(--text)", backgroundColor: "rgba(0,0,0,0.25)" }}>
                                      <th className="p-3 font-extrabold uppercase text-[10px]">Deployment</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px]">Format</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px] text-right">Kills/Deaths</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px] text-right">Points</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px] text-center">Status</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px]">Gear Secures (Looted)</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px]">Gear Casualties (Lost)</th>
                                      <th className="p-3 font-extrabold uppercase text-[10px] text-center">Telemetry</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {getTeamMatches(team.id).map(({ weekLabel, match }) => {
                                      const mResult = match.teamResults[team.id];
                                      if (!mResult) return null;
                                      
                                      const isExtraction = match.mode === "Extraction";
                                      const statusLabel = isExtraction
                                        ? (mResult.isExtracted ? "EXTRACTED ✓" : "LEFT BEHIND ✗")
                                        : (mResult.extractedPlayers > 0 ? "SURVIVED ✓" : "ELIMINATED ✗");
                                      
                                      const statusColor = mResult.isExtracted || (match.mode === "Battle Royale" && mResult.extractedPlayers > 0)
                                        ? "text-emerald-400 font-extrabold"
                                        : "text-rose-500 font-bold";

                                      return (
                                        <tr key={match.matchId} className="border-b hover:bg-black/10" style={{ borderColor: "rgba(255,255,255,0.05)" }}>
                                          <td className="p-3 font-bold uppercase text-[10px] text-zinc-300">{weekLabel}</td>
                                          <td className="p-3">
                                            <span 
                                              className="px-1.5 py-0.5 rounded text-[9px] uppercase font-black tracking-widest text-[#1C1A27]" 
                                              style={{ backgroundColor: isExtraction ? "var(--accent)" : "#A020F0" }}
                                            >
                                              {match.mode}
                                            </span>
                                          </td>
                                          <td className="p-3 text-right font-black">
                                            {mResult.kills} K / {mResult.deaths} D
                                          </td>
                                          <td className="p-3 text-right font-black text-amber-400">
                                            +{mResult.pointsEarned} pts
                                          </td>
                                          <td className={`p-3 text-center text-[10px] uppercase tracking-wider ${statusColor}`}>
                                            {statusLabel}
                                          </td>
                                          <td className="p-3 max-w-[200px]">
                                            {mResult.gearLooted.length === 0 ? (
                                              <span className="opacity-50 italic text-[10px]">-</span>
                                            ) : (
                                              <div className="flex flex-col gap-1">
                                                {mResult.gearLooted.map((item, idx) => (
                                                  <span key={item.id || idx} className="text-[10px] text-emerald-400 font-semibold truncate">
                                                    ▪ {item.name} (T{item.tier})
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                          </td>
                                          <td className="p-3 max-w-[200px]">
                                            {mResult.gearLost.length === 0 ? (
                                              <span className="opacity-50 italic text-[10px]">-</span>
                                            ) : (
                                              <div className="flex flex-col gap-1">
                                                {mResult.gearLost.map((item, idx) => (
                                                  <span key={item.id || idx} className="text-[10px] text-rose-500 line-through truncate opacity-85">
                                                    ▪ {item.name} (T{item.tier})
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                          </td>
                                          <td className="p-3 text-center">
                                            <button
                                              onClick={() => onInspectMatch && onInspectMatch(match)}
                                              className="px-2 py-1 text-[9px] border hover:bg-black/15 font-black uppercase cursor-pointer rounded inline-flex items-center gap-1 text-zinc-300"
                                              style={{ borderColor: "var(--text)" }}
                                            >
                                              <Eye className="w-3 h-3 text-[var(--accent)]" /> INSPECT LIVE LOG
                                            </button>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
}
