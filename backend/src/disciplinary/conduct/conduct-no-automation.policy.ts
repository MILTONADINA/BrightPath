import { ConductGateError } from './conduct-errors';
import {
  DecisionSupportBiasEvaluation,
  evaluateDecisionSupportBias,
} from './conduct-decision-support-bias.helper';

/**
 * FR-016 (BP-BLUEPRINT-0745-001): no category, severity, history or model
 * recommendation may automatically suspend, expel, fine, change a grade, notify
 * police or external agencies, or establish guilt. Only a named human actor with
 * an approval reference can request one of these effects, and decision support
 * is a proposal that decides nothing.
 */
export const CONDUCT_EFFECTS = [
  'suspend',
  'expel',
  'fine',
  'grade_change',
  'police_notification',
  'external_notification',
  'guilt_finding',
  'sanction',
] as const;

export type ConductEffect = (typeof CONDUCT_EFFECTS)[number];

/** Who or what asked for an effect. Only `human` may ever apply one. */
export type ConductEffectInitiator =
  'human' | 'severity_category' | 'history' | 'model' | 'system';

export interface ConductEffectRequest {
  effect: string;
  initiatedBy: ConductEffectInitiator;
  humanApprovalId?: string | null;
}

/** Refuse any effect not requested by a named human with an approval reference. */
export function assertNoAutomaticEffect(request: ConductEffectRequest): void {
  if (request.initiatedBy !== 'human') {
    throw new ConductGateError(
      'AUTOMATION_REFUSED',
      'Conduct effects cannot be applied automatically',
    );
  }
  const approved =
    typeof request.humanApprovalId === 'string' &&
    request.humanApprovalId.trim() !== '';
  if (!approved) {
    throw new ConductGateError(
      'AUTOMATION_REFUSED',
      'A conduct effect requires a named human approval',
    );
  }
}

/** Sources a decision-support proposal may draw on. Labels are not sources. */
const FORBIDDEN_SOURCES = new Set(['dangerousness_label', 'risk_score']);

export interface DecisionSupportInput {
  explanation: string;
  sourceFields: readonly string[];
  severityCategory?: string | null;
  priorAllegationCount?: number;
  modelRecommendation?: { effect: string; score: number } | null;
}

/**
 * An explainable proposal. It has no apply method and carries `decides: false`
 * so a caller cannot treat it as an outcome. `biasEvaluation` is the source
 * screen that was run on its inputs (FR-016).
 */
export interface DecisionSupportProposal {
  readonly kind: 'decision_support';
  readonly decides: false;
  readonly automatic: false;
  readonly explanation: string;
  readonly sourceFields: readonly string[];
  readonly recommendedEffect: string | null;
  readonly visibleTo: 'entitled_reviewers';
  readonly biasEvaluation: DecisionSupportBiasEvaluation;
}

export function buildDecisionSupportProposal(
  input: DecisionSupportInput,
): DecisionSupportProposal {
  if (input.explanation.trim() === '') {
    throw new ConductGateError(
      'AUTOMATION_REFUSED',
      'A decision-support proposal must be explainable',
    );
  }
  if (input.sourceFields.length === 0) {
    throw new ConductGateError(
      'AUTOMATION_REFUSED',
      'A decision-support proposal must name its sources',
    );
  }
  if (input.sourceFields.some((field) => FORBIDDEN_SOURCES.has(field))) {
    throw new ConductGateError(
      'DANGEROUSNESS_LABEL_DENIED',
      'A dangerousness label cannot be a decision-support source',
    );
  }
  const biasEvaluation = evaluateDecisionSupportBias(input.sourceFields);
  return {
    kind: 'decision_support',
    decides: false,
    automatic: false,
    explanation: input.explanation,
    sourceFields: [...input.sourceFields],
    recommendedEffect: input.modelRecommendation?.effect ?? null,
    visibleTo: 'entitled_reviewers',
    biasEvaluation,
  };
}
