import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LearnerMembershipBatchDto } from './dto/learner-membership.dto';
import {
  intentReusedWithDifferentRequest,
  membershipResourceNotFound,
  provenNoEffect,
} from './learner-membership-errors.helper';
import { LearnerMembershipScope } from './learner-membership-scope.service';
import { batchReport } from './progression-batch-item.helper';

/** Registers the batch and every item with its stable identity, or replays an earlier registration. */
export async function register(
  tx: Prisma.TransactionClient,
  scope: LearnerMembershipScope,
  dto: LearnerMembershipBatchDto,
  digest: string,
): Promise<string> {
  const replay = await tx.progression_batches.findFirst({
    where: { tenant_id: scope.tenantId, intent_id: dto.intent_id },
    select: { id: true, organization_id: true, request_digest: true },
  });
  if (replay) {
    if (
      replay.request_digest !== digest ||
      replay.organization_id !== scope.organizationId
    ) {
      throw intentReusedWithDifferentRequest();
    }
    return replay.id;
  }
  const decisionIds = dto.items.map((item) => item.decision_id);
  const found = await tx.progression_decisions.count({
    where: {
      id: { in: decisionIds },
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
  });
  if (found !== new Set(decisionIds).size) throw membershipResourceNotFound();
  const reused = await tx.progression_batch_items.count({
    where: {
      tenant_id: scope.tenantId,
      item_intent_id: { in: dto.items.map((item) => item.item_intent_id) },
    },
  });
  if (reused > 0) throw intentReusedWithDifferentRequest();

  const batch = await tx.progression_batches.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      status: 'interrupted', // until every item has an outcome (derived; never process memory)
      item_count: dto.items.length,
      created_by: scope.actorId,
      intent_id: dto.intent_id,
      request_digest: digest,
    },
    select: { id: true },
  });
  await tx.progression_batch_items.createMany({
    data: dto.items.map((item, position) => ({
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      batch_id: batch.id,
      decision_id: item.decision_id,
      item_intent_id: item.item_intent_id,
      position,
    })),
  });
  return batch.id;
}

export async function requireBatch(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  batchId: string,
) {
  const batch = await prisma.progression_batches.findFirst({
    where: {
      id: batchId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { id: true },
  });
  if (!batch) throw provenNoEffect(membershipResourceNotFound());
}

export async function view(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  batchId: string,
) {
  const items = await prisma.progression_batch_items.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      batch_id: batchId,
    },
    orderBy: { position: 'asc' },
    take: 100,
    select: {
      decision_id: true,
      item_intent_id: true,
      effect_id: true,
      outcome: true,
      outcome_reason: true,
    },
  });
  return batchReport(
    batchId,
    items.map((item) => ({
      ...item,
      effect_id: item.effect_id ?? null,
      outcome: item.outcome ?? null,
      outcome_reason: item.outcome_reason ?? null,
    })),
  );
}
