import { Test, TestingModule } from '@nestjs/testing';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesTeacherResolverService', () => {
  let service: GradesTeacherResolverService;

  const mockPrisma = {
    staff: { findFirst: jest.fn() },
    timetable_entries: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesTeacherResolverService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<GradesTeacherResolverService>(
      GradesTeacherResolverService,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('resolves to staff.id when a staff row matches', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-42' });
    const result = await service.resolveStaffId('user-1', 'tenant-1');
    expect(result).toBe('staff-42');
    expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        deleted_at: null,
        OR: [{ id: 'user-1' }, { user_id: 'user-1' }, { profile_id: 'user-1' }],
      },
      select: { id: true },
    });
  });

  it('returns null when no staff row matches', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue(null);
    const result = await service.resolveStaffId('nobody', 'tenant-1');
    expect(result).toBeNull();
  });

  describe('isSameStaff', () => {
    it('is true when both ids resolve to the same staff.id', async () => {
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-7' });
      const result = await service.isSameStaff('user-1', 'staff-7', 'tenant-1');
      expect(result).toBe(true);
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledTimes(2);
    });

    it('is false when ids resolve to different staff rows', async () => {
      mockPrisma.staff.findFirst
        .mockResolvedValueOnce({ id: 'staff-a' })
        .mockResolvedValueOnce({ id: 'staff-b' });
      const result = await service.isSameStaff('user-1', 'user-2', 'tenant-1');
      expect(result).toBe(false);
    });

    it('is false when either id resolves to no staff row', async () => {
      mockPrisma.staff.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'staff-b' });
      const result = await service.isSameStaff('nobody', 'user-2', 'tenant-1');
      expect(result).toBe(false);
    });

    it('short-circuits to false on missing inputs (no DB hit)', async () => {
      expect(await service.isSameStaff('', 'x', 'tenant-1')).toBe(false);
      expect(await service.isSameStaff('x', '', 'tenant-1')).toBe(false);
      expect(await service.isSameStaff('x', 'y', '')).toBe(false);
      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('assertCrossTeacherScope', () => {
    it('denies principal@A from viewing a school-B teacher', async () => {
      mockPrisma.staff.findFirst.mockResolvedValue({
        organization_id: 'school-b',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'principal', organization_id: 'school-a' },
      ]);

      await expect(
        service.assertCrossTeacherScope('principal-a', 'teacher-b', 'tenant-1'),
      ).rejects.toThrow('teacher school');
    });

    it('preserves a tenant-wide principal cross-teacher dashboard', async () => {
      mockPrisma.staff.findFirst.mockResolvedValue({
        organization_id: 'school-b',
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'principal', organization_id: null },
      ]);

      await expect(
        service.assertCrossTeacherScope('principal', 'teacher-b', 'tenant-1'),
      ).resolves.toBeUndefined();
    });
  });

  it('fetches distinct class/subject pairs for the staff member', async () => {
    const pairs = [
      {
        id: 'entry-1',
        class_section_id: 'cs-1',
        subject_id: 'su-1',
        class_sections: { id: 'cs-1', name: '1A' },
        subjects: { id: 'su-1', name: 'Math' },
      },
      {
        id: 'entry-2',
        class_section_id: 'cs-1',
        subject_id: 'su-1',
        class_sections: { id: 'cs-1', name: '1A' },
        subjects: { id: 'su-1', name: 'Math' },
      },
    ];
    mockPrisma.timetable_entries.findMany.mockResolvedValue(pairs);
    const result = await service.getTeacherClassSubjects('staff-1', 'tenant-1');
    expect(result).toEqual([
      {
        class_section_id: 'cs-1',
        subject_id: 'su-1',
        class_sections: { id: 'cs-1', name: '1A' },
        subjects: { id: 'su-1', name: 'Math' },
      },
    ]);
    expect(mockPrisma.timetable_entries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { teacher_id: 'staff-1', tenant_id: 'tenant-1' },
        orderBy: { id: 'asc' },
      }),
    );
  });

  it('INV-TRUTH-004 exhausts assignment pages before deriving teacher scope', async () => {
    const firstPage = Array.from({ length: 200 }, (_, index) => ({
      id: `entry-${index.toString().padStart(3, '0')}`,
      class_section_id: `class-${index}`,
      subject_id: `subject-${index}`,
      class_sections: { id: `class-${index}`, name: `Class ${index}` },
      subjects: { id: `subject-${index}`, name: `Subject ${index}` },
    }));
    const tail = {
      id: 'entry-tail',
      class_section_id: 'class-tail',
      subject_id: 'subject-tail',
      class_sections: { id: 'class-tail', name: 'Tail Class' },
      subjects: { id: 'subject-tail', name: 'Tail Subject' },
    };
    mockPrisma.timetable_entries.findMany.mockImplementation(
      async (args: { cursor?: { id: string } }) =>
        args.cursor ? [tail] : firstPage,
    );

    const result = await service.getTeacherClassSubjects('staff-1', 'tenant-1');

    expect(result).toHaveLength(201);
    expect(result).toContainEqual({
      class_section_id: 'class-tail',
      subject_id: 'subject-tail',
      class_sections: { id: 'class-tail', name: 'Tail Class' },
      subjects: { id: 'subject-tail', name: 'Tail Subject' },
    });
    expect(mockPrisma.timetable_entries.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: firstPage[199].id },
        skip: 1,
      }),
    );
  });
});
