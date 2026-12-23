import { participation_definition_drafts } from '@prisma/client';
import { IndicatorScope } from './participation-indicators.service';
import { ParticipationDefinitionDraft } from './participation-definition-lifecycle.helper';

export function definitionLeaf(scope: IndicatorScope) {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}

export function draftData(
  scope: IndicatorScope,
  draft: Omit<ParticipationDefinitionDraft, 'id'>,
) {
  return {
    ...definitionLeaf(scope),
    intent_id: draft.intentId,
    created_by: draft.createdBy,
    code: draft.code,
    inputs: draft.inputs,
    window_days: draft.windowDays,
    formula_ref: draft.formulaRef,
    permitted_use: draft.permittedUse,
    effective_from: draft.effectiveFrom,
    effective_to: draft.effectiveTo,
    base_definition_id: draft.baseDefinitionId,
    reason: draft.reason,
    evidence_ref: draft.evidenceRef,
    evidence_provenance: draft.evidenceProvenance,
  };
}

/** The stored input codes are read as unverified and checked here. */
export function toDefinitionDraft(
  row: Omit<participation_definition_drafts, 'inputs'> & { inputs: unknown },
): ParticipationDefinitionDraft {
  if (
    !Array.isArray(row.inputs) ||
    row.inputs.some((value) => typeof value !== 'string')
  ) {
    throw new Error('INDICATOR.DEFINITION.STORED_INPUT_INVALID');
  }
  return {
    id: row.id,
    createdBy: row.created_by,
    intentId: row.intent_id,
    code: row.code,
    inputs: row.inputs.filter(
      (value): value is string => typeof value === 'string',
    ),
    windowDays: row.window_days,
    formulaRef: row.formula_ref,
    permittedUse: row.permitted_use,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    baseDefinitionId: row.base_definition_id,
    reason: row.reason,
    evidenceRef: row.evidence_ref,
    evidenceProvenance: row.evidence_provenance,
  };
}
