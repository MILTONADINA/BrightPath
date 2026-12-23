import { Module } from '@nestjs/common';
import { EnrolmentPrerequisiteKindReadsController } from './enrolment-prerequisite-kind-reads.controller';
import { EnrolmentPrerequisiteKindReadsService } from './enrolment-prerequisite-kind-reads.service';
import { EnrolmentPrerequisiteRecordReadsController } from './enrolment-prerequisite-record-reads.controller';
import { EnrolmentPrerequisiteRecordReadsService } from './enrolment-prerequisite-record-reads.service';

/** FR-021: the two reads behind the enrolment form. Read-only; no write. */
@Module({
  controllers: [
    EnrolmentPrerequisiteRecordReadsController,
    EnrolmentPrerequisiteKindReadsController,
  ],
  providers: [
    EnrolmentPrerequisiteRecordReadsService,
    EnrolmentPrerequisiteKindReadsService,
  ],
})
export class EnrolmentPrerequisiteReadsModule {}
