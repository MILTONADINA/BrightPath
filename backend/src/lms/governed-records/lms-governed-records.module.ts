import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { LMS_DISCUSSION_CONTRIBUTIONS } from '../lms-discussion-contribution.port';
import { LmsDiscussionLegacyContributionAdapter } from '../lms-discussion-legacy-contribution.adapter';
import { lmsOfflineProfileProvider } from '../lms-offline-profile';
import { LmsGovernedAuthority } from './lms-governed-authority';
import { LmsGovernedRecordsReadsController } from './lms-governed-records-reads.controller';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import { LmsGovernedRecordsController } from './lms-governed-records.controller';
import { LmsGovernedRecordsService } from './lms-governed-records.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    LmsGovernedRecordsController,
    LmsGovernedRecordsReadsController,
  ],
  providers: [
    LmsGovernedAuthority,
    LmsGovernedRecordsService,
    LmsGovernedRecordsReads,
    lmsOfflineProfileProvider,
    {
      provide: LMS_DISCUSSION_CONTRIBUTIONS,
      useClass: LmsDiscussionLegacyContributionAdapter,
    },
  ],
})
export class LmsGovernedRecordsModule {}
