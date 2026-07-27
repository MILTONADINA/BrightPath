import { Test, TestingModule } from '@nestjs/testing';
import { StudentsPagesService } from './students-pages.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const S = 'stu-1';

describe('StudentsPagesService', () => {
  let service: StudentsPagesService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    grades: { findMany: jest.Mock };
    attendance: { findMany: jest.Mock };
    payments: { findMany: jest.Mock };
    student_enrollments: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      grades: { findMany: jest.fn().mockResolvedValue([]) },
      attendance: { findMany: jest.fn().mockResolvedValue([]) },
      payments: { findMany: jest.fn().mockResolvedValue([]) },
      student_enrollments: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsPagesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(StudentsPagesService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- activities -------------------------------------------------------
  it('activities returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.activities(U, S)).toEqual([]);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('activities scopes every source query to tenant and student', async () => {
    await service.activities(U, S);
    for (const q of [
      prisma.grades.findMany,
      prisma.attendance.findMany,
      prisma.payments.findMany,
    ]) {
      expect(q).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: T, student_id: S }),
        }),
      );
    }
    // soft-deleting sources exclude deleted rows
    expect(prisma.grades.findMany.mock.calls[0][0].where).toMatchObject({
      deleted_at: null,
    });
    expect(prisma.payments.findMany.mock.calls[0][0].where).toMatchObject({
      deleted_at: null,
    });
  });

  it('activities maps + merges the three sources newest-first', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        id: 'g1',
        marks_obtained: 80,
        max_marks: 100,
        letter_grade: 'A',
        created_at: new Date('2026-01-02T00:00:00Z'),
        subjects: { name: 'Math' },
      },
      {
        id: 'g2',
        marks_obtained: 40,
        max_marks: 100,
        letter_grade: null,
        created_at: new Date('2026-01-01T00:00:00Z'),
        subjects: null,
      },
    ]);
    prisma.attendance.findMany.mockResolvedValueOnce([
      {
        id: 'a1',
        status: 'present',
        date: new Date('2026-01-04T00:00:00Z'),
        created_at: null,
      },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        amount: 1500,
        currency: null,
        payment_method: 'mpesa',
        payment_date: new Date('2026-01-03T00:00:00Z'),
        created_at: new Date('2026-01-03T00:00:00Z'),
      },
    ]);
    const res = await service.activities(U, S);
    expect(res.map((r) => r.id)).toEqual([
      'attendance-a1',
      'payment-p1',
      'grade-g1',
      'grade-g2',
    ]);
    expect(res[0]).toMatchObject({
      type: 'attendance',
      description: 'Marked present',
    });
    expect(res[1]).toMatchObject({ type: 'payment', amount: 'KES 1500.00' });
    expect(res[2]).toMatchObject({ type: 'grade', score: '80/100 (A)' });
    expect(res[3].score).toBe('40/100');
    expect(res[3].description).toBe('Grade recorded for a subject');
  });

  it('activities handles null decimals and default currency', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'p2',
        amount: null,
        currency: 'USD',
        payment_method: 'card',
        payment_date: new Date('2026-01-05T00:00:00Z'),
        created_at: new Date('2026-01-05T00:00:00Z'),
      },
    ]);
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        id: 'g3',
        marks_obtained: null,
        max_marks: 50,
        letter_grade: null,
        created_at: new Date('2026-01-06T00:00:00Z'),
        subjects: { name: 'Bio' },
      },
    ]);
    const res = await service.activities(U, S);
    const payment = res.find((r) => r.id === 'payment-p2');
    const grade = res.find((r) => r.id === 'grade-g3');
    expect(payment?.amount).toBe('USD 0.00');
    expect(grade?.score).toBe('0/50');
  });

  // ---- classSection -----------------------------------------------------
  it('classSection returns null without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.classSection(U, S)).toBeNull();
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('classSection returns null when unenrolled', async () => {
    expect(await service.classSection(U, S)).toBeNull();
    expect(prisma.student_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          student_id: S,
          status: { in: ['active', 'enrolled'] },
          deleted_at: null,
        },
        orderBy: { created_at: 'desc' },
      }),
    );
  });

  it('classSection returns the latest enrollment section id', async () => {
    prisma.student_enrollments.findFirst.mockResolvedValueOnce({
      class_section_id: 'cs-9',
    });
    expect(await service.classSection(U, S)).toEqual({
      class_section_id: 'cs-9',
    });
  });
});
