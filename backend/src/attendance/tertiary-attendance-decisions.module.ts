import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { TertiaryRuleApproverGuard } from './tertiary-rule-approver.guard';
import { TertiaryRuleLifecycleController } from './tertiary-rule-lifecycle.controller';
import { TertiaryRuleReadsController } from './tertiary-rule-reads.controller';
import { TertiaryAttendanceDecisionsController } from './tertiary-attendance-decisions.controller';
import { TertiaryAttendancePolicyController } from './tertiary-attendance-policy.controller';
import { TertiaryAttendanceActivationController } from './tertiary-attendance-activation.controller';
import { TertiaryAttendanceExceptionsController } from './tertiary-attendance-exceptions.controller';
import { TertiaryAttendanceNoticesController } from './tertiary-attendance-notices.controller';
import { TertiaryFeaturePhoneController } from './tertiary-feature-phone.controller';
import { TertiaryEligibilityService } from './tertiary-eligibility.service';
import { TertiaryExamEligibilityService } from './tertiary-exam-eligibility.service';
import { TertiaryLatePolicyService } from './tertiary-late-policy.service';
import { TertiaryEngagementService } from './tertiary-engagement.service';
import { TertiaryActivationEvidenceService } from './tertiary-activation-evidence.service';
import { TertiaryExceptionsService } from './tertiary-exceptions.service';
import { TertiaryAppealsService } from './tertiary-appeals.service';
import { TertiaryNoticesService } from './tertiary-notices.service';
import { TertiaryExcusesService } from './tertiary-excuses.service';
import { TertiaryFeaturePhoneService } from './tertiary-feature-phone.service';
import { FEATURE_PHONE_PROVIDER_ADAPTERS } from './tertiary-feature-phone.adapter';
import { TertiaryNoticeDispatchService } from './tertiary-notice-dispatch.service';
import { TertiaryNoticeDispatchCronController } from './tertiary-notice-dispatch-cron.controller';
import { NOTICE_DISPATCH_ADAPTERS } from './tertiary-notice-dispatch.adapter';

/**
 * BPB-TERTIARY-ATTENDANCE-DECISIONS (feature 86). Lives beside the school
 * AttendanceModule and the configured-session layer and shares none of their
 * write paths. No operation is in the FIRST_SCHOOL_PORTAL_V1 manifest; grants
 * are deny-by-default and no SMS/USSD or notice-dispatch provider adapter is
 * registered.
 */
@Module({
  imports: [ApproverGrantsModule],
  controllers: [
    TertiaryRuleLifecycleController,
    TertiaryRuleReadsController,
    TertiaryAttendanceDecisionsController,
    TertiaryAttendancePolicyController,
    TertiaryAttendanceActivationController,
    TertiaryAttendanceExceptionsController,
    TertiaryAttendanceNoticesController,
    TertiaryFeaturePhoneController,
    TertiaryNoticeDispatchCronController,
  ],
  providers: [
    TertiaryRuleApproverGuard,
    TertiaryEligibilityService,
    TertiaryExamEligibilityService,
    TertiaryLatePolicyService,
    TertiaryEngagementService,
    TertiaryActivationEvidenceService,
    TertiaryExceptionsService,
    TertiaryAppealsService,
    TertiaryNoticesService,
    TertiaryExcusesService,
    TertiaryFeaturePhoneService,
    { provide: FEATURE_PHONE_PROVIDER_ADAPTERS, useValue: [] },
    TertiaryNoticeDispatchService,
    { provide: NOTICE_DISPATCH_ADAPTERS, useValue: [] },
  ],
})
export class TertiaryAttendanceDecisionsModule {}
