import {
  effectsRestoredOver,
  reconcileEffect,
  type EffectReconciliation,
  type EffectState,
  type ProviderEffectRecord,
} from '../common/graph-security-operations-incidents-policy-helper';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Feature 81 FR-001 / US-81.1: after a tenant snapshot restore, every effect
 * committed after the snapshot instant is reconciled against its ORIGINAL
 * idempotency identity through a provider lookup port. The port is an
 * adapter boundary: no live provider is wired here (sandbox adapters only),
 * and when none is configured every effect stays INDETERMINATE awaiting the
 * provider. Nothing in this path can re-send a provider effect.
 */
export interface ProviderEffectLookup {
  /** Provider records for exactly these keys; null when unreachable. */
  findByIdempotencyKeys(
    tenantId: string,
    keys: readonly string[],
  ): Promise<readonly ProviderEffectRecord[] | null>;
}

export interface RestoredEffect {
  operationId: string;
  idempotencyKey: string;
  committedAt: Date;
  localState: EffectState;
}

export interface PostRestoreReconciliation {
  tenantId: string;
  snapshotAt: string;
  restoredOver: number;
  results: EffectReconciliation[];
  /** Always zero: the reconciliation path has no send capability. */
  reissued: 0;
}

export async function reconcileAfterRestore(
  tenantId: string,
  snapshotAt: Date,
  effects: readonly RestoredEffect[],
  lookup: ProviderEffectLookup | null,
): Promise<PostRestoreReconciliation> {
  requireTenantId(tenantId);
  const over = effectsRestoredOver(snapshotAt, effects);
  const records =
    lookup && over.length > 0
      ? await lookup.findByIdempotencyKeys(
          tenantId,
          over.map((e) => e.idempotencyKey),
        )
      : null;
  return {
    tenantId,
    snapshotAt: snapshotAt.toISOString(),
    restoredOver: over.length,
    results: over.map((e) =>
      reconcileEffect({
        operationId: e.operationId,
        idempotencyKey: e.idempotencyKey,
        localState:
          e.localState === 'COMMITTED' ? 'INDETERMINATE' : e.localState,
        providerRecords: records,
      }),
    ),
    reissued: 0,
  };
}
