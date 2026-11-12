import { ConflictException } from '@nestjs/common';
import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  leaseState,
  type LeaseState,
  type PreloadRefusal,
} from '../common/graph-lms-offline-experience-policy-helper';
import type { LmsOfflineActor } from './lms-offline-actor';
import type {
  LmsOfflineLeaseDto,
  LmsOfflineManifestDto,
} from './dto/lms-offline-experience.dto';

/** Per-input preload refusals; scope mismatch is a 404 with no existence leak. */
const PRELOAD_CODES: Record<PreloadRefusal, ErrorCode> = {
  bound_missing: ErrorCode.LMS_OFFLINE_PRELOAD_BOUND_MISSING,
  expiry_missing: ErrorCode.LMS_OFFLINE_PRELOAD_EXPIRY_MISSING,
  custody_key_missing: ErrorCode.LMS_OFFLINE_PRELOAD_CUSTODY_KEY_MISSING,
  data_class_unclassified:
    ErrorCode.LMS_OFFLINE_PRELOAD_DATA_CLASS_UNCLASSIFIED,
  data_class_protected: ErrorCode.LMS_OFFLINE_PRELOAD_DATA_CLASS_PROTECTED,
  integrity_missing: ErrorCode.LMS_OFFLINE_PRELOAD_INTEGRITY_MISSING,
  revocation_rule_missing:
    ErrorCode.LMS_OFFLINE_PRELOAD_REVOCATION_RULE_MISSING,
  recovery_rule_missing: ErrorCode.LMS_OFFLINE_PRELOAD_RECOVERY_RULE_MISSING,
  expiry_out_of_policy: ErrorCode.LMS_OFFLINE_PRELOAD_EXPIRY_OUT_OF_POLICY,
  projection_exceeds_bound:
    ErrorCode.LMS_OFFLINE_PRELOAD_PROJECTION_EXCEEDS_BOUND,
  partition_bound_exceeded:
    ErrorCode.LMS_OFFLINE_PRELOAD_PARTITION_BOUND_EXCEEDED,
  resource_version_stale: ErrorCode.LMS_OFFLINE_RESOURCE_VERSION_STALE,
  scope_mismatch: ErrorCode.LMS_OFFLINE_RESOURCE_NOT_FOUND,
};

/** The typed refusal; the body never echoes request content. */
export function preloadRefused(reason: PreloadRefusal): DomainException {
  return new DomainException(
    PRELOAD_CODES[reason],
    reason === 'scope_mismatch'
      ? 'The requested resource was not found.'
      : 'The preload request was refused.',
    reason === 'scope_mismatch' ? undefined : { reason },
  );
}

export const resourceNotFound = (): DomainException =>
  preloadRefused('scope_mismatch');

/** The same principal, resource and version already hold an authorization. */
export const authorizationConflict = (): DomainException =>
  new DomainException(
    ErrorCode.LMS_OFFLINE_AUTHORIZATION_CONFLICT,
    'An authorization for this resource version already exists.',
  );

export const leaseNotFound = (): DomainException =>
  new DomainException(
    ErrorCode.LMS_OFFLINE_LEASE_NOT_FOUND,
    'The lease was not found.',
  );

export function leaseUnusable(state: LeaseState): DomainException {
  if (state === 'expired') {
    return new DomainException(
      ErrorCode.LMS_OFFLINE_LEASE_EXPIRED,
      'The lease has expired; reconnect and preload again.',
    );
  }
  return new DomainException(
    ErrorCode.LMS_OFFLINE_LEASE_REVOKED,
    'The lease is no longer active; request access again.',
    { state },
  );
}

/** Same intent, different request: the shared idempotency vocabulary. */
export function intentReused(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent was already used with a different request.',
  });
}

/** Stable request digest bound to the intent (sorted keys, no secrets). */
export function requestDigest(
  operation: string,
  actor: LmsOfflineActor,
  body: Record<string, unknown>,
): string {
  const canonical = JSON.stringify(
    Object.keys(body)
      .sort()
      .map((k) => [k, body[k] ?? null]),
  );
  return createHash('sha256')
    .update(
      `${operation}\u0000${actor.tenantId}\u0000${actor.actorId}\u0000${canonical}`,
    )
    .digest('hex');
}

export function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

interface AuthorizationRow {
  id: string;
  organization_id: string;
  resource_kind: string;
  resource_id: string;
  resource_version: string;
  data_class: string;
  byte_bound: bigint;
  item_bound: number;
  expires_at: Date;
  integrity_hash: string;
  custody_key_ref: string;
  revocation_rule_ref: string;
  recovery_rule_ref: string;
}

export function toManifest(
  auth: AuthorizationRow,
  lease: { id: string; device_id: string; expires_at: Date },
): LmsOfflineManifestDto {
  return {
    authorization_id: auth.id,
    lease_id: lease.id,
    organization_id: auth.organization_id,
    resource_kind: auth.resource_kind,
    resource_id: auth.resource_id,
    resource_version: auth.resource_version,
    device_id: lease.device_id,
    data_class: auth.data_class,
    byte_bound: Number(auth.byte_bound),
    item_bound: auth.item_bound,
    expires_at: lease.expires_at.toISOString(),
    integrity_hash: auth.integrity_hash,
    custody_key_ref: auth.custody_key_ref,
    revocation_rule_ref: auth.revocation_rule_ref,
    recovery_rule_ref: auth.recovery_rule_ref,
  };
}

export function toLease(
  lease: {
    id: string;
    authorization_id: string;
    issued_at: Date;
    expires_at: Date;
    revoked_at: Date | null;
  },
  state: LeaseState,
): LmsOfflineLeaseDto {
  return {
    lease_id: lease.id,
    authorization_id: lease.authorization_id,
    state,
    issued_at: lease.issued_at.toISOString(),
    expires_at: lease.expires_at.toISOString(),
    revoked_at: lease.revoked_at ? lease.revoked_at.toISOString() : null,
  };
}

/** Denial audit fact: operation and scope class only, never payload. */
export function deniedAudit(actor: LmsOfflineActor, operation: string) {
  return {
    tenantId: actor.tenantId,
    userId: actor.actorId,
    action: 'READ' as const,
    resourceType: 'LmsOfflineOperation',
    changes: { scope: 'denied', operation },
  };
}

/** The server-time state of a stored lease row. */
export function leaseStateOf(
  row: {
    expires_at: Date;
    revoked_at: Date | null;
    superseded_at: Date | null;
  },
  serverNow: Date,
): LeaseState {
  return leaseState(
    {
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
      supersededAt: row.superseded_at,
    },
    serverNow,
  );
}
