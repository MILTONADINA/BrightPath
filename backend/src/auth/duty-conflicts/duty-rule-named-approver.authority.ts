import { Injectable } from '@nestjs/common';
import { type Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import { holdsCapability } from '../role-grants/school-capability-holding.helper';
import {
  DUTY_RULE_APPROVER_FAMILY,
  type DutyRuleAuthority,
  RefusingDutyRuleAuthority,
} from './duty-rule-authority.port';

/** The named school grant that gives authority to draft (PROVISIONAL, J168). */
export const DUTY_RULE_DRAFT_CAPABILITY = 'duty_rules.school.draft';

/**
 * Feature 82 FR-015: the approver is a person the school named for
 * `access.duty_conflicts`, answered by the approver-grants adapter. A school
 * drafter holds the school's stored drafting grant. Platform standing and the
 * platform step-up have no bound source and keep refusing.
 */
@Injectable()
export class NamedApproverDutyRuleAuthority implements DutyRuleAuthority {
  private readonly unbound = new RefusingDutyRuleAuthority();

  constructor(
    private readonly approvers: NamedApproverService,
    private readonly prisma: PrismaService,
  ) {}

  isPlatformOperator(): Promise<boolean> {
    return this.unbound.isPlatformOperator();
  }

  hasFreshStepUp(): Promise<boolean> {
    return this.unbound.hasFreshStepUp();
  }

  mayDraftSchoolRules(
    organizationId: string,
    personId: string,
    tenantId: string,
  ): Promise<boolean> {
    return holdsCapability(
      tenantId,
      organizationId,
      DUTY_RULE_DRAFT_CAPABILITY,
      personId,
      new Date(),
      this.prisma,
    );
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
