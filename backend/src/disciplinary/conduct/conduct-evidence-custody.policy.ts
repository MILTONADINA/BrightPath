import { createHash } from 'node:crypto';
import { ConductGateError } from './conduct-errors';

/**
 * FR-005 (BP-BLUEPRINT-0738-001). Evidence custody is an append-only chain: each
 * event commits to the previous chain digest, so a tampered object or a gap is
 * detected. Correction appends; it never overwrites the lawful original.
 */
export type CustodyKind =
  'ingested' | 'quarantined' | 'released' | 'correction_appended';

export interface CustodyEvent {
  seq: number;
  kind: CustodyKind;
  objectDigest: string;
  custodianId: string;
  chainDigest: string;
}

function chainDigestFor(
  prevDigest: string,
  seq: number,
  kind: CustodyKind,
  objectDigest: string,
  custodianId: string,
): string {
  return createHash('sha256')
    .update([prevDigest, seq, kind, objectDigest, custodianId].join('|'))
    .digest('hex');
}

export function appendCustodyEvent(
  chain: readonly CustodyEvent[],
  input: { kind: CustodyKind; objectDigest: string; custodianId: string },
): CustodyEvent[] {
  const last = chain[chain.length - 1];
  const prev = last?.chainDigest ?? 'genesis';
  const seq = (last?.seq ?? 0) + 1;
  const event: CustodyEvent = {
    seq,
    kind: input.kind,
    objectDigest: input.objectDigest,
    custodianId: input.custodianId,
    chainDigest: chainDigestFor(
      prev,
      seq,
      input.kind,
      input.objectDigest,
      input.custodianId,
    ),
  };
  return [...chain, event];
}

/** Recompute every link. A gap, a reordered event or an edited digest breaks it. */
export function verifyCustodyChain(chain: readonly CustodyEvent[]): {
  ok: boolean;
  brokenAt: number | null;
} {
  let prev = 'genesis';
  for (const [index, event] of chain.entries()) {
    const expectedSeq = index + 1;
    const expected = chainDigestFor(
      prev,
      event.seq,
      event.kind,
      event.objectDigest,
      event.custodianId,
    );
    if (event.seq !== expectedSeq || event.chainDigest !== expected) {
      return { ok: false, brokenAt: event.seq };
    }
    prev = event.chainDigest;
  }
  return { ok: true, brokenAt: null };
}

/**
 * Disclosure of protected evidence requires the witness/evidence purpose grant,
 * an intact custody chain, a non-quarantined object and the object's current digest.
 */
export function assertEvidenceDisclosable(input: {
  purposeGranted: boolean;
  chain: readonly CustodyEvent[];
  presentedDigest: string;
}): void {
  if (!input.purposeGranted) {
    throw new ConductGateError(
      'PURPOSE_NOT_GRANTED',
      'Evidence is not disclosed through general incident access',
    );
  }
  const verified = verifyCustodyChain(input.chain);
  if (!verified.ok) {
    throw new ConductGateError('CUSTODY_BROKEN', 'The custody chain is broken');
  }
  const last = input.chain[input.chain.length - 1];
  if (last?.kind === 'quarantined') {
    throw new ConductGateError(
      'DISCLOSURE_DENIED',
      'The object is quarantined',
    );
  }
  if (last?.objectDigest !== input.presentedDigest) {
    throw new ConductGateError(
      'CUSTODY_BROKEN',
      'The presented object does not match the custody digest',
    );
  }
}
