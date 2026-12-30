import {
  appendChainedAuditFact,
  sealPendingAuditFacts,
} from './audit-chain.helper';
import { sealPendingPlatformAuditFacts } from './audit-platform-chain.helper';
import {
  AUDIT_GENESIS_HASH,
  changesDigest,
  computeAuditEventHash,
} from '../common/graph-security-audit-policy-helper';
import { factInput } from '../common/graph-security-audit-test-chain.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-007: facts are append-only and versioned; a correction is a new linked
 * fact; each fact binds operation, intent, outcome version, sequence,
 * principal, tenant and leaf scope. The sequence is allocated under the
 * per-scope head lock and every statement predicates the tenant.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';

function txMock(lastSequence = 4, pending: unknown[] = []) {
  return {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { last_sequence: BigInt(lastSequence), last_hash: 'a'.repeat(64) },
      ]),
    audit_logs: {
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            ...data,
            id: 'fact-5',
            created_at: new Date('2026-11-10T00:00:00Z'),
          }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue(pending),
    },
    audit_chain_heads: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

describe('FR-007 append-only, versioned, bound audit facts', () => {
  it('appends a correction as a new linked fact at the next sequence', async () => {
    const tx = txMock();
    const out = await appendChainedAuditFact(tx as never, {
      tenant_id: TENANT,
      school_id: '33333333-3333-4333-8333-333333333333',
      user_id: 'u-1',
      action: 'UPDATE',
      resource_type: 'invoice',
      resource_id: null,
      status: 'success',
      fact_class: 'AUTHORITATIVE',
      catalogue_operation_id: 'BP-FINANCE-INVOICE-CORRECT-001',
      intent_id: '66666666-6666-4666-8666-666666666666',
      outcome_version: 2,
      correction_of: 'fact-1',
      changes: { reason: 'typo' },
      ip_address: '203.0.113.9',
      user_agent: 'Mozilla/5.0',
    });
    expect(out.sequence).toBe(5);
    const created = tx.audit_logs.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      correction_of: 'fact-1',
      outcome_version: 2,
      fact_class: 'AUTHORITATIVE',
      ip_pseudonym: '203.0.113.0/24',
    });
    expect(created).not.toHaveProperty('ip_address');
    const chained = tx.audit_logs.updateMany.mock.calls[0][0];
    expect(chained.where).toEqual({
      id: 'fact-5',
      tenant_id: TENANT,
      sequence: null,
    });
    expect(chained.data).toMatchObject({
      sequence: 5,
      prev_hash: 'a'.repeat(64),
      chain_origin: 'APPEND',
    });
    expect(tx.audit_chain_heads.updateMany.mock.calls[0][0].where).toEqual({
      chain_scope: TENANT,
      tenant_id: TENANT,
    });
    expect(tx.audit_logs).not.toHaveProperty('delete');
  });

  it('binds every FR-007 field into the event hash', () => {
    const input = factInput(1);
    const hash = computeAuditEventHash(AUDIT_GENESIS_HASH, input);
    for (const field of [
      'catalogue_operation_id',
      'intent_id',
      'outcome_version',
      'correction_of',
      'school_id',
      'user_id',
      'sequence',
    ] as const) {
      const changed = {
        ...input,
        [field]:
          field === 'sequence' || field === 'outcome_version' ? 99 : 'changed',
      };
      expect(computeAuditEventHash(AUDIT_GENESIS_HASH, changed)).not.toBe(hash);
    }
  });

  it('seals pending facts in order under the tenant predicate and never selects telemetry', async () => {
    const pending = [1, 2].map((n) => ({
      ...factInput(n, TENANT),
      changes: {},
      ip_address: null,
      user_agent: null,
      created_at: new Date(Date.UTC(2026, 10, 1, 0, n)),
    }));
    const tx = txMock(0, pending);
    const prisma = { $transaction: (fn: (t: unknown) => unknown) => fn(tx) };
    expect(
      await sealPendingAuditFacts(prisma as unknown as PrismaService, TENANT),
    ).toBe(2);
    expect(tx.audit_logs.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      sequence: null,
      fact_class: 'AUTHORITATIVE',
    });
    const [first, second] = tx.audit_logs.updateMany.mock.calls.map(
      (c) => c[0].data,
    );
    expect(first.sequence).toBe(1);
    expect(first.prev_hash).toBe('a'.repeat(64));
    expect(second.prev_hash).toBe(first.event_hash);
  });
});

