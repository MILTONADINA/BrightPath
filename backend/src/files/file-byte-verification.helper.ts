import { createHash } from 'crypto';

/** Version tag of the byte-signature check. It is NOT malware scanning. */
export const SIGNATURE_POLICY_VERSION = 'sig-v1';

export function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

const OOXML_TYPES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

function startsWith(bytes: Buffer, hex: string, offset = 0): boolean {
  const sig = Buffer.from(hex, 'hex');
  return (
    bytes.length >= offset + sig.length &&
    bytes.subarray(offset, offset + sig.length).equals(sig)
  );
}

/** Detect the container signature of the first bytes (sig-v1). */
export function detectSignature(bytes: Buffer): string | null {
  if (startsWith(bytes, '25504446')) return 'application/pdf';
  if (startsWith(bytes, '89504e470d0a1a0a')) return 'image/png';
  if (startsWith(bytes, 'ffd8ff')) return 'image/jpeg';
  if (startsWith(bytes, '47494638')) return 'image/gif';
  if (startsWith(bytes, '52494646') && startsWith(bytes, '57454250', 8)) {
    return 'image/webp';
  }
  if (startsWith(bytes, '504b0304')) return 'application/zip';
  if (startsWith(bytes, 'd0cf11e0a1b11ae1')) return 'application/x-ole-storage';
  return null;
}

/** True when the detected container is a valid carrier for the declared type. */
export function signatureMatchesDeclaredType(
  detected: string | null,
  declared: string,
): boolean {
  if (!detected) return false;
  if (detected === declared) return true;
  if (detected === 'application/zip') return OOXML_TYPES.has(declared);
  if (detected === 'application/x-ole-storage') {
    return declared === 'application/msword';
  }
  return false;
}

export interface ExpectedObject {
  sizeBytes: bigint | number;
  mimeType: string;
}

export interface VerifiedObject {
  digest: string;
  bytes: number;
  signature: string;
  version: string;
}

export type VerificationFailure =
  | 'OBJECT_MISSING'
  | 'SIZE_MISMATCH'
  | 'SIGNATURE_MISMATCH';

/**
 * FR-004: verify the exact provider object against the reservation: received
 * byte count, detected type/signature, and the digest of the exact bytes.
 */
export function verifyStagedObject(
  object: { version: string; bytes: Buffer } | null,
  expected: ExpectedObject,
): { ok: true; verified: VerifiedObject } | { ok: false; reason: VerificationFailure } {
  if (!object) return { ok: false, reason: 'OBJECT_MISSING' };
  if (BigInt(object.bytes.length) !== BigInt(expected.sizeBytes)) {
    return { ok: false, reason: 'SIZE_MISMATCH' };
  }
  const detected = detectSignature(object.bytes);
  if (!signatureMatchesDeclaredType(detected, expected.mimeType)) {
    return { ok: false, reason: 'SIGNATURE_MISMATCH' };
  }
  return {
    ok: true,
    verified: {
      digest: sha256Hex(object.bytes),
      bytes: object.bytes.length,
      signature: `${SIGNATURE_POLICY_VERSION}:${detected}`,
      version: object.version,
    },
  };
}
