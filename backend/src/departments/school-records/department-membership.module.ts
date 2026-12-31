import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { DEPARTMENT_CAPABILITY_GRANTS } from '../department-capability.guard';
import { StoredDepartmentCapabilityGrants } from '../department-stored-grants';
import { DepartmentCapabilityDrafters } from './department-capability.drafters';
import { DepartmentMembershipController } from './department-membership.controller';
import { DepartmentMembershipService } from './department-membership.service';
import { SchoolNamedApprovers } from './school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from './school-record.types';

/**
 * The application takes it through wiring/wave-a1.wiring.module.ts.
 * Publishing asks the school-named approver grant. Drafting asks the stored
 * department.manage school grant (SR-002).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [DepartmentMembershipController],
  providers: [
    DepartmentMembershipService,
    DepartmentCapabilityDrafters,
    {
      provide: DEPARTMENT_CAPABILITY_GRANTS,
      useClass: StoredDepartmentCapabilityGrants,
    },
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class DepartmentMembershipModule {}