/**
 * FR-007 platform chain: platform-operator facts are sealed on
 * platform_audit_log (no tenant_id). The head row stays on audit_chain_heads
 * addressed by `chain_scope = 'platform' AND tenant_id IS NULL` only.
 */
describe('FR-007 platform chain sealing', () => {
  type Call = { sql: string; values: unknown[] };
  function platformTx(
    pending: Record<string, unknown>[],
    probe = pending.length > 0,
  ) {
    const raw: Call[] = [];
    const record = (strings: TemplateStringsArray, ...values: unknown[]) => {
      raw.push({ sql: strings.join('?'), values });
    };
    const tx = {
      raw,
      $executeRaw: jest.fn((s: TemplateStringsArray, ...v: unknown[]) => {
        record(s, ...v);
        return Promise.resolve(1);
      }),
      $queryRaw: jest.fn((s: TemplateStringsArray, ...v: unknown[]) => {
        record(s, ...v);
        const sql = s.join('?');
        if (sql.includes('LIMIT 1'))
          return Promise.resolve(probe ? [{ id: 'p' }] : []);
        if (sql.includes('FOR UPDATE'))
          return Promise.resolve([
            { last_sequence: BigInt(0), last_hash: AUDIT_GENESIS_HASH },
          ]);
        return Promise.resolve(pending);
      }),
      audit_chain_heads: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { updateMany: jest.fn(), findMany: jest.fn() },
    };
    const prisma = { $transaction: (fn: (t: unknown) => unknown) => fn(tx) };
    return { tx, prisma: prisma as unknown as PrismaService };
  }
  const platformFact = (n: number) => ({
    ...factInput(n),
    tenant_id: null,
    school_id: null,
    chain_scope: null,
    sequence: null,
    prev_hash: null,
    event_hash: null,
    changes: { op: `platform-${n}` },
    ip_address: null,
    user_agent: null,
    ip_pseudonym: null,
    ua_class: null,
    created_at: new Date(Date.UTC(2026, 10, 1, 0, n)),
  });

  it('chains null-tenant facts under chain_scope platform with explicit tenant_id IS NULL predicates', async () => {
    const pending = [platformFact(1), platformFact(2)];
    const { tx, prisma } = platformTx(pending);
    expect(await sealPendingPlatformAuditFacts(prisma)).toBe(2);
    for (const call of tx.raw) {
      if (call.sql.includes('audit_chain_heads'))
        expect(call.sql).toMatch(/tenant_id IS NULL|NULL, 0/);
      else expect(call.sql).toContain('platform_audit_log');
    }
    expect(tx.raw.some((c) => c.sql.includes('public.audit_logs'))).toBe(false);
    const updates = tx.raw.filter((c) =>
      c.sql.includes('UPDATE public.platform_audit_log'),
    );
    expect(updates).toHaveLength(2);
    const [scope1, seq1, prev1, hash1] = updates[0].values;
    const [scope2, seq2, prev2] = updates[1].values;
    expect([scope1, seq1, prev1]).toEqual(['platform', 1, AUDIT_GENESIS_HASH]);
    expect([scope2, seq2, prev2]).toEqual(['platform', 2, hash1]);
    const expected = computeAuditEventHash(AUDIT_GENESIS_HASH, {
      ...factInput(1),
      chain_scope: 'platform',
      tenant_id: null,
      school_id: null,
      ip_pseudonym: null,
      ua_class: null,
      changes_digest: changesDigest(pending[0].id, pending[0].changes),
    });
    expect(hash1).toBe(expected);
    expect(tx.audit_chain_heads.updateMany.mock.calls[0][0].where).toEqual({
      chain_scope: 'platform',
      tenant_id: null,
    });
    // Never through the tenant-typed Prisma model, never a delete.
    expect(tx.audit_logs.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs).not.toHaveProperty('delete');
  });

  it('creates no platform head and seals nothing when no platform fact is pending', async () => {
    const { tx, prisma } = platformTx([], false);
    expect(await sealPendingPlatformAuditFacts(prisma)).toBe(0);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(tx.audit_chain_heads.updateMany).not.toHaveBeenCalled();
  });
});
