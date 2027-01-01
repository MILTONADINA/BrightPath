import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { LearnerMembershipOperationGuard } from './learner-membership-operation.guard';
import {
  admittedLearnerMembershipOperations,
  ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
  LEARNER_MEMBERSHIP_ENABLED_OPERATIONS,
} from './learner-membership-operations';
import { ProgressionPoliciesController } from './progression-policies.controller';
import { ProgressionPolicyReferencesController } from './progression-policy-references.controller';
import { ProgressionPolicyReferencesService } from './progression-policy-references.service';
import { ProgressionPolicyVersionsService } from './progression-policy-versions.service';

/**
 * J165: the governed progression policy lifecycle, with the school-named
 * approver check bound as its approval gate. Ships dark: the compiled enabled
 * set is empty, so every route answers RELEASE.OPERATION.DISABLED.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    ProgressionPoliciesController,
    ProgressionPolicyReferencesController,
  ],
  providers: [
    LearnerMembershipOperationGuard,
    ProgressionPolicyVersionsService,
    ProgressionPolicyReferencesService,
    {
      provide: LEARNER_MEMBERSHIP_ENABLED_OPERATIONS,
      useFactory: () =>
        admittedLearnerMembershipOperations(
          ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
        ),
    },
  ],
  exports: [ProgressionPolicyVersionsService],
})
export class ProgressionPolicyModule {}
