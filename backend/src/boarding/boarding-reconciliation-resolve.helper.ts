import { createHash } from 'crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { actorDormitoryGrants } from './boarding-placement-list.helper';
import {
  findReconciliationItem,
  itemRecorders,
  type ReconciliationDraft,
} from './boarding-reconciliation-items.helper';
import { BOARDING_RECONCILIATION_SOURCE } from './dto/reconciliation-item.dto';
import {
  type BoardingReconciliationResolutionFactDto,
  type BoardingResolveReconciliationDto,
  resolutionClosesItem,
} from './dto/resolve-reconciliation.dto';

/**
 * POST /boarding/reconciliation-items/{id}/resolve (BP-BOARDING-OCCUPANCY-001,
 * BP-BOARDING-RETURN-001; US-06.3 / FR-003, US-06.8 / FR-008).
 *
 * Authority (O-06-2): an unrevoked BOARDING_OCCUPANCY grant for the learner's
 * dormitory, never a role label, and never an actor who recorded either side
 * of the item. Order: scope and capability, then intent replay, then the open
 * and base_version checks, so a retried success replays instead of answering
 * STALE_VERSION.
 *
 * Effect: one append-only resolution fact and its audit fact in the same
 * transaction. No observation, departure, return, leave, incident or health
 * row is edited. A closing resolution of a return discrepancy also marks the
 * discrepancy resolved so the legacy /boarding/return-discrepancies list
 * agrees; the discrepancy's observed fields are untouched.
 */

const FACT_SELECT = {
  id: true,
  item_id: true,
  item_source: true,
  version: true,
  resolution: true,
  closes_item: true,
  resolved_by: true,
  resolved_at: true,
  intent_id: true,
  effect_digest: true,
} as const;

type FactRow = Prisma.boarding_reconciliation_resolutionsGetPayload<{
  select: typeof FACT_SELECT;
}>;

function toFact(row: FactRow): BoardingReconciliationResolutionFactDto {
  return {
    id: row.id,
    item_id: row.item_id,
    item_source: row.item_source,
    version: row.version,
    resolution: row.resolution,
    closes_item: row.closes_item,
    resolved_by: row.resolved_by,
    resolved_at: row.resolved_at,
    intent_id: row.intent_id,
  };
}

export function reconciliationResolutionDigest(
  actorId: string,
  itemId: string,
  dto: BoardingResolveReconciliationDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        actorId,
        itemId,
        dto.resolution,
        dto.reason,
        dto.base_version,
      ]),
    )
    .digest('hex');
}

function itemNotFound() {
  return new NotFoundException('Reconciliation item not found');
}

function intentReused() {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'Intent id was used for another reconciliation resolution',
  });
}

function alreadyResolved() {
  return new DomainException(
    ErrorCode.BOARDING_RECONCILIATION_ALREADY_RESOLVED,
    'The reconciliation item is no longer open',
  );
}

function staleVersion(current: number | null) {
  return new DomainException(
    ErrorCode.BOARDING_RECONCILIATION_STALE_VERSION,
    'The reconciliation item changed since it was read',
    current === null ? undefined : { current_version: current },
  );
}

async function replayedFact(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  intentId: string,
  itemId: string,
  digest: string,
): Promise<BoardingReconciliationResolutionFactDto | null> {
  const stored = await db.boarding_reconciliation_resolutions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: intentId,
    },
    select: FACT_SELECT,
  });
  if (!stored) return null;
  if (stored.item_id === itemId && stored.effect_digest === digest) {
    return toFact(stored);
  }
  throw intentReused();
}

