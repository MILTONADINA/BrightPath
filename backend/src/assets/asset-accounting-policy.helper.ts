import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { PrismaService } from '../prisma/prisma.service';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import {
  type AssetLeafContext,
  decimalString,
  isoDate,
  leafCovers,
} from './asset-stock-model.helper';
import { AssetAccountingPolicyVersionDto } from './dto/asset-accounting-policy-versions.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export function accountingPolicyDigest(
  dto: AssetAccountingPolicyVersionDto,
): string {
  return idempotencyFingerprint('asset.accounting-policy-version', {
    organizationId: dto.organizationId,
    policyRef: dto.policyRef,
    method: dto.method,
    rate: dto.rate,
    usefulLifeMonths: dto.usefulLifeMonths,
    rounding: dto.rounding,
    currency: dto.currency,
    effectiveFrom: dto.effectiveFrom,
    effectiveTo: dto.effectiveTo ?? null,
  });
}

type VersionRow = Awaited<
  ReturnType<PrismaService['accounting_policy_versions']['create']>
>;

export function accountingVersionView(v: VersionRow) {
  return {
    id: v.id,
    organization_id: v.organization_id,
    policy_ref: v.policy_ref,
    version_no: v.version_no,
    method: v.method,
    rate: decimalString(v.rate) as string,
    useful_life_months: v.useful_life_months,
    rounding: v.rounding,
    currency: v.currency,
    effective_from: isoDate(v.effective_from) as string,
    effective_to: isoDate(v.effective_to),
    created_at: v.created_at.toISOString(),
  };
}

function overlap(): DomainException {
  return new DomainException(
    ErrorCode.ASSET_POLICY_OVERLAP,
    'Another version of this accounting policy already covers part of that window.',
  );
}

/** The database trigger and unique keys are the backstop for a racing publish. */
function mapDbError(err: unknown): never {
  const text = err instanceof Error ? err.message : '';
  if (text.includes('ASSET.POLICY.OVERLAP')) throw overlap();
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    err.code === 'P2002'
  ) {
    throw new ConflictException(
      'Another version was published at the same time. Reload and retry.',
    );
  }
  throw err;
}

/**
 * FR-002 (BP-BLUEPRINT-0750-001): publishes one immutable accounting-policy
 * version at one school leaf. The school must be in the tenant (404) and in the
 * caller's leaf grants (403, a group-root role is not a leaf grant). In one
 * transaction: a replayed intent returns the recorded version, a changed body
 * is a 409; an overlapping window of the same policy is a 409
 * ASSET.POLICY.OVERLAP; the server assigns the next version number; the
 * version and its audit row commit together. Nothing is updated in place.
 */
export async function publishAccountingPolicyVersion(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  actorId: string,
  dto: AssetAccountingPolicyVersionDto,
) {
  const from = new Date(dto.effectiveFrom);
  const to = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
  if (to && to <= from) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effectiveTo must be after effectiveFrom.',
    );
  }
  const school = await prisma.organizations.findFirst({
    where: { id: dto.organizationId, tenant_id: ctx.tenantId },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  if (!leafCovers(ctx, dto.organizationId)) {
    throw new DomainException(
      ErrorCode.ASSET_SCOPE_LEAF_GRANT_REQUIRED,
      'You do not publish accounting policy for that school.',
    );
  }
  const digest = accountingPolicyDigest(dto);
  const scope = {
    tenant_id: ctx.tenantId,
    organization_id: dto.organizationId,
    policy_ref: dto.policyRef,
  };
  try {
    return await prisma.$transaction(async (tx) => {
      const prior = await tx.accounting_policy_versions.findFirst({
        where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (
          prior.intent_digest !== digest ||
          !leafCovers(ctx, prior.organization_id)
        ) {
          throw intentReusedWithDifferentRequest('accounting-policy version');
        }
        return { version: accountingVersionView(prior), replayed: true };
      }
      const clash = await tx.accounting_policy_versions.findFirst({
        where: {
          ...scope,
          effective_from: to ? { lt: to } : undefined,
          OR: [{ effective_to: null }, { effective_to: { gt: from } }],
        },
        select: { id: true },
      });
      if (clash) throw overlap();
      const latest = await tx.accounting_policy_versions.aggregate({
        where: scope,
        _max: { version_no: true },
      });
      const version = await tx.accounting_policy_versions.create({
        data: {
          ...scope,
          version_no: (latest._max.version_no ?? 0) + 1,
          method: dto.method,
          rate: dto.rate,
          useful_life_months: dto.usefulLifeMonths,
          rounding: dto.rounding,
          currency: dto.currency,
          effective_from: from,
          effective_to: to,
          intent_id: dto.intent_id,
          intent_digest: digest,
          published_by: actorId,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: ctx.tenantId,
          school_id: dto.organizationId,
          user_id: actorId,
          action: 'CREATE',
          resource_type: 'AccountingPolicyVersion',
          resource_id: version.id,
          changes: {
            event: 'asset.accounting.policy.published',
            policy_ref: dto.policyRef,
            version_no: version.version_no,
            effective_from: dto.effectiveFrom,
            effective_to: dto.effectiveTo ?? null,
          } satisfies Prisma.InputJsonObject,
          status: 'success',
        },
      });
      return { version: accountingVersionView(version), replayed: false };
    });
  } catch (err) {
    return mapDbError(err);
  }
}
