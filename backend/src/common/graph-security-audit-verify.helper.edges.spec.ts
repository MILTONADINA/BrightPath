import {
  AUDIT_GENESIS_HASH,
  changesDigest,
  checkpointSigningPayload,
  computeAuditEventHash,
  tombstoneSigningPayload,
  type AuditCheckpointRef,
  type ChainedAuditFact,
  type ExportedAuditEntry,
} from './graph-security-audit-chain-core.helper';
import {
  verifyAuditChain,
  type AuditChainVerifyOptions,
} from './graph-security-audit-verify.helper';

const SCOPE = 'tenant-1';

function build(
  n: number,
  firstSequence = 1,
  prev = AUDIT_GENESIS_HASH,
): ChainedAuditFact[] {
  const out: ChainedAuditFact[] = [];
  let running = prev;
  for (let i = 0; i < n; i += 1) {
    const sequence = firstSequence + i;
    const base = {
      id: `f${sequence}`,
      chain_scope: SCOPE,
      sequence,
      tenant_id: SCOPE,
      school_id: 's1',
      user_id: 'u1',
      action: 'UPDATE',
      resource_type: 'student',
      resource_id: `r${sequence}`,
      status: 'SUCCESS',
      fact_class: 'AUTHORITATIVE' as const,
      catalogue_operation_id: null,
      intent_id: null,
      outcome_version: null,
      correction_of: null,
      ip_pseudonym: '203.0.113.0/24',
      ua_class: 'DESKTOP_BROWSER',
      changes_digest: changesDigest(`f${sequence}`, { n: sequence }),
      created_at: `2026-06-01T10:00:0${i}.000Z`,
    };
    const event_hash = computeAuditEventHash(running, base);
    out.push({ ...base, prev_hash: running, event_hash });
    running = event_hash;
  }
  return out;
}
const opts = (
  o: Partial<AuditChainVerifyOptions> = {},
): AuditChainVerifyOptions => ({
  chainScope: SCOPE,
  mode: 'ARTIFACT',
  expectedFirstSequence: 1,
  verifySignature: () => true,
  ...o,
});
const verdict = (
  entries: readonly ExportedAuditEntry[],
  o?: Partial<AuditChainVerifyOptions>,
) => {
  const v = verifyAuditChain(entries, opts(o));
  return v.status === 'VERIFIED'
    ? 'VERIFIED'
    : `${v.break_class}@${v.sequence}/${v.index}`;
};

