import { Test, TestingModule } from '@nestjs/testing';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesTeacherResolverService', () => {
  let service: GradesTeacherResolverService;

  const mockPrisma = {
    staff: { findFirst: jest.fn() },
    timetable_entries: { findMany: jest.fn() },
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

  it('fetches distinct class/subject pairs for the staff member', async () => {
    const pairs = [
      {
        class_section_id: 'cs-1',
        subject_id: 'su-1',
        class_sections: { id: 'cs-1', name: '1A' },
        subjects: { id: 'su-1', name: 'Math' },
      },
    ];
    mockPrisma.timetable_entries.findMany.mockResolvedValue(pairs);
    const result = await service.getTeacherClassSubjects('staff-1', 'tenant-1');
    expect(result).toBe(pairs);
    expect(mockPrisma.timetable_entries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { teacher_id: 'staff-1', tenant_id: 'tenant-1' },
        distinct: ['class_section_id', 'subject_id'],
      }),
    );
  });
});
