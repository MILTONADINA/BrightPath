/**
 * Feature 39 (FR-008, FR-012, US-39.3): the catalogue decision the global
 * ReleaseOperationGuard applies to every request. Pure: no Nest, no Prisma.
 *
 * - Lookup is by the exact compiled binding only. An unmapped binding (or one
 *   whose identity cannot be resolved) is UNLISTED and denied; it never
 *   inherits a neighbouring route's permission (BP-RELEASE-AC-005).
 * - Boot/meta entries whose least-privilege boot rule is independent of the
 *   manifest (probes, the TCB release-control path, the operator-local
 *   disable path and initiated-effect reconciliation reads) are served without
 *   manifest admission, because the TCB must not depend circularly on the
 *   manifest it decides (FR-011). They keep their own authentication guards.
 * - Every other entry goes through gateOperation: admitted by the active
 *   manifest or denied (404 RELEASE.OPERATION.DISABLED), and 503
 *   RELEASE.AUTHORITY.UNAVAILABLE while the admission store is unreadable.
 * - GENERIC_SYNC is never served by a boot rule, whatever its metadata says.
 */
import {
  gateOperation,
  validateCatalogueEntry,
  type BootRule,
  type CatalogueEntry,
  type GateDenyReason,
  type OperationClass,
} from '../common/release-operation-catalogue.helper';

export const MANIFEST_INDEPENDENT_BOOT_RULES: ReadonlySet<BootRule> =
  new Set<BootRule>([
    'PROBE_NO_TENANT_DATA',
    'TCB_ONLY',
    'OPERATOR_LOCAL_POLICY',
    'RECONCILE_INITIATED_ONLY',
  ]);

export type CatalogueGateVerdict =
  | {
      allow: true;
      catalogue_operation_id: string;
      operation_class: OperationClass;
      via: 'BOOT_RULE' | 'MANIFEST';
    }
  | {
      allow: false;
      code: 'RELEASE.OPERATION.DISABLED' | 'RELEASE.AUTHORITY.UNAVAILABLE';
      reason: GateDenyReason;
      operation_class: OperationClass | 'UNMAPPED';
    };

export interface CatalogueGateInput {
  binding: string | null;
  index: ReadonlyMap<string, CatalogueEntry>;
  /** Admitted ids of the active manifest; null when the store is unreadable. */
  admitted: ReadonlySet<string> | null;
  tenant_disabled?: ReadonlySet<string>;
}

export function decideCatalogueGate(
  input: CatalogueGateInput,
): CatalogueGateVerdict {
  if (input.binding === null) {
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
      operation_class: 'UNMAPPED',
    };
  }
  const entry = input.index.get(input.binding);
  if (!entry || entry.deny_only === true) {
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
      operation_class: 'UNMAPPED',
    };
  }
  // Amendment 6's ten machine triggers require the installed v3 authority,
  // never an id returned by the generic manifest-admission projection.
  if (entry.scheduled_control_plane) {
    return {
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
      operation_class: entry.operation_class,
    };
  }
  if (servedByBootRule(entry)) {
    return {
      allow: true,
      catalogue_operation_id: entry.catalogue_operation_id,
      operation_class: entry.operation_class,
      via: 'BOOT_RULE',
    };
  }
  const decision = gateOperation({
    binding: input.binding,
    catalogue: input.index,
    admitted: input.admitted,
    tenant_disabled: input.tenant_disabled,
  });
  if (decision.allow) {
    return {
      allow: true,
      catalogue_operation_id: decision.catalogue_operation_id,
      operation_class: entry.operation_class,
      via: 'MANIFEST',
    };
  }
  return {
    allow: false,
    code: decision.code,
    reason: decision.reason,
    operation_class: entry.operation_class,
  };
}

function servedByBootRule(entry: CatalogueEntry): boolean {
  return (
    // These bindings require the verified authority gate, never this helper.
    entry.control_plane === undefined &&
    entry.scheduled_control_plane === undefined &&
    entry.operation_class !== 'GENERIC_SYNC' &&
    entry.boot_route_kind !== undefined &&
    entry.boot_rule !== undefined &&
    MANIFEST_INDEPENDENT_BOOT_RULES.has(entry.boot_rule) &&
    validateCatalogueEntry(entry).length === 0
  );
}

/**
 * Exact-binding index that refuses ambiguity without throwing: a binding
 * listed twice is dropped from the index (so it is denied) and reported by the
 * startup/build checks as DUPLICATE_BINDING.
 */
export function buildGateIndex(
  entries: readonly CatalogueEntry[],
): Map<string, CatalogueEntry> {
  const counts = new Map<string, number>();
  for (const e of entries)
    counts.set(e.binding, (counts.get(e.binding) ?? 0) + 1);
  const index = new Map<string, CatalogueEntry>();
  for (const e of entries)
    if (counts.get(e.binding) === 1) index.set(e.binding, e);
  return index;
}
