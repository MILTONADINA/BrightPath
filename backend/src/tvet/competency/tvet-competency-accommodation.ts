import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';

/** Approved accommodation bound to one learner, unit version and rule. */
export interface TvetAccommodationRecord {
  id: string;
  accommodationKey: string;
  studentId: string;
  unitVersionId: string;
  ruleVersionId: string;
  approvedBy: string;
  approvalReference: string;
  withdrawn: boolean;
}

export interface TvetEvidenceUse {
  componentKey: string;
  evidenceForm: string;
  accommodationId: string | null;
}

function unapproved(message: string, missing: string): never {
  throw new DomainException(
    ErrorCode.COMPETENCY_ACCOMMODATION_UNAPPROVED,
    message,
    {
      missing,
    },
  );
}

/**
 * FR-006: the evidence form is either one the rule permits for the component
 * or the exact alternative of an APPROVED accommodation for this learner,
 * unit version and rule. An accommodation never removes the component (the
 * required evidence is preserved) and never changes who may assess it.
 */
export function assertTvetEvidenceUse(
  rule: TvetCompetencyRuleVersion,
  use: TvetEvidenceUse,
  binding: { studentId: string; unitVersionId: string },
  records: TvetAccommodationRecord[],
): TvetAccommodationRecord | null {
  const component = rule.components.find((c) => c.key === use.componentKey);
  if (!component || !rule.composition.components.includes(use.componentKey)) {
    throw new DomainException(
      ErrorCode.COMPETENCY_COMPONENT_NOT_IN_RULE,
      'Component is not part of the effective rule',
    );
  }
  if (use.accommodationId === null) {
    if (component.evidenceForms.includes(use.evidenceForm)) return null;
    unapproved(
      'This evidence form needs an approved accommodation',
      'accommodation_approval',
    );
  }
  const record = records.find((r) => r.id === use.accommodationId);
  const bound =
    record &&
    !record.withdrawn &&
    record.studentId === binding.studentId &&
    record.unitVersionId === binding.unitVersionId &&
    record.ruleVersionId === rule.id &&
    record.approvedBy !== '' &&
    record.approvalReference !== '';
  if (!record || !bound) {
    unapproved(
      'No approved accommodation matches this learner, unit and rule',
      'accommodation_approval',
    );
  }
  const def = rule.accommodations.find(
    (a) => a.key === record.accommodationKey,
  );
  if (
    !def ||
    def.componentKey !== use.componentKey ||
    def.evidenceForm !== use.evidenceForm
  ) {
    unapproved(
      'The accommodation does not cover this component and evidence form',
      'accommodation_definition',
    );
  }
  return record;
}

/** An accommodation can only be approved when the rule defines it. */
export function assertTvetAccommodationDefined(
  rule: TvetCompetencyRuleVersion,
  accommodationKey: string,
): void {
  if (!rule.accommodations.some((a) => a.key === accommodationKey)) {
    unapproved(
      'The rule defines no such accommodation',
      'accommodation_definition',
    );
  }
}

/**
 * FR-006: there is no implicit composition. Without an effective rule the
 * request is refused; "both theory and practical competent" is never assumed.
 */
export function requireTvetEffectiveRule(
  rule: TvetCompetencyRuleVersion | null,
): TvetCompetencyRuleVersion {
  if (!rule) {
    throw new DomainException(
      ErrorCode.COMPETENCY_RULE_INVALID,
      'No approved competency rule is in force; no composition is assumed',
    );
  }
  return rule;
}
