/**
 * Wave f registration: every module of this wave behind one import.
 * Registration admits nothing: each route stays refused in a release runtime
 * until a signed manifest admits its catalogue entry.
 */
import { Module } from '@nestjs/common';
import { KcseResultsModule } from '../analytics/governed-kcse-results.module';
import { KcseAnalyticsModule } from '../analytics/kcse-analytics.module';
import { TertiaryAttendanceDecisionsModule } from '../attendance/tertiary-attendance-decisions.module';
import { EvidenceHoldsModule } from '../files/usage/governed-evidence-holds.module';
import { ProviderCallbackAccountsModule } from '../integrations/governed-callback-accounts.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { LmsAccessGrantsModule } from '../lms/access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from '../lms/evidence/lms-evidence.module';
import { LmsGovernanceModule } from '../lms/governance/lms-governance.module';
import { LmsGovernedRecordsModule } from '../lms/governed-records/lms-governed-records.module';
import { LmsApproverBindingsModule } from '../lms/lms-approver-bindings.module';
import { JobRetentionPoliciesModule } from '../queues/governed-job-retention.module';
import { WebhookRetentionPoliciesModule } from '../queues/governed-webhook-retention.module';
import { OperationCatalogueEntriesModule } from '../release-control/governed-operation-catalogue.module';
import { TertiaryAttendanceModule } from '../tertiary-attendance/tertiary-attendance.module';

@Module({
  imports: [
    // platform operations (feature 55)
    ProviderCallbackAccountsModule,
    EvidenceHoldsModule,
    OperationCatalogueEntriesModule,
    WebhookRetentionPoliciesModule,
    JobRetentionPoliciesModule,
    KcseResultsModule,
    IntegrationsModule,
    KcseAnalyticsModule,
    // LMS lifecycles
    LmsApproverBindingsModule,
    LmsGovernanceModule,
    LmsAccessGrantsModule,
    LmsEvidenceModule,
    LmsGovernedRecordsModule,
    // tertiary attendance
    TertiaryAttendanceModule,
    TertiaryAttendanceDecisionsModule,
  ],
})
export class WaveFWiringModule {}
