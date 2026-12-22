import {
  DUTY_RULE_APPROVER_FAMILY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';
import { denied } from './duty-rules.rules.helper';
import {
  type ApprovalRecord,
  type DraftRecord,
  type DutyRuleActor,
  type DutyRuleRepository,
  type DutyRuleScope,
} from './duty-rules.types';

export type DutyRuleStep = 'draft' | 'decide' | 'read';

/**
 * Whether a person holds standing for a step (feature 82 FR-015). A school
 * drafter drafts and reads; a school-named approver decides and reads.
 */
export async function holdsDutyRuleAuthority(
  authority: DutyRuleAuthority,
  person: string,
  scope: DutyRuleScope,
  step: DutyRuleStep,
): Promise<boolean> {
  if (scope.kind === 'PLATFORM') return authority.isPlatformOperator(person);
  const school = scope.organizationId;
  if (
    step !== 'decide' &&
    (await authority.mayDraftSchoolRules(school, person))
  ) {
    return true;
  }
  return (
    step !== 'draft' &&
    authority.isNamedApprover(school, DUTY_RULE_APPROVER_FAMILY, person)
  );
}

/** Refuses before any draft is read; a foreign school is never looked up. */
export async function assertMayActOnDutyRules(
  authority: DutyRuleAuthority,
  repo: DutyRuleRepository,
  actor: DutyRuleActor,
  scope: DutyRuleScope,
  step: DutyRuleStep,
): Promise<void> {
  const write = step !== 'read';
  if (actor.impersonated && write) denied('IMPERSONATED');
  if (!(await repo.scopeExists())) denied('NOT_NAMED');
  if (
    !(await holdsDutyRuleAuthority(authority, actor.principalId, scope, step))
  ) {
    denied('NOT_NAMED');
  }
  if (
    write &&
    scope.kind === 'PLATFORM' &&
    !(await authority.hasFreshStepUp(actor))
  ) {
    denied('STEP_UP_REQUIRED');
  }
}

/**
 * Who may publish an approved draft. A platform publisher differs from the
 * approver; a school publisher differs from the drafter. The approver must
 * still hold standing.
 */
export async function assertMayPublish(
  authority: DutyRuleAuthority,
  actor: DutyRuleActor,
  scope: DutyRuleScope,
  draft: DraftRecord,
  approval: ApprovalRecord,
): Promise<void> {
  if (scope.kind === 'PLATFORM') {
    if (approval.approved_by === actor.principalId) denied('OWN_APPROVAL');
  } else if (draft.drafted_by === actor.principalId) {
    denied('OWN_DRAFT');
  }
  if (
    !(await holdsDutyRuleAuthority(
      authority,
      approval.approved_by,
      scope,
      'decide',
    ))
  ) {
    denied('APPROVER_AUTHORITY_ENDED');
  }
}
