import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { DepartmentMembershipModule } from '../departments/school-records/department-membership.module';
import { SubjectAssignmentModule } from '../hod/subject-assignments/subject-assignment.module';
import { MilestoneDefinitionModule } from '../institution/services/milestone-definitions/milestone-definition.module';
import { LearnerRecordsModule } from '../students/learner-records/learner-records.module';

/**
 * Wiring wave a1: every module the wave adds, registered by the one import of
 * this module in the application module. Its routes are catalogued in
 * release-catalogue/fragments/wave-a1.entries.ts and admitted by nothing.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    DepartmentMembershipModule,
    SubjectAssignmentModule,
    MilestoneDefinitionModule,
    LearnerRecordsModule,
  ],
})
export class WaveA1WiringModule {}
