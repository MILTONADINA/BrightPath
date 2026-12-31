/**
 * The school record approval port over the school-named grant. Drafting stays
 * refused: none of these records has a drafting capability yet, and a name to
 * approve is not one.
 */
import { Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  SCHOOL_RECORD_AUTHORITY,
  SchoolRecordAuthority,
} from './governed.ports';

@Injectable()
export class SchoolNamedRecordAuthority implements SchoolRecordAuthority {
  constructor(private readonly named: NamedApproverService) {}

  canDraft(): Promise<boolean> {
    return Promise.resolve(false);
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
  imports: [ApproverGrantsModule],
  providers: [
    { provide: SCHOOL_RECORD_AUTHORITY, useClass: SchoolNamedRecordAuthority },
  ],
  exports: [SCHOOL_RECORD_AUTHORITY],
})
export class SchoolRecordAuthorityModule {}
