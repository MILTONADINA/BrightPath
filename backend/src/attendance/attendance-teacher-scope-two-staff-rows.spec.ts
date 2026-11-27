import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { renderRefusal } from '../common/testing/inv-tenancy-013-refusal.spec-helper';
import {
  ATTENDANCE_TEACHER_NOT_FOUND,
  assertAttendanceTeacherScope,
  resolveAttendanceTeacherSchools,
  TEACHER_STAFF_MATCH_LIMIT,
} from './attendance-teacher-scope.helper';

/**
 * INV-TENANCY-021 — the cross-teacher target resolves to EVERY staff row that
 * matches the target id on user_id OR profile_id. user_id is unique, but
 * profile_id is not (backend/prisma/schema.prisma, model staff: `user_id ...
 * @unique`, `profile_id String? @db.Uuid`, no unique on profile_id), so one
 * teacher id can match two staff rows at different schools. The school check
 * must cover every such row (fail closed), not whichever row findFirst returns.
 *
 * INV-TENANCY-013: every refusal of a resolved target (a row outside the
 * caller's leadership schools, too many rows, no row) is the same 404, so the
 * dashboard never tells an existing colleague from a missing id.
 */
const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const CALLER = 'principal-a';
const TARGET = 'teacher-x';

type Row = {
  id: string;
  tenant_id: string;
  user_id: string;
  profile_id: string | null;
  organization_id: string;
  deleted_at: null;
};

/** Honours the OR/tenant/deleted_at predicate the helper sends, in row order. */
function fakeStaff(rows: Row[]) {
  const matches = (where: {
    tenant_id: string;
    deleted_at: null;
    OR: Partial<Pick<Row, 'user_id' | 'profile_id'>>[];
  }) =>
    rows.filter(
      (row) =>
        row.tenant_id === where.tenant_id &&
        row.deleted_at === where.deleted_at &&
        where.OR.some((cond) =>
          Object.entries(cond).every(
            ([key, value]) => row[key as keyof Row] === value,
          ),
        ),
    );
  return {
    findFirst: jest.fn(async ({ where }) => matches(where)[0] ?? null),
    findMany: jest.fn(async ({ where }) => matches(where)),
  };
}

function makePrisma(rows: Row[]) {
  return {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'principal', organization_id: SCHOOL_A }]),
    },
    staff: fakeStaff(rows),
  };
}

// Row at school A matched by profile_id; row at school B matched by user_id.
const rowA: Row = {
  id: 'staff-a',
  tenant_id: TENANT,
  user_id: 'user-other',
  profile_id: TARGET,
  organization_id: SCHOOL_A,
  deleted_at: null,
};
const rowB: Row = {
  id: 'staff-b',
  tenant_id: TENANT,
  user_id: TARGET,
  profile_id: null,
  organization_id: SCHOOL_B,
  deleted_at: null,
};

describe('attendance teacher scope — two staff rows for one target (INV-TENANCY-021)', () => {
  it('refuses when the first matching row is in scope but another matching row is not (A then B)', async () => {
    const prisma = makePrisma([rowA, rowB]);

    await expect(
      resolveAttendanceTeacherSchools(prisma as never, TENANT, CALLER, TARGET),
    ).rejects.toThrow(NotFoundException);
  });

  it('refuses when the first matching row is out of scope (B then A)', async () => {
    const prisma = makePrisma([rowB, rowA]);

    await expect(
      resolveAttendanceTeacherSchools(prisma as never, TENANT, CALLER, TARGET),
    ).rejects.toThrow(NotFoundException);
  });

  it('refuses (fail closed) when more staff rows match than can be checked', async () => {
    const many: Row[] = Array.from(
      { length: TEACHER_STAFF_MATCH_LIMIT + 1 },
      (_, i) => ({
        ...rowA,
        id: `staff-a-${i}`,
      }),
    );
    const prisma = makePrisma(many);
    await expect(
      resolveAttendanceTeacherSchools(prisma as never, TENANT, CALLER, TARGET),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: TEACHER_STAFF_MATCH_LIMIT + 1 }),
    );
  });

  it('still allows the read when every matching row is in the caller school', async () => {
    const prisma = makePrisma([rowA]);

    await expect(
      resolveAttendanceTeacherSchools(prisma as never, TENANT, CALLER, TARGET),
    ).resolves.toEqual([SCHOOL_A]);
  });

  it('refuses a sibling-school, another tenant and a missing teacher id with byte-identical 404s', async () => {
    const otherTenant: Row = {
      ...rowB,
      tenant_id: 'tenant-x',
      organization_id: 'school-x',
    };
    const refusals = await Promise.all(
      [[rowB], [otherTenant], []].map((rows) =>
        renderRefusal(
          resolveAttendanceTeacherSchools(
            makePrisma(rows) as never,
            TENANT,
            CALLER,
            TARGET,
          ),
        ),
      ),
    );

    expect(refusals[0].status).toBe(404);
    expect(refusals[0].raw).toContain(ATTENDANCE_TEACHER_NOT_FOUND);
    expect(refusals[1]).toEqual(refusals[0]);
    expect(refusals[2]).toEqual(refusals[0]);
  });

  it('keeps a teacher with no cross-teacher role on 403 (authorization, not scope)', () => {
    expect(() =>
      assertAttendanceTeacherScope(['teacher'], 'teacher-a', TARGET),
    ).toThrow(ForbiddenException);
  });
});
