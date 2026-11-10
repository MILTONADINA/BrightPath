import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CounselingController } from './counseling.controller';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingActionsController } from './counseling-actions.controller';
import { WelfareRecordsController } from './welfare-records.controller';
import { CounselingSessionsService } from './counseling-sessions.service';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { WelfareRecordsService } from './welfare-records.service';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingReferralsController } from './counseling-referrals.controller';
import { CounselingDisclosuresController } from './counseling-disclosures.controller';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingSafeguardingController } from './counseling-safeguarding.controller';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CounselingPolicyController } from './counseling-policy.controller';
import { CounselingPolicyService } from './counseling-policy.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    CounselingController,
    CounselingQueriesController,
    CounselingActionsController,
    WelfareRecordsController,
    CounselingCaseNotesController,
    CounselingReferralsController,
    CounselingDisclosuresController,
    CounselingSafeguardingController,
    CounselingPolicyController,
  ],
  providers: [
    CounselingSessionsService,
    CounselingSessionActionsService,
    WelfareRecordsService,
    CounselingCaseNotesService,
    CounselingReferralsService,
    CounselingDisclosureService,
    CounselingSafeguardingService,
    CounselingPolicyService,
    CounselingCapabilityService,
  ],
  exports: [
    CounselingSessionsService,
    CounselingSessionActionsService,
    WelfareRecordsService,
  ],
})
export class CounselingModule {}
