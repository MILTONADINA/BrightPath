import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Checkpoint custody ports (O-78-6, feature 80). Checkpoints are signed and
 * mirrored to a write-once store outside the primary database and outside the
 * deploying credentials. Neither the store nor the signing key is provisioned
 * yet, so the defaults fail closed: no checkpoint, no manifest signature, and
 * therefore no export ("Checkpoint store outage" failure mode). Tests and a
 * future sandbox adapter inject their own implementations; no live keys.
 */
export const AUDIT_CHECKPOINT_SIGNER = Symbol('AUDIT_CHECKPOINT_SIGNER');
export const AUDIT_CHECKPOINT_MIRROR = Symbol('AUDIT_CHECKPOINT_MIRROR');

export interface AuditCheckpointSigner {
  /** Stable reference to the key version, recorded with each checkpoint. */
  readonly keyRef: string | null;
  sign(payload: string): string;
  verify(payload: string, signature: string): boolean;
}

export interface AuditCheckpointMirror {
  /** Writes once to the independent store and returns its object reference. */
  put(
    chainScope: string,
    throughSequence: number,
    document: string,
  ): Promise<string>;
  /** Reads the independently held checkpoint document, or null. */
  get(chainScope: string, throughSequence: number): Promise<string | null>;
}

export class AuditCheckpointUnavailableError extends Error {
  constructor() {
    super('Audit checkpoint custody is not configured');
    this.name = 'AuditCheckpointUnavailableError';
  }
}

/** Default signer: refuses until feature 80 provisions a key. */
export const unavailableAuditCheckpointSigner: AuditCheckpointSigner = {
  keyRef: null,
  sign() {
    throw new AuditCheckpointUnavailableError();
  },
  verify() {
    return false;
  },
};

/** Default mirror: refuses until the write-once store exists (O-78-6). */
export const unavailableAuditCheckpointMirror: AuditCheckpointMirror = {
  put() {
    return Promise.reject(new AuditCheckpointUnavailableError());
  },
  get() {
    return Promise.reject(new AuditCheckpointUnavailableError());
  },
};

/**
 * HMAC adapter for sandbox/tests: the caller supplies key material; this
 * module never reads it from the environment.
 */
export function hmacAuditCheckpointSigner(
  keyRef: string,
  key: Buffer,
): AuditCheckpointSigner {
  const mac = (payload: string) =>
    createHmac('sha256', key).update(payload, 'utf8').digest('hex');
  return {
    keyRef,
    sign: mac,
    verify(payload, signature) {
      const expected = Buffer.from(mac(payload), 'utf8');
      const given = Buffer.from(String(signature), 'utf8');
      return (
        expected.length === given.length && timingSafeEqual(expected, given)
      );
    },
  };
}
