import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { LearnerMembershipModule } from '../learner-membership/learner-membership.module';
import { ProgressionPolicyModule } from '../learner-membership/progression-policy.module';

/**
 * Wiring wave n: J165, the governed progression_policy_versions lifecycle,
 * beside the learner membership that cites those versions and the school-named
 * approver grants that gate their approval. Connecting it admits no operation.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    LearnerMembershipModule,
    ProgressionPolicyModule,
  ],
})
export class WaveNWiringModule {}
