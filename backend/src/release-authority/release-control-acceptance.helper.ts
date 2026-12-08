/**
 * ADR-007 Amendment 4 (CTO-RELEASE-CONTROL-PROPOSAL-001), INV-AUTHZ-110: is
 * the owner's signed acceptance receipt present and valid?
 *
 * The owner accepted the amendment in chat on 2026-12-08; the signature is a
 * separate owner act (scripts/sign-adr007-amendment-4.py SIGN, owner-only).
 * That act writes, at the fixed paths below, the exact receipt bytes this
 * module rebuilds and a detached SSH signature over them. The signature is
 * verified here the way the owner's existing receipts are verified
 * (`ssh-keygen -Y verify` with the `owner` principal and the registered key):
 * an SSHSIG over these bytes in one fixed namespace, ED25519 with SHA-512 only,
 * by the ED25519 key whose fingerprint is OWNER_RECEIPT_FINGERPRINT. That key
 * signed the TRUST-R2 (ad4df21b) and TRUST-R4 (e66bf478) receipt commits.
 *
 * Absent, unreadable, malformed, wrong-digest or wrong-signer: not accepted.
 * There is no environment switch and no parameter that changes the signer.
 * Refusal only: acceptance installs, admits, widens or signs nothing by itself.
 */
import { createHash, createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** SHA-256 of docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md. */
export const AMENDMENT_4_SHA256 =
  'd93a33eb406abe031c1cff5fa0c489eb4b92fdcdb2a389a8f8348300da1396d6';
export const AMENDMENT_4_PATH =
  'docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md';
export const OWNER_RECEIPT_PRINCIPAL = 'owner';
export const OWNER_RECEIPT_FINGERPRINT =
  'SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ';
export const AMENDMENT_RECEIPT_NAMESPACE =
  'brightpath-release-control-amendment';
const RECEIPT_SCHEMA = 'brightpath.release-control-amendment-receipt.v1';

/** The fixed repository paths (backend root, next to operation-catalogue.json). */
export const AMENDMENT_RECEIPT_PATH = resolve(
  __dirname,
  '..',
  '..',
  'release-control-acceptance',
  'ADR-007-AMENDMENT-4.receipt',
);
export const AMENDMENT_SIGNATURE_PATH = `${AMENDMENT_RECEIPT_PATH}.sig`;

/** The exact receipt bytes the signing script writes; nothing else is accepted. */
export function amendmentReceiptBytes(): Buffer {
  return Buffer.from(
    `${RECEIPT_SCHEMA}\n` +
      `amendment: ${AMENDMENT_4_PATH}\n` +
      `sha256: ${AMENDMENT_4_SHA256}\n` +
      'decision: CTO-RELEASE-CONTROL-PROPOSAL-001\n' +
      `signer: ${OWNER_RECEIPT_PRINCIPAL} ${OWNER_RECEIPT_FINGERPRINT}\n`,
  );
}

const ARMOR =
  /^-----BEGIN SSH SIGNATURE-----\n([A-Za-z0-9+/=\n]+)\n-----END SSH SIGNATURE-----\n?$/;
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/** Strict SSH wire reader: every read is bounds-checked; any defect throws. */
class Wire {
  private offset = 0;
  constructor(private readonly bytes: Buffer) {}
  fixed(length: number): Buffer {
    if (length < 0 || this.offset + length > this.bytes.length)
      throw new Error('SSHSIG_TRUNCATED');
    const out = this.bytes.subarray(this.offset, this.offset + length);
    this.offset += length;
    return out;
  }
  string(): Buffer {
    return this.fixed(this.fixed(4).readUInt32BE(0));
  }
  done(): boolean {
    return this.offset === this.bytes.length;
  }
}

function sshString(value: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(value.length, 0);
  return Buffer.concat([length, value]);
}

/** OpenSSH fingerprint of a public-key blob: SHA256:<unpadded base64>. */
export function sshFingerprint(blob: Buffer): string {
  const digest = createHash('sha256').update(blob).digest('base64');
  return `SHA256:${digest.replace(/=+$/, '')}`;
}

/**
 * Verify one armored SSHSIG (PROTOCOL.sshsig) over `message`: version 1, the
 * exact namespace, an empty reserved field, sha512, an ssh-ed25519 key whose
 * fingerprint equals `fingerprint`, an ssh-ed25519 signature, no trailing
 * bytes. Pure; any defect answers false.
 */
export function verifySshSignature(
  armored: string,
  message: Buffer,
  namespace: string,
  fingerprint: string,
): boolean {
  try {
    const match = ARMOR.exec(armored);
    if (!match) return false;
    const raw = Buffer.from(match[1].replace(/\n/g, ''), 'base64');
    const wire = new Wire(raw);
    if (wire.fixed(6).toString('latin1') !== 'SSHSIG') return false;
    if (wire.fixed(4).readUInt32BE(0) !== 1) return false;
    const publicKey = wire.string();
    const signedNamespace = wire.string();
    const reserved = wire.string();
    const hashAlgorithm = wire.string();
    const signature = wire.string();
    if (!wire.done()) return false;
    if (
      signedNamespace.toString('utf8') !== namespace ||
      reserved.length !== 0 ||
      hashAlgorithm.toString('latin1') !== 'sha512' ||
      sshFingerprint(publicKey) !== fingerprint
    )
      return false;
    const key = new Wire(publicKey);
    if (key.string().toString('latin1') !== 'ssh-ed25519') return false;
    const rawKey = key.string();
    if (rawKey.length !== 32 || !key.done()) return false;
    const sig = new Wire(signature);
    if (sig.string().toString('latin1') !== 'ssh-ed25519') return false;
    const rawSig = sig.string();
    if (rawSig.length !== 64 || !sig.done()) return false;
    const signed = Buffer.concat([
      Buffer.from('SSHSIG', 'latin1'),
      sshString(Buffer.from(namespace, 'utf8')),
      sshString(reserved),
      sshString(hashAlgorithm),
      sshString(createHash('sha512').update(message).digest()),
    ]);
    const spki = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, rawKey]),
      format: 'der',
      type: 'spki',
    });
    return verify(null, signed, spki, rawSig);
  } catch {
    return false;
  }
}

