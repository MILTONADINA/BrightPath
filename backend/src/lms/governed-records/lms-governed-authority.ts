import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { currentStaffAuthorityVersion } from '../lms-staff-authority.helper';
import type { LmsGovernedAuthority } from './lms-governed-records.contract';

/**
 * Publication authority is the school-named grant; a family the issuer does not
 * list yet is refused. A drafter needs current staff authority in the school.
 */
@Injectable()
export class LmsGovernedAuthorityService implements LmsGovernedAuthority {
  constructor(private readonly named: NamedApproverService) {}

  async requireNamedApprover(
    schoolId: string,
    family: string,
    personId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<void> {
    await this.named.requireNamedApprover(
      schoolId,
      family,
      personId,
      // No time argument: with a transaction the check reads the clock itself.
      undefined,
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
      (await currentStaffAuthorityVersion(
        transaction,
        tenantId,
        personId,
        schoolId,
      )) !== null
    );
  }
}
