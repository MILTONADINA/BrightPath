/**
 * ADR-007 boot-installation receipt signer rules (BR-2, BR-3, BR-12) as settled
 * by D-AC12-1 and D-AC12-2: exactly one signature, by the separately installed
 * root public key, whose id is also the policy's `recovery_root` and names a
 * non-revoked RECOVERY_ROOT key with identical public material in the policy.
 * The policy only corroborates; the signature is verified against the
 * installed key alone, so a policy can never authenticate itself.
 */
import type { KeyObject } from 'crypto';
import {
  closedShapeFindings,
  verifyEd25519,
} from './release-authority-canonical.helper';
import type { BootPolicy } from './release-authority.types';

const SIGNATURE_KEYS = ['key_id', 'algorithm', 'signature'] as const;

/** The separately installed root verification material (D-AC12-1). Public only. */
export interface InstalledRootKey {
  key_id: string;
  public_key_b64: string;
  key: KeyObject;
}

/** BR-2, BR-3, BR-12 with D-AC12-1 and D-AC12-2: exactly one root-class signature. */
export function rootSignatureFindings(
  b: Record<string, unknown>,
  signatures: unknown[],
  ctx: { policy: BootPolicy; root: InstalledRootKey },
  payload: Buffer,
): string[] {
  const { policy: p, root } = ctx;
  const f: string[] = [];
  if (b.root_key_id !== root.key_id || b.root_key_id !== p.recovery_root)
    f.push('BOOT_RECEIPT_ROOT_KEY_MISMATCH');
  const listed = p.keys.find((k) => k.key_id === root.key_id);
  if (!listed) f.push('BOOT_RECEIPT_ROOT_KEY_NOT_IN_POLICY');
  else {
    if (listed.revoked) f.push('BOOT_RECEIPT_ROOT_KEY_REVOKED');
    if (!listed.roles.includes('RECOVERY_ROOT'))
      f.push('BOOT_RECEIPT_ROOT_KEY_NOT_RECOVERY_ROOT');
    if (listed.public_key !== root.public_key_b64)
      f.push('BOOT_RECEIPT_ROOT_KEY_MATERIAL_MISMATCH');
  }
  // Two keys held by one person are not two approvals: never more than one.
  if (signatures.length !== 1)
    return [...f, 'BOOT_RECEIPT_SIGNATURE_COUNT_INVALID'];
  const sig = signatures[0];
  if (closedShapeFindings(sig, SIGNATURE_KEYS, 'sig').length > 0)
    return [...f, 'BOOT_RECEIPT_SIGNATURE_MALFORMED'];
  const s = sig as { key_id: unknown; algorithm: unknown; signature: unknown };
  if (s.key_id !== b.root_key_id || s.key_id !== root.key_id)
    f.push('BOOT_RECEIPT_SIGNER_UNAUTHORIZED');
  if (s.algorithm !== 'ed25519')
    f.push('BOOT_RECEIPT_SIGNATURE_ALGORITHM_MISMATCH');
  else if (!verifyEd25519(root.key, payload, s.signature))
    f.push('BOOT_RECEIPT_SIGNATURE_INVALID');
  return f;
}
