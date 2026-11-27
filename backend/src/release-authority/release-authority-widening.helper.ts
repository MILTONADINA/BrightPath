/**
 * Review F4/F5 (INV-AUTHZ-042): the authority checks a transition makes
 * inside its serializable transaction, from durable state and the CURRENT
 * boot policy only.
 *  - A widening edge (DISABLED->STAGED, any ->ENABLED) needs a verified
 *    WIDEN owner receipt bound to this exact target, manifest, edge and
 *    intent. Narrowing edges need none. actor_ref never authorizes.
 *  - Enabling a manifest whose sequence is below the highest ever ENABLED
 *    for the target additionally needs a verified ANTI_ROLLBACK receipt.
 *    The durable maximum never decreases (the database refuses it too).
 */
import {
  verifyOwnerReceipt,
  requiresOwnerReceipt,
} from './owner-receipt.helper';
import {
  TransitionRefused,
  type TransitionRequest,
} from './release-authority-transition.helper';
import type { BootPolicy } from './release-authority.types';

export interface TransitionAuthority {
  owner_receipt_digest: string | null;
  anti_rollback_approved: boolean;
  /** The fence's max_enabled_sequence after this transition. */
  max_enabled_sequence: bigint;
}

/** D-CP-5: server-derived exact scope/operation/channel/policy grant tuples.
 * Null is unresolved selection, never an empty authority set. */
export function classifyCohortAuthority(
  before: ReadonlyMap<string, ReadonlySet<string> | null>,
  after: ReadonlyMap<string, ReadonlySet<string> | null>,
): 'WIDENING' | 'NARROWING_OR_EQUAL' | 'INDETERMINATE' {
  if ([...before.values(), ...after.values()].some((grants) => grants === null))
    return 'INDETERMINATE';
  for (const [principal, grants] of after) {
    const prior = before.get(principal);
    if (grants && [...grants].some((grant) => !prior?.has(grant)))
      return 'WIDENING';
  }
  return 'NARROWING_OR_EQUAL';
}

export function authorizeTransition(
  req: TransitionRequest,
  policy: BootPolicy | null,
  durable: {
    manifest_sequence: bigint | null;
    max_enabled_sequence: bigint;
    now: Date;
  },
): TransitionAuthority {
  let max = durable.max_enabled_sequence;
  if (req.recovery && (req.from !== 'DISABLED' || req.to !== 'STAGED'))
    throw new TransitionRefused('FORBIDDEN_EDGE');
  if (!requiresOwnerReceipt(req.from, req.to)) {
    return {
      owner_receipt_digest: null,
      anti_rollback_approved: false,
      max_enabled_sequence: max,
    };
  }
  const expected = {
    target_key: req.target_key,
    manifest_digest: req.manifest_digest,
    from: req.from,
    to: req.to,
    intent_id: req.intent_id,
    now: durable.now,
  };
  // D-CP-4: the legacy receipt verifier's OWNER_APPROVER role is not enough.
  // Intersect its trusted key set with the independently installed root class;
  // never promote an online key or alter the installed quorum rule.
  const rootPolicy = policy && {
    ...policy,
    keys: policy.keys.filter((key) => key.roles.includes('RECOVERY_ROOT')),
  };
  const widen = verifyOwnerReceipt(req.owner_receipt, rootPolicy, expected);
  if (!widen.ok || widen.action !== 'WIDEN')
    throw new TransitionRefused('OWNER_RECEIPT_REQUIRED');
  let antiRollback = false;
  if (req.recovery) {
    const approval = verifyOwnerReceipt(
      req.anti_rollback_receipt,
      rootPolicy,
      expected,
    );
    if (!approval.ok || approval.action !== 'ANTI_ROLLBACK')
      throw new TransitionRefused('SEQUENCE_ROLLBACK');
    antiRollback = true;
  }
  if (req.to === 'ENABLED') {
    const sequence = durable.manifest_sequence;
    if (sequence === null) throw new TransitionRefused('NOT_ADMITTED');
    if (sequence < max) {
      const approval = verifyOwnerReceipt(
        req.anti_rollback_receipt,
        rootPolicy,
        expected,
      );
      if (!approval.ok || approval.action !== 'ANTI_ROLLBACK')
        throw new TransitionRefused('SEQUENCE_ROLLBACK');
      antiRollback = true;
    } else {
      max = sequence;
    }
  }
  return {
    owner_receipt_digest: widen.digest,
    anti_rollback_approved: antiRollback,
    max_enabled_sequence: max,
  };
}
