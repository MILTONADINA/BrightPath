/**
 * ADR-007 BR-7 / D-AC12-1: the boot-installation receipt bytes, their pin and
 * the root public key are separate protected installation inputs, like the
 * boot-policy file and its digest. None of them is ever a manifest or policy
 * field. Public material only; no signer and no private key is read here.
 */
import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import type { InstalledRootKey } from './boot-installation-signer.helper';
import {
  ed25519PublicKey,
  isDigest,
  isIdentifier,
  sha256Digest,
} from './release-authority-canonical.helper';

type Env = Readonly<Record<string, string | undefined>>;

export type BootReceiptInputs =
  | { ok: true; bytes: string; root: InstalledRootKey }
  | { ok: false; findings: string[] };

export function readBootReceiptInputs(env: Env): BootReceiptInputs {
  const file = env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE;
  const pin = env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST;
  // Removing the protected receipt is de-installation (D-AC12-6): refuse, never fall back.
  if (file === undefined && pin === undefined)
    return refused('BOOT_RECEIPT_MISSING');
  if (!file || !isAbsolute(file) || !isDigest(pin))
    return refused('BOOT_RECEIPT_INSTALLATION_INVALID');
  const root = installedRootKey(env);
  if (!root.ok) return root;
  let bytes: string;
  try {
    bytes = readFileSync(file, 'utf8');
  } catch {
    return refused('BOOT_RECEIPT_UNREADABLE');
  }
  // The external pin is checked before any parsing.
  if (sha256Digest(bytes) !== pin)
    return refused('BOOT_RECEIPT_ANCHOR_MISMATCH');
  return { ok: true, bytes, root: root.root };
}

function installedRootKey(
  env: Env,
): { ok: true; root: InstalledRootKey } | { ok: false; findings: string[] } {
  const keyId = env.BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID;
  const publicKey = env.BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY;
  if (keyId === undefined && publicKey === undefined)
    return refused('BOOT_RECEIPT_ROOT_KEY_MISSING');
  if (!isIdentifier(keyId) || publicKey === undefined)
    return refused('BOOT_RECEIPT_ROOT_KEY_INVALID');
  // A private key, certificate or other material is not an Ed25519 SPKI public key.
  const key = ed25519PublicKey(publicKey);
  if (!key) return refused('BOOT_RECEIPT_ROOT_KEY_INVALID');
  return { ok: true, root: { key_id: keyId, public_key_b64: publicKey, key } };
}

function refused(finding: string): { ok: false; findings: string[] } {
  return { ok: false, findings: [finding] };
}
