import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { PrismaService } from '../prisma/prisma.service';
import { findLeafAsset } from './asset-acquisition.helper';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { isUniqueViolation } from './assets-identity.helper';
import {
  type AssetLeafContext,
  decodeCursor,
  encodeCursor,
  pageSize,
} from './asset-stock-model.helper';
import {
  AssetEvidenceConditionEventDto,
  AssetEvidencePageQueryDto,
} from './dto/asset-evidence.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient | PrismaService;

/**
 * FR-004 (BP-BLUEPRINT-0751-001): condition and location are versioned. A
 * change is a new append-only row at base_version + 1; the asset's legacy
 * `condition`/`location` columns are a server-written projection of the latest
 * version, updated in the same transaction and never by PATCH /assets/:id.
 */

function staleCondition(current: number): DomainException {
  return new DomainException(
    ErrorCode.ASSET_CONDITION_STALE,
    'This asset changed while you were working. Reload to see the latest.',
    { current_version: current },
  );
}

/** Binds a replayed intent_id to its exact payload (namespace per operation). */
export function conditionEventDigest(
  assetId: string,
  dto: AssetEvidenceConditionEventDto,
): string {
  return idempotencyFingerprint('asset.condition.append', {
    assetId,
    baseVersion: dto.baseVersion,
    condition: dto.condition ?? null,
    location: dto.location ?? null,
    reason: dto.reason ?? null,
  });
}

interface ConditionRow {
  id: string;
  version_no: number;
  base_version: number | null;
  event_type: string;
  condition: string | null;
  location: string | null;
  reason: string | null;
  organization_id: string;
  created_by: string | null;
  created_at: Date;
}

export function toConditionView(row: ConditionRow) {
  return {
    id: row.id,
    version_no: row.version_no,
    base_version: row.base_version,
    event_type: row.event_type,
    condition: row.condition,
    location: row.location,
    reason: row.reason,
    organization_id: row.organization_id,
    created_by: row.created_by,
    created_at: row.created_at.toISOString(),
  };
}

async function priorIntent(db: Db, tenantId: string, intentId: string) {
  return db.asset_condition_events.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
}

function replayOrRefuse(
  prior: ConditionRow & { intent_digest: string | null; asset_id: string },
  assetId: string,
  digest: string,
) {
  if (prior.asset_id !== assetId || prior.intent_digest !== digest) {
    throw intentReusedWithDifferentRequest('condition or location change');
  }
  return { ...toConditionView(prior), replayed: true };
}

/**
 * POST /assets/:id/condition-events, in one transaction:
 *   1. a replayed intent returns the recorded version (same digest) or is
 *      refused (changed payload, 409);
 *   2. the asset must be in one of the caller's leaves and in an enabled class;
 *   3. the latest version must equal baseVersion, else ASSET.CONDITION.STALE
 *      (409) and nothing is written;
 *   4. the new version (base + 1), the projection and the audit row commit
 *      together. A concurrent writer that wins the same base makes the insert
 *      lose unique(asset_id, version_no), which is answered as stale too.
 */
export async function appendConditionEvent(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  actorId: string,
  assetId: string,
  dto: AssetEvidenceConditionEventDto,
) {
  const digest = conditionEventDigest(assetId, dto);
  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await priorIntent(tx, ctx.tenantId, dto.intent_id);
      if (prior) return replayOrRefuse(prior, assetId, digest);

      const asset = await findLeafAsset(tx, ctx, assetId);
      const category = asset.asset_category_id
        ? await tx.asset_categories.findFirst({
            where: { id: asset.asset_category_id, tenant_id: ctx.tenantId },
            select: { asset_class_code: true },
          })
        : null;
      assertAssetClassEnabled(category?.asset_class_code ?? null);

      const latest = await tx.asset_condition_events.findFirst({
        where: { tenant_id: ctx.tenantId, asset_id: asset.id },
        orderBy: { version_no: 'desc' },
      });
      const current = latest?.version_no ?? 0;
      if (current !== dto.baseVersion) throw staleCondition(current);

      const condition =
        dto.condition ?? latest?.condition ?? asset.condition ?? null;
      const location =
        dto.location ?? latest?.location ?? asset.location ?? null;
      const event = await tx.asset_condition_events.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: asset.organization_id,
          asset_id: asset.id,
          version_no: current + 1,
          base_version: current,
          event_type: 'CHANGED',
          condition,
          location,
          reason: dto.reason ?? null,
          intent_id: dto.intent_id,
          intent_digest: digest,
          created_by: actorId,
        },
      });
      const { count } = await tx.assets.updateMany({
        where: {
          id: asset.id,
          tenant_id: ctx.tenantId,
          organization_id: asset.organization_id,
        },
        data: { condition, location, updated_at: new Date() },
      });
      if (count !== 1) throw staleCondition(current);
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: ctx.tenantId,
          school_id: asset.organization_id,
          user_id: actorId,
          action: 'UPDATE',
          resource_type: 'Asset',
          resource_id: asset.id,
          changes: {
            event: 'asset.condition.appended',
            condition_event_id: event.id,
            version_no: event.version_no,
            condition,
            location,
          },
          status: 'success',
        },
      });
      return { ...toConditionView(event), replayed: false };
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // Lost a race: either the same intent committed first (replay) or another
    // writer took this base version (stale).
    const prior = await priorIntent(prisma, ctx.tenantId, dto.intent_id);
    if (prior) return replayOrRefuse(prior, assetId, digest);
    throw staleCondition(dto.baseVersion + 1);
  }
}

/** GET /assets/:id/condition-history: newest first, page <= 100. */
export async function readConditionHistory(
  db: Db,
  ctx: AssetLeafContext,
  assetId: string,
  query: AssetEvidencePageQueryDto,
) {
  const asset = await findLeafAsset(db, ctx, assetId);
  const size = pageSize(query.limit);
  const before = decodeCursor<{ v?: number }>(query.cursor);
  const [rows, latest] = await Promise.all([
    db.asset_condition_events.findMany({
      where: {
        tenant_id: ctx.tenantId,
        asset_id: asset.id,
        ...(before && typeof before.v === 'number'
          ? { version_no: { lt: before.v } }
          : {}),
      },
      orderBy: { version_no: 'desc' },
      take: size + 1,
    }),
    db.asset_condition_events.findFirst({
      where: { tenant_id: ctx.tenantId, asset_id: asset.id },
      orderBy: { version_no: 'desc' },
      select: { version_no: true },
    }),
  ]);
  const items = rows.slice(0, size);
  const last = items[items.length - 1];
  return {
    asset_id: asset.id,
    current_version: latest?.version_no ?? 0,
    items: items.map(toConditionView),
    next_cursor:
      rows.length > size && last ? encodeCursor({ v: last.version_no }) : null,
  };
}

/**
 * FR-004: registering an asset writes its OPENING version (1) from the
 * registered condition and location, in the registration transaction.
 */
export async function recordOpeningCondition(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    assetId: string;
    actorId: string;
    condition: string | null;
    location: string | null;
  },
) {
  return tx.asset_condition_events.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      asset_id: input.assetId,
      version_no: 1,
      base_version: null,
      event_type: 'OPENING',
      condition: input.condition,
      location: input.location,
      created_by: input.actorId,
    },
  });
}
