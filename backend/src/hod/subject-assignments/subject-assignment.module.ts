import { Module } from '@nestjs/common';
import {
  DenyAllSchoolRecordApprovers,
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
 * Deny-by-default: no drafting capability exists and no approver is bound.
 */
@Module({
  imports: [PrismaModule],
  controllers: [SubjectAssignmentController],
  providers: [
    SubjectAssignmentService,
    {
      provide: SUBJECT_ASSIGNMENT_DRAFTERS,
      useClass: DenyAllSchoolRecordDrafters,
    },
    {
      provide: SCHOOL_RECORD_APPROVERS,
      useClass: DenyAllSchoolRecordApprovers,
    },
  ],
})
export class SubjectAssignmentModule {}