describe('verifyAuditChain', () => {
  const chain = build(5);

  it('verifies an intact whole chain and reports its head', () => {
    expect(verifyAuditChain(chain, opts())).toEqual({
      status: 'VERIFIED',
      fact_count: 5,
      head_hash: chain[4].event_hash,
    });
  });
  it('an empty chain verifies only when nothing was expected', () => {
    expect(verifyAuditChain([], opts())).toEqual({
      status: 'VERIFIED',
      fact_count: 0,
      head_hash: AUDIT_GENESIS_HASH,
    });
    expect(verdict([], { expectedCount: 3 })).toBe('TRUNCATION_TAIL@1/0');
    expect(verdict([], { expectedCount: 3, mode: 'LIVE' })).toBe(
      'ROLLBACK@1/0',
    );
    expect(
      verdict([], {
        checkpoint: {
          id: 'c',
          chain_scope: SCOPE,
          through_sequence: 3,
          head_hash: 'h',
          created_at: 'x',
          signature: 's',
        },
      }),
    ).toBe('TRUNCATION_TAIL@1/0');
  });

  describe('per-fact tampering', () => {
    it('a mutated field breaks the hash at that fact', () => {
      const t = chain.map((c) => ({ ...c }));
      t[2].status = 'FAILURE';
      expect(verdict(t)).toBe('MUTATION@3/2');
    });
    it('a withheld entry keeps the chain linked without exposing the payload', () => {
      const t: ExportedAuditEntry[] = chain.map((c) => ({ ...c }));
      t[2] = {
        withheld: true,
        sequence: 3,
        prev_hash: chain[2].prev_hash,
        event_hash: chain[2].event_hash,
      };
      expect(verdict(t)).toBe('VERIFIED');
    });
    it('a fact from another chain scope is an insertion', () => {
      const foreign = build(5).map((c, i) =>
        i === 2 ? { ...c, chain_scope: 'tenant-2' } : c,
      );
      expect(verdict(foreign)).toBe('INSERTION@3/2');
    });
    it('a broken prev link is an insertion', () => {
      const t = chain.map((c) => ({ ...c }));
      t[3].prev_hash = AUDIT_GENESIS_HASH;
      expect(verdict(t)).toBe('INSERTION@4/3');
    });
  });

  describe('sequence defects', () => {
    it('a duplicate sequence is an insertion', () => {
      expect(verdict([chain[0], chain[1], chain[1], chain[2]])).toBe(
        'INSERTION@2/2',
      );
    });
    it('going backwards is a reorder', () => {
      expect(verdict([chain[0], chain[2], chain[1]])).toBe('REORDER@2/1');
      expect(verdict([chain[0], chain[1], chain[2], chain[1]])).toBe(
        'REORDER@2/3',
      );
    });
    it('a gap is a deletion unless the missing fact appears later (then a reorder)', () => {
      expect(verdict([chain[0], chain[2], chain[3]])).toBe('DELETION@2/1');
      expect(verdict([chain[0], chain[2], chain[1]])).toBe('REORDER@2/1');
      expect(verdict([chain[0], chain[2], chain[3], chain[1]])).toBe(
        'REORDER@2/1',
      );
    });
  });

  describe('head of the range', () => {
    it('a first fact below the expected start is an insertion', () => {
      expect(verdict(chain, { expectedFirstSequence: 2 })).toBe(
        'INSERTION@1/0',
      );
    });
    it('the first fact must link to the expected prev hash (genesis for sequence 1)', () => {
      const t = chain.map((c) => ({ ...c }));
      t[0].prev_hash = 'f'.repeat(64);
      expect(verdict(t)).toBe('INSERTION@1/0');
      expect(
        verdict(chain.slice(1), {
          expectedFirstSequence: 2,
          expectedFirstPrevHash: chain[0].event_hash,
        }),
      ).toBe('VERIFIED');
      expect(
        verdict(chain.slice(1), {
          expectedFirstSequence: 2,
          expectedFirstPrevHash: 'a'.repeat(64),
        }),
      ).toBe('INSERTION@2/0');
    });
    it('a mid-chain range without an expected prev hash is trusted as given', () => {
      expect(verdict(chain.slice(2), { expectedFirstSequence: 3 })).toBe(
        'VERIFIED',
      );
    });
    describe('a missing head needs a signed tombstone that re-links', () => {
      const tail = chain.slice(2);
      const stone = (o: object = {}) => ({
        from_sequence: 1,
        to_sequence: 2,
        last_hash: chain[1].event_hash,
        signature: 'sig',
        ...o,
      });
      it('accepts a matching, validly signed tombstone', () => {
        const signed: string[] = [];
        const ok = verdict(tail, {
          expectedFirstSequence: 1,
          tombstones: [stone()],
          verifySignature: (payload, sig) => (
            signed.push(payload),
            sig === 'sig'
          ),
        });
        expect(ok).toBe('VERIFIED');
        expect(signed[0]).toBe(
          tombstoneSigningPayload(SCOPE, {
            from_sequence: 1,
            to_sequence: 2,
            last_hash: chain[1].event_hash,
          }),
        );
      });
      it('refuses no tombstone, a bad signature, a mismatched range or a non-linking hash', () => {
        expect(verdict(tail, { expectedFirstSequence: 1 })).toBe(
          'TRUNCATION_HEAD@1/0',
        );
        expect(
          verdict(tail, {
            expectedFirstSequence: 1,
            tombstones: [stone()],
            verifySignature: () => false,
          }),
        ).toBe('TRUNCATION_HEAD@1/0');
        expect(
          verdict(tail, {
            expectedFirstSequence: 1,
            tombstones: [stone({ to_sequence: 1 })],
          }),
        ).toBe('TRUNCATION_HEAD@1/0');
        expect(
          verdict(tail, {
            expectedFirstSequence: 1,
            tombstones: [stone({ last_hash: 'b'.repeat(64) })],
          }),
        ).toBe('TRUNCATION_HEAD@1/0');
      });
    });
  });

  describe('manifest claims', () => {
    it('a short artifact is a tail truncation; a longer one is a mismatch', () => {
      expect(verdict(chain.slice(0, 3), { expectedLastSequence: 5 })).toBe(
        'TRUNCATION_TAIL@4/3',
      );
      expect(verdict(chain, { expectedLastSequence: 4 })).toBe(
        'MANIFEST_MISMATCH@5/4',
      );
    });
    it('count and head hash must match the manifest', () => {
      expect(verdict(chain, { expectedCount: 4 })).toBe(
        'MANIFEST_MISMATCH@5/4',
      );
      expect(verdict(chain, { expectedHeadHash: 'c'.repeat(64) })).toBe(
        'MANIFEST_MISMATCH@5/4',
      );
      expect(
        verdict(chain, {
          expectedCount: 5,
          expectedLastSequence: 5,
          expectedHeadHash: chain[4].event_hash,
        }),
      ).toBe('VERIFIED');
    });
  });

  describe('checkpoint', () => {
    const cpFor = (
      through: number,
      head: string,
      o: Partial<AuditCheckpointRef> = {},
    ): AuditCheckpointRef => ({
      id: 'cp1',
      chain_scope: SCOPE,
      through_sequence: through,
      head_hash: head,
      created_at: '2026-06-02T00:00:00Z',
      signature: 'sig',
      ...o,
    });
    it('accepts a signed checkpoint that matches the chain, and signs over the right payload', () => {
      const payloads: string[] = [];
      const cp = cpFor(3, chain[2].event_hash);
      expect(
        verdict(chain, {
          checkpoint: cp,
          verifySignature: (p) => (payloads.push(p), true),
        }),
      ).toBe('VERIFIED');
      expect(payloads).toEqual([checkpointSigningPayload(cp)]);
    });
    it('refuses a checkpoint for another scope or with a bad signature', () => {
      expect(
        verdict(chain, {
          checkpoint: cpFor(3, chain[2].event_hash, {
            chain_scope: 'tenant-2',
          }),
        }),
      ).toBe('CHECKPOINT_INVALID@3/null');
      expect(
        verdict(chain, {
          checkpoint: cpFor(3, chain[2].event_hash),
          verifySignature: () => false,
        }),
      ).toBe('CHECKPOINT_INVALID@3/null');
    });
    it('a checkpoint head that differs from the chain is a mutation', () => {
      expect(verdict(chain, { checkpoint: cpFor(3, 'd'.repeat(64)) })).toBe(
        'MUTATION@3/null',
      );
    });
    it('a checkpoint beyond the store tail is a rollback live, but fine for a bounded artifact', () => {
      const cp = cpFor(9, 'e'.repeat(64));
      expect(verdict(chain, { checkpoint: cp, mode: 'LIVE' })).toBe(
        'ROLLBACK@6/null',
      );
      expect(verdict(chain, { checkpoint: cp, mode: 'ARTIFACT' })).toBe(
        'VERIFIED',
      );
    });
  });
});
