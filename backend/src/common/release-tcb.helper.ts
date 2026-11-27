/**
 * BPA-TYPED-OFFLINE D3 - minimal bootstrap / meta-control trusted computing
 * base (FR-011, FR-013; US-39.4).
 *
 * Pure verdicts plus a sha256 content address. The boot policy is supplied by
 * the approved root/bootstrap procedure (deployment), never by the product
 * manifest it decides on: a policy sourced from a manifest is circular trust
 * and is refused. When any component is missing, corrupt, denied, skewed or
 * its response is lost, NO product operation is available and new activation
 * fails closed, while the pre-admitted local emergency-disable policy and the
 * reconciliation of already-initiated effects stay usable.
 */
import { createHash } from 'crypto';

export const TCB_COMPONENTS = [
  'SCHEMA_VALIDATOR',
  'KEY_REGISTRY_READER',
  'STATE_STORE',
  'ATOMIC_ACTIVATOR',
  'OPERATION_GATE',
  'ARTIFACT_IDENTITY_PROBE',
  'CLOCK_SOURCE',
  'AUDIT_DISABLE_PATH',
] as const;
export type TcbComponent = (typeof TCB_COMPONENTS)[number];

export const TCB_FAULTS = [
  'REMOVED',
  'CORRUPTED',
  'DENIED',
  'CLOCK_SKEWED',
  'RESPONSE_LOST',
] as const;
export type TcbFault = (typeof TCB_FAULTS)[number];

/** Content address of a TCB component (sha256 hex of its exact bytes). */
export function contentAddress(bytes: string | Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

export interface BootPolicy {
  root_id: string;
  /** Where the policy came from; only the approved root is acceptable. */
  source: 'APPROVED_ROOT' | 'MANIFEST' | 'ENVIRONMENT';
  component_digests: Readonly<Record<TcbComponent, string>>;
  /** Pre-admitted local emergency-disable policy (FR-015, edge case). */
  local_disable_policy_digest: string;
  max_clock_skew_ms: number;
}

export interface ObservedComponent {
  component: TcbComponent;
  /** null when the component could not be loaded at all. */
  digest: string | null;
  reachable: boolean;
  permitted: boolean;
  response_received: boolean;
}

export interface TcbObservation {
  components: readonly ObservedComponent[];
  /** |trusted clock - local clock| in ms; null when the clock is unreadable. */
  clock_skew_ms: number | null;
  local_disable_policy_digest: string | null;
}

export interface TcbState {
  established: boolean;
  faults: { component: TcbComponent; fault: TcbFault }[];
  policy_refusal?: 'CIRCULAR_TRUST' | 'POLICY_INCOMPLETE';
  /** Product operations may be served only when true (and a manifest admits). */
  product_operations_available: boolean;
  disable_path_available: boolean;
  reconciliation_available: boolean;
}

/**
 * FR-011 / BP-RELEASE-AC-007: establish the TCB from the approved boot policy
 * only, then compare every component's content address and liveness.
 */
export function establishTcb(
  policy: BootPolicy,
  observed: TcbObservation,
): TcbState {
  const disable_path_available =
    observed.local_disable_policy_digest !== null &&
    observed.local_disable_policy_digest === policy.local_disable_policy_digest;
  const closed = (refusal: TcbState['policy_refusal']): TcbState => ({
    established: false,
    faults: [],
    policy_refusal: refusal,
    product_operations_available: false,
    disable_path_available,
    reconciliation_available: true,
  });
  if (policy.source !== 'APPROVED_ROOT') return closed('CIRCULAR_TRUST');
  if (TCB_COMPONENTS.some((c) => !policy.component_digests[c]))
    return closed('POLICY_INCOMPLETE');
  const faults = componentFaults(policy, observed);
  const established = faults.length === 0;
  return {
    established,
    faults,
    product_operations_available: established,
    disable_path_available,
    reconciliation_available: true,
  };
}

function componentFaults(
  policy: BootPolicy,
  observed: TcbObservation,
): TcbState['faults'] {
  const faults: TcbState['faults'] = [];
  const byName = new Map(observed.components.map((o) => [o.component, o]));
  for (const component of TCB_COMPONENTS) {
    const o = byName.get(component);
    if (!o || o.digest === null) faults.push({ component, fault: 'REMOVED' });
    else if (!o.permitted || !o.reachable)
      faults.push({ component, fault: 'DENIED' });
    else if (!o.response_received)
      faults.push({ component, fault: 'RESPONSE_LOST' });
    else if (o.digest !== policy.component_digests[component])
      faults.push({ component, fault: 'CORRUPTED' });
  }
  const skew = observed.clock_skew_ms;
  if (skew === null || Math.abs(skew) > policy.max_clock_skew_ms) {
    faults.push({ component: 'CLOCK_SOURCE', fault: 'CLOCK_SKEWED' });
  }
  return faults;
}

// -------------------------------------------------------- activation guard

export interface ActivationFacts {
  tcb: TcbState;
  key_registry_available: boolean;
  /** Every signing key id the manifest presents is in the trusted registry. */
  all_keys_known: boolean;
  valid_signatures: number;
  quorum: number;
  presented_generation: number;
  current_generation: number | null;
  state_store_consistent: boolean;
  audit_receipt_available: boolean;
}

export type ActivationDenial =
  | 'TCB_NOT_ESTABLISHED'
  | 'KEY_REGISTRY_UNAVAILABLE'
  | 'UNKNOWN_KEY'
  | 'INSUFFICIENT_QUORUM'
  | 'OLDER_GENERATION'
  | 'STATE_STORE_INCONSISTENT'
  | 'AUDIT_RECEIPT_UNAVAILABLE';

/**
 * FR-013 / BP-BLUEPRINT-0384-R01-AC-001: new activation fails closed on any
 * key-registry, clock, state-store or audit fault, and on an unknown key,
 * insufficient quorum or an older (or equal) monotonic generation.
 */
export function decideActivation(f: ActivationFacts): {
  allow: boolean;
  denials: ActivationDenial[];
} {
  const denials: ActivationDenial[] = [];
  if (!f.tcb.established) denials.push('TCB_NOT_ESTABLISHED');
  if (!f.key_registry_available) denials.push('KEY_REGISTRY_UNAVAILABLE');
  if (!f.all_keys_known) denials.push('UNKNOWN_KEY');
  if (f.valid_signatures < Math.max(1, f.quorum))
    denials.push('INSUFFICIENT_QUORUM');
  if (f.current_generation === null || !f.state_store_consistent)
    denials.push('STATE_STORE_INCONSISTENT');
  else if (!(f.presented_generation > f.current_generation))
    denials.push('OLDER_GENERATION');
  if (!f.audit_receipt_available) denials.push('AUDIT_RECEIPT_UNAVAILABLE');
  return { allow: denials.length === 0, denials };
}

/** Which release-control actions remain usable in a TCB state (FR-013). */
export function availableControlActions(tcb: TcbState): {
  activate: boolean;
  admit: boolean;
  rollback: boolean;
  emergency_disable: boolean;
  reconcile_initiated: boolean;
} {
  return {
    activate: tcb.established,
    admit: tcb.established,
    rollback: tcb.established,
    emergency_disable: tcb.disable_path_available,
    reconcile_initiated: tcb.reconciliation_available,
  };
}
