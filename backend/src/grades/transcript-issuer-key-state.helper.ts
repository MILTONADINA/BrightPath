import { createPublicKey } from 'crypto';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';

/**
 * FR-013 (BP-BLUEPRINT-0585-001): pure key-lifecycle rules. A key version is `revoked`
 * when any revoked event exists, `superseded` when a later version was registered, and
 * `active` otherwise. Revocation dominates, so a revoked key never signs again.
 */

export type IssuerKeyState = 'active' | 'superseded' | 'revoked';

export interface IssuerKeyEventRow {
  key_version: number;
  event_kind: string;
  superseded_by_version: number | null;
}

export function deriveKeyState(
  events: IssuerKeyEventRow[],
  keyVersion: number,
): IssuerKeyState {
  const own = events.filter((event) => event.key_version === keyVersion);
  if (own.some((event) => event.event_kind === 'revoked')) return 'revoked';
  if (own.some((event) => event.event_kind === 'superseded'))
    return 'superseded';
  return 'active';
}

/** Only an Ed25519 public key is accepted; any other algorithm is refused as unsupported. */
export function assertEd25519PublicKey(pem: string): void {
  let keyType: string | undefined;
  try {
    const key = createPublicKey(pem);
    if (key.type !== 'public') throw new Error('not a public key');
    keyType = key.asymmetricKeyType;
  } catch {
    throw new UnprocessableEntityException({
      code: 'TRANSCRIPT.KEY.ALGORITHM_UNSUPPORTED',
      message: 'The issuer key is not a readable public key',
    });
  }
  if (keyType !== 'ed25519') {
    throw new UnprocessableEntityException({
      code: 'TRANSCRIPT.KEY.ALGORITHM_UNSUPPORTED',
      message: 'Only Ed25519 issuer keys are approved',
    });
  }
}

/** A replayed intent must carry the same registration, otherwise it is a conflict. */
export function assertSameRegistration<
  T extends { issuer_id: string; public_key_pem: string; custody_ref: string },
>(
  existing: T,
  incoming: { issuer_id: string; public_key_pem: string; custody_ref: string },
): T {
  if (
    existing.issuer_id !== incoming.issuer_id ||
    existing.public_key_pem !== incoming.public_key_pem ||
    existing.custody_ref !== incoming.custody_ref
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different issuer key',
    );
  }
  return existing;
}
