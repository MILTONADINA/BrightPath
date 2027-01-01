import { Module } from '@nestjs/common';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsCompletionRecordsController } from './lms-completion-records.controller';
import { LmsDiscussionRecordsController } from './lms-discussion-policy-records.controller';
import { LmsMediaRecordsController } from './lms-media-representation-records.controller';
import {
  LmsRecordAuthority,
  LmsRecordGuard,
} from './lms-record-authority.service';
import { LmsRecordChoices } from './lms-record-choices.service';
import { LmsRecordService } from './lms-record.service';
import { LmsMeasurementController } from './lms-measurement.controller';
import {
  MEASUREMENT_ASSIGNMENTS,
  MeasurementReview,
} from './lms-measurement-review.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    LmsMeasurementController,
    LmsDiscussionRecordsController,
    LmsCompletionRecordsController,
    LmsMediaRecordsController,
  ],
  providers: [
    ActingSchoolCapabilities,
    MeasurementReview,
    LmsRecordAuthority,
    LmsRecordGuard,
    LmsRecordService,
    LmsRecordChoices,
    // PROVISIONAL: no assigned runs until release tooling supplies retained evidence.
    { provide: MEASUREMENT_ASSIGNMENTS, useValue: Object.freeze([]) },
  ],
})
export class LmsEvidenceModule {}
