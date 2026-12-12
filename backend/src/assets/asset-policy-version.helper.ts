import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { type AssetCapabilityContext } from './asset-capability.helper';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { AssetPolicyVersionDto } from './dto/asset-policy-versions.dto';
import { DomainException, ErrorCode } from '../common/errors';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * FR-002: a linked accounting version must be in the same tenant and school
 * and be a version of the policy the class policy names (accountingPolicyRef).
 */
async function assertAccountingVersionLink(
  tx: Pick<PrismaService, 'accounting_policy_versions'>,
  tenantId: string,
  dto: AssetPolicyVersionDto,
): Promise<void> {
  if (!dto.accountingPolicyVersionId) return;
  const linked = await tx.accounting_policy_versions.findFirst({
    where: {
      id: dto.accountingPolicyVersionId,
      tenant_id: tenantId,
      organization_id: dto.organizationId,
      policy_ref: dto.accountingPolicyRef,
    },
    select: { id: true },
  });
  if (!linked) {
    throw new DomainException(
      ErrorCode.ASSET_ACCOUNTING_POLICY_NOT_FOUND,
      'That accounting-policy version is not a version of the named policy at this school.',
    );
  }
}

export function policyVersionDigest(
  categoryId: string,
  dto: AssetPolicyVersionDto,
): string {
  return idempotencyFingerprint('asset.category.policy-version', {
    categoryId,
    organizationId: dto.organizationId,
    measureUnit: dto.measureUnit,
    valuationCurrency: dto.valuationCurrency,
    maintenanceRule: dto.maintenanceRule,
    dataClass: dto.dataClass,
    accountingPolicyRef: dto.accountingPolicyRef,
    ...(dto.accountingPolicyVersionId
      ? { accountingPolicyVersionId: dto.accountingPolicyVersionId }
      : {}),
    effectiveFrom: dto.effectiveFrom,
    effectiveTo: dto.effectiveTo ?? null,
  });
}

function overlap(): ConflictException {
  return new ConflictException({
    code: 'ASSET.POLICY.OVERLAP',
    message: 'Another policy version already covers part of that window.',
  });
}

/** The database trigger is the backstop for a publish that races another. */
function mapPolicyDbError(err: unknown): never {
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
 * FR-002 (BP-BLUEPRINT-0750-001): publishes one immutable policy version. In one
 * transaction: the category must be in the tenant (and school, when it has one)
 * and its class enabled (a NULL class fails closed); a replay of the intent
 * returns the recorded version or refuses a changed body (409); a window that
 * overlaps an earlier version is refused (409 ASSET.POLICY.OVERLAP); the next
 * version number is assigned by the server; the version and its audit row
 * commit together. Nothing is updated in place.
 */
export async function publishPolicyVersion(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  categoryId: string,
  dto: AssetPolicyVersionDto,
) {
  const from = new Date(dto.effectiveFrom);
  const to = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
  if (to && to <= from) {
    throw new BadRequestException('effectiveTo must be after effectiveFrom');
  }
  const digest = policyVersionDigest(categoryId, dto);
  try {
    return await prisma.$transaction(async (tx) => {
      const category = await tx.asset_categories.findFirst({
        where: { id: categoryId, tenant_id: ctx.tenantId },
        select: { id: true, organization_id: true, asset_class_code: true },
      });
      if (!category) throw new NotFoundException('Asset category not found');
      if (
        category.organization_id !== null &&
        category.organization_id !== dto.organizationId
      ) {
        throw new ForbiddenException('That category belongs to another school');
      }
      const prior = await tx.asset_class_policy_versions.findFirst({
        where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.intent_digest !== digest) {
          throw intentReusedWithDifferentRequest('policy version');
        }
        return { version: prior, replayed: true };
      }
      assertAssetClassEnabled(category.asset_class_code);
      await assertAccountingVersionLink(tx, ctx.tenantId, dto);
      const clash = await tx.asset_class_policy_versions.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: dto.organizationId,
          category_id: categoryId,
          effective_from: to ? { lt: to } : undefined,
          OR: [{ effective_to: null }, { effective_to: { gt: from } }],
        },
        select: { id: true },
      });
      if (clash) throw overlap();
      const latest = await tx.asset_class_policy_versions.aggregate({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: dto.organizationId,
          category_id: categoryId,
        },
        _max: { version_no: true },
      });
      const version = await tx.asset_class_policy_versions.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: dto.organizationId,
          category_id: categoryId,
          class_code: category.asset_class_code ?? '',
          version_no: (latest._max.version_no ?? 0) + 1,
          measure_unit: dto.measureUnit,
          valuation_currency: dto.valuationCurrency,
          maintenance_rule: dto.maintenanceRule,
          data_class: dto.dataClass,
          accounting_policy_ref: dto.accountingPolicyRef,
          accounting_policy_version_id: dto.accountingPolicyVersionId ?? null,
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
          resource_type: 'AssetClassPolicyVersion',
          resource_id: version.id,
          changes: {
            event: 'asset.category.policy.published',
            category_id: categoryId,
            version_no: version.version_no,
            effective_from: dto.effectiveFrom,
            effective_to: dto.effectiveTo ?? null,
          } satisfies Prisma.InputJsonObject,
          status: 'success',
        },
      });
      return { version, replayed: false };
    });
  } catch (err) {
    return mapPolicyDbError(err);
  }
}
