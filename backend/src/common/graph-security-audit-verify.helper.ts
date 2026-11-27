import {
  AUDIT_GENESIS_HASH,
  checkpointSigningPayload,
  computeAuditEventHash,
  tombstoneSigningPayload,
  type AuditBreakClass,
  type AuditCheckpointRef,
  type AuditTombstoneRef,
  type AuditVerification,
  type ExportedAuditEntry,
} from './graph-security-audit-chain-core.helper';

/**
 * FR-004 / FR-006 / FR-008 verifier. Works on an exported artifact alone plus
 * the independently held checkpoint, or on a live range read back after a
 * restore. Reports the FIRST break (sequence, class) and never repairs.
 */
export interface AuditChainVerifyOptions {
  chainScope: string;
  /** 'LIVE': store read after restore (a missing tail is a ROLLBACK). */
  mode: 'LIVE' | 'ARTIFACT';
  /** Sequence the range must start at (1 for a whole chain). */
  expectedFirstSequence: number;
  /** prev_hash the first fact must link to (genesis for sequence 1). */
  expectedFirstPrevHash?: string;
  /** Manifest claims to hold the artifact to (ARTIFACT mode). */
  expectedLastSequence?: number;
  expectedHeadHash?: string;
  expectedCount?: number;
  checkpoint?: AuditCheckpointRef | null;
  tombstones?: readonly AuditTombstoneRef[];
  verifySignature: (payload: string, signature: string) => boolean;
}

type Broken = Extract<AuditVerification, { status: 'BROKEN' }>;

function broken(
  breakClass: AuditBreakClass,
  sequence: number | null,
  index: number | null,
): Broken {
  return { status: 'BROKEN', break_class: breakClass, sequence, index };
}

function headStart(
  first: ExportedAuditEntry,
  options: AuditChainVerifyOptions,
): { prevHash: string } | Broken {
  const expected = options.expectedFirstSequence;
  const expectedPrev =
    options.expectedFirstPrevHash ??
    (expected === 1 ? AUDIT_GENESIS_HASH : undefined);
  if (first.sequence < expected) return broken('INSERTION', first.sequence, 0);
  if (first.sequence === expected) {
    if (expectedPrev !== undefined && first.prev_hash !== expectedPrev) {
      return broken('INSERTION', first.sequence, 0);
    }
    return { prevHash: first.prev_hash };
  }
  // A missing head is legitimate only under a signed policy tombstone.
  const stone = (options.tombstones ?? []).find(
    (t) => t.from_sequence === expected && t.to_sequence === first.sequence - 1,
  );
  if (
    !stone ||
    !options.verifySignature(
      tombstoneSigningPayload(options.chainScope, {
        from_sequence: stone.from_sequence,
        to_sequence: stone.to_sequence,
        last_hash: stone.last_hash,
      }),
      stone.signature,
    ) ||
    stone.last_hash !== first.prev_hash
  ) {
    return broken('TRUNCATION_HEAD', expected, 0);
  }
  return { prevHash: first.prev_hash };
}

function checkpointBreak(
  options: AuditChainVerifyOptions,
  hashAt: Map<number, string>,
  lastSequence: number,
): Broken | null {
  const cp = options.checkpoint;
  if (!cp) return null;
  if (
    cp.chain_scope !== options.chainScope ||
    !options.verifySignature(checkpointSigningPayload(cp), cp.signature)
  ) {
    return broken('CHECKPOINT_INVALID', cp.through_sequence, null);
  }
  // LIVE: the store must reach the independently held checkpoint, else the
  // tail was rolled back. ARTIFACT: a cohort may end before the checkpoint;
  // its own tail is bound by the manifest's last sequence and head hash.
  if (cp.through_sequence > lastSequence && options.mode === 'LIVE') {
    return broken('ROLLBACK', lastSequence + 1, null);
  }
  const seen = hashAt.get(cp.through_sequence);
  if (seen !== undefined && seen !== cp.head_hash) {
    return broken('MUTATION', cp.through_sequence, null);
  }
  return null;
}

export function verifyAuditChain(
  entries: readonly ExportedAuditEntry[],
  options: AuditChainVerifyOptions,
): AuditVerification {
  if (entries.length === 0) {
    if ((options.expectedCount ?? 0) > 0 || options.checkpoint) {
      return broken(
        options.mode === 'LIVE' ? 'ROLLBACK' : 'TRUNCATION_TAIL',
        options.expectedFirstSequence,
        0,
      );
    }
    return { status: 'VERIFIED', fact_count: 0, head_hash: AUDIT_GENESIS_HASH };
  }
  const start = headStart(entries[0], options);
  if ('status' in start) return start;
  let running = start.prevHash;
  let previousSequence = entries[0].sequence - 1;
  const hashAt = new Map<number, string>();
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry.sequence < previousSequence)
      return broken('REORDER', entry.sequence, i);
    if (entry.sequence === previousSequence)
      return broken('INSERTION', entry.sequence, i);
    if (entry.sequence > previousSequence + 1) {
      const missing = previousSequence + 1;
      const later = entries.slice(i + 1).some((e) => e.sequence === missing);
      return broken(later ? 'REORDER' : 'DELETION', missing, i);
    }
    if (entry.prev_hash !== running)
      return broken('INSERTION', entry.sequence, i);
    if (!('withheld' in entry)) {
      if (entry.chain_scope !== options.chainScope) {
        return broken('INSERTION', entry.sequence, i);
      }
      if (computeAuditEventHash(entry.prev_hash, entry) !== entry.event_hash) {
        return broken('MUTATION', entry.sequence, i);
      }
    }
    hashAt.set(entry.sequence, entry.event_hash);
    running = entry.event_hash;
    previousSequence = entry.sequence;
  }
  const lastSequence = previousSequence;
  if (
    options.expectedLastSequence !== undefined &&
    lastSequence < options.expectedLastSequence
  ) {
    return broken('TRUNCATION_TAIL', lastSequence + 1, entries.length);
  }
  if (
    (options.expectedCount !== undefined &&
      options.expectedCount !== entries.length) ||
    (options.expectedLastSequence !== undefined &&
      lastSequence > options.expectedLastSequence) ||
    (options.expectedHeadHash !== undefined &&
      options.expectedHeadHash !== running)
  ) {
    return broken('MANIFEST_MISMATCH', lastSequence, entries.length - 1);
  }
  const cpBreak = checkpointBreak(options, hashAt, lastSequence);
  if (cpBreak) return cpBreak;
  return { status: 'VERIFIED', fact_count: entries.length, head_hash: running };
}
