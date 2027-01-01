import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { ErrorCode } from '../common/errors/error-codes';
import type { InstitutionRulesContext } from './institution-rules-scope.helper';

export type RuleDuty =
  | 'university.curriculum_rule.version'
  | 'tvet.certification_rule.version'
  | 'tvet.certification_decision.record';

/** FR-025 AC16: the guard's snapshot cannot authorize a later write or replay. */
export function requireLiveRuleDuty(
  tx: Prisma.TransactionClient,
  { tenantId, organizationId, userId }: InstitutionRulesContext,
  duty: RuleDuty,
): Promise<void> {
  return beforeWrite(async () => {
    await lockSchoolGrants(tx, tenantId, organizationId);
    const now = await databaseNow(tx);
    if (
      !now ||
      !(await holdsCapability(tenantId, organizationId, duty, userId, now, tx))
    )
      throw new ForbiddenException({
        code: ErrorCode.INSTITUTION_RULES_CAPABILITY_REQUIRED,
      });
  });
}
