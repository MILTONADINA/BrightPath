import { ForbiddenException } from '@nestjs/common';
import { assertCanMarkClass } from './attendance-class-ownership.helper';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('assertCanMarkClass', () => {
  function mockPrisma(over: Record<string, unknown> = {}) {
    return staffedAt(
      {
        // FR-002: the caller holds the capture grant in the class's school.
        ...captureGrantStore([{ organizationId: 'organization-1' }]),
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        classes: {
          findFirst: jest.fn().mockResolvedValue({
            class_teacher_id: null,
            organization_id: 'organization-1',
          }),
        },
        user_roles: {
          findMany: jest.fn().mockResolvedValue([
            { role: 'admin', organization_id: null },
            { role: 'teacher', organization_id: null },
            { role: 'hod', organization_id: null },
          ]),
        },
        class_sections: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'sec-1', class_teacher_id: null }]),
        },
        class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        ...over,
      },
      'organization-1',
    ) as never;
  }

  it('FR-002: an admin/principal row no longer bypasses the teaching assignment on a write', async () => {
    // The capture grant is a teacher grant (the only catalogue holder), so a
    // privileged role row is narrowed to the classes the caller teaches.
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = mockPrisma({ class_subjects: { findFirst } });
    await expect(
      assertCanMarkClass(prisma, 'u', 'c-1', 't-1', ['admin']),
    ).rejects.toThrow(
      'You can only mark attendance for a class you are assigned to',
    );
    expect(findFirst).toHaveBeenCalled();
  });

  it('the canonical homeroom teacher may mark when auth and staff UUIDs differ', async () => {
    const prisma = mockPrisma({
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-homeroom-tag' }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: 'staff-homeroom-tag',
          organization_id: 'organization-1',
        }),
      },
    });
    await assertCanMarkClass(
      prisma,
      'auth-user-different-tag',
      'class-tag',
      'tenant-tag',
      ['teacher'],
    );
    expect((prisma as any).staff.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tag',
        organization_id: 'organization-1',
        deleted_at: null,
        OR: [
          { user_id: 'auth-user-different-tag' },
          { profile_id: 'auth-user-different-tag' },
        ],
      },
      select: { id: true },
    });
    expect((prisma as any).class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('preserves a legacy section assignment stored as the resolved staff UUID', async () => {
    const prisma = mockPrisma({
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-legacy-tag' }),
      },
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'section-tag', class_teacher_id: 'staff-legacy-tag' },
          ]),
      },
    });
    await assertCanMarkClass(
      prisma,
      'auth-user-other-tag',
      'class-tag',
      'tenant-tag',
      ['teacher'],
    );
    expect((prisma as any).class_sections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          class_id: 'class-tag',
          tenant_id: 'tenant-tag',
          class_teacher_id: 'staff-legacy-tag',
        },
        take: 1,
      }),
    );
  });

  it('INV-TRUTH-004 finds a legacy teacher assignment beyond the old section cap', async () => {
    const prisma = mockPrisma({
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-late' }),
      },
      class_sections: {
        findMany: jest.fn().mockImplementation(({ where }: any) =>
          Promise.resolve(
            where.class_teacher_id
              ? [{ id: 'section-after-old-cap' }]
              : Array.from({ length: 200 }, (_, index) => ({
                  id: `section-${index}`,
                  class_teacher_id: 'other-staff',
                })),
          ),
        ),
      },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      assertCanMarkClass(prisma, 'auth-user-late', 'class-tag', 'tenant-tag', [
        'teacher',
      ]),
    ).resolves.toBeUndefined();
  });

  it('a subject teacher of a section may mark', async () => {
    const prisma = mockPrisma({
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sec-1', class_teacher_id: 'other' }]),
      },
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      },
    });
    await expect(
      assertCanMarkClass(prisma, 'subj-teacher', 'c-1', 't-1', ['teacher']),
    ).resolves.toBeUndefined();
  });

  it('INV-TRUTH-004 finds a subject assignment beyond the old section cap', async () => {
    const prisma = mockPrisma({
      class_sections: {
        findMany: jest.fn().mockResolvedValue(
          Array.from({ length: 200 }, (_, index) => ({
            id: `section-${index}`,
            class_teacher_id: null,
          })),
        ),
      },
      class_subjects: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(
              where.class_sections ? { id: 'subject-after-old-cap' } : null,
            ),
          ),
      },
    });

    await expect(
      assertCanMarkClass(
        prisma,
        'subject-teacher-late',
        'class-tag',
        'tenant-tag',
        ['teacher'],
      ),
    ).resolves.toBeUndefined();
    expect((prisma as any).class_subjects.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tag',
        teacher_id: 'subject-teacher-late',
        class_sections: { class_id: 'class-tag', tenant_id: 'tenant-tag' },
        AND: [
          {
            class_sections: {
              OR: [
                { classes: { organization_id: { in: ['organization-1'] } } },
                { programs: { organization_id: { in: ['organization-1'] } } },
              ],
            },
          },
        ],
        OR: [
          { effective_to: null },
          { effective_to: { gte: expect.any(Date) } },
        ],
      },
      select: { id: true },
    });
  });

  // R76: `hod` no longer bypasses — attendance is class-based, so a plain HOD
  // with no teaching relationship to the class is denied like any teacher.
  it('R76: a plain HOD who does NOT teach the class is FORBIDDEN', async () => {
    const prisma = mockPrisma({
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'sec-1', class_teacher_id: 'other' }]),
      },
      class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertCanMarkClass(prisma, 'sci-hod', 'c-1', 't-1', ['hod']),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('R76: a plain HOD who DOES homeroom the class may still mark', async () => {
    const prisma = mockPrisma({
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-hod-tag' }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: 'staff-hod-tag',
          organization_id: 'organization-1',
        }),
      },
    });
    await expect(
      assertCanMarkClass(prisma, 'auth-hod-tag', 'c-1', 't-1', ['hod']),
    ).resolves.toBeUndefined();
  });
});
