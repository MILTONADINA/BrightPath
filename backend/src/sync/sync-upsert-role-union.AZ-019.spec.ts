import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SyncUpsertService } from './sync-upsert.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { matches } from '../common/tenancy/g6-3-fake-prisma.spec-helper';

/**
 * AZ-019 (C07, P6#51): RolesGuard authorizes each (role, school) row on its
 * own (authorizeRoleRows), but the sync push hands SyncUpsertService.upsert
 * the flat UNION `req.userRoles` (sync-record.controller.ts handleSyncPush;
 * sync-operation-commit.helper.ts dispatchOperation). The front gate
 * assertSyncUpsertAuthorized matches that union. Hypothesis: a principal who
 * is a teacher in school A and an admin in school B gets admin authority in
 * school A through the union.
 *
 * Secure outcome asserted: a write to a school-A class is decided only by the
 * role rows that cover school A; the school-B admin row never widens it; a
 * genuine school-A admin still writes. The fake database applies every where
 * predicate it is given (tenant, principal, school, assignment, grant window).
 */
type Row = Record<string, unknown>;

function model(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number } = {}) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    rows,
    findMany: jest.fn((args?: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args).map((r) => ({ ...r }))),
    ),
    findFirst: jest.fn((args?: { where?: Row; include?: Row }) => {
      const hit = pick({ ...args, take: 1 })[0];
      if (!hit) return Promise.resolve(null);
      return Promise.resolve(
        args?.include?.attendance_entries
          ? { ...hit, attendance_entries: [] }
          : { ...hit },
      );
    }),
    findUnique: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    count: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick(args).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { updated_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve({ ...row });
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      rows.push(...data.map((d) => ({ ...d })));
      return Promise.resolve({ count: data.length });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = pick({ where });
      for (const row of hit) Object.assign(row, data);
      return Promise.resolve({ count: hit.length });
    }),
    updateManyAndReturn: jest.fn(
      ({ where, data }: { where: Row; data: Row }) => {
        const hit = pick({ where });
        for (const row of hit) Object.assign(row, data);
        return Promise.resolve(hit.map((r) => ({ ...r })));
      },
    ),
    deleteMany: jest.fn(({ where }: { where: Row }) => {
      const hit = pick({ where });
      for (const row of hit) rows.splice(rows.indexOf(row), 1);
      return Promise.resolve({ count: hit.length });
    }),
  };
}

const T = 'tenant-A';
const A = 'org-A';
const B = 'org-B';
const past = new Date(Date.now() - 30 * 86_400_000);
const DAY = '2026-08-14';
const DAY_2 = '2026-08-17';
const ID = {
  /** School A, homeroom of MIXED's staff record. */
  clsA1: 'c0000000-0000-4000-8000-0000000000a1',
  /** School A, nobody's homeroom: only school-wide authority may mark it. */
  clsA2: 'c0000000-0000-4000-8000-0000000000a2',
  register: 'd0000000-0000-4000-8000-000000000001',
  fresh: 'd0000000-0000-4000-8000-000000000002',
};

/** teacher@A (homeroom of A1) + admin@B; capture (teacher) grant in A. */
const MIXED = 'u-mixed';
/** nurse@A + admin@B; capture grant in A. */
const NURSE_MIXED = 'u-nurse-mixed';
/** teacher@A (section teacher of A1) + principal@B: approver only in school B. */
const APPROVER_ELSEWHERE = 'u-approver-b';
/** principal@A + teacher@A (section teacher of A1): the genuine school-A leader. */
const APPROVER_A = 'u-approver-a';

function grant(principal: string, org: string, role: string): Row {
  return {
    id: `grant-${principal}-${org}`,
    tenant_id: T,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    role,
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    organization_id: org,
  };
}

const roleRow = (user: string, role: string, org: string) => ({
  tenant_id: T,
  user_id: user,
  role,
  organization_id: org,
});

