/**
 * The school record authority port. Approval is the school-named grant.
 * Drafting is a stored school capability, listed per family below: a family
 * that is not listed has no drafter, and a name to approve is not one.
 */
import { Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  SCHOOL_RECORD_AUTHORITY,
  SchoolRecordAuthority,
  SchoolScope,
} from './governed.ports';

const DRAFTING_CAPABILITY: ReadonlyMap<string, string> = new Map([
  ['national_exam_result', 'analytics.national_exam_result.draft'],
]);

@Injectable()
export class SchoolNamedRecordAuthority implements SchoolRecordAuthority {
  constructor(
    private readonly named: NamedApproverService,
    private readonly prisma: PrismaService,
  ) {}

  canDraft(
    scope: SchoolScope,
    personId: string,
    family: string,
  ): Promise<boolean> {
    const capability = DRAFTING_CAPABILITY.get(family);
    if (!capability) return Promise.resolve(false);
    return holdsCapability(
      scope.tenantId,
      scope.organizationId,
      capability,
      personId,
      new Date(),
      this.prisma,
    );
  }

  /** A family that is not on the closed list has no approver. */
  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!APPROVER_FAMILIES.some((known) => known === family))
      return Promise.resolve(false);
    return this.named.isNamedApprover(organizationId, family, personId, tx);
  }
}

@Module({
  imports: [ApproverGrantsModule, PrismaModule],
  providers: [
    { provide: SCHOOL_RECORD_AUTHORITY, useClass: SchoolNamedRecordAuthority },
  ],
  exports: [SCHOOL_RECORD_AUTHORITY],
})
export class SchoolRecordAuthorityModule {}
