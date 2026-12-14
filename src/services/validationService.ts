/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerState, TeamState, ClassType } from "../types";

export interface ValidationFeedback {
  success: boolean;
  errors: string[];
  warnings: string[];
}

export interface PlayerEditDraft {
  name?: string;
  age?: number;
  potential?: number;
  contractValue?: number;
  aim?: number;
  movement?: number;
  decision_making?: number;
  teamwork?: number;
  aggression?: number;
  classSkills?: { [key in ClassType]?: number };
  activeClass?: ClassType;
}

/**
 * Robust validation schemas & logical consistency rules for the esports circuit simulation.
 */
export const ValidationService = {
  /**
   * Validates a draft player edit.
   * Enforces rules about name length, age, safety tolerances, skill bounds,
   * aggression ratios, and logical consistency relative to player potential.
   */
  validatePlayerDraft(
    playerId: string,
    draft: PlayerEditDraft,
    originalPlayer?: PlayerState
  ): ValidationFeedback {
    const feedback: ValidationFeedback = {
      success: true,
      errors: [],
      warnings: [],
    };

    // 1. Athlete Legal Name Check
    if (draft.name !== undefined) {
      const trimmed = draft.name.trim();
      if (trimmed.length < 2) {
        feedback.errors.push(`Athlete Legal Name "${trimmed}" is too short. Minimum 2 characters required.`);
        feedback.success = false;
      } else if (trimmed.length > 30) {
        feedback.errors.push(`Athlete Legal Name length of ${trimmed.length} exceeds the maximum limit of 30 characters.`);
        feedback.success = false;
      }
    }

    // 2. Age Range Check
    if (draft.age !== undefined) {
      if (isNaN(draft.age) || draft.age < 15 || draft.age > 45) {
        feedback.errors.push(`Athlete age must be a valid number between 15 and 45. (Entered: ${draft.age})`);
        feedback.success = false;
      } else if (originalPlayer && draft.age < originalPlayer.age) {
        feedback.warnings.push(`Athlete age is being reversed (from ${originalPlayer.age} to ${draft.age}). This defeats normal aging and attrition loops.`);
      }
    }

    // 3. Potential Ceiling Constraints
    const currentPotential = draft.potential !== undefined 
      ? draft.potential 
      : (originalPlayer ? originalPlayer.potential : 99);

    if (draft.potential !== undefined) {
      if (isNaN(draft.potential) || draft.potential < 10 || draft.potential > 99) {
        feedback.errors.push(`Athlete potential limit must be between 10 and 99. (Entered: ${draft.potential})`);
        feedback.success = false;
      }
    }

    // 4. Combat Capability Meter Checks
    const attrsToCheck = [
      { key: "aim", label: "Aim Efficiency" },
      { key: "movement", label: "Tactical Movement" },
      { key: "decision_making", label: "Decision Processing" },
      { key: "teamwork", label: "Roster Cohesion" },
    ];

    attrsToCheck.forEach(({ key, label }) => {
      const val = (draft as any)[key];
      if (val !== undefined) {
        if (isNaN(val) || val < 10 || val > 100) {
          feedback.errors.push(`${label} attribute must be scaled between 10 and 100. (Entered: ${val})`);
          feedback.success = false;
        } else if (val > currentPotential) {
          feedback.warnings.push(
            `Athlete skill "${label}" (${val}) exceeds the athlete's current evolution limit / potential ceiling (${currentPotential}). Offseason regression hooks may trigger early.`
          );
        }
      } else if (originalPlayer) {
        // Double check original skills against new potential
        const origVal = (originalPlayer as any)[key];
        if (draft.potential !== undefined && origVal > draft.potential) {
          feedback.warnings.push(
            `Reducing evolution limit / potential to ${draft.potential} places current skill "${label}" (${origVal}) in an over-extended state.`
          );
        }
      }
    });

    // 5. Combat Hyper-Aggression Check
    if (draft.aggression !== undefined) {
      if (isNaN(draft.aggression) || draft.aggression < 0.10 || draft.aggression > 0.90) {
        feedback.errors.push(`Combat Hyper-Aggression engagement ratio must be between 10% (0.10) and 90% (0.90). (Entered: ${(draft.aggression * 100).toFixed(0)}%)`);
        feedback.success = false;
      }
    }

    // 6. Cybernetic Class-Specific Skills Check
    if (draft.classSkills !== undefined) {
      Object.entries(draft.classSkills).forEach(([role, val]) => {
        if (val !== undefined) {
          if (isNaN(val) || val < 10 || val > 100) {
            feedback.errors.push(`Role skill rating for ${role.toUpperCase()} must be between 10 and 100. (Entered: ${val})`);
            feedback.success = false;
          }
        }
      });
    }

    // 7. Value Valuation check
    if (draft.contractValue !== undefined) {
      if (isNaN(draft.contractValue) || draft.contractValue < 0) {
        feedback.errors.push("Valuation contract salary budget must be a positive currency value.");
        feedback.success = false;
      } else if (draft.contractValue > 5000000) {
        feedback.warnings.push(`Extreme financial contract value proposed ($${draft.contractValue.toLocaleString()}). This exceeds standard franchise salary bounds.`);
      }
    }

    return feedback;
  },

  /**
   * Validates a draft team edit.
   * Ensures company bounds are kept, prestige parameters are healthy,
   * money is within logical boundaries, and reports financial relationship details.
   */
  validateTeamDraft(
    teamId: string,
    draftTeamName: string | null,
    draftTeamBalance: number | null,
    draftTeamPrestige: number | null,
    originalTeam: TeamState
  ): ValidationFeedback {
    const feedback: ValidationFeedback = {
      success: true,
      errors: [],
      warnings: [],
    };

    // 1. Franchise Corporate Registry Bounds
    if (draftTeamName !== null) {
      const trimmed = draftTeamName.trim();
      if (trimmed.length < 3) {
        feedback.errors.push(`Franchise organization name "${trimmed}" must be at least 3 characters.`);
        feedback.success = false;
      } else if (trimmed.length > 30) {
        feedback.errors.push(`Franchise organization name "${trimmed}" exceeds the corporate registry limit of 30 characters.`);
        feedback.success = false;
      }
    }

    // 2. Brand Prestige Score Index Check
    if (draftTeamPrestige !== null) {
      if (isNaN(draftTeamPrestige) || draftTeamPrestige < 0 || draftTeamPrestige > 300) {
        feedback.errors.push(`Brand Prestige score must be a numeric integer between 0 and 300. (Entered: ${draftTeamPrestige})`);
        feedback.success = false;
      }
    }

    // 3. Central Financial Liquidity Check
    if (draftTeamBalance !== null) {
      if (isNaN(draftTeamBalance) || draftTeamBalance < 0) {
        feedback.errors.push(`Financial capital balances cannot fall below $0 negative overdraft credits. (Entered: ${draftTeamBalance})`);
        feedback.success = false;
      } else if (draftTeamBalance > 100000000) {
        feedback.errors.push(`Financial vault balance of $${draftTeamBalance.toLocaleString()} exceeds authorized esports circuit capacity of $100,000,000.`);
        feedback.success = false;
      }
    }

    // 4. Financial Relationship Integrity Preservations
    const hasAffiliate = !!(originalTeam.juniorTeamId || originalTeam.parentTeamId);
    if (hasAffiliate && draftTeamBalance !== null && draftTeamBalance !== originalTeam.finances.balance) {
      const parentLabel = originalTeam.circuit === "pro" ? "Junior Academy" : "Pro Parent";
      feedback.warnings.push(
        `Linked Balance Synchronizer Active: Changing this vault will propagate the identical balance of $${draftTeamBalance.toLocaleString()} to our linked ${parentLabel} organization, upholding mutual financial covenant covenants.`
      );
    }

    return feedback;
  },

  /**
   * Applies the financial relationship preservation rule.
   * Guarantees that affiliated pro and junior teams share perfectly in-sync finances.
   */
  preserveFinancialRelationships(
    proTeams: { [id: string]: TeamState },
    juniorTeams: { [id: string]: TeamState }
  ): { pro: { [id: string]: TeamState }; junior: { [id: string]: TeamState } } {
    // Deep clone to prevent direct-state-modification side effects
    const nextPro = JSON.parse(JSON.stringify(proTeams));
    const nextJunior = JSON.parse(JSON.stringify(juniorTeams));

    // Propagate Pro finances to their linked Junior teams
    Object.keys(nextPro).forEach((proId) => {
      const proTeam = nextPro[proId];
      const juniorId = proTeam.juniorTeamId;
      if (juniorId && nextJunior[juniorId]) {
        // Share the parent pro team's exact physical finances
        nextJunior[juniorId].finances = JSON.parse(JSON.stringify(proTeam.finances));
      }
    });

    // Back-and-forth assertion check for loose ends
    Object.keys(nextJunior).forEach((junId) => {
      const junTeam = nextJunior[junId];
      const parentId = junTeam.parentTeamId;
      if (parentId && nextPro[parentId]) {
        // Assert they share the exact identity
        if (nextPro[parentId].finances.balance !== junTeam.finances.balance) {
          junTeam.finances = JSON.parse(JSON.stringify(nextPro[parentId].finances));
        }
      }
    });

    return { pro: nextPro, junior: nextJunior };
  }
};
