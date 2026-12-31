import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { ActingSchoolDepartmentGrants } from '../../auth/role-grants/acting-school-drafting.sources';
import { PrismaModule } from '../../prisma/prisma.module';
import { DEPARTMENT_CAPABILITY_GRANTS } from '../department-capability.guard';
import { DepartmentCapabilityDrafters } from './department-capability.drafters';
import { DepartmentMembershipController } from './department-membership.controller';
import { DepartmentMembershipService } from './department-membership.service';
import { RecordChoicesController } from './record-choices.controller';
import { RecordChoicesService } from './record-choices.service';
import { SchoolNamedApprovers } from './school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from './school-record.types';

/**
 * The application takes it through wiring/wave-a1.wiring.module.ts.
 * Publishing asks the school-named approver grant. Drafting asks the stored
 * `department.manage` grant at the acting school (SR-009).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [DepartmentMembershipController, RecordChoicesController],
  providers: [
    DepartmentMembershipService,
    RecordChoicesService,
    DepartmentCapabilityDrafters,
    ActingSchoolCapabilities,
    {
      provide: DEPARTMENT_CAPABILITY_GRANTS,
      useClass: ActingSchoolDepartmentGrants,
    },
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class DepartmentMembershipModule {}
