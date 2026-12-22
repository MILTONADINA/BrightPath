import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import {
  DenyAllSchoolRecordDrafters,
  SCHOOL_RECORD_APPROVERS,
} from '../../departments/school-records/school-record.types';
import { PrismaModule } from '../../prisma/prisma.module';
import { SubjectAssignmentController } from './subject-assignment.controller';
import {
  SUBJECT_ASSIGNMENT_DRAFTERS,
  SubjectAssignmentService,
} from './subject-assignment.service';

/**
 * Not imported by the application module yet (registration has one owner).
 * Publishing asks the school-named approver grant. Drafting stays refused: no
 * drafting capability exists.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [SubjectAssignmentController],
  providers: [
    SubjectAssignmentService,
    {
      provide: SUBJECT_ASSIGNMENT_DRAFTERS,
      useClass: DenyAllSchoolRecordDrafters,
    },
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class SubjectAssignmentModule {}
