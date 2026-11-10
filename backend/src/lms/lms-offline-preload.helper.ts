import type { Prisma } from '@prisma/client';
import type { PreloadDeclaration } from '../common/graph-lms-offline-experience-policy-helper';
import type { LmsOfflineActor } from './lms-offline-actor';
import type { LmsOfflinePreloadAuthorizeDto } from './dto/lms-offline-experience.dto';

/** The client's declared preload inputs; absent values stay null. */
export function preloadDeclaration(
  dto: LmsOfflinePreloadAuthorizeDto,
): PreloadDeclaration {
  return {
    byteBound: dto.byte_bound ?? null,
    itemBound: dto.item_bound ?? null,
    expiresAt: dto.expires_at ? new Date(dto.expires_at) : null,
    custodyKeyRef: dto.custody_key_ref ?? null,
    dataClass: dto.data_class ?? null,
    integrityHash: dto.integrity_hash ?? null,
    revocationRuleRef: dto.revocation_rule_ref ?? null,
    recoveryRuleRef: dto.recovery_rule_ref ?? null,
  };
}

/**
 * Bytes already held under active (unrevoked, unsuperseded, unexpired by
 * server time) leases by this principal on this device in this school (FR-012).
 */
export async function activePartitionBytes(
  tx: Prisma.TransactionClient,
  actor: LmsOfflineActor,
  organizationId: string,
  deviceId: string,
  now: Date,
): Promise<number> {
  const sum = await tx.lms_offline_leases.aggregate({
    _sum: { byte_bound: true },
    where: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      principal_id: actor.actorId,
      device_id: deviceId,
      revoked_at: null,
      superseded_at: null,
      expires_at: { gt: now },
    },
  });
  return Number(sum._sum.byte_bound ?? 0);
}

/** The authorization row for a complete, accepted declaration. */
export function authorizationData(
  actor: LmsOfflineActor,
  dto: LmsOfflinePreloadAuthorizeDto,
  d: PreloadDeclaration,
  digest: string,
) {
  return {
    tenant_id: actor.tenantId,
    organization_id: dto.organization_id,
    principal_id: actor.actorId,
    resource_kind: dto.resource_kind,
    resource_id: dto.resource_id,
    resource_version: dto.resource_version,
    data_class: String(d.dataClass),
    byte_bound: BigInt(Number(d.byteBound)),
    item_bound: Number(d.itemBound),
    expires_at: d.expiresAt as Date,
    integrity_hash: String(d.integrityHash),
    revocation_rule_ref: String(d.revocationRuleRef),
    custody_key_ref: String(d.custodyKeyRef),
    recovery_rule_ref: String(d.recoveryRuleRef),
    intent_id: dto.intent_id,
    request_digest: digest,
  };
}
