/**
 * FR-002 (BP-AUDIT-INTEGRITY-001): audit facts are append-only and versioned,
 * correction adds a linked fact, and insertion, deletion, reorder, truncation
 * and mutation are detectable across live storage, export and restore; no
 * credential or raw token is stored; a client cannot create an audit fact.
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { buildAdversePersistenceFixture } from '../../common/fixtures/adverse-persistence/two-tenant-fixture';
import { createDurableProcessStore } from '../../common/fixtures/adverse-persistence/durable-process-store';
import { DomainException, ErrorCode } from '../../common/errors';
import { appendAuditFact } from './audit-fact-writer.helper';
import { verifyTenantChain } from './audit-chain-verifier.helper';
import type { AuditFactInput, AuditFactRow } from './audit-fact.types';
import { AuditController } from '../audit.controller';
import { auditFactsFake } from './testing/audit-facts.spec-helper';

const fx = () => buildAdversePersistenceFixture();

function fact(
  tenantId: string,
  organizationId: string | null,
  n: number,
  extra: Partial<AuditFactInput> = {},
): AuditFactInput {
  return {
    tenantId,
    organizationId,
    factClass: 'MUTATION',
    catalogueOperationId: 'grades.record',
    intentId: `intent-${n}`,
    principalType: 'USER',
    principalId: `user-${n}`,
    decision: 'ALLOWED',
    reasonCategory: 'granted',
    policyVersion: 'p1',
    targetRef: `grade:${n}`,
    ...extra,
  };
}

async function seedChain(count = 5) {
  const f = fx();
  const store = createDurableProcessStore(f);
  const rows: AuditFactRow[] = [];
  for (let i = 1; i <= count; i++) {
    rows.push(
      await store.db.$transaction((tx) =>
        appendAuditFact(
          tx as never,
          fact(f.tenantA.tenantId, f.tenantA.s1.organizationId, i),
        ),
      ),
    );
  }
  return { f, store, rows };
}

const verify = (
  store: ReturnType<typeof createDurableProcessStore>,
  tenantId: string,
  to = BigInt(5),
  checkpoint?: { sequence: bigint; hash: string },
) => verifyTenantChain(store.db as never, tenantId, BigInt(1), to, checkpoint);

describe('FR-002 audit integrity', () => {
  describe('SEC-102 audit-chain retry classification', () => {
    function appendFailingWith(error: unknown) {
      const tx = auditFactsFake();
      tx.audit_facts.create.mockRejectedValue(error);
      return appendAuditFact(tx, fact('tenant-1', 'school-1', 1));
    }

    const knownError = (code: string, meta?: Record<string, unknown>) =>
      new Prisma.PrismaClientKnownRequestError('Synthetic write failure', {
        code,
        clientVersion: Prisma.prismaVersion.client,
        meta,
      });

    it('rethrows the original P2034 so the whole unit can replay', async () => {
      const original = knownError('P2034');
      await expect(appendFailingWith(original)).rejects.toBe(original);
    });

    it.each(['index', 'fields'] as const)(
      'translates an installed adapter-native chain collision (%s) with its original cause',
      async (constraintShape) => {
        const pool = new Pool();
        const query = jest.spyOn(pool, 'query').mockImplementation(() => {
          throw Object.assign(new Error('Synthetic chain collision'), {
            code: '23505',
            severity: 'ERROR',
            table: 'audit_facts',
            constraint:
              constraintShape === 'index'
                ? 'audit_facts_tenant_sequence_key'
                : undefined,
            detail: 'Key (tenant_id, sequence)=(tenant-1, 1) already exists.',
          });
        });
        const client = new PrismaClient({ adapter: new PrismaPg(pool) });
        try {
          const data = await appendAuditFact(
            auditFactsFake(),
            fact('tenant-1', 'school-1', 1),
          );
          // Only pg I/O is doubled: the installed adapter and Prisma construct
          // their real P2002, without a hand-authored meta.target projection.
          const original = await client.audit_facts
            .create({ data })
            .catch((error: unknown) => error);
          expect(query).toHaveBeenCalledTimes(1);
          expect(original).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
          expect(original).toMatchObject({
            code: 'P2002',
            meta: {
              modelName: 'audit_facts',
              driverAdapterError: {
                cause: {
                  kind: 'UniqueConstraintViolation',
                  table: 'audit_facts',
                  constraint:
                    constraintShape === 'index'
                      ? { index: 'audit_facts_tenant_sequence_key' }
                      : { fields: ['tenant_id', 'sequence'] },
                },
              },
            },
          });
          const result = appendFailingWith(original);
          await expect(result).rejects.toBeInstanceOf(
            Prisma.PrismaClientKnownRequestError,
          );
          await expect(result).rejects.toMatchObject({
            code: 'P2034',
            clientVersion: Prisma.prismaVersion.client,
            cause: original,
            meta: { modelName: 'audit_facts', cause: original },
          });
          if (original instanceof Prisma.PrismaClientKnownRequestError) {
            await expect(result).rejects.toMatchObject({
              meta: { driverAdapterError: original.meta?.driverAdapterError },
            });
          }
        } finally {
          await client.$disconnect();
          await pool.end();
          query.mockRestore();
        }
      },
    );

    it.each([
      {
        table: 'other_table',
        constraint: { fields: ['tenant_id', 'sequence'] },
      },
      {
        table: 'other_table',
        constraint: { index: 'audit_facts_tenant_sequence_key' },
      },
      { table: undefined, constraint: { fields: ['tenant_id', 'sequence'] } },
      { constraint: { index: 'audit_facts_tenant_event_key' } },
      { constraint: { fields: ['audit_event_id'] } },
      { constraint: { fields: ['tenant_id', 'sequence', 'audit_event_id'] } },
      { constraint: { fields: ['tenant_id', 'tenant_id'] } },
      { constraint: null },
      { constraint: 'audit_facts_tenant_sequence_key' },
      { constraint: { fields: 'audit_facts_tenant_sequence_key' } },
      {
        constraint: {
          index: 'other_tenant_sequence_key',
          fields: ['tenant_id', 'sequence'],
        },
      },
      { kind: 'ForeignKeyConstraintViolation' },
    ])(
      'keeps unrelated or incomplete adapter-native metadata fail-closed: %p',
      async (override) => {
        await expect(
          appendFailingWith(
            knownError('P2002', {
              modelName: 'audit_facts',
              driverAdapterError: {
                cause: {
                  kind: 'UniqueConstraintViolation',
                  table: 'audit_facts',
                  constraint: { fields: ['tenant_id', 'sequence'] },
                  ...override,
                },
              },
            }),
          ),
        ).rejects.toMatchObject({ code: ErrorCode.AUDIT_WRITE_FAILED });
      },
    );

    it.each([
      { modelName: 'other_table' },
      { target: ['audit_event_id'] },
      { driverAdapterError: null },
      { driverAdapterError: { cause: null } },
    ])(
      'rejects conflicting or malformed adapter metadata: %p',
      async (override) => {
        await expect(
          appendFailingWith(
            knownError('P2002', {
              modelName: 'audit_facts',
              driverAdapterError: {
                cause: {
                  kind: 'UniqueConstraintViolation',
                  table: 'audit_facts',
                  constraint: { index: 'audit_facts_tenant_sequence_key' },
                },
              },
              ...override,
            }),
          ),
        ).rejects.toMatchObject({ code: ErrorCode.AUDIT_WRITE_FAILED });
      },
    );

    it.each([
      { target: ['tenant_id', 'sequence'] },
      { target: ['sequence', 'tenant_id'] },
      { target: 'audit_facts_tenant_sequence_key' },
    ])(
      'maps only the chain key %p to a real P2034 with original cause and metadata',
      async ({ target }) => {
        const original = knownError('P2002', {
          target,
          modelName: 'audit_facts',
        });
        const result = appendFailingWith(original);
        await expect(result).rejects.toBeInstanceOf(
          Prisma.PrismaClientKnownRequestError,
        );
        await expect(result).rejects.toMatchObject({
          code: 'P2034',
          clientVersion: Prisma.prismaVersion.client,
          cause: original,
          meta: { target, modelName: 'audit_facts', cause: original },
        });
      },
    );

    it.each([
      { target: ['audit_event_id'] },
      { target: ['tenant_id', 'audit_event_id'] },
      { target: 'audit_facts_tenant_event_key' },
      { target: ['tenant_id', 'sequence', 'audit_event_id'] },
      { target: ['tenant_id', 'sequence'], modelName: 'other_table' },
      { target: 'other_tenant_sequence_key' },
      {},
    ])(
      'keeps unrelated or unknown P2002 targets fail-closed: %p',
      async (meta) => {
        await expect(
          appendFailingWith(knownError('P2002', meta)),
        ).rejects.toMatchObject({ code: ErrorCode.AUDIT_WRITE_FAILED });
      },
    );

    it.each([
      knownError('P2028'),
      new Error('Synthetic database failure'),
      { code: 'P2034' },
    ])('keeps other failures as AUDIT.WRITE.FAILED: %p', async (error) => {
      await expect(appendFailingWith(error)).rejects.toMatchObject({
        code: ErrorCode.AUDIT_WRITE_FAILED,
      });
    });
  });

  it('an untouched chain verifies and reports its head hash', async () => {
    const { f, store, rows } = await seedChain();
    const result = await verify(store, f.tenantA.tenantId);
    expect(result.verified).toBe(true);
    expect(result.head_hash).toBe(rows[4].hash);
    expect(rows.map((r) => r.sequence)).toEqual([1, 2, 3, 4, 5].map(BigInt));
  });

  it('detects mutation of any bound field', async () => {
    const { f, store } = await seedChain();
    store.tables.audit_facts.rows[2].reason_category = 'forged';
    const result = await verify(store, f.tenantA.tenantId);
    expect(result.verified).toBe(false);
    expect(result.first_divergence).toMatchObject({
      kind: 'HASH_MISMATCH',
      sequence: '3',
    });
  });

  it('detects deletion inside the range', async () => {
    const { f, store } = await seedChain();
    store.tables.audit_facts.rows.splice(1, 1);
    const result = await verify(store, f.tenantA.tenantId);
    expect(result.first_divergence).toMatchObject({
      kind: 'MISSING_SEQUENCE',
      sequence: '2',
    });
  });

  it('detects reorder (content swapped between positions)', async () => {
    const { f, store } = await seedChain();
    const t = store.tables.audit_facts.rows;
    const keepSeq = [t[1].sequence, t[2].sequence];
    [t[1], t[2]] = [
      { ...t[2], sequence: keepSeq[0] },
      { ...t[1], sequence: keepSeq[1] },
    ];
    const result = await verify(store, f.tenantA.tenantId);
    expect(result.verified).toBe(false);
    expect(['PREV_HASH_MISMATCH', 'HASH_MISMATCH']).toContain(
      result.first_divergence?.kind,
    );
  });

  it('detects insertion of a forged fact in the middle', async () => {
    const { f, store, rows } = await seedChain();
    const t = store.tables.audit_facts.rows;
    for (const r of t)
      if ((r.sequence as bigint) >= BigInt(3))
        r.sequence = (r.sequence as bigint) + BigInt(1);
    t.push({ ...rows[1], audit_event_id: 'forged', sequence: BigInt(3) });
    const result = await verify(store, f.tenantA.tenantId, BigInt(6));
    expect(result.verified).toBe(false);
  });

  it('detects tail truncation against an externally retained checkpoint', async () => {
    const { f, store, rows } = await seedChain();
    store.tables.audit_facts.rows.splice(3, 2);
    const checkpoint = { sequence: BigInt(5), hash: rows[4].hash };
    const result = await verify(
      store,
      f.tenantA.tenantId,
      BigInt(5),
      checkpoint,
    );
    expect(result.first_divergence).toMatchObject({
      kind: 'CHECKPOINT_MISMATCH',
    });
  });

  it('an export restored into a fresh store verifies; an altered copy does not', async () => {
    const { f, store, rows } = await seedChain();
    const exported = JSON.stringify(store.tables.audit_facts.rows, (_k, v) =>
      typeof v === 'bigint' ? `bigint:${v}` : v,
    );
    const revive = (text: string) =>
      JSON.parse(text, (k, v) =>
        typeof v === 'string' && v.startsWith('bigint:')
          ? BigInt(v.slice(7))
          : k === 'occurred_at'
            ? new Date(v)
            : v,
      );
    const restored = createDurableProcessStore(f);
    restored.tables.audit_facts.rows = revive(exported);
    const ok = await verify(restored, f.tenantA.tenantId, BigInt(5), {
      sequence: BigInt(5),
      hash: rows[4].hash,
    });
    expect(ok.verified).toBe(true);
    const altered = createDurableProcessStore(f);
    altered.tables.audit_facts.rows = revive(exported);
    altered.tables.audit_facts.rows[0].target_ref = 'grade:other';
    expect((await verify(altered, f.tenantA.tenantId)).verified).toBe(false);
  });

  it('a correction is a new linked fact; deleting the original breaks integrity', async () => {
    const { f, store, rows } = await seedChain(2);
    const correction = await store.db.$transaction((tx) =>
      appendAuditFact(
        tx as never,
        fact(f.tenantA.tenantId, f.tenantA.s1.organizationId, 1, {
          factClass: 'CORRECTION',
          correctsId: rows[0].audit_event_id,
          outcomeVersion: 2,
          reasonCategory: 'grade_corrected',
        }),
      ),
    );
    expect(correction.corrects_id).toBe(rows[0].audit_event_id);
    expect(store.tables.audit_facts.rows).toHaveLength(3);
    expect((await verify(store, f.tenantA.tenantId, BigInt(3))).verified).toBe(
      true,
    );
    store.tables.audit_facts.rows.splice(0, 1);
    const from2 = await verifyTenantChain(
      store.db as never,
      f.tenantA.tenantId,
      BigInt(2),
      BigInt(3),
    );
    expect(from2.verified).toBe(false);
  });

  it('a correction must link an existing fact of the same tenant', async () => {
    const { f, store, rows } = await seedChain(1);
    await expect(
      store.db.$transaction((tx) =>
        appendAuditFact(
          tx as never,
          fact(f.tenantB.tenantId, f.tenantB.s2.organizationId, 9, {
            factClass: 'CORRECTION',
            correctsId: rows[0].audit_event_id,
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_CORRECTION_LINK_INVALID });
  });

  it.each([
    ['JWT', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc'],
    ['bearer header', 'Bearer abc.def'],
    ['secret assignment', 'password=hunter2'],
    ['signed url', 'https://x.test/f?token=abc'],
  ])('refuses a %s in a fact and never stores it', async (_name, secret) => {
    const f = fx();
    const store = createDurableProcessStore(f);
    await expect(
      store.db.$transaction((tx) =>
        appendAuditFact(
          tx as never,
          fact(f.tenantA.tenantId, null, 1, { targetRef: secret }),
        ),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED });
    expect(store.tables.audit_facts.rows).toHaveLength(0);
  });

  it('tenant chains are independent namespaces', async () => {
    const f = fx();
    const store = createDurableProcessStore(f);
    for (let i = 1; i <= 3; i++) {
      await store.db.$transaction((tx) =>
        appendAuditFact(
          tx as never,
          fact(f.tenantA.tenantId, f.tenantA.s1.organizationId, i),
        ),
      );
      await store.db.$transaction((tx) =>
        appendAuditFact(
          tx as never,
          fact(f.tenantB.tenantId, f.tenantB.s3.organizationId, i),
        ),
      );
    }
    expect((await verify(store, f.tenantA.tenantId, BigInt(3))).verified).toBe(
      true,
    );
    expect((await verify(store, f.tenantB.tenantId, BigInt(3))).verified).toBe(
      true,
    );
  });

  it('POST /audit-logs cannot create an audit fact or extend the chain (disabled by default)', async () => {
    const record = jest.fn();
    const controller = new AuditController({ record } as never, {} as never);
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'admin', organization_id: 'o1' }],
      ip: '127.0.0.1',
      headers: {},
    };
    const call = controller.create(
      { action: 'grade.changed', entity_type: 'grade' } as never,
      req as never,
    );
    await expect(call).rejects.toBeInstanceOf(DomainException);
    await expect(call).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(record).not.toHaveBeenCalled();
  });
});
