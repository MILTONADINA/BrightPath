import { Injectable } from '@nestjs/common';
import { type Prisma } from '@prisma/client';
import { type DutyRuleActor } from './duty-rules.types';

export const DUTY_RULE_AUTHORITY = Symbol('DUTY_RULE_AUTHORITY');

/** The approver family a school names people for (standing answer A2). */
export const DUTY_RULE_APPROVER_FAMILY = 'access.duty_conflicts';

/**
 * Who may draft, approve and publish duty-conflict rules (feature 82 FR-015).
 * No role label or administrator status implies any of these.
 */
export interface DutyRuleAuthority {
  /** Standing only: a live platform operator. Never looks at a session. */
  isPlatformOperator(
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /**
   * A fresh step-up of the ACTING session, asked for platform writes: those
   * routes are tenantless, so the tenant step-up guard cannot cover them.
   */
  hasFreshStepUp(
    actor: DutyRuleActor,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /** Authority to draft a rule for this school. */
  mayDraftSchoolRules(
    organizationId: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /**
   * A person the school named as approver for `family`. A caller that writes
   * on the answer passes its writing transaction.
   */
  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** Default binding: nobody may draft, approve or publish. */
@Injectable()
export class RefusingDutyRuleAuthority implements DutyRuleAuthority {
  isPlatformOperator(): Promise<boolean> {
    return Promise.resolve(false);
  }
  hasFreshStepUp(): Promise<boolean> {
    return Promise.resolve(false);
  }
  mayDraftSchoolRules(): Promise<boolean> {
    return Promise.resolve(false);
  }
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
