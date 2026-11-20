/**
 * Feature 83 row proofs for FR-016 (BP-RIGHTS-CORRECT-001) and FR-017
 * (BP-RIGHTS-RESTRICT-001). Only the Prisma boundary is faked; the services,
 * helpers and gate under test run for real.
 */
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { DependentProcessingGate } from './dependent-processing-gate.helper';
import type { ConsentQueuedRecheckService } from '../consents/consent-queued-recheck.service';
import type { PrismaService } from '../prisma/prisma.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const CASE = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const actor = {
  tenantId: TENANT,
  userId: '77777777-7777-4777-8777-777777777777',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

describe('BP-RIGHTS-CORRECT-001 FR-016 a correction appends a linked superseding fact and never mutates history', () => {
  const dto = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: INTENT,
      fact_domain: 'payment',
      superseded_fact_ref: 'payment:v1',
      new_fact_ref: 'payment:v2',
      reason: 'wrong amount recorded',
      propagation: [
        { target: 'sms-provider', state: 'FAILED' },
        { target: 'search-cache', state: 'DONE' },
      ],
      ...over,
    }) as never;

  function setup(caseRow: Record<string, unknown> | null) {
    const created: Array<{ data: Record<string, unknown> }> = [];
    const audits: Array<{ data: Record<string, unknown> }> = [];
    const caseFind = jest.fn().mockResolvedValue(caseRow);
    // Strict ledger: any call other than create (update, delete, upsert...) throws.
    const ledger = new Proxy(
      {
        create: jest.fn((args: { data: Record<string, unknown> }) => {
          created.push(args);
          return Promise.resolve({ id: 'cl1', ...args.data });
        }),
      } as Record<string, unknown>,
      {
        get: (t, k: string) => {
          if (k in t) return t[k];
          throw new Error(`history mutation attempted: ${k}`);
        },
      },
    );
    const tx = {
      rights_cases: { findFirst: caseFind },
      correction_links: ledger,
      audit_logs: {
        create: jest.fn((a: { data: Record<string, unknown> }) => {
          audits.push(a);
          return Promise.resolve({});
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return {
      created,
      audits,
      caseFind,
      prisma,
      svc: new RightsCaseFulfilmentService(prisma as unknown as PrismaService),
    };
  }
  const decided = {
    id: CASE,
    status: 'DECIDED',
    case_type: 'CORRECTION',
    decision: 'GRANTED',
    version: 1,
  };

  it('BP-RIGHTS-CORRECT-001 FR-016 links the new fact to the superseded one, keeps partial propagation failure visible and audits, tenant-scoped', async () => {
    const { svc, created, audits, caseFind } = setup(decided);
    const out = (await svc.appendCorrection(
      actor,
      CASE,
      dto(),
    )) as unknown as Record<string, unknown>;
    expect(caseFind.mock.calls[0][0].where).toMatchObject({
      id: CASE,
      tenant_id: TENANT,
    });
    expect(created).toHaveLength(1);
    expect(created[0].data).toMatchObject({
      tenant_id: TENANT,
      case_id: CASE,
      superseded_fact_ref: 'payment:v1',
      new_fact_ref: 'payment:v2',
      actor_id: actor.userId,
      propagation: [
        { target: 'sms-provider', state: 'FAILED' },
        { target: 'search-cache', state: 'DONE' },
      ],
    });
    expect(out.propagation).toEqual(created[0].data.propagation);
    expect(audits[0].data).toMatchObject({
      action: 'privacy.correction_link.appended',
      resource_id: CASE,
      tenant_id: TENANT,
    });
  });

  it('BP-RIGHTS-CORRECT-001 FR-016 a non-linking correction (same fact or empty reason) is refused before any transaction opens', async () => {
    const { svc, prisma, created } = setup(decided);
    await expect(
      svc.appendCorrection(actor, CASE, dto({ new_fact_ref: 'payment:v1' })),
    ).rejects.toMatchObject({ code: expect.stringContaining('CORRECTION') });
    await expect(
      svc.appendCorrection(actor, CASE, dto({ reason: '   ' })),
    ).rejects.toMatchObject({ code: expect.stringContaining('CORRECTION') });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(created).toHaveLength(0);
  });

  it('BP-RIGHTS-CORRECT-001 FR-016 a denied, non-correction or out-of-scope case writes no link and no audit', async () => {
    for (const row of [
      { ...decided, decision: 'DENIED' },
      { ...decided, case_type: 'ERASURE' },
      { ...decided, decision: null },
      null,
    ]) {
      const { svc, created, audits } = setup(row);
      await expect(
        svc.appendCorrection(actor, CASE, dto()),
      ).rejects.toBeDefined();
      expect(created).toHaveLength(0);
      expect(audits).toHaveLength(0);
    }
  });
});

describe('BP-RIGHTS-RESTRICT-001 FR-017 a restriction applies and lifts by purpose and data class; dependent processing stops at the boundary', () => {
  const T0 = new Date('2026-11-01T08:00:00Z');
  const BEFORE = new Date('2026-10-31T08:00:00Z');
  const LIFT = new Date('2026-11-05T08:00:00Z');
  const AFTER = new Date('2026-11-06T08:00:00Z');
  const job = (over: Record<string, unknown> = {}) => ({
    operation: 'newsletter.send',
    purpose: 'newsletter',
    dataClasses: ['photo'],
    ...over,
  });
  const item = (processing: unknown) =>
    ({
      tenantId: TENANT,
      channel: 'email' as const,
      subject: { subjectRef: SUBJECT, organizationId: SCHOOL, processing },
    }) as never;

  type Row = Record<string, any>;
  function store() {
    const rows: Row[] = [];
    const findMany = jest.fn((a: { where: Row }) =>
      Promise.resolve(
        rows.filter(
          (r) =>
            r.tenant_id === a.where.tenant_id &&
            r.subject_ref === a.where.subject_ref &&
            r.effective_from.getTime() <=
              a.where.effective_from.lte.getTime() &&
            (r.lifted_at === null ||
              r.lifted_at.getTime() > a.where.effective_from.lte.getTime()),
        ),
      ),
    );
    const tx = {
      processing_restrictions: {
        create: jest.fn((a: { data: Row }) => {
          const row = { id: 'r-1', version: 1, lifted_at: null, ...a.data };
          rows.push(row);
          return Promise.resolve(row);
        }),
        findFirst: jest.fn((a: { where: Row }) =>
          Promise.resolve(
            rows.find(
              (r) => r.id === a.where.id && r.tenant_id === a.where.tenant_id,
            ) ?? null,
          ),
        ),
        updateMany: jest.fn((a: { where: Row; data: Row }) => {
          const r = rows.find(
            (x) =>
              x.id === a.where.id &&
              x.version === a.where.version &&
              x.lifted_at === null,
          );
          if (!r) return Promise.resolve({ count: 0 });
          r.lifted_at = a.data.lifted_at;
          r.version += 1;
          return Promise.resolve({ count: 1 });
        }),
        findFirstOrThrow: jest.fn((a: { where: Row }) =>
          Promise.resolve(rows.find((r) => r.id === a.where.id)),
        ),
      },
      rights_cases: { findFirst: jest.fn() },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      processing_restrictions: { findMany },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { rows, findMany, tx, prisma: prisma as unknown as PrismaService };
  }

  it('BP-RIGHTS-RESTRICT-001 FR-017 stops the matching purpose and data class at the effective boundary, keeps a named least-privilege exception, and a lift restores it', async () => {
    const { prisma, rows, findMany, tx } = store();
    const svc = new ProcessingRestrictionService(prisma);
    const gate = new DependentProcessingGate(
      prisma,
      {} as ConsentQueuedRecheckService,
      [],
    );
    jest.useFakeTimers({
      now: LIFT,
      doNotFake: [
        'nextTick',
        'setImmediate',
        'setTimeout',
        'setInterval',
        'clearTimeout',
        'clearInterval',
        'clearImmediate',
        'queueMicrotask',
      ],
    });
    try {
      expect((await gate.check(item(job()), AFTER)).run).toBe(true);

      await svc.apply(actor, {
        intent_id: INTENT,
        subject_ref: SUBJECT,
        purpose: 'newsletter',
        data_classes: ['photo', 'photo'],
        effective_from: T0.toISOString(),
        exceptions: [
          { kind: 'LEGAL_HOLD', ref: 'hold:1', operation: 'archive.preserve' },
        ],
      } as never);
      expect(rows[0]).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        purpose: 'newsletter',
        data_classes: ['photo'],
      });

      expect(await gate.check(item(job()), BEFORE)).toMatchObject({
        run: true,
      });
      expect(await gate.check(item(job()), AFTER)).toEqual({
        run: false,
        code: 'PRIVACY.RESTRICTION.ACTIVE',
        exceptions: [],
      });
      expect(
        (await gate.check(item(job({ purpose: 'yearbook' })), AFTER)).run,
      ).toBe(true);
      expect(
        (await gate.check(item(job({ dataClasses: ['grades'] })), AFTER)).run,
      ).toBe(true);
      expect(
        await gate.check(item(job({ operation: 'archive.preserve' })), AFTER),
      ).toMatchObject({
        run: true,
        exceptions: [
          { source: 'RESTRICTION', kind: 'LEGAL_HOLD', ref: 'hold:1' },
        ],
      });
      expect(
        await gate.check(item(job({ operation: 'other.send' })), AFTER),
      ).toMatchObject({ run: false });
      expect(
        findMany.mock.calls.every((c) => c[0].where.tenant_id === TENANT),
      ).toBe(true);

      const lifted = await svc.lift(actor, 'r-1', {
        expected_version: 1,
        reason: 'objection withdrawn',
      } as never);
      expect(lifted).toMatchObject({ version: 2 });
      expect(
        tx.audit_logs.create.mock.calls.map((c) => c[0].data.action),
      ).toEqual(['privacy.restriction.applied', 'privacy.restriction.lifted']);
      expect(await gate.check(item(job()), AFTER)).toMatchObject({ run: true });
      expect(
        await gate.check(item(job()), new Date('2026-11-04T00:00:00Z')),
      ).toMatchObject({ run: false });
    } finally {
      jest.useRealTimers();
    }
  });

  it('BP-RIGHTS-RESTRICT-001 FR-017 one lift never excuses another purpose restriction and an unscoped item stops when it names no purpose', async () => {
    const { prisma, rows } = store();
    const mk = (id: string, purpose: string, lifted: Date | null) =>
      rows.push({
        id,
        tenant_id: TENANT,
        subject_ref: SUBJECT,
        purpose,
        data_classes: ['photo'],
        effective_from: T0,
        lifted_at: lifted,
        exceptions: [],
      });
    mk('a', 'newsletter', LIFT);
    mk('b', 'yearbook', null);
    const gate = new DependentProcessingGate(
      prisma,
      {} as ConsentQueuedRecheckService,
      [],
    );
    expect((await gate.check(item(job()), AFTER)).run).toBe(true);
    expect(
      await gate.check(item(job({ purpose: 'yearbook' })), AFTER),
    ).toMatchObject({ run: false, code: 'PRIVACY.RESTRICTION.ACTIVE' });
    expect(await gate.check(item(null), AFTER)).toMatchObject({
      run: false,
      code: 'PRIVACY.PURPOSE.UNDECLARED',
    });
  });
});
