import type { PrismaService } from '../../prisma/prisma.service';
import {
  canonicalAuditValue,
  computeAuditFactHash,
  type AuditValueCanonicalizer,
} from './audit-fact-canonical.helper';
import {
  AUDIT_CHAIN_GENESIS_HASH,
  AUDIT_INTEGRITY_BATCH,
  type AuditChainCheckpoint,
  type AuditDivergence,
  type AuditDivergenceKind,
  type AuditFactRow,
  type AuditIntegrityResult,
} from './audit-fact.types';

/**
 * Seams a mutation-proof case may replace (FR-004). Each default IS the
 * guarantee; removing one must make an adverse fixture case fail.
 */
export interface AuditVerifierDeps {
  canonicalize: AuditValueCanonicalizer;
  /** History link: a correction's original must exist earlier in the chain. */
  checkCorrectionLinks: boolean;
  /** Prev-hash linkage: catches reorder and insertion. */
  checkPrevHash: boolean;
}

export const DEFAULT_AUDIT_VERIFIER_DEPS: AuditVerifierDeps = {
  canonicalize: canonicalAuditValue,
  checkCorrectionLinks: true,
  checkPrevHash: true,
};

export interface ChainSegmentState {
  /** Hash of the fact immediately before the segment (genesis for sequence 1). */
  prevHash: string;
  /** Sequence the next row must carry. */
  expectedSequence: bigint;
  /** ids seen so far in this verification, with their target_ref. */
  seen: Map<string, string | null>;
}

function divergence(
  kind: AuditDivergenceKind,
  sequence: bigint,
  id: string | null,
): AuditDivergence {
  return { kind, sequence: sequence.toString(), audit_event_id: id };
}

/**
 * Verify one ordered segment of a single tenant's chain. Pure: no I/O.
 * `externalOriginals` resolves correction targets that lie before the window.
 * Detects:
 *   deletion / truncation inside the window -> MISSING_SEQUENCE
 *   reorder / insertion                       -> PREV_HASH_MISMATCH
 *   mutation of any bound field               -> HASH_MISMATCH
 *   deleted or re-pointed original of a fix   -> BROKEN_CORRECTION_LINK
 *   a row of another tenant in the stream     -> SCOPE_MISMATCH
 */
export function verifyChainSegment(
  tenantId: string,
  rows: readonly AuditFactRow[],
  state: ChainSegmentState,
  externalOriginals: ReadonlyMap<string, string | null>,
  deps: AuditVerifierDeps = DEFAULT_AUDIT_VERIFIER_DEPS,
): AuditDivergence | null {
  for (const row of rows) {
    if (row.tenant_id !== tenantId) {
      return divergence('SCOPE_MISMATCH', row.sequence, row.audit_event_id);
    }
    if (row.sequence !== state.expectedSequence) {
      return divergence('MISSING_SEQUENCE', state.expectedSequence, null);
    }
    if (deps.checkPrevHash && row.prev_hash !== state.prevHash) {
      return divergence('PREV_HASH_MISMATCH', row.sequence, row.audit_event_id);
    }
    if (computeAuditFactHash(row, deps.canonicalize) !== row.hash) {
      return divergence('HASH_MISMATCH', row.sequence, row.audit_event_id);
    }
    if (deps.checkCorrectionLinks && row.corrects_id) {
      const original = state.seen.has(row.corrects_id)
        ? state.seen.get(row.corrects_id)
        : externalOriginals.get(row.corrects_id);
      const known =
        state.seen.has(row.corrects_id) ||
        externalOriginals.has(row.corrects_id);
      // The original must exist and describe the same target: the original
      // value, the new value and the reason stay linked.
      if (!known || original !== row.target_ref) {
        return divergence(
          'BROKEN_CORRECTION_LINK',
          row.sequence,
          row.audit_event_id,
        );
      }
    }
    state.seen.set(row.audit_event_id, row.target_ref);
    state.prevHash = row.hash;
    state.expectedSequence = row.sequence + BigInt(1);
  }
  return null;
}

type VerifierDb = Pick<PrismaService, 'audit_facts'>;