async function appendResolution(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  item: ReconciliationDraft,
  dto: BoardingResolveReconciliationDto,
  digest: string,
): Promise<BoardingReconciliationResolutionFactDto> {
  const replay = await replayedFact(
    tx,
    tenantId,
    item.organization_id,
    dto.intent_id,
    item.id,
    digest,
  );
  if (replay) return replay;
  if (!item.sourceOpen) throw alreadyResolved();
  const latest = await tx.boarding_reconciliation_resolutions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: item.organization_id,
      item_source: item.source,
      item_id: item.id,
    },
    select: { version: true, closes_item: true },
    orderBy: { version: 'desc' },
  });
  if (latest?.closes_item) throw alreadyResolved();
  const current = latest?.version ?? 0;
  if (dto.base_version !== current) throw staleVersion(current);

  const closes = resolutionClosesItem(dto.resolution);
  const fact = await tx.boarding_reconciliation_resolutions.create({
    data: {
      tenant_id: tenantId,
      organization_id: item.organization_id,
      item_source: item.source,
      item_id: item.id,
      learner_id: item.learner_id,
      dormitory_id: item.dormitory_id,
      version: current + 1,
      resolution: dto.resolution,
      closes_item: closes,
      reason: dto.reason,
      intent_id: dto.intent_id,
      effect_digest: digest,
      resolved_by: actorId,
    },
    select: FACT_SELECT,
  });
  if (
    closes &&
    item.source === BOARDING_RECONCILIATION_SOURCE.RETURN_DISCREPANCY
  ) {
    const closed = await tx.boarding_return_discrepancies.updateMany({
      where: {
        id: item.id,
        tenant_id: tenantId,
        organization_id: item.organization_id,
        status: 'open',
      },
      data: {
        status: 'resolved',
        resolution_note: dto.reason,
        resolved_by: actorId,
        resolved_at: fact.resolved_at,
      },
    });
    if (closed.count === 0) throw alreadyResolved();
  }
  // The audit fact carries ids and the closed-set value only; the free-text
  // reason may hold welfare detail and stays in the restricted fact.
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: 'boarding.reconciliation.resolve',
      resource_type: 'boarding_reconciliation_item',
      resource_id: item.id,
      changes: {
        organization_id: item.organization_id,
        item_source: item.source,
        resolution_id: fact.id,
        version: fact.version,
        resolution: fact.resolution,
        closes_item: fact.closes_item,
      },
      status: 'success',
    },
  });
  return toFact(fact);
}

export async function resolveReconciliationItem(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  itemId: string,
  dto: BoardingResolveReconciliationDto,
  scope: ActorOrganizationScope,
): Promise<BoardingReconciliationResolutionFactDto> {
  const grants = await actorDormitoryGrants(prisma, tenantId, actorId, scope);
  const item = await findReconciliationItem(
    prisma,
    tenantId,
    scope,
    grants,
    itemId,
  );
  // Unknown id, other tenant or school, unplaced learner and a missing
  // occupancy grant all answer the same not-found (INV-AUTHZ-025).
  if (
    !item ||
    grants.occupancy.get(item.dormitory_id) !== item.organization_id
  ) {
    throw itemNotFound();
  }
  if (itemRecorders(item).includes(actorId)) {
    throw new DomainException(
      ErrorCode.BOARDING_RECONCILIATION_CONFLICTED_RESOLVER,
      'An actor who recorded a side of this item cannot resolve it',
    );
  }
  const digest = reconciliationResolutionDigest(actorId, item.id, dto);
  try {
    return await prisma.$transaction(
      (tx) => appendResolution(tx, tenantId, actorId, item, dto, digest),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002' || error.code === 'P2034') {
        // A lost race. A same-intent winner (unique key or serialization
        // failure) is replayed when the payload matches and refused when it
        // does not; otherwise another resolver moved the version on.
        const winner = await replayedFact(
          prisma,
          tenantId,
          item.organization_id,
          dto.intent_id,
          item.id,
          digest,
        );
        if (winner) return winner;
        const target = JSON.stringify(error.meta?.target ?? '');
        if (error.code === 'P2002' && /intent/.test(target)) {
          throw intentReused();
        }
        throw staleVersion(null);
      }
    }
    throw error;
  }
}
