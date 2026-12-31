import { Module } from '@nestjs/common';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  DenyAllActivityCapabilityGrants,
} from '../../activities/activities-capability-grants.port';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  DefaultLearnerRecordAuthority,
  LEARNER_RECORD_AUTHORITY,
} from './learner-record-authority.port';
import { LearnerRecordListService } from './learner-record-list.service';
import { NamedLearnerRecordAuthority } from './learner-record-named-authority';
import { LearnerRecordPublicationService } from './learner-record-publication.service';
import { LearnerRecordReader } from './learner-record-reader';
import { LearnerRecordController } from './learner-record.controller';
import { LearnerRecordsService } from './learner-records.service';

/**
 * Feature 03 learner records. Publishing asks the school-named approver grant;
 * drafting stays refused until a capability grant source is bound here.
 * StudentsModule and ActivitiesModule import this module for their readers.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [LearnerRecordController],
  providers: [
    LearnerRecordsService,
    LearnerRecordPublicationService,
    LearnerRecordListService,
    LearnerRecordReader,
    DefaultLearnerRecordAuthority,
    SchoolNamedApprovers,
    NamedLearnerRecordAuthority,
    {
      provide: LEARNER_RECORD_AUTHORITY,
      useExisting: NamedLearnerRecordAuthority,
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