export interface AmendmentReceiptFiles {
  receipt: string;
  signature: string;
}

/**
 * True only when the receipt file holds exactly `amendmentReceiptBytes()` and
 * its detached signature over those file bytes verifies for the owner's
 * registered key in the fixed namespace. The file locations may be given
 * (tests use a temporary directory); the expected bytes, namespace and signer
 * may not. This is the only acceptance check the runtime calls.
 */
export function releaseControlAmendmentAccepted(
  files: AmendmentReceiptFiles = {
    receipt: AMENDMENT_RECEIPT_PATH,
    signature: AMENDMENT_SIGNATURE_PATH,
  },
): boolean {
  return amendmentReceiptVerifies(files, OWNER_RECEIPT_FINGERPRINT);
}

/**
 * The receipt check for one named signer. Exported for the specification
 * only, so a disposable practice signer can prove the byte and signature
 * checks; no runtime path calls it with anything but the owner fingerprint.
 */
export function amendmentReceiptVerifies(
  files: AmendmentReceiptFiles,
  signerFingerprint: string,
): boolean {
  let receipt: Buffer;
  let signature: string;
  try {
    receipt = readFileSync(files.receipt);
    signature = readFileSync(files.signature, 'utf8');
  } catch {
    return false;
  }
  if (!receipt.equals(amendmentReceiptBytes())) return false;
  return verifySshSignature(
    signature,
    receipt,
    AMENDMENT_RECEIPT_NAMESPACE,
    signerFingerprint,
  );
}
