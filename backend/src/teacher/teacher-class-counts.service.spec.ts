import { Test, TestingModule } from '@nestjs/testing';
import { TeacherClassCountsService } from './teacher-class-counts.service';
import { PrismaService } from '../prisma/prisma.service';
import { staffedAt } from './teaching-assignee.spec-helper';

const T = 'tenant-1';
const OWNED = 'class-owned';
const OWNED_EMPTY = 'class-owned-empty';
const UNOWNED = 'class-unowned';

describe('TeacherClassCountsService.getStudentCountForClasses', () => {
  let service: TeacherClassCountsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = staffedAt(
      {
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        user_roles: {
          findMany: jest.fn().mockImplementation(({ where }: any) => [
            {
              role: where.user_id === 'admin-1' ? 'admin' : 'teacher',
              organization_id: null,
            },
          ]),
        },
        class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
        class_sections: {
          findMany: jest
            .fn()
            .mockImplementation(({ where }: any) =>
              where.OR
                ? []
                : (where.id?.in ?? []).map((id: string) => ({ id })),
            ),
        },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        timetable_entries: {
          findMany: jest.fn().mockResolvedValue([
            {
              class_section_id: OWNED,
              subject_id: 'subject-owned',
              class_sections: {
                id: OWNED,
                class_id: null,
                classes: { organization_id: 'school-1' },
              },
              subjects: { id: 'subject-owned' },
            },
            {
              class_section_id: OWNED_EMPTY,
              subject_id: 'subject-empty',
              class_sections: {
                id: OWNED_EMPTY,
                class_id: null,
                classes: { organization_id: 'school-1' },
              },
              subjects: { id: 'subject-empty' },
            },
          ]),
        },
        student_enrollments: {
          groupBy: jest
            .fn()
            .mockResolvedValue([
              { class_section_id: OWNED, _count: { _all: 3 } },
            ]),
        },
      },
      'school-1',
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherClassCountsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TeacherClassCountsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns per-class counts for owned classes and EXCLUDES unowned ids (IDOR)', async () => {
    const result = await service.getStudentCountForClasses(
      [OWNED, OWNED_EMPTY, UNOWNED],
      T,
      { userId: 'user-1', roles: ['teacher'] },
    );
    // Owned classes: real count + zero-fill; unowned id must NOT appear at all
    // (its presence — even as 0 — would leak whether the class exists).
    expect(result).toEqual({ [OWNED]: 3, [OWNED_EMPTY]: 0 });
    expect(result).not.toHaveProperty(UNOWNED);
    // The count query itself only ever sees the owned subset, tenant-scoped.
    const where = prisma.student_enrollments.groupBy.mock.calls[0][0].where;
    expect(where.class_section_id.in).toEqual([OWNED, OWNED_EMPTY]);
    expect(where.tenant_id).toBe(T);
    expect(where.deleted_at).toBeNull();
    expect(where.status.in).toEqual(
      expect.arrayContaining(['enrolled', 'active']),
    );
  });

  it('scopes ownership resolution to the CALLER tenant (cross-tenant ids drop out)', async () => {
    await service.getStudentCountForClasses([OWNED], T, {
      userId: 'user-1',
      roles: ['teacher'],
    });
    expect(prisma.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      user_id: 'user-1',
      tenant_id: T,
      deleted_at: null,
    });
    expect(prisma.timetable_entries.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        teacher_id: 'staff-1',
        tenant_id: T,
        timetables: expect.objectContaining({ is_active: true }),
      }),
    );
  });

  it('returns {} without counting when the teacher owns none of the classes', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([]);
    const result = await service.getStudentCountForClasses([UNOWNED], T, {
      userId: 'user-1',
      roles: ['teacher'],
    });
    expect(result).toEqual({});
    expect(prisma.student_enrollments.groupBy).not.toHaveBeenCalled();
  });

  it('returns {} when the caller has no staff row in the tenant', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    const result = await service.getStudentCountForClasses([OWNED], T, {
      userId: 'user-1',
      roles: ['teacher'],
    });
    expect(result).toEqual({});
    expect(prisma.student_enrollments.groupBy).not.toHaveBeenCalled();
  });

  it('privileged admin bypasses ownership but stays tenant-scoped', async () => {
    prisma.student_enrollments.groupBy.mockResolvedValue([
      { class_section_id: OWNED, _count: { _all: 5 } },
      { class_section_id: UNOWNED, _count: { _all: 2 } },
    ]);
    const result = await service.getStudentCountForClasses(
      [OWNED, UNOWNED],
      T,
      { userId: 'admin-1', roles: ['admin'] },
    );
    expect(result).toEqual({ [OWNED]: 5, [UNOWNED]: 2 });
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    const where = prisma.student_enrollments.groupBy.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(T);
  });
});
