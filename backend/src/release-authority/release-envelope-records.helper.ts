import { isActivationState, isSelectableState } from './activation-state';
import type { OperationCatalogue } from './operation-catalogue';
import { OPERATION_CLASSIFICATIONS } from './operation-classifications';
import {
  type DeploymentIdentity,
  admitProfileManifest,
} from './profile-manifest';
import type { ActivationRecord } from './profile-selection';
import type {
  ControlPlaneRecord,
  ControlPlaneSnapshot,
} from './release-authority-sources';
import type { VerifiedBootPolicy } from './release-trust';
import { OPERATION_CONTRACTS } from './registry/operation-contracts';

/**
 * INV-AUTHZ-032 — re-admit every selectable control-plane row against the
 * reviewed registries. A row that is malformed, forged, bound to another
 * deployment or catalogue, expired, or enabling a refused operation makes the
 * whole snapshot inadmissible (null): ambiguous authority denies. Rows in a
 * non-selectable state can authorize nothing and are skipped.
 */
export function admitControlPlaneRecords(
  snapshot: ControlPlaneSnapshot,
  policy: VerifiedBootPolicy,
  catalogue: OperationCatalogue,
  deployment: DeploymentIdentity,
  now: Date,
): ActivationRecord[] | null {
  if (
    !Number.isSafeInteger(snapshot.generation) ||
    snapshot.generation < 0 ||
    !Array.isArray(snapshot.records)
  ) {
    return null;
  }
  const records: ActivationRecord[] = [];
  // The store is outside the TCB's control: a malformed row denies, it never throws.
  for (const raw of snapshot.records as readonly unknown[]) {
    if (typeof raw !== 'object' || raw === null) return null;
    const row = raw as ControlPlaneRecord;
    if (
      !isActivationState(row.state) ||
      !Number.isSafeInteger(row.generation)
    ) {
      return null;
    }
    if (!isSelectableState(row.state)) continue;
    const result = admitProfileManifest(row.signed, {
      policy,
      catalogue,
      classifications: OPERATION_CLASSIFICATIONS,
      contracts: OPERATION_CONTRACTS,
      deployment,
      now,
      chain: { kind: 'RECORDED' },
    });
    if (!('admitted' in result)) return null;
    records.push({
      manifest: result.admitted,
      state: row.state,
      generation: row.generation,
    });
  }
  return records;
}
