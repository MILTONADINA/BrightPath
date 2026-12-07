import { Test, TestingModule } from '@nestjs/testing';
import { ExamsSeatingService } from './exams-seating.service';
import { PrismaService } from '../prisma/prisma.service';

// R79 regression: the seating plan is written for up to GenerateSeatingDto's
// @ArrayMaxSize(2000) students, but both read paths used to `take: 100` with no
// pagination on GET /exams/timetable/:id/seating — seats 101+ were unreachable,
// so a 400-candidate sitting printed a chart for the first hall only.
describe('ExamsSeatingService read caps', () => {
  let service: ExamsSeatingService;

  const mockPrismaService = {
    exam_seating: { findMany: jest.fn() },
    exam_sessions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'session-1' }),
    },
    // SEC-009: the entry / learner are resolved inside the caller's school first.
    exam_timetable_entries: {
      findFirst: jest.fn().mockResolvedValue({ id: 'entry-1' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
  };
  const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamsSeatingService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ExamsSeatingService>(ExamsSeatingService);
  });

  describe('getSeating', () => {
    it('reads the whole plan up to the DTO cohort cap, not just 100 seats', async () => {
      mockPrismaService.exam_seating.findMany.mockResolvedValue([]);

      await service.getSeating('entry-1', 'tenant-1', TENANT_WIDE);

      expect(mockPrismaService.exam_seating.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            exam_timetable_entry_id: 'entry-1',
            tenant_id: 'tenant-1',
            exam_timetable_entries: { exam_sessions: {} },
            students: { tenant_id: 'tenant-1', deleted_at: null },
          },
          take: 2000,
        }),
      );
    });
  });

  describe('getStudentSeating', () => {
    it('bounds at the plan cap and returns newest sittings first', async () => {
      mockPrismaService.exam_seating.findMany.mockResolvedValue([]);

      await service.getStudentSeating(
        'student-1',
        undefined,
        'tenant-1',
        TENANT_WIDE,
      );

      expect(mockPrismaService.exam_seating.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            student_id: 'student-1',
            tenant_id: 'tenant-1',
            students: { tenant_id: 'tenant-1', deleted_at: null },
            exam_timetable_entries: {
              exam_session_id: undefined,
              AND: [{ exam_sessions: {} }, {}],
            },
          },
          take: 2000,
          orderBy: { created_at: 'desc' },
        }),
      );
    });

    it('requires a publish-visible session for learner-only seating reads', async () => {
      mockPrismaService.exam_seating.findMany.mockResolvedValue([]);

      await service.getStudentSeating(
        'student-1',
        'session-1',
        'tenant-1',
        TENANT_WIDE,
        true,
      );

      expect(mockPrismaService.exam_seating.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            exam_timetable_entries: {
              exam_session_id: 'session-1',
              AND: [
                { exam_sessions: {} },
                {
                  exam_sessions: {
                    status: { in: ['published', 'ongoing', 'completed'] },
                  },
                },
              ],
            },
          }),
        }),
      );
    });
  });
});
