/**
 * FR-019 unit rows for the exit grant helper, over an in-memory grant store.
 * The behaviour against the real tables, constraints and capability guard is
 * proved in staff-exit-grants.repo-contract.test.ts.
 */
import { randomUUID } from 'node:crypto';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import {
  assertSchoolKeepsAdministrator,
  endDueGrants,
  endExitGrants,
  survivingTenantGrant,
  type ExitGrantRemoval,
} from './staff-exit-grants.helper';

type Row = Record<string, unknown>;

const NOW = new Date('2026-12-23T10:00:00.000Z');
const PAST = new Date('2026-01-01T00:00:00.000Z');
const FUTURE = new Date('2027-01-01T00:00:00.000Z');
const PAYSLIP = 'payroll.payslip.read-own';

function holds(value: unknown, condition: unknown): boolean {
  if (condition === null || typeof condition !== 'object') {
    return value === condition;
  }
  const filter = condition as { in?: unknown[]; gt?: unknown; lte?: unknown };
  if (filter.in) return filter.in.includes(value);
  if (filter.gt !== undefined) {
    return value !== null && (value as Date) > (filter.gt as Date);
  }
  if (filter.lte !== undefined) {
    return value !== null && (value as Date) <= (filter.lte as Date);
  }
  throw new Error('unsupported filter');
}

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'AND') {
      return (condition as Row[]).every((part) => matches(row, part));
    }
    if (key === 'OR') {
      return (condition as Row[]).some((part) => matches(row, part));
    }
    return holds(row[key] ?? null, condition);
  });
}

function grant(over: Row = {}): Row {
  return {
    id: randomUUID(),
    tenant_id: 't1',
    organization_id: 'school-a',
    principal_id: 'leaver',
    scope_kind: 'SCHOOL',
    role: null,
    operations: ['files.read'],
    purposes: [],
    forbidden_purposes: [],
    status: 'ACTIVE',
    version: 1,
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function store(grants: Row[], revoked: string[] = []) {
  const facts: Row[] = revoked.map((id) => ({
    tenant_id: 't1',
    grant_id: id,
  }));
  const events: Row[] = [];
  const found = (where: Row) =>
    grants
      .filter((row) => matches(row, where))
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const tx = {
    access_grants: {
      findMany: jest.fn(async ({ where, take }) =>
        found(where)
          .slice(0, take)
          .map((row) => ({ ...row })),
      ),
      findFirst: jest.fn(async ({ where }) => {
        const [row] = found(where);
        return row ? { ...row } : null;
      }),
      updateMany: jest.fn(async ({ where, data }) => {
        const rows = found(where);
        rows.forEach((row) => Object.assign(row, data));
        return { count: rows.length };
      }),
      create: jest.fn(async ({ data }) => {
        const row = { id: randomUUID(), ...data };
        grants.push(row);
        return row;
      }),
    },
    access_grant_revocations: {
      findMany: jest.fn(async ({ where }) =>
        facts.filter((row) => matches(row, where)),
      ),
      createMany: jest.fn(async ({ data }) => {
        facts.push(...data);
        return { count: data.length };
      }),
    },
    access_grant_events: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => events.push(data)),
      createMany: jest.fn(async ({ data }) => events.push(...data)),
    },
    platform_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: {
      // INV-AUTHZ-355: a grantor through the platform grant has no tenant.
      findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'actor', status: 'active', archived_at: null },
        ]),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  return { tx, client: asTx(tx), grants, facts, events };
}

const removal = (over: Partial<ExitGrantRemoval> = {}): ExitGrantRemoval => ({
  tenantId: 't1',
  principalId: 'leaver',
  actorId: 'actor',
  schools: ['school-a'],
  includeTenantScope: false,
  flowRef: 'exit-1',
  now: NOW,
  ...over,
});

const statusOf = (grants: Row[], row: Row) =>
  grants.find((g) => g.id === row.id)?.status;

