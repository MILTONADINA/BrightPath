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
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { CounselingReferralsController } from './counseling-referrals.controller';
import { CounselingDisclosuresController } from './counseling-disclosures.controller';
import { CounselingDisclosuresReceivedController } from './counseling-disclosures-received.controller';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingSafeguardingController } from './counseling-safeguarding.controller';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CounselingPolicyController } from './counseling-policy.controller';
import { CounselingPolicyService } from './counseling-policy.service';
import { CounselingCasesController } from './counseling-cases.controller';
import { CounselingCaseOpenService } from './counseling-case-open.service';
import { CounselingCaseReassignService } from './counseling-case-reassign.service';
import { CounselingSupportPlanController } from './counseling-support-plan.controller';
import { CounselingSupportPlanService } from './counseling-support-plan.service';
import { CounselingSupportActionService } from './counseling-support-action.service';
import { CounselingSafetyActionController } from './counseling-safety-action.controller';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import { CounselingCaseSummaryController } from './counseling-case-summary.controller';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingShareRecheckService } from './counseling-share-recheck.service';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the counseling family (BP-DEPT-COUNSEL-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const COUNSELING_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-COUNSEL-001',
  [
    CounselingController,
    CounselingQueriesController,
    CounselingActionsController,
    WelfareRecordsController,
    CounselingCaseNotesController,
    CounselingReferralsController,
    CounselingDisclosuresController,
    CounselingDisclosuresReceivedController,
    CounselingSafeguardingController,
    CounselingPolicyController,
    CounselingCasesController,
    CounselingSupportPlanController,
    CounselingSafetyActionController,
    CounselingCaseSummaryController,
  ],
);

@Module({
  imports: [PrismaModule],
  controllers: [...COUNSELING_CONTROLLERS],
  providers: [
    CounselingSessionsService,
    CounselingSessionActionsService,
    WelfareRecordsService,
    CounselingCaseNotesService,
    CounselingReferralsService,
    CounselingDisclosureService,
    CounselingSafeguardingService,
    CounselingPolicyService,
    CounselingCaseOpenService,
    CounselingCaseReassignService,
    CounselingSupportPlanService,
    CounselingSupportActionService,
    CounselingSafetyActionService,
    CounselingCaseSummaryService,
    CounselingCapabilityService,
    CounselingLegacyAccessService,
    CounselingShareRecheckService,
  ],
  exports: [
    CounselingSessionsService,
    CounselingSessionActionsService,
    WelfareRecordsService,
  ],
})
export class CounselingModule {}
