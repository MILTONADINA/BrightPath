import { Injectable } from '@nestjs/common';
import {
  TypedOperationAllow,
  TypedOperationRecord,
  TypedRecordRefusal,
} from '../common/graph-typed-offline-policy-helper';
import {
  CatalogueEntry,
  EffectTimeFacts,
  RevalidationKind,
  revalidateAtEffectTime,
  validateCatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import type { TypedOfflineOperationIntakeDto } from './dto/typed-operation.dto';
import { containsSignedAddress } from './sync-signed-address.helper';

/**
 * Feature 39 FR-003 / FR-009: typed-operation intake building blocks.
 *
 * The handler registry is EMPTY: no operation is executable through
 * POST /sync/operations until a journey feature registers its own typed
 * handler (with its catalogue entry, minimum payload keys and server-derived
 * effect-time facts). Every unregistered id answers 404
 * RELEASE.OPERATION.DISABLED.
 */

/** Server-derived scope of one intake; never taken from the body alone. */
export interface TypedOperationScope {
  tenant_id: string;
  school_id: string;
  actor_user_id: string;
  roles: readonly string[];
}

/**
 * Facts a journey handler derives on the server, scoped by tenant AND school,
 * at effect time (never the facts the client saw when it queued).
 */
export interface TypedHandlerFacts {
  entitlement_valid: boolean;
  relationship_valid: boolean;
  provider_gate_open: boolean;
  /** Effect already initiated under this intent (e.g. a payment begun), or null. */
  initiated_effect_id: string | null;
}

export interface TypedOperationEffect {
  effect_id: string | null;
  result: Record<string, unknown> | null;
}

export interface TypedOperationHandler {
  allow: TypedOperationAllow;
  entry: CatalogueEntry;
  /** Least-privilege RECONCILIATION_RECOVERY entry; absent = no reconciliation. */
  reconciliation_entry?: CatalogueEntry;
  deriveFacts(
    scope: TypedOperationScope,
    record: TypedOperationRecord,
  ): Promise<TypedHandlerFacts>;
  /** Performs the effect; must write its own in-transaction audit row. */
  apply(
    scope: TypedOperationScope,
    record: TypedOperationRecord,
  ): Promise<TypedOperationEffect>;
  /** Resolves only the existing effect; must never start a new one. */
  reconcile?(
    scope: TypedOperationScope,
    record: TypedOperationRecord,
    effectId: string,
  ): Promise<TypedOperationEffect>;
}

/** Refusal reasons that describe a malformed or generic request (400). */
const SHAPE_REFUSALS: readonly TypedRecordRefusal[] = [
  'GENERIC_TABLE_PAYLOAD',
  'CREDENTIAL_IN_PAYLOAD',
  'MISSING_INTENT_ID',
  'IDEMPOTENCY_NOT_BOUND',
  'MISSING_VERSION',
  'PAYLOAD_NOT_MINIMAL',
  'UNKNOWN_STATE',
];

export const TYPED_OPERATION_MAX_DEPENDENCIES = 32;
export const TYPED_OPERATION_MAX_PAYLOAD_BYTES = 16_384;

@Injectable()
export class TypedOperationRegistry {
  private readonly handlers = new Map<string, TypedOperationHandler>();

  /**
   * Registered only from code by a journey feature (never from data). The
   * entry must be complete (validateCatalogueEntry), declare PROFILE plus at
   * least one entitlement/relationship/provider-gate revalidation, and match the allowlist id; a reconciliation entry must be
   * of class RECONCILIATION_RECOVERY.
   */
  register(handler: TypedOperationHandler): void {
    const id = handler.entry.catalogue_operation_id;
    if (handler.allow.catalogue_operation_id !== id)
      throw new Error(`typed handler id mismatch: ${id}`);
    if (this.handlers.has(id))
      throw new Error(`typed handler duplicated: ${id}`);
    if (validateCatalogueEntry(handler.entry).length > 0)
      throw new Error(`typed handler entry incomplete: ${id}`);
    const declared = handler.entry.effect_time_revalidation;
    if (!declared.includes('PROFILE') || declared.length < 2)
      throw new Error(`typed handler revalidation incomplete: ${id}`);
    const recon = handler.reconciliation_entry;
    if (
      recon &&
      (recon.operation_class !== 'RECONCILIATION_RECOVERY' ||
        recon.boot_rule !== 'RECONCILE_INITIATED_ONLY' ||
        validateCatalogueEntry(recon).length > 0 ||
        !handler.reconcile)
    ) {
      throw new Error(
        `typed handler reconciliation is not least-privilege: ${id}`,
      );
    }
    this.handlers.set(id, handler);
  }

  get(catalogueOperationId: string): TypedOperationHandler | undefined {
    return this.handlers.get(catalogueOperationId);
  }

  allowlist(): ReadonlyMap<string, TypedOperationAllow> {
    return new Map([...this.handlers].map(([id, h]) => [id, h.allow]));
  }

  size(): number {
    return this.handlers.size;
  }
}

/** DTO -> the helper's TypedOperationRecord (the exact fields, nothing more). */
export function toTypedRecord(
  dto: TypedOfflineOperationIntakeDto,
): TypedOperationRecord {
  return {
    intent_id: dto.intent_id,
    catalogue_operation_id: dto.catalogue_operation_id,
    idempotency_key: dto.idempotency_key,
    authored_version: dto.authored_version,
    base_version: dto.base_version,
    dependency_versions: dto.dependency_versions,
    payload: dto.payload,
    state: dto.state,
    recovery: dto.recovery,
  };
}

/** Bounds the helper does not check: dependency map shape and payload size. */
export function boundRefusals(
  record: TypedOperationRecord,
): TypedRecordRefusal[] {
  const out: TypedRecordRefusal[] = [];
  const deps = Object.entries(record.dependency_versions ?? {});
  if (
    deps.length > TYPED_OPERATION_MAX_DEPENDENCIES ||
    deps.some(([k, v]) => !k || typeof v !== 'string' || !v)
  ) {
    out.push('MISSING_VERSION');
  }
  if (
    Buffer.byteLength(JSON.stringify(record.payload ?? {}), 'utf8') >
    TYPED_OPERATION_MAX_PAYLOAD_BYTES
  ) {
    out.push('PAYLOAD_NOT_MINIMAL');
  }
  // FR-033 (feature 57): a signed file address is a bearer credential.
  if (containsSignedAddress(record.payload)) out.push('CREDENTIAL_IN_PAYLOAD');
  return out;
}

export type IntakeShapeVerdict =
  | { kind: 'ACCEPT' }
  | { kind: 'REFUSE_SHAPE'; refusals: TypedRecordRefusal[] }
  | { kind: 'DISABLED' };

/**
 * Generic/credential/shape refusals are 400 regardless of the id; an id that
 * is not on the (empty) allowlist is a byte-identical 404 DISABLED (O-53-4).
 */
export function classifyIntakeRefusals(
  refusals: readonly TypedRecordRefusal[],
): IntakeShapeVerdict {
  const shape = [
    ...new Set(refusals.filter((r) => SHAPE_REFUSALS.includes(r))),
  ];
  const hard = shape.filter(
    (r) => r === 'GENERIC_TABLE_PAYLOAD' || r === 'CREDENTIAL_IN_PAYLOAD',
  );
  if (hard.length > 0) return { kind: 'REFUSE_SHAPE', refusals: hard };
  if (refusals.includes('NOT_ALLOWLISTED')) return { kind: 'DISABLED' };
  if (shape.length > 0) return { kind: 'REFUSE_SHAPE', refusals: shape };
  return { kind: 'ACCEPT' };
}

export type TypedEffectVerdict =
  | { decision: 'PROCEED' }
  | {
      decision: 'RECONCILE_EXISTING';
      effect_id: string;
      failed: RevalidationKind[];
    }
  | { decision: 'DENY_BEFORE_EFFECT'; failed: RevalidationKind[] };

/**
 * FR-009 / BP-BLUEPRINT-0385 and 0386: revalidate at effect time.
 * - nothing initiated: PROCEED only when every declared check passes,
 *   otherwise DENY_BEFORE_EFFECT (no effect runs);
 * - an effect already initiated: a NEW effect is never started; only the
 *   handler's least-privilege RECONCILIATION_RECOVERY entry may resolve the
 *   original effect_id, and only if that entry's own revalidation allows it.
 */
export function typedEffectVerdict(
  handler: Pick<
    TypedOperationHandler,
    'entry' | 'reconciliation_entry' | 'reconcile'
  >,
  facts: EffectTimeFacts,
  initiatedEffectId: string | null,
): TypedEffectVerdict {
  const primary = revalidateAtEffectTime(handler.entry, {
    ...facts,
    effect_initiated: initiatedEffectId !== null,
  });
  const failed: RevalidationKind[] =
    primary.decision === 'PROCEED' ? [] : [...primary.failed];
  // The active profile must admit every NEW effect, whatever the entry declares.
  if (!facts.profile_valid && !failed.includes('PROFILE'))
    failed.push('PROFILE');
  if (initiatedEffectId === null) {
    return failed.length === 0
      ? { decision: 'PROCEED' }
      : { decision: 'DENY_BEFORE_EFFECT', failed };
  }
  if (!handler.reconciliation_entry || !handler.reconcile)
    return { decision: 'DENY_BEFORE_EFFECT', failed };
  const recon = revalidateAtEffectTime(handler.reconciliation_entry, {
    ...facts,
    effect_initiated: true,
  });
  if (recon.decision === 'DENY_BEFORE_EFFECT')
    return { decision: 'DENY_BEFORE_EFFECT', failed: recon.failed };
  return {
    decision: 'RECONCILE_EXISTING',
    effect_id: initiatedEffectId,
    failed,
  };
}

/** A role scope authorizes a school when tenant-wide or explicitly listed. */
export function schoolInRoleScope(
  scope: { tenantWide?: boolean; organizationIds?: readonly string[] },
  schoolId: string,
): boolean {
  return (
    scope.tenantWide === true ||
    (scope.organizationIds ?? []).includes(schoolId)
  );
}
