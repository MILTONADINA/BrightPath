import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { liveSchoolRoleGrants } from '../../auth/role-grants/role-grant.resolver';
import type { LmsGovernedAuthority } from './lms-governed-records.contract';

/**
 * Publication authority is the school-named grant for a listed family. A drafter needs current staff authority in the school.
 */
@Injectable()
export class LmsGovernedAuthorityService implements LmsGovernedAuthority {
  constructor(private readonly named: NamedApproverService) {}

  async requireNamedApprover(
    schoolId: string,
    family: ApproverFamily,
    personId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<void> {
    await this.named.requireNamedApprover(
      schoolId,
      family,
      personId,
      // With a transaction the check reads the database clock itself.
      transaction,
    );
  }

  async isCurrentStaff(
    transaction: Prisma.TransactionClient,
    tenantId: string,
    schoolId: string,
    personId: string,
  ): Promise<boolean> {
    const person = await transaction.profiles.findFirst({
      where: {
        tenant_id: tenantId,
        id: personId,
        status: 'active',
        archived_at: null,
      },
      select: { id: true },
    });
    return (
      person !== null &&
      (
        await liveSchoolRoleGrants(transaction, {
          tenantId,
          principalId: personId,
          organizationId: schoolId,
          roles: ['teacher'],
          now: new Date(),
        })
      ).length > 0
    );
  }
}
