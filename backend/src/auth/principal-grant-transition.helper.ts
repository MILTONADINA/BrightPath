import { createHash } from 'node:crypto';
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

/** Deterministic UUID-shaped intent so a resumed run replays instead of duplicating. */
export function derivedIntentId(...parts: string[]): string {
  const h = createHash('sha256').update(parts.join('|')).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** What a grant still gives from `now` on; an open end is infinity. */
function windowFrom(grant: GrantRecord, now: Date): [number, number] {
  return [
    Math.max(grant.effective_from.getTime(), now.getTime()),
    grant.effective_to?.getTime() ?? Infinity,
  ];
}

/**
 * Narrows to what a removal preserves (FEATURE-30 FR-036). Only one ACTIVE row
 * can hold the narrowed key, whatever its window, so several grants that narrow
 * to one set end as one. That one row never covers a time none of them covered:
 * of two that neither overlap nor touch, the one that starts first stays.
 */
export async function narrowToPreserved(
  store: GrantStore,
  input: TransitionInput,
  operations: string[],
): Promise<void> {
  const { grant, now } = input;
  const change = { operations, effective_at: now };
  const holder = await store.findActiveGrantByKey(
    input.tenantId,
    grant.principal_id,
    grantKey(grant.principal_id, { ...grant, operations }),
  );
  if (!holder) {
    await applyNarrowing(store, input, change);
    return;
  }
  const [from, to] = windowFrom(grant, now);
  const [heldFrom, heldTo] = windowFrom(holder, now);
  const over = heldTo <= now.getTime();
  // The holder gives everything this grant would keep, or starts first and
  // stops before this one begins: this grant only ends.
  if (
    !over &&
    ((heldFrom <= from && heldTo >= to) || (heldFrom < from && heldTo < from))
  ) {
    await applyRevocation(store, input, now);
    return;
  }
  await supersede(store, input, holder, over);
  const joins = !over && heldFrom <= to && from <= heldTo;
  const end = Math.max(to, heldTo);
  await applyNarrowing(
    store,
    joins
      ? {
          ...input,
          grant: {
            ...grant,
            effective_from: new Date(
              Math.min(
                grant.effective_from.getTime(),
                holder.effective_from.getTime(),
              ),
            ),
            effective_to: end === Infinity ? null : new Date(end),
          },
        }
      : input,
    change,
  );
}

/** Frees the narrowed key: the holder's row is replaced by the one made next. */
async function supersede(
  store: GrantStore,
  input: TransitionInput,
  holder: GrantRecord,
  over: boolean,
): Promise<void> {
  const intentId = derivedIntentId(input.intentId, holder.id);
  const held: TransitionInput = {
    ...input,
    grant: holder,
    expectedVersion: holder.version,
    intentId,
  };
  const toVersion = holder.version + 1;
  // A window already over keeps its recorded end.
  const effectiveTo = over ? holder.effective_to : input.now;
  await casOrConflict(store, held, 'ACTIVE', {
    status: 'SUPERSEDED',
    effective_to: effectiveTo,
    version: toVersion,
  });
  await store.appendEvent(
    event(held, 'REVOKED', holder.id, toVersion, input.now),
  );
}
