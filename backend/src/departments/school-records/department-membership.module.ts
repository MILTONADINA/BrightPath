import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { DepartmentCapabilityDrafters } from './department-capability.drafters';
import { DepartmentMembershipController } from './department-membership.controller';
import { DepartmentMembershipService } from './department-membership.service';
import { SchoolNamedApprovers } from './school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from './school-record.types';

/**
 * Not imported by the application module yet (registration has one owner).
 * Publishing asks the school-named approver grant. Drafting stays refused: no
 * capability grant source is bound.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [DepartmentMembershipController],
  providers: [
    DepartmentMembershipService,
    DepartmentCapabilityDrafters,
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class DepartmentMembershipModule {}
