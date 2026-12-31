import { TimetableOptionsService } from './timetable-options.service';

describe('TimetableOptionsService', () => {
  const prisma = {
    class_sections: { findMany: jest.fn(), count: jest.fn() },
    subjects: { findMany: jest.fn(), count: jest.fn() },
    staff: { findMany: jest.fn(), count: jest.fn() },
    tenants: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
  } as any;
  const service = new TimetableOptionsService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'org-1' },
    ]);
  });

  it('returns a bounded first subject page with an explicit continuation', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: `subject-${String(index + 1).padStart(3, '0')}`,
      name: `Subject ${index + 1}`,
      code: `S${index + 1}`,
    }));
    prisma.subjects.findMany.mockResolvedValue(rows);
    prisma.subjects.count.mockResolvedValue(101);

    const result = await service.subjects('tenant-tagged', { limit: 100 });

    expect(result.data).toHaveLength(100);
    expect(result.data[0]).toEqual(
      expect.objectContaining({ id: 'subject-001' }),
    );
    expect(result.meta).toEqual({
      total: 101,
      limit: 100,
      hasMore: true,
      nextCursor: 'subject-100',
    });
    expect(prisma.subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-tagged' }),
        orderBy: { id: 'asc' },
        take: 101,
      }),
    );
  });

  it('uses the subject cursor and preserves the final tagged row', async () => {
    prisma.subjects.findMany.mockResolvedValue([
      { id: 'subject-101', name: 'Zulu Studies Tagged', code: 'ZST' },
    ]);
    prisma.subjects.count.mockResolvedValue(101);

    const result = await service.subjects('tenant-tagged', {
      limit: 100,
      after: 'subject-100',
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe('Zulu Studies Tagged');
    expect(result.meta.hasMore).toBe(false);
    expect(prisma.subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-tagged',
          id: { gt: 'subject-100' },
        }),
      }),
    );
  });

  it('returns only tenant-scoped active class options', async () => {
    prisma.class_sections.findMany.mockResolvedValue([
      { id: 'class-tagged', name: 'Form 4 Tagged' },
    ]);
    prisma.class_sections.count.mockResolvedValue(1);

    const result = await service.classes('tenant-tagged', { limit: 100 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('class-tagged');
    expect(prisma.class_sections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-tagged',
          is_active: true,
        }),
      }),
    );
  });

  it('returns a minimal tenant-scoped teaching-staff projection', async () => {
    prisma.staff.findMany.mockResolvedValue([
      {
        id: 'staff-tagged',
        user_id: 'user-tagged',
        profiles: { full_name: 'Teacher Tagged' },
      },
    ]);
    prisma.staff.count.mockResolvedValue(1);

    const result = await service.teachers('tenant-tagged', { limit: 100 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].profiles.full_name).toBe('Teacher Tagged');
    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-tagged',
          deleted_at: null,
        }),
        select: {
          id: true,
          user_id: true,
          profiles: { select: { full_name: true } },
        },
      }),
    );
  });

  it('applies teacher search before pagination and total calculation', async () => {
    prisma.staff.findMany.mockResolvedValue([
      {
        id: 'staff-101',
        user_id: 'user-101',
        profiles: { full_name: 'Zulu Teacher Tagged' },
      },
    ]);
    prisma.staff.count.mockResolvedValue(1);

    const result = await service.teachers('tenant-tagged', {
      limit: 100,
      search: '  Zulu Teacher  ',
    });

    expect(result.data[0].id).toBe('staff-101');
    const expectedWhere = expect.objectContaining({
      tenant_id: 'tenant-tagged',
      deleted_at: null,
      OR: [
        {
          staff_number: {
            contains: 'Zulu Teacher',
            mode: 'insensitive',
          },
        },
        {
          profiles: {
            full_name: {
              contains: 'Zulu Teacher',
              mode: 'insensitive',
            },
          },
        },
      ],
    });
    expect(prisma.staff.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expectedWhere }),
    );
    expect(prisma.staff.count).toHaveBeenCalledWith({ where: expectedWhere });
  });
});
