import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';
import { policyInForce } from './asset-policy-in-force.helper';
import { type AssetLeafContext } from './asset-stock-model.helper';
import { recordAssetModelSignal } from './asset-model-signals.helper';

export type ValuationMissingReason =
  'UNVERSIONED' | 'NO_VERSION_IN_FORCE' | 'ACCOUNTING_POLICY_UNAVAILABLE';

export interface ValuationPolicyMissing {
  status: 'POLICY_MISSING';
  reason: ValuationMissingReason;
  asset_id: string;
  as_of: string;
}

/**
 * FR-002/FR-003/FR-005 (BP-BLUEPRINT-0750-001, BP-BLUEPRINT-0751-001): the
 * carrying value of an asset on `asOf`.
 *
 * Valuation reads only the class policy version in force on the valuation date.
 * It never reads `asset_categories.depreciation_rate` or `assets.current_value`
 * (FR-002, FR-005), and never falls back to a default method, rate, currency or
 * unit (FR-003).
 *
 * The derived shape `{ amount, currency, policyVersion, sources[] }` is
 * declared, but no approved accounting-policy version (method, rate, useful
 * life, rounding) exists in this repository: `accounting_policy_versions` has no
 * table and the spec names no method vocabulary (LB-07-FINANCE is undecided).
 * So every request answers POLICY_MISSING with its typed reason, and records the
 * denial in the same transaction as the reads.
 */
export async function valueAsset(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  actorId: string,
  assetId: string,
  asOf: string,
): Promise<ValuationPolicyMissing> {
  const asOfDate = new Date(`${asOf}T00:00:00.000Z`);
  if (Number.isNaN(asOfDate.getTime()) || isoOf(asOfDate) !== asOf) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'asOf must be a real calendar date (YYYY-MM-DD).',
    );
  }
  return prisma.$transaction(async (tx) => {
    const asset = await tx.assets.findFirst({
      where: {
        id: assetId,
        tenant_id: ctx.tenantId,
        organization_id: { in: ctx.leafIds },
      },
      select: { id: true, organization_id: true, asset_category_id: true },
    });
    if (!asset) {
      throw new DomainException(
        ErrorCode.ASSET_REGISTER_NOT_FOUND,
        'Asset not found.',
      );
    }
    const category = await tx.asset_categories.findFirst({
      where: { id: asset.asset_category_id, tenant_id: ctx.tenantId },
      select: { asset_class_code: true },
    });
    // FR-001: a specialist or unclassified class answers CLASS_NOT_ENABLED.
    assertAssetClassEnabled(category?.asset_class_code ?? null);

    const policy = await policyInForce(
      tx,
      ctx.tenantId,
      asset.asset_category_id,
      asset.organization_id,
      asOfDate,
    );
    const reason: ValuationMissingReason =
      policy.state === 'IN_FORCE'
        ? 'ACCOUNTING_POLICY_UNAVAILABLE'
        : policy.state;

    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        school_id: asset.organization_id,
        user_id: actorId,
        action: 'READ',
        resource_type: 'Asset',
        resource_id: asset.id,
        changes: { event: 'asset.valuation.denied', reason, as_of: asOf },
        status: 'denied',
      },
    });
    // FR-016 AC-011: redacted asset_policy_missing_total signal (typed reason).
    recordAssetModelSignal(
      'asset_policy_missing_total',
      'asset.valuation.read',
      asset.id,
      reason,
    );
    return {
      status: 'POLICY_MISSING' as const,
      reason,
      asset_id: asset.id,
      as_of: asOf,
    };
  });
}

function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}
