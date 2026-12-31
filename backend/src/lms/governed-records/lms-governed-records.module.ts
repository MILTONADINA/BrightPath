import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LMS_DISCUSSION_CONTRIBUTIONS } from '../lms-discussion-contribution.port';
import { LmsDiscussionLegacyContributionAdapter } from '../lms-discussion-legacy-contribution.adapter';
import { LmsGovernedAuthorityService } from './lms-governed-authority';
import { LmsGovernedRecordsReadsController } from './lms-governed-records-reads.controller';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import {
  LMS_GOVERNED_ADMISSION,
  LMS_GOVERNED_AUTHORITY,
  REFUSE_GOVERNED_ADMISSION,
} from './lms-governed-records.contract';
import { LmsGovernedRecordsController } from './lms-governed-records.controller';
import { LmsGovernedRecordsService } from './lms-governed-records.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule, LmsApproverBindingsModule],
  controllers: [
    LmsGovernedRecordsController,
    LmsGovernedRecordsReadsController,
  ],
  providers: [
    LmsGovernedRecordsService,
    LmsGovernedRecordsReads,
    { provide: LMS_GOVERNED_AUTHORITY, useClass: LmsGovernedAuthorityService },
    // No governed operation is admitted by this release.
    { provide: LMS_GOVERNED_ADMISSION, useValue: REFUSE_GOVERNED_ADMISSION },
    {
      provide: LMS_DISCUSSION_CONTRIBUTIONS,
      useClass: LmsDiscussionLegacyContributionAdapter,
    },
  ],
})
export class LmsGovernedRecordsModule {}
