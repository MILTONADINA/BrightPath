import { ForbiddenException } from '@nestjs/common';
import { resolveReservationCaller } from './library-reservation-authz.guard';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';
const USER = 'a3b8e1d2-5c4f-4a9b-8d62-1f0e9c7b6a54';
const STUDENT = 'b1c2d3e4-6f70-4a8b-9c1d-2e3f4a5b6c7d';
const ORGANIZATION = 'f5a6b7c8-a3b4-4ec3-9051-6c7d8e9f0a12';

describe('resolveReservationCaller (fail-closed reservation authz)', () => {
  const prisma: any = {
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
  };
  const call = () =>
    resolveReservationCaller(
      prisma as PrismaService,
      USER,
      TENANT,
      ORGANIZATION,
    );

  afterEach(() => jest.clearAllMocks());

  it('DENIES when the userId is empty (identity unresolvable)', async () => {
    await expect(
      resolveReservationCaller(
        prisma as PrismaService,
        '',
        TENANT,
        ORGANIZATION,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('DENIES when the tenantId is empty (identity unresolvable)', async () => {
    await expect(
      resolveReservationCaller(prisma as PrismaService, USER, '', ORGANIZATION),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('DENIES when the caller holds no role in the tenant', async () => {
    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('DENIES when every stored role string is unrecognisable', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'not_a_real_role' }]);
    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('scopes and DB-deduplicates the complete role lookup', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'librarian' }]);
    await call();
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: USER, tenant_id: TENANT },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
  });

  it('INV-TRUTH-004: does not hide a staff grant behind 50 school-role rows', async () => {
    prisma.user_roles.findMany.mockImplementation((args) =>
      Promise.resolve(
        args.take
          ? Array.from({ length: 50 }, () => ({ role: 'student' }))
          : [{ role: 'student' }, { role: 'librarian' }],
      ),
    );
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });

    await expect(call()).resolves.toEqual({
      isEndUserOnly: false,
      ownStudentId: null,
    });
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['admin'],
    ['school_admin'], // legacy alias -> admin
    ['librarian'],
    ['teacher'],
  ])(
    'treats a %s caller as privileged staff (no student pin)',
    async (role) => {
      prisma.user_roles.findMany.mockResolvedValue([{ role }]);
      await expect(call()).resolves.toEqual({
        isEndUserOnly: false,
        ownStudentId: null,
      });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    },
  );

  // teacher IS one of the route's @Roles staff entries
  // (library-circulation.controller.ts:107), so this promotion is intended.
  it('treats a mixed student+teacher caller as staff', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student' },
      { role: 'teacher' },
    ]);
    await expect(call()).resolves.toEqual({
      isEndUserOnly: false,
      ownStudentId: null,
    });
  });

  // ...but a NON-route staff-tier role must NOT promote. A role-tier test
  // (`getRoleLevel(role) < 80`) would have: tutorial_assistant sits at 46, so a
  // caller admitted by their `student` role would have been silently upgraded
  // from "restricted to their own reservations" to "may cancel anyone's" —
  // wider than the fail-open bug this guard exists to close. RolesGuard matches
  // exactly (roles.guard.ts:179), so this route never authorized that role as
  // staff.
  it('does NOT promote a student who also holds a non-route staff-tier role', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student' },
      { role: 'tutorial_assistant' },
    ]);
    prisma.students.findFirst.mockResolvedValue({ id: 'stud-1' });
    await expect(call()).resolves.toEqual({
      isEndUserOnly: true,
      ownStudentId: 'stud-1',
    });
    // It must still have gone looking for the caller's OWN student row.
    expect(prisma.students.findFirst).toHaveBeenCalled();
  });

  it('promotes on librarian, the route role the module actually cares about', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'librarian' }]);
    await expect(call()).resolves.toEqual({
      isEndUserOnly: false,
      ownStudentId: null,
    });
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('pins a STUDENT caller to their own live students row', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });

    await expect(call()).resolves.toEqual({
      isEndUserOnly: true,
      ownStudentId: STUDENT,
    });
    // students.profile_id / tenant_id / deleted_at — schema.prisma model students
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        profile_id: USER,
        tenant_id: TENANT,
        organization_id: ORGANIZATION,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it.each([['student'], ['parent']])(
    'DENIES a %s-tier caller whose students row does not resolve',
    async (role) => {
      prisma.user_roles.findMany.mockResolvedValue([{ role }]);
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('does not borrow librarian authority from another school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: 'another-school' },
      { role: 'student', organization_id: ORGANIZATION },
    ]);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });

    await expect(call()).resolves.toEqual({
      isEndUserOnly: true,
      ownStudentId: STUDENT,
    });
  });
});
