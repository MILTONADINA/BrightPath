import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  LearnerMembershipTransferCompensationDto,
  LearnerMembershipTransferDecisionDto,
  LearnerMembershipTransferHandoverDto,
  LearnerMembershipTransferListQueryDto,
  LearnerMembershipTransferOpenDto,
} from './dto/learner-membership-transfer.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  intentReusedWithDifferentRequest,
  provenNoEffect,
} from './learner-membership-errors.helper';
import { LearnerMembershipScope } from './learner-membership-scope.service';
import {
  assertLearnerAtLeaf,
  closeMembership,
  loadActiveMembership,
} from './learner-membership-transition.helper';
import {
  HANDOVER_STAGE,
  SAGA_SELECT,
  advanceTransferSaga,
  loadSaga,
  sagaView,
  todayAsDate,
} from './transfer-saga.helper';

/** Stage bodies of TransferSagaService; authority is resolved by the service first. */
export const noEffect = (error: unknown): never => {
  throw provenNoEffect(error);
};

export async function openInTx(
  tx: Prisma.TransactionClient,
  scope: LearnerMembershipScope,
  tenantId: string,
  actorId: string,
  dto: LearnerMembershipTransferOpenDto,
  learnerId: string | null,
  digest: string,
) {
  const replay = await tx.transfer_sagas.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
    select: { ...SAGA_SELECT, organization_id: true, request_digest: true },
  });
  if (replay) {
    if (
      replay.request_digest !== digest ||
      replay.organization_id !== scope.organizationId
    ) {
      throw intentReusedWithDifferentRequest();
    }
    return sagaView(replay);
  }
  if (learnerId) await assertLearnerAtLeaf(tx, scope, learnerId);
  const saga = await tx.transfer_sagas.create({
    data: {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
      direction: dto.direction,
      learner_id: learnerId,
      counterpart_ref: dto.counterpart_ref,
      state: 'requested',
      created_by: actorId,
      intent_id: dto.intent_id,
      request_digest: digest,
    },
    select: SAGA_SELECT,
  });
  await writeLearnerMembershipAudit(
    tx,
    scope,
    'transfer.stage.advanced',
    'TransferSaga',
    saga.id,
    {
      stage: 'request',
      to_state: 'requested',
      direction: saga.direction,
      intent_id: dto.intent_id,
    },
  );
  return sagaView(saga);
}

export async function decideStage(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  sagaId: string,
  side: 'source_decision' | 'destination_decision',
  dto: LearnerMembershipTransferDecisionDto,
) {
  const saga = await advanceTransferSaga(prisma, scope, {
    sagaId,
    stage: side,
    outcome: dto.decision,
    evidenceRef: dto.evidence_ref,
    intentId: dto.intent_id,
    digest: idempotencyFingerprint(`transfer-${side}`, {
      saga_id: sagaId,
      decision: dto.decision,
      evidence_ref: dto.evidence_ref,
    }),
  });
  return sagaView(saga);
}

export async function handoverStage(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  tenantId: string,
  sagaId: string,
  dto: LearnerMembershipTransferHandoverDto,
) {
  const { stage, outcome } = HANDOVER_STAGE[dto.step];
  const saga = await advanceTransferSaga(prisma, scope, {
    sagaId,
    stage,
    outcome,
    evidenceRef: dto.evidence_ref,
    intentId: dto.intent_id,
    digest: idempotencyFingerprint('transfer-handover', {
      saga_id: sagaId,
      step: dto.step,
      evidence_ref: dto.evidence_ref,
    }),
    effect: async (tx, current) => {
      if (
        current.direction !== 'out' ||
        dto.step !== 'source_closed' ||
        !current.learner_id
      )
        return;
      const active = await loadActiveMembership(tx, scope, current.learner_id);
      await closeMembership(
        tx,
        scope,
        active.id,
        'transferred_out',
        await todayAsDate(prisma, tenantId),
        current.id,
        current.learner_id,
      );
    },
  });
  return sagaView(saga);
}

export async function compensateStage(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  sagaId: string,
  dto: LearnerMembershipTransferCompensationDto,
) {
  const saga = await advanceTransferSaga(prisma, scope, {
    sagaId,
    stage: 'compensation',
    outcome: dto.reason_class,
    evidenceRef: dto.evidence_ref,
    intentId: dto.intent_id,
    digest: idempotencyFingerprint('transfer-compensation', {
      saga_id: sagaId,
      reason_class: dto.reason_class,
      evidence_ref: dto.evidence_ref,
    }),
  });
  return sagaView(saga);
}

export async function readSaga(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  sagaId: string,
) {
  const saga = await loadSaga(prisma, scope, sagaId).catch(noEffect);
  const stages = await prisma.transfer_stages.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      saga_id: saga.id,
    },
    orderBy: { created_at: 'asc' },
    take: 101,
    select: {
      stage: true,
      outcome: true,
      from_state: true,
      to_state: true,
      created_at: true,
    },
  });
  return {
    ...sagaView(saga),
    stages: stages
      .slice(0, 100)
      .map((s) => ({ ...s, created_at: s.created_at.toISOString() })),
    stages_complete: stages.length <= 100,
  };
}

export async function listSagas(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  query: LearnerMembershipTransferListQueryDto,
) {
  const limit = Math.min(query.limit ?? 25, 100);
  const rows = await prisma.transfer_sagas.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...(query.state ? { state: query.state } : {}),
      ...(query.direction ? { direction: query.direction } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
    select: SAGA_SELECT,
  });
  const page = rows.slice(0, limit);
  return {
    data: page.map(sagaView),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    complete: rows.length <= limit,
  };
}
