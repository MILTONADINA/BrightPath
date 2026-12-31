import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from '../../departments/school-records/school-record.types';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { actingSchoolDrafters } from '../../auth/role-grants/acting-school-drafting.sources';
import { PrismaModule } from '../../prisma/prisma.module';
import { SubjectAssignmentController } from './subject-assignment.controller';
import {
  SUBJECT_ASSIGNMENT_DRAFTERS,
  SubjectAssignmentService,
} from './subject-assignment.service';

/**
 * The application takes it through wiring/wave-a1.wiring.module.ts.
 * Publishing asks the school-named approver grant. Drafting asks the stored
 * `staffing.subject_assignment.version.draft` grant at
 * the acting school (SR-009).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [SubjectAssignmentController],
  providers: [
    SubjectAssignmentService,
    ActingSchoolCapabilities,
    actingSchoolDrafters(
      SUBJECT_ASSIGNMENT_DRAFTERS,
      'staffing.subject_assignment.version.draft',
    ),
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class SubjectAssignmentModule {}
