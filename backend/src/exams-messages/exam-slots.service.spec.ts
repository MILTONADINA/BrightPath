import { Test, TestingModule } from '@nestjs/testing';
import { ExamSlotsService } from './exam-slots.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ExamSlotsService', () => {
  let service: ExamSlotsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    exam_timetable_entries: { findMany: jest.fn() },
  };

  const entry = {
    id: 'slot-1',
    subject_id: 'subj-1',
    exam_date: new Date('2026-06-10T00:00:00.000Z'),
    start_time: new Date('1970-01-01T09:00:00.000Z'),
    end_time: new Date('1970-01-01T11:00:00.000Z'),
    venue: 'Hall A',
    created_at: new Date('2026-06-01T08:00:00.000Z'),
    subjects: { code: 'MATH', name: 'Mathematics' },
    exam_sessions: { term_id: 'term-1', terms: { name: 'Term 1' } },
    invigilator_assignments: [{ staff: { profile_id: 'prof-9' } }],
  };

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        ExamSlotsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = moduleRef.get(ExamSlotsService);
    jest.clearAllMocks();
  });

  it('returns [] when the caller has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    const result = await service.listSlots('user-1', 'term-1');
    expect(result).toEqual([]);
    expect(mockPrisma.exam_timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('returns [] when the profile exists but has a null tenant_id', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const result = await service.listSlots('user-1', 'term-1');
    expect(result).toEqual([]);
    expect(mockPrisma.exam_timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('maps entries to the ExamSlot shape, scoped by term', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'ten-1' });
    mockPrisma.exam_timetable_entries.findMany.mockResolvedValue([entry]);

    const result = await service.listSlots('user-1', 'term-1');

    expect(mockPrisma.exam_timetable_entries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'ten-1',
          exam_sessions: { term_id: 'term-1' },
        },
        take: 100,
      }),
    );
    expect(result).toEqual([
      {
        id: 'slot-1',
        course_id: 'subj-1',
        exam_date: '2026-06-10',
        start_time: '09:00:00',
        end_time: '11:00:00',
        venue: 'Hall A',
        invigilator_id: 'prof-9',
        term_id: 'term-1',
        tenant_id: 'ten-1',
        created_at: '2026-06-01T08:00:00.000Z',
        courses: { code: 'MATH', name: 'Mathematics' },
        terms: { name: 'Term 1' },
      },
    ]);
  });

  it('omits term filter when no termId is given and handles missing relations', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'ten-1' });
    mockPrisma.exam_timetable_entries.findMany.mockResolvedValue([
      {
        ...entry,
        venue: null,
        subjects: null,
        exam_sessions: { term_id: null, terms: null },
        invigilator_assignments: [],
      },
    ]);

    const result = await service.listSlots('user-1');

    expect(mockPrisma.exam_timetable_entries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'ten-1' } }),
    );
    expect(result[0]).toEqual(
      expect.objectContaining({
        venue: null,
        invigilator_id: null,
        term_id: '',
        courses: undefined,
        terms: undefined,
      }),
    );
  });

  it('treats a missing staff relation as a null invigilator', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'ten-1' });
    mockPrisma.exam_timetable_entries.findMany.mockResolvedValue([
      { ...entry, invigilator_assignments: [{ staff: null }] },
    ]);

    const result = await service.listSlots('user-1', 'term-1');
    expect(result[0].invigilator_id).toBeNull();
  });
});
