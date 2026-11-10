import { ConflictException } from '@nestjs/common';
import { stableStringify } from './gpa-projection.helper';
import { digestOf } from './transcript-signature.helper';

/**
 * FR-018 (BP-BLUEPRINT-0588-001): the official issuance state machine
 * requested -> source_frozen -> generating -> verified -> issued. A step may only follow
 * its predecessor; a skipped or repeated step is refused. The trail is stored with the
 * issued row, so the path that produced the bytes is itself evidence.
 */

export const ISSUANCE_STATES = [
  'requested',
  'source_frozen',
  'generating',
  'verified',
  'issued',
] as const;

export type IssuanceState = (typeof ISSUANCE_STATES)[number];

export interface IssuanceTransition {
  state: IssuanceState;
  at: string;
}

export function startTrail(at: Date): IssuanceTransition[] {
  return [{ state: 'requested', at: at.toISOString() }];
}

export function advanceTrail(
  trail: IssuanceTransition[],
  next: IssuanceState,
  at: Date,
): IssuanceTransition[] {
  const last = trail[trail.length - 1];
  const expected = ISSUANCE_STATES[ISSUANCE_STATES.indexOf(last.state) + 1];
  if (next !== expected) {
    throw new ConflictException({
      code: 'TRANSCRIPT.ISSUANCE.INVALID_TRANSITION',
      message: `Issuance cannot move from ${last.state} to ${next}`,
    });
  }
  return [...trail, { state: next, at: at.toISOString() }];
}

export interface IssuanceArtifactInput {
  issuerId: string;
  schemaVersion: number;
  document: Record<string, unknown>;
  sourceProjectionId: string;
  sourceContentAddress: string;
  issuedAt: Date;
}

/**
 * The exact bytes that are signed: canonical JSON (sorted keys) over the minimized
 * document and the frozen source identity. Equal inputs give equal bytes and digests.
 */
export function buildIssuanceArtifact(input: IssuanceArtifactInput) {
  const bytes = Buffer.from(
    stableStringify({
      schema: 'transcript-issuance/v1',
      issuer_id: input.issuerId,
      schema_version: input.schemaVersion,
      document: input.document,
      source: {
        projection_id: input.sourceProjectionId,
        content_address: input.sourceContentAddress,
      },
      issued_at: input.issuedAt.toISOString(),
    }),
    'utf8',
  );
  return { bytes, digest: digestOf(bytes) };
}
