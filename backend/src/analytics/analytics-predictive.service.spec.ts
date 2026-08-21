import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsPredictiveService } from './analytics-predictive.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnalyticsPredictiveService', () => {
  let service: AnalyticsPredictiveService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    grades: { findMany: jest.fn() },
    attendance: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsPredictiveService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AnalyticsPredictiveService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  describe('gradeTrends', () => {
    it('returns [] with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      expect(await service.gradeTrends('u1', 's1')).toEqual([]);
      expect(prisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('scopes tenant + student + deleted_at and normalizes pct/month/subject', async () => {
      prisma.grades.findMany.mockResolvedValue([
        {
          percentage: 80,
          marks_obtained: 40,
          max_marks: 50,
          created_at: new Date('2026-01-15T00:00:00Z'),
          subjects: { name: 'Math' },
        },
        {
          percentage: null, // falls back to marks/max
          marks_obtained: 25,
          max_marks: 50,
          created_at: new Date('2026-02-15T00:00:00Z'),
          subjects: null, // falls back to 'Unknown'
        },
      ]);
      const out = await service.gradeTrends('u1', 's1', 6);
      expect(prisma.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', student_id: 's1', deleted_at: null },
          take: 1000,
        }),
      );
      expect(out.map((t) => t.period)).toEqual(['2026-01', '2026-02']);
      expect(out[0].subjects[0].subject).toBe('Math');
      expect(out[1].subjects[0].subject).toBe('Unknown');
      expect(out[1].average_grade).toBe(50);
    });

    it('handles max_marks 0 without dividing by zero', async () => {
      prisma.grades.findMany.mockResolvedValue([
        {
          percentage: null,
          marks_obtained: 10,
          max_marks: 0,
          created_at: new Date('2026-03-15T00:00:00Z'),
          subjects: { name: 'Art' },
        },
      ]);
      const out = await service.gradeTrends('u1', 's1');
      expect(out[0].average_grade).toBe(0);
    });

    it('INV-TRUTH-004 exhausts grade pages before building monthly trends', async () => {
      const firstPage = Array.from({ length: 1000 }, (_, index) => ({
        id: `grade-${index}`,
        percentage: 100,
        marks_obtained: 100,
        max_marks: 100,
        created_at: new Date('2026-01-15T00:00:00Z'),
        subjects: { name: 'Math' },
      }));
      const lateRow = {
        id: 'grade-after-cap',
        percentage: 0,
        marks_obtained: 0,
        max_marks: 100,
        created_at: new Date('2026-02-15T00:00:00Z'),
        subjects: { name: 'Math' },
      };
      prisma.grades.findMany.mockImplementation(async (args) => {
        if (args.orderBy?.id !== 'asc') return firstPage;
        return args.cursor ? [lateRow] : firstPage;
      });

      const out = await service.gradeTrends('u1', 's1', 6);

      expect(out.map((trend) => trend.period)).toEqual(['2026-01', '2026-02']);
    });
  });

  describe('attendancePatterns', () => {
    it('returns an empty pattern with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      const p = await service.attendancePatterns('u1', 's1');
      expect(p).toMatchObject({ student_id: 's1', avg_attendance_rate: 0 });
      expect(prisma.attendance.findMany).not.toHaveBeenCalled();
    });

    it('normalizes rows and derives the pattern', async () => {
      prisma.attendance.findMany.mockResolvedValue([
        { date: new Date('2026-01-01T00:00:00Z'), status: 'PRESENT' },
        { date: new Date('2026-01-02T00:00:00Z'), status: 'Absent' },
      ]);
      const p = await service.attendancePatterns('u1', 's1');
      expect(prisma.attendance.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', student_id: 's1' },
        }),
      );
      expect(p.avg_attendance_rate).toBe(50);
      expect(p.consecutive_absences).toBe(1);
    });

    it('INV-TRUTH-004 exhausts attendance pages before deriving the pattern', async () => {
      const firstPage = Array.from({ length: 1000 }, (_, index) => ({
        id: `attendance-${index}`,
        date: new Date('2026-01-01T00:00:00Z'),
        status: 'PRESENT',
      }));
      const lateAbsences = Array.from({ length: 5 }, (_, index) => ({
        id: `absence-${index}`,
        date: new Date(
          `2026-02-${String(index + 1).padStart(2, '0')}T00:00:00Z`,
        ),
        status: 'ABSENT',
      }));
      prisma.attendance.findMany.mockImplementation(async (args) => {
        if (args.orderBy?.id !== 'asc') return firstPage;
        return args.cursor ? lateAbsences : firstPage;
      });

      const pattern = await service.attendancePatterns('u1', 's1');

      expect(pattern.consecutive_absences).toBe(5);
      expect(pattern.pattern_type).toBe('concerning');
      expect(pattern.avg_attendance_rate).toBeLessThan(100);
    });
  });

  describe('detectPatterns', () => {
    it('delegates to attendancePatterns', async () => {
      prisma.attendance.findMany.mockResolvedValue([]);
      const p = await service.detectPatterns('u1', 's1');
      expect(p.student_id).toBe('s1');
      expect(prisma.attendance.findMany).toHaveBeenCalled();
    });
  });
});
