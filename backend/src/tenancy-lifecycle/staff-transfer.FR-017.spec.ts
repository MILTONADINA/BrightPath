/**
 * Feature 36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001,
 * BP-STAFF-SCHOOL-TRANSFER-AC-001): source-only or destination-only authority
 * cannot transfer; concurrency yields one attributable transition; prior
 * assignment history persists; editing school_id cannot broaden access; an
 * archived school refuses with a typed reason.
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { StaffTransferService } from './staff-transfer.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ROOT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_A = '55555555-5555-4555-8555-555555555555';
const SCHOOL_B = '66666666-6666-4666-8666-666666666666';
const SCHOOL_C = '77777777-7777-4777-8777-777777777777';
const STAFF = '33333333-3333-4333-8333-333333333333';
const STAFF_USER = '44444444-4444-4444-8444-444444444444';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const bothScopes = { tenantWide: false, organizationIds: [SCHOOL_A, SCHOOL_B] };

type State = ReturnType<typeof seed>;
function seed() {
  return {
    events: [] as object[],
    revocations: [] as object[],
    orgs: [
      {
        id: ROOT,
        tenant_id: TENANT,
        type: 'group',
        parent_organization_id: null,
      },
      {
        id: SCHOOL_A,
        tenant_id: TENANT,
        type: 'school',
        parent_organization_id: ROOT,
      },
      {
        id: SCHOOL_B,
        tenant_id: TENANT,
        type: 'school',
        parent_organization_id: ROOT,
      },
      {
        id: SCHOOL_C,
        tenant_id: OTHER_TENANT,
        type: 'school',
        parent_organization_id: 'x',
      },
    ],
    schools: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        archived_at: null as Date | null,
        principal_id: null as string | null,
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL_B,
        archived_at: null as Date | null,
        principal_id: null as string | null,
      },
    ],
    staff: [
      {
        id: STAFF,
        tenant_id: TENANT,
        user_id: STAFF_USER,
        profile_id: STAFF_USER,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
    ],
    roles: [
      {
        id: 'r1',
        user_id: STAFF_USER,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        role: 'teacher',
      },
      {
        id: 'r2',
        user_id: STAFF_USER,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        role: 'hod',
      },
      {
        id: 'r3',
        user_id: STAFF_USER,
        tenant_id: TENANT,
        organization_id: SCHOOL_B,
        role: 'hod',
      },
    ],
    profiles: [
      {
        id: STAFF_USER,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        school_id: SCHOOL_A,
      },
    ],
    transfers: [] as any[],
    assignments: [] as any[],
    audits: [] as any[],
    generations: {} as Record<string, number>,
  };
}

const matches = (row: any, where: any) =>
  Object.entries(where).every(([k, v]) =>
    v && typeof v === 'object' && 'in' in (v as any)
      ? (v as any).in.includes(row[k])
      : row[k] === v,
  );

function tx(s: State, opts: { failAudit?: boolean }) {
  const source = s.staff[0]?.organization_id;
  return {
    access_grant_revocations: {
      create: ({ data }: { data: object }) => s.revocations.push(data),
    },
    access_grant_events: {
      create: ({ data }: { data: object }) => s.events.push(data),
    },
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    // Feature 36 FR-003/FR-004 (499c70952): re-filing a principal's school
    // scope bumps their authority generation in-tx (INSERT .. ON CONFLICT
    // .. RETURNING generation); modelled as a monotonic per-subject counter.
    $queryRaw: jest.fn((q: { sql: string; values: unknown[] }) => {
      if (q.sql.includes('profiles') || q.sql.includes('tenant_owner_records'))
        return Promise.resolve([{ id: ACTOR }]);
      if (q.sql.includes('FROM public.access_grants')) {
        expect(q.values.slice(0, 3)).toEqual([TENANT, source, STAFF_USER]);
        expect(q.sql).not.toContain('effective_from');
        expect(q.sql).toContain("IS DISTINCT FROM 'school_administrator'");
        return Promise.resolve([
          { id: 'live', version: 1 },
          { id: 'scheduled', version: 2 },
        ]);
      }
      if (!q.sql.includes('authority_generations')) return Promise.resolve([]);
      const key = `${q.values[0]}:${q.values[1]}:${q.values[2]}`;
      s.generations[key] = (s.generations[key] ?? 0) + 1;
      return Promise.resolve([{ generation: BigInt(s.generations[key]) }]);
    }),
    organizations: {
      findFirst: jest.fn(({ where }) => {
        const o = s.orgs.find((r) => matches(r, where));
        return Promise.resolve(
          o
            ? {
                id: o.id,
                type: o.type,
                parent_organization_id: o.parent_organization_id,
              }
            : null,
        );
      }),
    },
    schools: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve(s.schools.filter((r) => matches(r, where))),
      ),
      count: jest.fn(({ where }) =>
        Promise.resolve(s.schools.filter((r) => matches(r, where)).length),
      ),
    },
    staff: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(s.staff.find((r) => matches(r, where)) ?? null),
      ),
      updateMany: jest.fn(({ where, data }) => {
        const rows = s.staff.filter((r) => matches(r, where));
        rows.forEach((r) =>
          Object.assign(r, { organization_id: data.organization_id }),
        );
        return Promise.resolve({ count: rows.length });
      }),
    },
    staff_school_transfers: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(
          s.transfers.find(
            (t) =>
              t.tenant_id === where.tenant_id_intent_id.tenant_id &&
              t.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }) => {
        const row = {
          id: `t${s.transfers.length + 1}`,
          created_at: new Date(),
          ...data,
        };
        s.transfers.push(row);
        return Promise.resolve(row);
      }),
    },
    staff_school_assignments: {
      updateMany: jest.fn(({ where, data }) => {
        const rows = s.assignments.filter((r) => matches(r, where));
        rows.forEach((r) => Object.assign(r, data));
        return Promise.resolve({ count: rows.length });
      }),
      create: jest.fn(({ data }) => {
        s.assignments.push({ id: `a${s.assignments.length + 1}`, ...data });
        return Promise.resolve(data);
      }),
    },
    user_roles: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve(s.roles.filter((r) => matches(r, where))),
      ),
      deleteMany: jest.fn(({ where }) => {
        const before = s.roles.length;
        s.roles = s.roles.filter((r) => !matches(r, where));
        return Promise.resolve({ count: before - s.roles.length });
      }),
      updateMany: jest.fn(({ where, data }) => {
        const rows = s.roles.filter((r) => matches(r, where));
        rows.forEach((r) => (r.organization_id = data.organization_id));
        return Promise.resolve({ count: rows.length });
      }),
    },
    profiles: {
      updateMany: jest.fn(({ where, data }) => {
        const rows = s.profiles.filter((r) => matches(r, where));
        rows.forEach((r) => Object.assign(r, data));
        return Promise.resolve({ count: rows.length });
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }) => {
        if (opts.failAudit)
          return Promise.reject(new Error('audit write failed'));
        s.audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
}

function makeDb(opts: { failAudit?: boolean } = {}) {
  const box = { state: seed() };
  // Models the per-staff advisory lock: transactions run one after another.
  let queue: Promise<unknown> = Promise.resolve();
  const prisma: any = {
    // Transaction semantics: the work sees a copy committed only on success.
    $transaction: (fn: any) => {
      const run = queue.then(async () => {
        const staged = structuredClone(box.state);
        const result = await fn(tx(staged, opts));
        box.state = staged;
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
  return { prisma, box };
}

const dto = (over: Record<string, unknown> = {}) => ({
  staff_id: STAFF,
  source_organization_id: SCHOOL_A,
  destination_organization_id: SCHOOL_B,
  reason: 'Staffing rebalance',
  intent_id: 'transfer-1',
  ...over,
});

describe('FR-017 staff transfer between sibling schools', () => {
  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: moves the assignment with one attributable transition and effective-dated history', async () => {
    const db = makeDb();
    const t = await new StaffTransferService(db.prisma).transfer(
      TENANT,
      ACTOR,
      bothScopes,
      dto(),
    );
    const s = db.box.state;
    expect(t).toMatchObject({
      staff_id: STAFF,
      from_organization_id: SCHOOL_A,
      to_organization_id: SCHOOL_B,
      actor_id: ACTOR,
    });
    expect(s.staff[0].organization_id).toBe(SCHOOL_B);
    expect(s.transfers).toHaveLength(1);
    const closed = s.assignments.find((a) => a.organization_id === SCHOOL_A);
    const opened = s.assignments.find((a) => a.organization_id === SCHOOL_B);
    expect(closed).toMatchObject({
      effective_from: null,
      closed_by_transfer_id: t.id,
    });
    expect(closed.effective_to).toEqual(t.effective_at);
    expect(opened).toMatchObject({
      effective_to: null,
      opened_by_transfer_id: t.id,
    });
    // Feature 36 FR-003: the re-filed principal's authority generation is
    // bumped (and audited) in the same transaction before the transfer fact.
    expect(s.audits.map((a) => a.action)).toEqual([
      'AUTHORITY_GENERATION_BUMP',
      'STAFF_SCHOOL_TRANSFER',
    ]);
    expect(s.audits[0]).toMatchObject({ resource_id: STAFF_USER });
    expect(s.audits[1]).toMatchObject({
      action: 'STAFF_SCHOOL_TRANSFER',
      resource_id: STAFF,
    });
  });

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: prior history is closed, never overwritten, on a second transfer', async () => {
    const db = makeDb();
    const svc = new StaffTransferService(db.prisma);
    await svc.transfer(TENANT, ACTOR, bothScopes, dto());
    await svc.transfer(
      TENANT,
      ACTOR,
      bothScopes,
      dto({
        intent_id: 'transfer-2',
        source_organization_id: SCHOOL_B,
        destination_organization_id: SCHOOL_A,
      }),
    );
    const rows = db.box.state.assignments;
    expect(rows).toHaveLength(3);
    expect(rows.filter((a) => a.effective_to === null)).toHaveLength(1);
    expect(rows.filter((a) => a.effective_to === null)[0].organization_id).toBe(
      SCHOOL_A,
    );
  });

  it.each([
    ['source-only', [SCHOOL_A]],
    ['destination-only', [SCHOOL_B]],
  ])(
    'BP-STAFF-SCHOOL-TRANSFER-001 FR-017: %s authority is refused and nothing changes',
    async (_label, ids) => {
      const db = makeDb();
      await expect(
        new StaffTransferService(db.prisma).transfer(
          TENANT,
          ACTOR,
          { tenantWide: false, organizationIds: ids },
          dto(),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(db.box.state.staff[0].organization_id).toBe(SCHOOL_A);
      expect(db.box.state.transfers).toHaveLength(0);
    },
  );

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: two racing transfers yield exactly one transition', async () => {
    const db = makeDb();
    const svc = new StaffTransferService(db.prisma);
    const results = await Promise.allSettled([
      svc.transfer(TENANT, ACTOR, bothScopes, dto()),
      svc.transfer(
        TENANT,
        ACTOR,
        bothScopes,
        dto({ intent_id: 'transfer-race' }),
      ),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const loser = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(loser.reason).toMatchObject({
      code: ErrorCode.STAFF_TRANSFER_CONFLICT,
    });
    expect(db.box.state.transfers).toHaveLength(1);
  });

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: replaying the same intent returns the same transition; different content is refused', async () => {
    const db = makeDb();
    const svc = new StaffTransferService(db.prisma);
    const first = await svc.transfer(TENANT, ACTOR, bothScopes, dto());
    const again = await svc.transfer(TENANT, ACTOR, bothScopes, dto());
    expect(again.id).toBe(first.id);
    await expect(
      svc.transfer(TENANT, ACTOR, bothScopes, dto({ reason: 'Other reason' })),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_INTENT_CONFLICT,
    });
    expect(db.box.state.transfers).toHaveLength(1);
  });

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: source roles are removed, never added: access does not broaden', async () => {
    const db = makeDb();
    await new StaffTransferService(db.prisma).transfer(
      TENANT,
      ACTOR,
      bothScopes,
      dto(),
    );
    const roles = db.box.state.roles;
    expect(roles.filter((r) => r.organization_id === SCHOOL_A)).toHaveLength(0);
    expect(
      roles
        .filter((r) => r.organization_id === SCHOOL_B)
        .map((r) => r.role)
        .sort(),
    ).toEqual(['hod']);
    expect(roles.some((r) => r.organization_id === null)).toBe(false);
    expect(db.box.state.profiles[0]).toMatchObject({
      organization_id: SCHOOL_B,
      school_id: SCHOOL_B,
    });
  });

  it.each([
    ['source', 0],
    ['destination', 1],
  ])(
    'BP-STAFF-SCHOOL-TRANSFER-001 FR-017: an archived %s school refuses with a typed reason and keeps history',
    async (side, index) => {
      const db = makeDb();
      db.box.state.schools[index].archived_at = new Date();
      await expect(
        new StaffTransferService(db.prisma).transfer(
          TENANT,
          ACTOR,
          bothScopes,
          dto(),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.STAFF_TRANSFER_SCHOOL_ARCHIVED,
        details: { side },
      });
      expect(db.box.state.staff[0].organization_id).toBe(SCHOOL_A);
    },
  );

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: a school in another tenant is not found, even for a tenant-wide actor', async () => {
    const db = makeDb();
    await expect(
      new StaffTransferService(db.prisma).transfer(
        TENANT,
        ACTOR,
        { tenantWide: true, organizationIds: [] },
        dto({ destination_organization_id: SCHOOL_C }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
  });

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: a non-sibling destination (the group root) is refused', async () => {
    const db = makeDb();
    await expect(
      new StaffTransferService(db.prisma).transfer(
        TENANT,
        ACTOR,
        { tenantWide: true, organizationIds: [] },
        dto({ destination_organization_id: ROOT }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.STAFF_TRANSFER_NOT_SIBLING });
  });

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: the source principal is refused (principal transfer is a separate workflow)', async () => {
    const db = makeDb();
    db.box.state.schools[0].principal_id = STAFF_USER;
    await expect(
      new StaffTransferService(db.prisma).transfer(
        TENANT,
        ACTOR,
        bothScopes,
        dto(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.STAFF_TRANSFER_PRINCIPAL_ASSIGNED,
    });
  });

  it('BP-STAFF-SCHOOL-TRANSFER-001 FR-017: an interrupted transfer exposes no partial state', async () => {
    const db = makeDb({ failAudit: true });
    await expect(
      new StaffTransferService(db.prisma).transfer(
        TENANT,
        ACTOR,
        bothScopes,
        dto(),
      ),
    ).rejects.toThrow('audit write failed');
    const s = db.box.state;
    expect(s.staff[0].organization_id).toBe(SCHOOL_A);
    expect(s.assignments).toHaveLength(0);
    expect(s.roles.filter((r) => r.organization_id === SCHOOL_A)).toHaveLength(
      2,
    );
  });
});
it('J038 revokes current and scheduled grants once without issuing a destination grant', async () => {
  const db = makeDb();
  const service = new StaffTransferService(db.prisma);
  for (let i = 0; i < 2; i++)
    await service.transfer(TENANT, ACTOR, bothScopes, dto());
  const facts = ['live', 'scheduled'].map((grant_id) => ({
    grant_id,
    organization_id: SCHOOL_A,
    tenant_id: TENANT,
    reason: 'transferred',
  }));
  expect(db.box.state.revocations).toMatchObject(facts);
  expect(db.box.state.events).toMatchObject(
    facts.map((row) => ({ ...row, kind: 'REVOKED', actor_id: ACTOR })),
  );
});
