import { computeAuditFactHash } from './audit-fact-canonical.helper';
import {
  AUDIT_CHAIN_GENESIS_HASH,
  type AuditFactRow,
} from './audit-fact.types';
import {
  verifyChainSegment,
  verifyTenantChain,
} from './audit-chain-verifier.helper';

const T = 't1';
function fact(
  seq: number,
  prev: string,
  over: Partial<AuditFactRow> = {},
): AuditFactRow {
  const base: Omit<AuditFactRow, 'hash'> = {
    audit_event_id: `e${seq}`,
    tenant_id: T,
    organization_id: null,
    sequence: BigInt(seq),
    fact_class: 'AUTHORITATIVE',
    catalogue_operation_id: 'op',
    intent_id: null,
    outcome_version: 1,
    principal_type: 'USER',
    principal_id: 'p',
    decision: 'ALLOW',
    reason_category: 'granted',
    purpose: null,
    policy_version: null,
    target_ref: 'student:1',
    corrects_id: null,
    occurred_at: new Date('2026-01-01T00:00:00Z'),
    prev_hash: prev,
    ...over,
  };
  return { ...base, hash: computeAuditFactHash(base) };
}
function chain(
  n: number,
  from = 1,
  prev = AUDIT_CHAIN_GENESIS_HASH,
): AuditFactRow[] {
  const rows: AuditFactRow[] = [];
  for (let i = from; i < from + n; i++) {
    const r = fact(i, prev);
    rows.push(r);
    prev = r.hash;
  }
  return rows;
}
const state = (expectedSequence = 1) => ({
  prevHash: AUDIT_CHAIN_GENESIS_HASH,
  expectedSequence: BigInt(expectedSequence),
  seen: new Map<string, string | null>(),
});

describe('verifyChainSegment divergences', () => {
  it('passes an intact chain', () => {
    expect(verifyChainSegment(T, chain(3), state(), new Map())).toBeNull();
  });

  it('flags a row of another tenant as SCOPE_MISMATCH', () => {
    const rows = [fact(1, AUDIT_CHAIN_GENESIS_HASH, { tenant_id: 'other' })];
    expect(verifyChainSegment(T, rows, state(), new Map())).toEqual({
      kind: 'SCOPE_MISMATCH',
      sequence: '1',
      audit_event_id: 'e1',
    });
  });

  it('flags a gap as MISSING_SEQUENCE, a bad link as PREV_HASH_MISMATCH and a mutation as HASH_MISMATCH', () => {
    const rows = chain(3);
    expect(
      verifyChainSegment(T, [rows[0], rows[2]], state(), new Map()),
    ).toMatchObject({
      kind: 'MISSING_SEQUENCE',
      sequence: '2',
    });
    expect(
      verifyChainSegment(
        T,
        [rows[0], { ...rows[1], prev_hash: 'bad' }],
        state(),
        new Map(),
      ),
    ).toMatchObject({ kind: 'PREV_HASH_MISMATCH', sequence: '2' });
    expect(
      verifyChainSegment(
        T,
        [rows[0], { ...rows[1], reason_category: 'tampered' }],
        state(),
        new Map(),
      ),
    ).toMatchObject({ kind: 'HASH_MISMATCH', sequence: '2' });
  });

  it('requires a correction to point at an earlier fact describing the same target', () => {
    const r1 = fact(1, AUDIT_CHAIN_GENESIS_HASH);
    const ok = fact(2, r1.hash, { corrects_id: 'e1' });
    expect(verifyChainSegment(T, [r1, ok], state(), new Map())).toBeNull();
    const otherTarget = fact(2, r1.hash, {
      corrects_id: 'e1',
      target_ref: 'student:2',
    });
    expect(
      verifyChainSegment(T, [r1, otherTarget], state(), new Map()),
    ).toMatchObject({
      kind: 'BROKEN_CORRECTION_LINK',
    });
    const unknown = fact(2, r1.hash, { corrects_id: 'nope' });
    expect(
      verifyChainSegment(T, [r1, unknown], state(), new Map()),
    ).toMatchObject({
      kind: 'BROKEN_CORRECTION_LINK',
    });
    expect(
      verifyChainSegment(
        T,
        [fact(2, r1.hash, { corrects_id: 'old' })],
        { ...state(2), prevHash: r1.hash },
        new Map([['old', 'student:1']]),
      ),
    ).toBeNull();
  });
});

