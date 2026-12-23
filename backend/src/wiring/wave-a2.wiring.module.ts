import { Module } from '@nestjs/common';
import { ParticipationDefinitionLifecycleModule } from '../analytics/participation-definition-lifecycle.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { BillingModule } from '../billing/billing.module';
import { InstitutionRulesModule } from '../institution-rules/institution-rules.module';
import { LocalePolicyLifecycleModule } from '../locale-policy/locale-policy-lifecycle.module';

/**
 * Every module of wiring wave a2, mounted by one import in app.module: the
 * feature 24 record lifecycles, the subject catalogue (billing) and academic
 * programmes (institution rules) of feature 02, the feature 63 participation
 * definition ceremony, and the approver grant they ask. Mounting admits
 * nothing: every new operation stays refused in a release runtime.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    BillingModule,
    InstitutionRulesModule,
    LocalePolicyLifecycleModule,
    ParticipationDefinitionLifecycleModule,
  ],
})
export class WaveA2WiringModule {}
