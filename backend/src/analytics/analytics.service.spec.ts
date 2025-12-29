import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsService } from './analytics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnalyticsService', () => {
  let service: AnalyticsService;

  const mockPrismaService = {
    student: { count: jest.fn(), findMany: jest.fn() },
    staff: { count: jest.fn() },
    attendance: { findMany: jest.fn() },
    grade: { findMany: jest.fn() },
    invoice: { findMany: jest.fn(), aggregate: jest.fn() },
    payment: { findMany: jest.fn(), aggregate: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getDashboardStats', () => {
    it('should return key statistics', async () => {
      mockPrismaService.student.count.mockResolvedValue(500);
      mockPrismaService.staff.count.mockResolvedValue(50);

      const stats = await service.getDashboardStats('tenant-123');

      expect(stats.totalStudents).toBe(500);
      expect(stats.totalStaff).toBe(50);
    });
  });

  describe('getAttendanceAnalytics', () => {
    it('should calculate attendance rate', async () => {
      const mockAttendance = [
        { status: 'present' },
        { status: 'present' },
        { status: 'absent' },
        { status: 'present' },
      ];

      mockPrismaService.attendance.findMany.mockResolvedValue(mockAttendance);

      const analytics = await service.getAttendanceAnalytics('tenant-123', {});

      expect(analytics.attendanceRate).toBeCloseTo(75);
    });
  });

  describe('getGradeAnalytics', () => {
    it('should calculate grade distribution', async () => {
      const mockGrades = [
        { score: 95 },
        { score: 85 },
        { score: 75 },
        { score: 65 },
        { score: 55 },
      ];

      mockPrismaService.grade.findMany.mockResolvedValue(mockGrades);

      const analytics = await service.getGradeAnalytics('tenant-123', {});

      expect(analytics.averageScore).toBe(75);
    });
  });

  describe('getFinanceAnalytics', () => {
    it('should calculate revenue and collection rate', async () => {
      mockPrismaService.invoice.aggregate.mockResolvedValue({
        _sum: { amount: 100000 },
      });
      mockPrismaService.payment.aggregate.mockResolvedValue({
        _sum: { amount: 85000 },
      });

      const analytics = await service.getFinanceAnalytics('tenant-123', {});

      expect(analytics.totalBilled).toBe(100000);
      expect(analytics.totalCollected).toBe(85000);
      expect(analytics.collectionRate).toBe(85);
    });
  });

  describe('getEnrollmentTrends', () => {
    it('should return enrollment trends by month', async () => {
      const mockStudents = [
        { enrollmentDate: new Date('2025-01-15') },
        { enrollmentDate: new Date('2025-01-20') },
        { enrollmentDate: new Date('2025-02-10') },
      ];

      mockPrismaService.student.findMany.mockResolvedValue(mockStudents);

      const trends = await service.getEnrollmentTrends('tenant-123', 2025);

      expect(trends).toBeDefined();
    });
  });
});
