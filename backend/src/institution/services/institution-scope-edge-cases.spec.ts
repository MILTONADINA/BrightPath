import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertClubRecordInScope,
  assertClubStudentOrganization,
  assertPatronInClubScope,
  assertPatronInTenant,
  resolveClubCreateOrganization,
  resolveJssActorContext,
} from './jss-clubs-fk-guard';
import {
  listJssClubsPage,
  listSubjectPathwaysPage,
} from './jss-directory-pages.helper';
import { findExistingReadingAssessment } from './primary-reading-dedup.helper';

const TENANT = '00000000-0000-4000-8000-000000000010';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const OTHER_SCHOOL = '00000000-0000-4000-8000-00000000000b';
const SCHOOL_SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

describe('JSS club tenant and school edge contracts', () => {
  it('treats a cleared patron as valid and rejects an unknown patron', async () => {
    const findFirst = jest.fn();
    const prisma = { staff: { findFirst } } as unknown as PrismaService;
    await expect(
      assertPatronInTenant(prisma, TENANT, null),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();

    findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'staff-1' });
    await expect(
      assertPatronInTenant(prisma, TENANT, 'missing'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertPatronInTenant(prisma, TENANT, 'staff-1'),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenLastCalledWith({
      where: { id: 'staff-1', tenant_id: TENANT, deleted_at: null },
      select: { id: true },
    });
  });

  it('resolves actor scope from a profile and fails when tenant identity is absent', async () => {
    const profiles = { findUnique: jest.fn().mockResolvedValue(null) };
    const prisma = { profiles } as unknown as PrismaService;
    await expect(
      resolveJssActorContext(prisma, 'user-1', SCHOOL_SCOPE, ['teacher']),
    ).rejects.toThrow('Tenant not found');

    profiles.findUnique.mockResolvedValue({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    await expect(
      resolveJssActorContext(prisma, 'user-1', SCHOOL_SCOPE, ['teacher']),
    ).resolves.toEqual({
      tenantId: TENANT,
      profileOrganizationId: SCHOOL,
      scope: SCHOOL_SCOPE,
    });
  });

  it('selects one deterministic create school and rejects ambiguous scope', () => {
    expect(
      resolveClubCreateOrganization(
        { tenantWide: true, organizationIds: [] },
        SCHOOL,
      ),
    ).toBe(SCHOOL);
    expect(resolveClubCreateOrganization(SCHOOL_SCOPE, null)).toBe(SCHOOL);
    expect(
      resolveClubCreateOrganization(
        { tenantWide: false, organizationIds: [SCHOOL, OTHER_SCHOOL] },
        OTHER_SCHOOL,
      ),
    ).toBe(OTHER_SCHOOL);
    expect(() =>
      resolveClubCreateOrganization(
        { tenantWide: false, organizationIds: [SCHOOL, OTHER_SCHOOL] },
        null,
      ),
    ).toThrow(ForbiddenException);
  });

  it('hides clubs, patrons, and students outside the authorizing school', async () => {
    expect(() => assertClubRecordInScope(SCHOOL_SCOPE, OTHER_SCHOOL)).toThrow(
      NotFoundException,
    );
    expect(() => assertClubRecordInScope(SCHOOL_SCOPE, null)).not.toThrow();

    const staff = { findFirst: jest.fn() };
    const students = { findFirst: jest.fn() };
    const prisma = { staff, students } as unknown as PrismaService;
    await expect(
      assertPatronInClubScope(prisma, TENANT, null, SCHOOL, SCHOOL_SCOPE),
    ).resolves.toBeUndefined();
    expect(staff.findFirst).not.toHaveBeenCalled();

    staff.findFirst
      .mockResolvedValueOnce({ id: 'staff-b', organization_id: OTHER_SCHOOL })
      .mockResolvedValueOnce({ id: 'staff-a', organization_id: SCHOOL });
    await expect(
      assertPatronInClubScope(prisma, TENANT, 'staff-b', SCHOOL, SCHOOL_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertPatronInClubScope(prisma, TENANT, 'staff-a', SCHOOL, SCHOOL_SCOPE),
    ).resolves.toBeUndefined();

    students.findFirst
      .mockResolvedValueOnce({ id: 'student-b', organization_id: OTHER_SCHOOL })
      .mockResolvedValueOnce({ id: 'student-a', organization_id: SCHOOL });
    await expect(
      assertClubStudentOrganization(
        prisma,
        TENANT,
        'student-b',
        SCHOOL,
        SCHOOL_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertClubStudentOrganization(
        prisma,
        TENANT,
        'student-a',
        SCHOOL,
        SCHOOL_SCOPE,
      ),
    ).resolves.toBeUndefined();
  });
});

describe('JSS directory and reading idempotency edges', () => {
  it('keeps deleted patrons out of a paged club directory and summarizes categories', async () => {
    const studentClubs = {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'club-1',
          name: 'Robotics',
          staff: { id: 'staff-1', deleted_at: new Date() },
        },
      ]),
      count: jest.fn().mockResolvedValue(3),
      groupBy: jest.fn().mockResolvedValue([
        { category: 'STEM', _count: { _all: 2 } },
        { category: null, _count: { _all: 1 } },
      ]),
    };
    const prisma = {
      $transaction: jest.fn((run: (tx: unknown) => Promise<unknown>) =>
        run({ student_clubs: studentClubs }),
      ),
    };

    await expect(
      listJssClubsPage(
        prisma as never,
        TENANT,
        'STEM',
        1,
        2,
        SCHOOL_SCOPE,
        ' robot ',
      ),
    ).resolves.toEqual({
      success: true,
      data: [{ id: 'club-1', name: 'Robotics', staff: null }],
      meta: {
        total: 3,
        page: 1,
        limit: 2,
        hasMore: true,
        summary: { total: 3, byCategory: { STEM: 2, Uncategorized: 1 } },
      },
    });
    expect(studentClubs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: 'STEM',
          OR: expect.any(Array),
        }),
      }),
    );
  });

  it('rejects a subject-pathway count that cannot be represented safely', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ total: BigInt(Number.MAX_SAFE_INTEGER) + 1n }]);
    const prisma = {
      $transaction: jest.fn((run: (tx: unknown) => Promise<unknown>) =>
        run({ $queryRaw: queryRaw }),
      ),
    };

    await expect(
      listSubjectPathwaysPage(prisma as never, TENANT, 1, 25, SCHOOL_SCOPE),
    ).rejects.toThrow('safe response range');
    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it('reads the complete natural key before replaying a reading assessment', async () => {
    const assessmentDate = new Date('2026-08-25T00:00:00.000Z');
    const findFirst = jest.fn().mockResolvedValue({ id: 'reading-1' });
    const prisma = {
      reading_levels: { findFirst },
    } as unknown as PrismaService;
    await expect(
      findExistingReadingAssessment(
        prisma,
        TENANT,
        'student-1',
        assessmentDate,
      ),
    ).resolves.toEqual({ id: 'reading-1' });
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        student_id: 'student-1',
        assessment_date: assessmentDate,
      },
    });
  });
});
