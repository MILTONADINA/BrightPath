/**
 * Review F4 / OWNER-RELEASE-001 items 3 and 8 (INV-AUTHZ-042): any transition
 * that widens authority (DISABLED->STAGED, STAGED->ENABLED, SUSPENDED->ENABLED,
 * and therefore every recovery to a successor) needs an owner receipt signed
 * by an OWNER_APPROVER key of the CURRENT boot policy, bound to the exact
 * target, manifest, edge and intent, inside its validity window. Disabling,
 * suspending and terminalizing remove authority and need none. An actor
 * reference alone never authorizes. Enabling a lower sequence than the
 * highest ever enabled additionally needs an ANTI_ROLLBACK receipt.
 */
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import {
  isIdentifier,
  sha256Digest,
} from './release-authority-canonical.helper';
import { parseEnvelope, quorumFindings } from './manifest-admission.helper';
import type { BootPolicy } from './release-authority.types';

export const OWNER_RECEIPT_SCHEMA = 'brightpath.release-owner-receipt.v1';
export const OWNER_RECEIPT_KEYS = [
  'schema',
  'action',
  'target_key',
  'manifest_digest',
  'from_state',
  'to_state',
  'intent_id',
  'issued_at',
  'expires_at',
] as const;

export type OwnerReceiptAction = 'WIDEN' | 'ANTI_ROLLBACK';

export function requiresOwnerReceipt(
  from: ReleaseActivationState,
  to: ReleaseActivationState,
): boolean {
  return (from === 'DISABLED' && to === 'STAGED') || to === 'ENABLED';
}

export interface OwnerReceiptExpectation {
  target_key: string;
  manifest_digest: string;
  from: ReleaseActivationState;
  to: ReleaseActivationState;
  intent_id: string;
  now: Date;
}

export type OwnerReceiptVerdict =
  | { ok: true; digest: string; action: OwnerReceiptAction }
  | { ok: false; findings: string[] };

export function verifyOwnerReceipt(
  bytes: string | null | undefined,
  policy: BootPolicy | null,
  expected: OwnerReceiptExpectation,
): OwnerReceiptVerdict {
  if (!bytes || !policy)
    return { ok: false, findings: ['OWNER_RECEIPT_MISSING'] };
  const env = parseEnvelope(bytes, OWNER_RECEIPT_KEYS, OWNER_RECEIPT_SCHEMA);
  if (!env.ok) return env;
  const b = env.body;
  const f: string[] = [];
  if (b.action !== 'WIDEN' && b.action !== 'ANTI_ROLLBACK')
    f.push('OWNER_RECEIPT_ACTION_UNKNOWN');
  if (b.target_key !== expected.target_key)
    f.push('OWNER_RECEIPT_WRONG_TARGET');
  if (b.manifest_digest !== expected.manifest_digest)
    f.push('OWNER_RECEIPT_WRONG_MANIFEST');
  if (b.from_state !== expected.from || b.to_state !== expected.to)
    f.push('OWNER_RECEIPT_WRONG_EDGE');
  if (!isIdentifier(b.intent_id) || b.intent_id !== expected.intent_id)
    f.push('OWNER_RECEIPT_WRONG_INTENT');
  const issued =
    typeof b.issued_at === 'string' ? Date.parse(b.issued_at) : NaN;
  const expires =
    typeof b.expires_at === 'string' ? Date.parse(b.expires_at) : NaN;
  if (
    !Number.isFinite(expected.now.getTime()) ||
    Number.isNaN(issued) ||
    Number.isNaN(expires) ||
    issued >= expires
  )
    f.push('OWNER_RECEIPT_WINDOW_INVALID');
  else if (expected.now.getTime() < issued || expected.now.getTime() >= expires)
    f.push('OWNER_RECEIPT_OUTSIDE_WINDOW');
  f.push(
    ...quorumFindings(
      'APPROVE_WIDENING',
      OWNER_RECEIPT_SCHEMA,
      b,
      env.signatures,
      policy,
    ).findings,
  );
  return f.length > 0
    ? { ok: false, findings: f }
    : {
        ok: true,
        digest: sha256Digest(bytes),
        action: b.action as OwnerReceiptAction,
      };
}
