import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { BoardingAssignmentsModule } from '../boarding/boarding-assignments.module';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { ExaminationPoliciesModule } from '../university/examination-policies/examination-policies.module';
import { UniversityLifecyclesModule } from '../university/university-lifecycles.module';

/**
 * Every Nest module wave c2 adds, so the application connects the wave once.
 * The university controllers are registered by UniversityModule. Platform
 * billing periods has no Nest module yet: it is ports and services that no
 * application code composes.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    ExaminationPoliciesModule,
    UniversityLifecyclesModule,
    BoardingAssignmentsModule,
    HrStaffAssignmentsModule,
  ],
})
export class WaveC2WiringModule {}
