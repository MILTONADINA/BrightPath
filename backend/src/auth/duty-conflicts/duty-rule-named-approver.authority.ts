import { Injectable } from '@nestjs/common';
import { type Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  DUTY_RULE_APPROVER_FAMILY,
  type DutyRuleAuthority,
  RefusingDutyRuleAuthority,
} from './duty-rule-authority.port';

/**
 * Feature 82 FR-015: the approver is a person the school named for
 * `access.duty_conflicts`, answered by the approver-grants adapter. Platform
 * standing, the platform step-up and school drafting have no bound source and
 * keep refusing.
 */
@Injectable()
export class NamedApproverDutyRuleAuthority implements DutyRuleAuthority {
  private readonly unbound = new RefusingDutyRuleAuthority();

  constructor(private readonly approvers: NamedApproverService) {}

  isPlatformOperator(): Promise<boolean> {
    return this.unbound.isPlatformOperator();
  }

  hasFreshStepUp(): Promise<boolean> {
    return this.unbound.hasFreshStepUp();
  }

  mayDraftSchoolRules(): Promise<boolean> {
    return this.unbound.mayDraftSchoolRules();
  }

  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (family !== DUTY_RULE_APPROVER_FAMILY) return Promise.resolve(false);
    return this.approvers.isNamedApprover(organizationId, family, personId, tx);
  }
}
