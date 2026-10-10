import { ForbiddenException } from '@nestjs/common';
import { resolveLibraryBorrowerActor } from './library-reservation-authz.guard';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = '7f1c9a2e-4b6d-4f8a-9c21-2a5e6d7b8c90';
const USER = 'a3b8e1d2-5c4f-4a9b-8d62-1f0e9c7b6a54';
const STUDENT = 'b1c2d3e4-6f70-4a8b-9c1d-2e3f4a5b6c7d';
const STAFF = 'c2d3e4f5-7081-4b9c-8d2e-3f4a5b6c7d8e';
const ORGANIZATION = 'f5a6b7c8-a3b4-4ec3-9051-6c7d8e9f0a12';

/**
 * Successor of the R46-01 fail-closed reservation authz regressions. The
 * caller's authority over a borrower is derived from their ROLE rows in the
 * target's school (never from the existence of a students row) and from their
 * own verified borrower record, so each regression below is expressed against
 * resolveLibraryBorrowerActor, the resolver every reserve and cancel uses.
 */
describe('resolveLibraryBorrowerActor (fail-closed borrower authz)', () => {
  const prisma: any = {
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
  };
  const call = () =>
    resolveLibraryBorrowerActor(
      prisma as PrismaService,
      { tenantId: TENANT, userId: USER },
      ORGANIZATION,
    );

  afterEach(() => jest.resetAllMocks());

  it('DENIES when the caller identity is incomplete (no role lookup is made)', async () => {
    await expect(
      resolveLibraryBorrowerActor(
        prisma as PrismaService,
        { tenantId: TENANT, userId: '' },
        ORGANIZATION,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      resolveLibraryBorrowerActor(
        prisma as PrismaService,
        { tenantId: '', userId: USER },
        ORGANIZATION,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('DENIES when the caller holds no role in the school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('DENIES when every stored role string is unrecognisable', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'not_a_real_role' }]);
    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('scopes and DB-deduplicates the complete role lookup', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'librarian' }]);
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.staff.findFirst.mockResolvedValue(null);
    await call();
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: USER, tenant_id: TENANT },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
  });

  it('INV-TRUTH-004: does not hide a desk grant behind 50 school-role rows', async () => {
    prisma.user_roles.findMany.mockImplementation((args: { take?: number }) =>
      Promise.resolve(
        args.take
          ? Array.from({ length: 50 }, () => ({ role: 'student' }))
          : [{ role: 'student' }, { role: 'librarian' }],
      ),
    );
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });

    await expect(call()).resolves.toEqual({
      delegated: true,
      own: { type: 'student', id: STUDENT },
    });
  });

  it.each([
    ['admin'],
    ['school_admin'], // legacy alias -> admin
    ['librarian'],
  ])(
    'treats a %s caller as a desk role that may act for others',
    async (role) => {
      prisma.user_roles.findMany.mockResolvedValue([{ role }]);
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
      await expect(call()).resolves.toEqual({
        delegated: true,
        own: { type: 'staff', id: STAFF },
      });
    },
  );

  // A teacher may reserve for themself (library.reserve) but holds no desk
  // authority: the route never authorised a teacher to act for another borrower.
  it('does NOT delegate to a teacher, who acts only as themself', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    await expect(call()).resolves.toEqual({
      delegated: false,
      own: { type: 'staff', id: STAFF },
    });
  });

  // A role-tier test (`getRoleLevel(role) < 80`) would have promoted a student
  // who also holds tutorial_assistant (46); the desk set is an explicit
  // allowlist so such a caller stays restricted to their own records.
  it('does NOT delegate to a student who also holds a non-desk staff-tier role', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student' },
      { role: 'tutorial_assistant' },
    ]);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    await expect(call()).resolves.toEqual({
      delegated: false,
      own: { type: 'student', id: STUDENT },
    });
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
  });

  it('pins a STUDENT caller to their own live students row in this school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });

    await expect(call()).resolves.toEqual({
      delegated: false,
      own: { type: 'student', id: STUDENT },
    });
    // students.profile_id / tenant_id / deleted_at - schema.prisma model students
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

  it('falls back to the caller own live staff row in this school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);
    prisma.students.findFirst.mockResolvedValue(null);
    prisma.staff.findFirst.mockResolvedValue({ id: STAFF });

    await call();
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: USER,
        tenant_id: TENANT,
        organization_id: ORGANIZATION,
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  // The resolver reports "no borrower record" as `own: null`; every caller of
  // it (reserve, cancel) then fails closed instead of promoting the account.
  it.each([['student'], ['parent']])(
    'reports no own record for a %s-tier caller whose borrower rows do not resolve',
    async (role) => {
      prisma.user_roles.findMany.mockResolvedValue([{ role }]);
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(call()).resolves.toEqual({ delegated: false, own: null });
    },
  );

  it('does not borrow librarian authority from another school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: 'another-school' },
      { role: 'student', organization_id: ORGANIZATION },
    ]);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });

    await expect(call()).resolves.toEqual({
      delegated: false,
      own: { type: 'student', id: STUDENT },
    });
  });

  it('DENIES a caller whose only role is held in another school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: 'another-school' },
    ]);
    await expect(call()).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });
});
