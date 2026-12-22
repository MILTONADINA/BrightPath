import { Module } from '@nestjs/common';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  DenyAllActivityCapabilityGrants,
} from '../../activities/activities-capability-grants.port';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  DefaultLearnerRecordAuthority,
  LEARNER_RECORD_AUTHORITY,
} from './learner-record-authority.port';
import { LearnerRecordListService } from './learner-record-list.service';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { LearnerRecordReader } from './learner-record-reader';
import { LearnerRecordController } from './learner-record.controller';
import { LearnerRecordsService } from './learner-records.service';

/**
 * Feature 03 learner records. Every authority source defaults to refusal.
 * StudentsModule imports this module for its readers.
 */
@Module({
  imports: [PrismaModule],
  controllers: [LearnerRecordController],
  providers: [
    LearnerRecordsService,
    LearnerRecordPublicationService,
    LearnerRecordListService,
    LearnerRecordReader,
    DefaultLearnerRecordAuthority,
    {
      provide: LEARNER_RECORD_AUTHORITY,
      useExisting: DefaultLearnerRecordAuthority,
    },
    DenyAllActivityCapabilityGrants,
    {
      provide: ACTIVITY_CAPABILITY_GRANTS,
      useExisting: DenyAllActivityCapabilityGrants,
    },
  ],
  exports: [LearnerRecordReader],
})
export class LearnerRecordsModule {}