describe('FR-019 endExitGrants', () => {
  it('ends nothing when no grant is open there, and still holds the person writers', async () => {
    const s = store([grant({ organization_id: 'school-b' })]);

    await expect(endExitGrants(s.client, removal())).resolves.toBe(0);
    // The person's duty lock and write fence; no school has anything to end.
    expect(s.tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(s.facts).toEqual([]);
  });

  it('ends role grants by fact and operation grants by status, keeping the preserved ones', async () => {
    const role = grant({ role: 'teacher', operations: ['BP-GRADE-DRAFT-001'] });
    const live = grant();
    const scheduled = grant({ effective_from: FUTURE });
    const preserved = grant({ operations: [PAYSLIP] });
    const mixed = grant({ operations: [PAYSLIP, 'files.read'] });
    const scheduledMixed = grant({
      operations: [PAYSLIP, 'files.read'],
      effective_from: FUTURE,
    });
    const elsewhere = grant({ organization_id: 'school-b' });
    const tenantWide = grant({ scope_kind: 'TENANT', organization_id: null });
    const otherTenant = grant({ tenant_id: 't2' });
    const s = store([
      role,
      live,
      scheduled,
      preserved,
      mixed,
      scheduledMixed,
      elsewhere,
      tenantWide,
      otherTenant,
    ]);

    await expect(endExitGrants(s.client, removal())).resolves.toBe(5);

    expect(s.facts.map((f) => f.grant_id)).toEqual([role.id]);
    expect(s.events).toContainEqual(
      expect.objectContaining({ grant_id: role.id, kind: 'REVOKED' }),
    );
    expect(statusOf(s.grants, live)).toBe('REVOKED');
    expect(statusOf(s.grants, scheduled)).toBe('REVOKED');
    // Both mixed grants narrow to one set: one grant keeps it, from now.
    expect(statusOf(s.grants, scheduledMixed)).not.toBe('ACTIVE');
    expect(statusOf(s.grants, mixed)).not.toBe('ACTIVE');
    expect(
      s.grants.filter((g) => g.parent_grant_id && g.status === 'ACTIVE'),
    ).toEqual([
      expect.objectContaining({
        operations: [PAYSLIP],
        effective_from: NOW,
        effective_to: null,
      }),
    ]);
    for (const untouched of [preserved, elsewhere, tenantWide, otherTenant]) {
      expect(statusOf(s.grants, untouched)).toBe('ACTIVE');
    }
  });

  it('ends TENANT-scope grants too for a tenant-wide actor leaving every school', async () => {
    const tenantWide = grant({ scope_kind: 'TENANT', organization_id: null });
    const elsewhere = grant({ organization_id: 'school-b' });
    const tenantMixed = grant({
      scope_kind: 'TENANT',
      organization_id: null,
      operations: [PAYSLIP, 'files.read'],
    });
    const s = store([tenantWide, elsewhere, tenantMixed]);

    await expect(
      endExitGrants(
        s.client,
        removal({ schools: 'ALL', includeTenantScope: true }),
      ),
    ).resolves.toBe(3);
    expect(statusOf(s.grants, tenantWide)).toBe('REVOKED');
    expect(statusOf(s.grants, elsewhere)).toBe('REVOKED');
    expect(statusOf(s.grants, tenantMixed)).toBe('SUPERSEDED');
  });

  it('reads past one page and skips a grant already revoked by fact', async () => {
    const grants = Array.from({ length: 101 }, () =>
      grant({ role: 'teacher' }),
    );
    const s = store(grants, [String(grants[0].id)]);

    await expect(endExitGrants(s.client, removal())).resolves.toBe(100);
    expect(s.facts).toHaveLength(101);
  });

  it('refuses to remove the only current administrator of a school', async () => {
    const s = store([grant({ role: 'school_administrator' })]);

    await expect(endExitGrants(s.client, removal())).rejects.toMatchObject({
      code: 'ACCESS.GRANT.LAST_ADMINISTRATOR',
    });
    expect(s.facts).toEqual([]);
  });

  it('removes an administrator who has a successor, for a grantor of the role', async () => {
    const mine = grant({ role: 'school_administrator' });
    const successor = grant({
      role: 'school_administrator',
      principal_id: 'successor',
    });
    const operator = grant({
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      principal_id: 'actor',
    });
    const s = store([mine, successor, operator]);

    await expect(endExitGrants(s.client, removal())).resolves.toBe(1);
    expect(s.facts.map((f) => f.grant_id)).toEqual([mine.id]);
  });

  it('refuses to end an administrator grant for an actor who may not revoke it', async () => {
    const s = store([
      grant({ role: 'school_administrator' }),
      grant({ role: 'school_administrator', principal_id: 'successor' }),
    ]);

    await expect(endExitGrants(s.client, removal())).rejects.toMatchObject({
      code: 'ACCESS.GRANT.CEILING_EXCEEDED',
    });
    expect(s.facts).toEqual([]);
  });

  it('fails rather than revoke a role grant that names no school', async () => {
    const s = store([
      grant({ role: 'teacher', scope_kind: 'TENANT', organization_id: null }),
    ]);

    await expect(
      endExitGrants(s.client, removal({ includeTenantScope: true })),
    ).rejects.toThrow('without a school');
  });

  it('fails when an open grant can no longer be read', async () => {
    // The TENANT-scope pass reads each grant again; the school fence pages them.
    const s = store([grant({ scope_kind: 'TENANT', organization_id: null })]);
    s.tx.access_grants.findFirst.mockResolvedValue(null);

    await expect(
      endExitGrants(s.client, removal({ includeTenantScope: true })),
    ).rejects.toThrow('disappeared');
  });
});

describe('FR-019 the reads around the exit', () => {
  it('allows the removal when the school has no administrator to lose', async () => {
    const s = store([]);

    await expect(
      assertSchoolKeepsAdministrator(s.client, {
        tenantId: 't1',
        organizationId: 'school-a',
        principalId: 'leaver',
        now: NOW,
      }),
    ).resolves.toBeUndefined();
  });

  it('answers a surviving tenant grant, or null', async () => {
    const input = { tenantId: 't1', principalId: 'leaver', now: NOW };

    await expect(
      survivingTenantGrant(
        store([grant({ organization_id: 'school-b' })]).client,
        input,
      ),
    ).resolves.toEqual({ tenant_id: 't1', organization_id: 'school-b' });
    await expect(
      survivingTenantGrant(
        store([grant({ effective_from: FUTURE })]).client,
        input,
      ),
    ).resolves.toBeNull();
  });

  it('ends a due transition school and reads the survivor only on demand', async () => {
    const s = store([grant()]);

    const exit = await endDueGrants(
      s.client,
      {
        id: 'exit-1',
        tenant_id: 't1',
        organization_id: 'school-a',
        actor_id: 'actor',
      },
      'leaver',
      { tenantWide: false },
      NOW,
    );

    expect(exit.ended).toBe(1);
    expect(s.tx.$queryRaw).not.toHaveBeenCalled();
    await expect(exit.survives()).resolves.toBe(false);
    s.tx.$queryRaw.mockResolvedValue([
      { tenant_id: 't2', organization_id: 'school-c' },
    ]);
    await expect(exit.survives()).resolves.toBe(true);
  });
});