/**
 * Verify [from, to] of one tenant chain from storage in bounded batches, then
 * compare the head with an externally retained checkpoint (export manifest or
 * backup receipt) so tail truncation is detected too.
 */
export async function verifyTenantChain(
  db: VerifierDb,
  tenantId: string,
  from: bigint,
  to: bigint,
  checkpoint?: AuditChainCheckpoint,
  deps: AuditVerifierDeps = DEFAULT_AUDIT_VERIFIER_DEPS,
): Promise<AuditIntegrityResult> {
  const base = {
    tenant_id: tenantId,
    from_sequence: from.toString(),
    to_sequence: to.toString(),
  };
  let prevHash = AUDIT_CHAIN_GENESIS_HASH;
  if (from > BigInt(1)) {
    const anchor = await db.audit_facts.findFirst({
      where: { tenant_id: tenantId, sequence: from - BigInt(1) },
      select: { hash: true },
    });
    if (!anchor) {
      return {
        ...base,
        verified: false,
        facts_checked: 0,
        head_hash: null,
        first_divergence: divergence('ANCHOR_MISSING', from - BigInt(1), null),
      };
    }
    prevHash = anchor.hash;
  }
  const state: ChainSegmentState = {
    prevHash,
    expectedSequence: from,
    seen: new Map(),
  };
  let checked = 0;
  let cursor = from;
  while (cursor <= to) {
    const rows = (await db.audit_facts.findMany({
      where: { tenant_id: tenantId, sequence: { gte: cursor, lte: to } },
      orderBy: { sequence: 'asc' },
      take: AUDIT_INTEGRITY_BATCH,
    })) as AuditFactRow[];
    if (rows.length === 0) break;
    const external = await loadExternalOriginals(db, tenantId, rows, state);
    const found = verifyChainSegment(tenantId, rows, state, external, deps);
    checked += rows.length;
    if (found) {
      return {
        ...base,
        verified: false,
        facts_checked: checked,
        head_hash: null,
        first_divergence: found,
      };
    }
    cursor = rows[rows.length - 1].sequence + BigInt(1);
  }
  const tail = checkTail(state, to, checkpoint);
  if (tail) {
    return {
      ...base,
      verified: false,
      facts_checked: checked,
      head_hash: null,
      first_divergence: tail,
    };
  }
  return {
    ...base,
    verified: true,
    facts_checked: checked,
    head_hash: state.prevHash,
  };
}

function checkTail(
  state: ChainSegmentState,
  to: bigint,
  checkpoint?: AuditChainCheckpoint,
): AuditDivergence | null {
  const lastSeen = state.expectedSequence - BigInt(1);
  if (checkpoint && checkpoint.sequence <= to) {
    // The window must reach the checkpoint and end on exactly its hash.
    if (lastSeen < checkpoint.sequence) {
      return divergence('CHECKPOINT_MISMATCH', checkpoint.sequence, null);
    }
    if (
      lastSeen === checkpoint.sequence &&
      state.prevHash !== checkpoint.hash
    ) {
      return divergence('CHECKPOINT_MISMATCH', checkpoint.sequence, null);
    }
  }
  return null;
}

async function loadExternalOriginals(
  db: VerifierDb,
  tenantId: string,
  rows: readonly AuditFactRow[],
  state: ChainSegmentState,
): Promise<Map<string, string | null>> {
  const inBatch = new Set(rows.map((r) => r.audit_event_id));
  const wanted = [
    ...new Set(
      rows
        .map((r) => r.corrects_id)
        .filter(
          (id): id is string => !!id && !state.seen.has(id) && !inBatch.has(id),
        ),
    ),
  ];
  if (wanted.length === 0) return new Map();
  const originals = await db.audit_facts.findMany({
    // Only EARLIER facts of the same tenant can be originals.
    where: {
      tenant_id: tenantId,
      audit_event_id: { in: wanted },
      sequence: { lt: rows[0].sequence },
    },
    select: { audit_event_id: true, target_ref: true },
    take: wanted.length,
  });
  return new Map(originals.map((o) => [o.audit_event_id, o.target_ref]));
}
