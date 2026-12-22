import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import {
  DenyAllLearnerMembershipCapabilityGrants,
  LEARNER_MEMBERSHIP_CAPABILITY_GRANTS,
} from './learner-membership-capability-grants.port';
import {
  LearnerMembershipOperationGuard,
  LegacyMembershipTransitionGuard,
} from './learner-membership-operation.guard';
import {
  admittedLearnerMembershipOperations,
  ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
  LEARNER_MEMBERSHIP_ENABLED_OPERATIONS,
} from './learner-membership-operations';
import { LearnerMembershipScopeService } from './learner-membership-scope.service';
import { ProgressionBatchService } from './progression-batch.service';
import { ProgressionBatchesController } from './progression-batches.controller';
import { ProgressionCorrectionService } from './progression-correction.service';
import { ProgressionDecisionService } from './progression-decision.service';
import { ProgressionDecisionsController } from './progression-decisions.controller';
import { ProgressionReadService } from './progression-read.service';
import { ProgressionReentryService } from './progression-reentry.service';
import { ProgressionPolicyVersionsService } from './progression-policy-versions.service';
import {
  APPROVED_HANDOVER_FIELDS,
  LEARNER_MEMBERSHIP_HANDOVER_FIELDS,
} from './transfer-handover-fields';
import { TransferHandoverService } from './transfer-handover.service';
import { TransferInService } from './transfer-in.service';
import {
  SandboxTransferCounterpart,
  TRANSFER_COUNTERPART,
} from './transfer-saga.helper';
import { TransferSagaService } from './transfer-saga.service';
import { TransfersController } from './transfers.controller';

/**
 * Feature 22 (BPA-LEARNER-MEMBERSHIP): reasoned progression decisions,
 * corrections, re-entry, durable batches and the external transfer saga.
 * Ships dark: the admitted-operation set and the capability grants are empty.
 * Every effectful route requires an Idempotency-Key and runs under the global
 * IdempotencyInterceptor (AppModule APP_INTERCEPTOR); the legacy transition
 * guard is global so it answers before any controller guard reads data.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ProgressionDecisionsController,
    ProgressionBatchesController,
    TransfersController,
  ],
  providers: [
    LearnerMembershipOperationGuard,
    LearnerMembershipScopeService,
    ProgressionDecisionService,
    ProgressionCorrectionService,
    ProgressionReentryService,
    ProgressionPolicyVersionsService,
    ProgressionReadService,
    ProgressionBatchService,
    TransferSagaService,
    TransferInService,
    TransferHandoverService,
    {
      provide: LEARNER_MEMBERSHIP_ENABLED_OPERATIONS,
      useFactory: () =>
        admittedLearnerMembershipOperations(
          ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
        ),
    },
    {
      provide: LEARNER_MEMBERSHIP_CAPABILITY_GRANTS,
      useClass: DenyAllLearnerMembershipCapabilityGrants,
    },
    {
      provide: LEARNER_MEMBERSHIP_HANDOVER_FIELDS,
      useValue: APPROVED_HANDOVER_FIELDS,
    },
    // Sandbox only: no live counterpart adapter is specified (open question).
    { provide: TRANSFER_COUNTERPART, useClass: SandboxTransferCounterpart },
    { provide: APP_GUARD, useClass: LegacyMembershipTransitionGuard },
  ],
})
export class LearnerMembershipModule {}
