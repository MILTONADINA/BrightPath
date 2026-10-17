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

  it('renders payment decimals without passing through IEEE-754', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'p-exact',
        amount: '9007199254740992.01',
        currency: 'USD',
        payment_method: 'card',
        payment_date: new Date('2026-01-05T00:00:00Z'),
        created_at: new Date('2026-01-05T00:00:00Z'),
      },
    ]);

    const payment = (await service.activities(U, S)).find(
      (row) => row.id === 'payment-p-exact',
    );
    expect(payment?.amount).toBe('USD 9007199254740992.01');
  });

  it('INV-TRUTH-004 exhausts source pages before selecting the merged top 100', async () => {
    const pageDate = (index: number, month: number) =>
      index === 50
        ? new Date(Date.UTC(2027, month, 1))
        : new Date(Date.UTC(2025, month, 1, index));
    const grades = Array.from({ length: 51 }, (_, index) => ({
      id: `g-${index}`,
      marks_obtained: 80,
      max_marks: 100,
      letter_grade: 'A',
      created_at: pageDate(index, 0),
      subjects: { name: 'Math' },
    }));
    const attendance = Array.from({ length: 51 }, (_, index) => ({
      id: `a-${index}`,
      status: 'present',
      date: pageDate(index, 1),
      created_at: null,
    }));
    const payments = Array.from({ length: 51 }, (_, index) => ({
      id: `p-${index}`,
      amount: 100,
      currency: 'KES',
      payment_method: 'cash',
      payment_date: pageDate(index, 2),
      created_at: pageDate(index, 2),
    }));
    prisma.grades.findMany
      .mockResolvedValueOnce(grades.slice(0, 50))
      .mockResolvedValueOnce(grades.slice(50));
    prisma.attendance.findMany
      .mockResolvedValueOnce(attendance.slice(0, 50))
      .mockResolvedValueOnce(attendance.slice(50));
    prisma.payments.findMany
      .mockResolvedValueOnce(payments.slice(0, 50))
      .mockResolvedValueOnce(payments.slice(50));

    const result = await service.activities(U, S);

    expect(result).toHaveLength(100);
    expect(result.map((item) => item.id)).toContain('grade-g-50');
    expect(result.map((item) => item.id)).toContain('attendance-a-50');
    expect(result.map((item) => item.id)).toContain('payment-p-50');
    for (const [query, cursorId] of [
      [prisma.grades.findMany, 'g-49'],
      [prisma.attendance.findMany, 'a-49'],
      [prisma.payments.findMany, 'p-49'],
    ] as const) {
      expect(query).toHaveBeenCalledTimes(2);
      expect(query.mock.calls[1][0]).toMatchObject({
        cursor: { id: cursorId },
        skip: 1,
        take: 50,
        orderBy: { id: 'asc' },
      });
    }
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