async function world() {
  const school = (id: string) => ({
    id,
    tenant_id: T,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  const cls = (id: string, homeroom: string | null) => ({
    id,
    tenant_id: T,
    organization_id: A,
    class_teacher_id: homeroom,
  });
  const roleRows = [
    roleRow(MIXED, 'teacher', A),
    roleRow(MIXED, 'admin', B),
    roleRow(NURSE_MIXED, 'nurse', A),
    roleRow(NURSE_MIXED, 'admin', B),
    roleRow(APPROVER_ELSEWHERE, 'teacher', A),
    roleRow(APPROVER_ELSEWHERE, 'principal', B),
    roleRow(APPROVER_A, 'principal', A),
    roleRow(APPROVER_A, 'teacher', A),
  ];
  const db = {
    organizations: model([school(A), school(B)]),
    access_grants: model([
      grant(MIXED, A, 'teacher'),
      grant(NURSE_MIXED, A, 'teacher'),
      grant(APPROVER_ELSEWHERE, A, 'teacher'),
      grant(APPROVER_A, A, 'teacher'),
    ]),
    access_grant_revocations: model([]),
    user_roles: model(roleRows),
    staff: model([
      {
        id: 'st-mixed',
        tenant_id: T,
        organization_id: A,
        user_id: MIXED,
        deleted_at: null,
      },
      {
        id: 'st-approver',
        tenant_id: T,
        organization_id: A,
        user_id: APPROVER_ELSEWHERE,
        deleted_at: null,
      },
      {
        id: 'st-approver-a',
        tenant_id: T,
        organization_id: A,
        user_id: APPROVER_A,
        deleted_at: null,
      },
      {
        id: 'st-nurse',
        tenant_id: T,
        organization_id: A,
        user_id: NURSE_MIXED,
        deleted_at: null,
      },
    ]),
    classes: model([cls(ID.clsA1, 'st-mixed'), cls(ID.clsA2, null)]),
    class_sections: model([
      {
        id: 's-1',
        class_id: ID.clsA1,
        tenant_id: T,
        class_teacher_id: 'st-approver',
      },
      {
        id: 's-2',
        class_id: ID.clsA1,
        tenant_id: T,
        class_teacher_id: 'st-approver-a',
      },
      {
        id: 's-3',
        class_id: ID.clsA1,
        tenant_id: T,
        class_teacher_id: 'st-nurse',
      },
    ]),
    class_subjects: model([]),
    attendance_records: model([
      {
        id: ID.register,
        tenant_id: T,
        class_id: ID.clsA1,
        organization_id: A,
        classes: { organization_id: A },
        date: new Date(`${DAY}T00:00:00.000Z`),
        status: 'submitted',
        notes: null,
        updated_at: new Date(Date.now() - 86_400_000),
      },
    ]),
    attendance_entries: model([]),
    profiles: model(
      [MIXED, NURSE_MIXED, APPROVER_ELSEWHERE, APPROVER_A].map((id) => ({
        id,
        tenant_id: T,
      })),
    ),
    tenants: model([{ id: T, timezone: 'UTC' }]),
    tenant_lifecycle_transitions: model([]),
    audit_logs: model([]),
  };
  const prisma = withOperationDefaults(db, roleRows);
  const module = await Test.createTestingModule({
    providers: [
      SyncUpsertService,
      { provide: PrismaService, useValue: prisma },
      { provide: AuditService, useValue: { log: jest.fn() } },
    ],
  }).compile();
  return { db, sync: module.get(SyncUpsertService) };
}

/** What RolesGuard publishes on request.userRoles: the assigned UNION. */
const UNION: Record<string, string[]> = {
  [MIXED]: ['teacher', 'admin'],
  [NURSE_MIXED]: ['nurse', 'admin'],
  [APPROVER_ELSEWHERE]: ['teacher', 'principal'],
  [APPROVER_A]: ['principal', 'teacher'],
};

function push(
  sync: SyncUpsertService,
  user: string,
  body: Row,
): Promise<unknown> {
  return sync.upsert('attendance_records', body, user, T, UNION[user]).then(
    (r) => r,
    (e: unknown) => e,
  );
}

const freshA2 = { id: ID.fresh, class_id: ID.clsA2, date: DAY_2 };
const freshA1 = { id: ID.fresh, class_id: ID.clsA1, date: DAY_2 };

function approve(db: Awaited<ReturnType<typeof world>>['db']): Row {
  const register = db.attendance_records.rows[0];
  if (!(register.updated_at instanceof Date))
    throw new Error('Register fixture lacks its base version');
  return {
    id: ID.register,
    class_id: ID.clsA1,
    date: DAY,
    status: 'approved',
    _base_updated_at: register.updated_at.toISOString(),
  };
}

describe('AZ-019: sync upsert authority is paired per role row, never the union', () => {
  it('AZ-019: teacher@A + admin@B cannot mark an unassigned school-A class as an admin', async () => {
    const { db, sync } = await world();
    const before = db.attendance_records.rows.length;
    const result = await push(sync, MIXED, freshA2);
    expect(result).toBeInstanceOf(ForbiddenException);
    expect(db.attendance_records.rows).toHaveLength(before);
  });

  it('AZ-019: nurse@A + admin@B gets no school-A attendance authority from the admin row in B', async () => {
    const { db, sync } = await world();
    const before = db.attendance_records.rows.length;
    for (const body of [freshA1, freshA2]) {
      const result = await push(sync, NURSE_MIXED, body);
      expect(result).toBeInstanceOf(ForbiddenException);
    }
    expect(db.attendance_records.rows).toHaveLength(before);
  });

  it('AZ-019: teacher@A + principal@B cannot approve a school-A register', async () => {
    const { db, sync } = await world();
    const result = await push(sync, APPROVER_ELSEWHERE, approve(db));
    expect(result).toBeInstanceOf(ForbiddenException);
    expect(db.attendance_records.rows[0].status).toBe('submitted');
  });

  it('AZ-019: the school-A row still authorizes the same principal for their own school-A class', async () => {
    const { db, sync } = await world();
    const result = await push(sync, MIXED, freshA1);
    expect(result).toMatchObject({ success: true, created: true });
    expect(
      db.attendance_records.rows.find((r) => r.id === ID.fresh),
    ).toMatchObject({ organization_id: A, class_id: ID.clsA1 });
  });

  it('AZ-019: a genuine school-A leader still approves the school-A register', async () => {
    const { db, sync } = await world();
    const result = await push(sync, APPROVER_A, approve(db));
    expect(result).toMatchObject({ success: true });
    expect(db.attendance_records.rows[0].status).toBe('approved');
  });
});
