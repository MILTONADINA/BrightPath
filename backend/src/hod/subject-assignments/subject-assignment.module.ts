import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from '../../departments/school-records/school-record.types';
import { PrismaModule } from '../../prisma/prisma.module';
import { StoredSubjectAssignmentDrafters } from './subject-assignment.drafters';
import { SubjectAssignmentController } from './subject-assignment.controller';
import {
  SUBJECT_ASSIGNMENT_DRAFTERS,
  SubjectAssignmentService,
} from './subject-assignment.service';

/**
 * The application takes it through wiring/wave-a1.wiring.module.ts.
 * Publishing asks the school-named approver grant. Drafting asks the stored
 * department.manage school grant (SR-002, PROVISIONAL).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [SubjectAssignmentController],
  providers: [
    SubjectAssignmentService,
    {
      provide: SUBJECT_ASSIGNMENT_DRAFTERS,
      useClass: StoredSubjectAssignmentDrafters,
    },
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class SubjectAssignmentModule {}
