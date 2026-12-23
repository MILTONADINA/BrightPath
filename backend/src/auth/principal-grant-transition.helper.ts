import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { grantKey, refuse } from './principal-capabilities.helper';
import {
  type GrantEventRecord,
  type GrantRecord,
  type GrantStore,
} from './principal-grant.store';

/**
 * Versioned, effective-dated grant transitions (FEATURE-30 FR-014, FR-016).
 * Every change is a compare-and-set on the grant version written in the same
 * transaction as its append-only event; a lost race is a typed conflict.
 */

export interface TransitionInput {
  tenantId: string;
  actorId: string;
  grant: GrantRecord;
  expectedVersion: number;
  intentId: string;
  digest: string;
  reason: string | null;
  now: Date;
}

export interface NarrowingChange {
  operations?: string[];
  purposes?: string[];
  forbidden_purposes?: string[];
  effective_to?: Date | null;
  effective_at?: Date | null;
}

/** Same intent and digest returns the earlier result; same intent, new body is a conflict. */
export async function replayTransition(
  store: GrantStore,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<GrantRecord | null> {
  const event = await store.findEventByIntent(tenantId, intentId);
  if (!event) return null;
  if (event.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  }
  return store.findGrant(tenantId, event.grant_id);
}

async function casOrConflict(
  store: GrantStore,
  input: TransitionInput,
  expectedStatus: GrantRecord['status'],
  patch: Parameters<GrantStore['transitionGrant']>[0]['patch'],
): Promise<void> {
  const changed = await store.transitionGrant({
    tenantId: input.tenantId,
    grantId: input.grant.id,
    expectedVersion: input.expectedVersion,
    expectedStatus,
    patch,
  });
  if (changed !== 1) {
    refuse(
      ErrorCode.ACCESS_GRANT_VERSION_CONFLICT,
      'The grant changed; reload and retry',
    );
  }
}

function event(
  input: TransitionInput,
  kind: GrantEventRecord['kind'],
  grantId: string,
  toVersion: number,
  effectiveAt: Date,
): GrantEventRecord {
  return {
    tenant_id: input.tenantId,
    organization_id: input.grant.organization_id,
    grant_id: grantId,
    kind,
    from_version: input.expectedVersion,
    to_version: toVersion,
    effective_at: effectiveAt,
    actor_id: input.actorId,
    intent_id: input.intentId,
    request_digest: input.digest,
    reason: input.reason,
  };
}

/** A boundary never lies in the past: authority already exercised is not rewritten. */
export function boundaryAt(
  requested: Date | null | undefined,
  now: Date,
): Date {
  return requested && requested.getTime() > now.getTime() ? requested : now;
}

/** Revokes one grant; the principal and every other grant stay untouched (FR-016). */
export async function applyRevocation(
  store: GrantStore,
  input: TransitionInput,
  effectiveAt: Date | null | undefined,
): Promise<GrantRecord> {
  const boundary = boundaryAt(effectiveAt, input.now);
  const immediate = boundary.getTime() <= input.now.getTime();
  const toVersion = input.expectedVersion + 1;
  await casOrConflict(store, input, 'ACTIVE', {
    status: immediate ? 'REVOKED' : 'ACTIVE',
    effective_to: boundary,
    version: toVersion,
  });
  await store.appendEvent(
    event(input, 'REVOKED', input.grant.id, toVersion, boundary),
  );
  return (await store.findGrant(input.tenantId, input.grant.id)) as GrantRecord;
}

/** Reinstates a revoked grant; a racing revocation sees a typed conflict. */
export async function applyReinstatement(
  store: GrantStore,
  input: TransitionInput,
  effectiveTo: Date | null,
): Promise<GrantRecord> {
  if (effectiveTo && effectiveTo.getTime() <= input.now.getTime()) {
    refuse(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_to must be in the future',
    );
  }
  const toVersion = input.expectedVersion + 1;
  await casOrConflict(store, input, 'REVOKED', {
    status: 'ACTIVE',
    effective_to: effectiveTo,
    version: toVersion,
  });
  await store.appendEvent(
    event(input, 'REINSTATED', input.grant.id, toVersion, input.now),
  );
  return (await store.findGrant(input.tenantId, input.grant.id)) as GrantRecord;
}

/** Validates that `change` only narrows `current` and returns the resulting shape. */
export function narrowedShape(current: GrantRecord, change: NarrowingChange) {
  const operations = change.operations ?? current.operations;
  const purposes = change.purposes ?? current.purposes;
  const forbidden = change.forbidden_purposes ?? current.forbidden_purposes;
  const effectiveTo =
    change.effective_to === undefined
      ? current.effective_to
      : change.effective_to;
  const narrower =
    operations.length > 0 &&
    operations.every((o) => current.operations.includes(o)) &&
    current.forbidden_purposes.every((p) => forbidden.includes(p)) &&
    (current.purposes.length === 0
      ? true
      : purposes.length > 0 &&
        purposes.every((p) => current.purposes.includes(p))) &&
    (current.effective_to === null ||
      (effectiveTo !== null &&
        effectiveTo.getTime() <= current.effective_to.getTime()));
  if (!narrower)
    refuse(
      ErrorCode.ACCESS_GRANT_NOT_NARROWER,
      'A narrowing may only remove access',
    );
  const changed =
    operations.length !== current.operations.length ||
    forbidden.length !== current.forbidden_purposes.length ||
    purposes.length !== current.purposes.length ||
    effectiveTo?.getTime() !== current.effective_to?.getTime();
  if (!changed)
    refuse(
      ErrorCode.ACCESS_GRANT_NOT_NARROWER,
      'The narrowing changes nothing',
    );
  return {
    operations,
    purposes,
    forbidden_purposes: forbidden,
    effective_to: effectiveTo,
  };
}

/**
 * Narrows at a boundary (FR-014). The old version stays live until the
 * boundary and is retained; the narrower version takes over from it.
 */
export async function applyNarrowing(
  store: GrantStore,
  input: TransitionInput,
  change: NarrowingChange,
): Promise<GrantRecord> {
  const shape = narrowedShape(input.grant, change);
  // A grant not started yet never gave anything: it is closed now, and what
  // it keeps still starts when it would have (never earlier).
  const scheduled = input.grant.effective_from.getTime() > input.now.getTime();
  const boundary = boundaryAt(change.effective_at, input.now);
  const immediate = scheduled || boundary.getTime() <= input.now.getTime();
  const starts =
    scheduled && input.grant.effective_from > boundary
      ? input.grant.effective_from
      : boundary;
  const toVersion = input.expectedVersion + 1;
  const sameKeySet =
    shape.operations.length === input.grant.operations.length &&
    shape.purposes.length === input.grant.purposes.length &&
    shape.forbidden_purposes.length === input.grant.forbidden_purposes.length;
  if (sameKeySet) {
    await casOrConflict(store, input, 'ACTIVE', {
      effective_to: shape.effective_to,
      version: toVersion,
    });
    await store.appendEvent(
      event(input, 'NARROWED', input.grant.id, toVersion, boundary),
    );
    return (await store.findGrant(
      input.tenantId,
      input.grant.id,
    )) as GrantRecord;
  }
  await casOrConflict(store, input, 'ACTIVE', {
    status: immediate ? 'SUPERSEDED' : 'ACTIVE',
    effective_to: scheduled ? input.now : boundary,
    version: toVersion,
  });
  const { id: _id, created_at: _created, ...base } = input.grant;
  const next = { ...base, ...shape, scope_kind: input.grant.scope_kind };
  const created = await store.createGrant({
    ...next,
    status: 'ACTIVE',
    version: toVersion,
    parent_grant_id: input.grant.id,
    effective_from: starts,
    granted_by: input.actorId,
    intent_id: input.intentId,
    request_digest: input.digest,
    grant_key: grantKey(input.grant.principal_id, {
      ...next,
      delegable: next.delegable,
    }),
  });
  await store.appendEvent(
    event(input, 'NARROWED', created.id, toVersion, boundary),
  );
  return created;
}
