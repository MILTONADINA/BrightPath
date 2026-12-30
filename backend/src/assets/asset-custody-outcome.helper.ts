import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { type AssetStockCapability } from '../common/capabilities/asset-stock.capabilities';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { PrismaService } from '../prisma/prisma.service';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { type AssetLeafContext, leafCovers } from './asset-stock-model.helper';
import {
  type AssetStockModelOutcome,
  type AssetStockModelOutcomeDto,
} from './dto/asset-stock-model.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/** FR-007: each explicit outcome is its own operation and capability. */
export const OUTCOME_CAPABILITY: Record<
  AssetStockModelOutcome,
  AssetStockCapability
> = {
  REJECTED: 'asset.custody.outcome.reject',
  CANCELLED: 'asset.custody.outcome.cancel',
  INDETERMINATE: 'asset.custody.outcome.mark-indeterminate',
};

type Db = Prisma.TransactionClient | PrismaService;

function handoverNotFound(): DomainException {
  return new DomainException(
    ErrorCode.ASSET_CUSTODY_HANDOVER_NOT_FOUND,
    'Custody handover not found.',
  );
}

/**
 * A handover is visible only when one of its two legs lies in the caller's
 * school leaves (tenant AND leaf predicate). Anything else is a 404.
 */
export async function findScopedHandover(
  db: Db,
  ctx: AssetLeafContext,
  handoverId: string,
) {
  const handover = await db.asset_custody_handovers.findFirst({
    where: {
      id: handoverId,
      tenant_id: ctx.tenantId,
      OR: [
        { source_organization_id: { in: ctx.leafIds } },
        { destination_organization_id: { in: ctx.leafIds } },
      ],
    },
  });
  if (!handover) throw handoverNotFound();
  return handover;
}

type OutcomeRow = Prisma.asset_custody_handover_outcomesGetPayload<object>;

export function outcomeView(row: OutcomeRow, replayed: boolean) {
  return {
    id: row.id,
    handover_id: row.handover_id,
    outcome: row.outcome,
    reason: row.reason,
    created_by: row.created_by,
    created_at: row.created_at.toISOString(),
    replayed,
  };
}

/** GET /assets/custody-handovers/:id: the handover, its two legs and outcome. */
export async function readHandover(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  handoverId: string,
) {
  return prisma.$transaction(async (tx) => {
    const handover = await findScopedHandover(tx, ctx, handoverId);
    const [legs, outcome] = await Promise.all([
      tx.asset_custody_events.findMany({
        where: {
          tenant_id: ctx.tenantId,
          handover_id: handover.id,
          asset_id: handover.asset_id,
        },
        orderBy: { version_no: 'asc' },
        take: 2,
      }),
      tx.asset_custody_handover_outcomes.findFirst({
        where: { tenant_id: ctx.tenantId, handover_id: handover.id },
      }),
    ]);
    return {
      id: handover.id,
      asset_id: handover.asset_id,
      base_custody_version: handover.base_custody_version,
      source_organization_id: handover.source_organization_id,
      destination_organization_id: handover.destination_organization_id,
      status: outcome?.outcome ?? 'RECEIVED',
      legs: legs.map((leg) => ({
        id: leg.id,
        version_no: leg.version_no,
        event_type: leg.event_type,
        handover_id: leg.handover_id,
        organization_id: leg.organization_id,
        created_by: leg.created_by,
        created_at: leg.created_at.toISOString(),
      })),
      outcome: outcome ? outcomeView(outcome, false) : null,
      created_at: handover.created_at.toISOString(),
    };
  });
}

export function outcomeDigest(
  handoverId: string,
  dto: AssetStockModelOutcomeDto,
): string {
  return idempotencyFingerprint('asset.custody.handover.outcome', {
    handoverId,
    outcome: dto.outcome,
    reason: dto.reason,
  });
}

/**
 * FR-007 (BP-BLUEPRINT-0753-001): records one explicit, final outcome for a
 * handover. In one transaction:
 *   1. a replay of the intent with the same digest returns the stored outcome;
 *      a changed payload is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST (409);
 *   2. the handover must be inside the caller's leaves, and the caller must hold
 *      the outcome capability at BOTH legs' leaves (else 404, no existence leak);
 *   3. a handover already carrying an outcome refuses another: the same outcome
 *      under a new intent is ASSET.CUSTODY.OUTCOME_DUPLICATE, a different one is
 *      ASSET.CUSTODY.OUTCOME_FINAL (both 409);
 *   4. the outcome row and its audit row commit together.
 * Custody and legal ownership are not changed (FR-008).
 */
export async function recordHandoverOutcome(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  actorId: string,
  handoverId: string,
  dto: AssetStockModelOutcomeDto,
) {
  const digest = outcomeDigest(handoverId, dto);
  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await tx.asset_custody_handover_outcomes.findFirst({
        where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.intent_digest !== digest) {
          throw intentReusedWithDifferentRequest('custody handover outcome');
        }
        return outcomeView(prior, true);
      }
      const handover = await findScopedHandover(tx, ctx, handoverId);
      if (
        !leafCovers(ctx, handover.source_organization_id) ||
        !leafCovers(ctx, handover.destination_organization_id)
      ) {
        throw handoverNotFound();
      }
      const existing = await tx.asset_custody_handover_outcomes.findFirst({
        where: { tenant_id: ctx.tenantId, handover_id: handover.id },
      });
      if (existing) throw outcomeAlreadyRecorded(existing.outcome, dto.outcome);

      const row = await tx.asset_custody_handover_outcomes.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: handover.destination_organization_id,
          handover_id: handover.id,
          outcome: dto.outcome,
          reason: dto.reason,
          intent_id: dto.intent_id,
          intent_digest: digest,
          created_by: actorId,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: ctx.tenantId,
          school_id: handover.destination_organization_id,
          user_id: actorId,
          action: 'CREATE',
          resource_type: 'AssetCustodyHandover',
          resource_id: handover.id,
          changes: {
            event: 'asset.custody.outcome.recorded',
            outcome: dto.outcome,
            outcome_id: row.id,
          },
          status: 'success',
        },
      });
      return outcomeView(row, false);
    });
  } catch (error) {
    // A concurrent writer won the unique(tenant, handover) or (tenant, intent)
    // race: the outcome is final either way.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new DomainException(
        ErrorCode.ASSET_CUSTODY_OUTCOME_FINAL,
        'This handover already has a final outcome.',
      );
    }
    throw error;
  }
}

function outcomeAlreadyRecorded(
  stored: string,
  requested: AssetStockModelOutcome,
): DomainException {
  return stored === requested
    ? new DomainException(
        ErrorCode.ASSET_CUSTODY_OUTCOME_DUPLICATE,
        'This outcome is already recorded for the handover.',
      )
    : new DomainException(
        ErrorCode.ASSET_CUSTODY_OUTCOME_FINAL,
        'This handover already has a final outcome.',
        { outcome: stored },
      );
}