describe('verifyTenantChain', () => {
  const dbOf = (rows: AuditFactRow[], originals: unknown[] = []) => {
    const findMany = jest
      .fn()
      .mockImplementation(({ where }: { where: Record<string, unknown> }) => {
        if (where.audit_event_id) return Promise.resolve(originals);
        const { gte, lte } = where.sequence as { gte: bigint; lte: bigint };
        return Promise.resolve(
          rows.filter((r) => r.sequence >= gte && r.sequence <= lte),
        );
      });
    const findFirst = jest
      .fn()
      .mockImplementation(({ where }: { where: { sequence: bigint } }) =>
        Promise.resolve(
          rows.find((r) => r.sequence === where.sequence) ?? null,
        ),
      );
    return {
      db: { audit_facts: { findMany, findFirst } } as never,
      findMany,
      findFirst,
    };
  };

  it('verifies a window and reports the head hash', async () => {
    const rows = chain(3);
    const { db } = dbOf(rows);
    expect(await verifyTenantChain(db, T, BigInt(1), BigInt(3))).toMatchObject({
      verified: true,
      facts_checked: 3,
      head_hash: rows[2].hash,
      tenant_id: T,
    });
  });

  it('anchors a mid-chain window on the preceding fact, scoped to the tenant', async () => {
    const rows = chain(4);
    const { db, findFirst } = dbOf(rows);
    const res = await verifyTenantChain(db, T, BigInt(3), BigInt(4));
    expect(res).toMatchObject({
      verified: true,
      facts_checked: 2,
      head_hash: rows[3].hash,
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { tenant_id: T, sequence: BigInt(2) },
      select: { hash: true },
    });
  });

  it('reports ANCHOR_MISSING when the preceding fact is gone', async () => {
    const { db } = dbOf(chain(1));
    expect(await verifyTenantChain(db, T, BigInt(5), BigInt(6))).toMatchObject({
      verified: false,
      facts_checked: 0,
      first_divergence: { kind: 'ANCHOR_MISSING', sequence: '4' },
    });
  });

  it('reports the first divergence found in a batch', async () => {
    const rows = chain(3);
    rows[1] = { ...rows[1], reason_category: 'x' };
    const { db } = dbOf(rows);
    expect(await verifyTenantChain(db, T, BigInt(1), BigInt(3))).toMatchObject({
      verified: false,
      facts_checked: 3,
      head_hash: null,
      first_divergence: { kind: 'HASH_MISMATCH', sequence: '2' },
    });
  });

  it('resolves out-of-window correction originals from earlier facts of the same tenant', async () => {
    const r1 = fact(1, AUDIT_CHAIN_GENESIS_HASH);
    const r2 = fact(2, r1.hash, { corrects_id: 'e1' });
    const { db, findMany } = dbOf(
      [r1, r2],
      [{ audit_event_id: 'e1', target_ref: 'student:1' }],
    );
    const res = await verifyTenantChain(db, T, BigInt(2), BigInt(2));
    expect(res).toMatchObject({ verified: true, facts_checked: 1 });
    const call = findMany.mock.calls.find((c) => c[0].where.audit_event_id)![0];
    expect(call.where).toEqual({
      tenant_id: T,
      audit_event_id: { in: ['e1'] },
      sequence: { lt: BigInt(2) },
    });
  });

  it('detects tail truncation against an external checkpoint', async () => {
    const rows = chain(3);
    const { db } = dbOf(rows.slice(0, 2));
    expect(
      await verifyTenantChain(db, T, BigInt(1), BigInt(3), {
        sequence: BigInt(3),
        hash: rows[2].hash,
      }),
    ).toMatchObject({
      verified: false,
      first_divergence: { kind: 'CHECKPOINT_MISMATCH', sequence: '3' },
    });
    const { db: full } = dbOf(rows);
    expect(
      await verifyTenantChain(full, T, BigInt(1), BigInt(3), {
        sequence: BigInt(3),
        hash: 'forged',
      }),
    ).toMatchObject({
      verified: false,
      first_divergence: { kind: 'CHECKPOINT_MISMATCH' },
    });
    expect(
      await verifyTenantChain(full, T, BigInt(1), BigInt(3), {
        sequence: BigInt(3),
        hash: rows[2].hash,
      }),
    ).toMatchObject({ verified: true });
    expect(
      await verifyTenantChain(full, T, BigInt(1), BigInt(3), {
        sequence: BigInt(9),
        hash: 'beyond',
      }),
    ).toMatchObject({ verified: true });
  });
});
