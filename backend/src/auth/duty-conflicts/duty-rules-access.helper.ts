import {
  DUTY_RULE_APPROVER_FAMILY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';
import { denied } from './duty-rules.rules.helper';
import {
  type DutyRuleActor,
  type DutyRuleRepository,
  type DutyRuleScope,
} from './duty-rules.types';

export type DutyRuleStep = 'draft' | 'decide' | 'read';

/**
 * Whether the actor holds authority for a step (feature 82 FR-015). A school
 * drafter drafts and reads; a school-named approver decides and reads.
 */
export async function holdsDutyRuleAuthority(
  authority: DutyRuleAuthority,
  actor: DutyRuleActor,
  scope: DutyRuleScope,
  step: DutyRuleStep,
): Promise<boolean> {
  if (scope.kind === 'PLATFORM') return authority.isPlatformOperator(actor);
  const school = scope.organizationId;
  const person = actor.principalId;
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
  if (actor.impersonated && step !== 'read') denied('IMPERSONATED');
  if (!(await repo.scopeExists())) denied('NOT_NAMED');
  if (!(await holdsDutyRuleAuthority(authority, actor, scope, step))) {
    denied('NOT_NAMED');
  }
}
