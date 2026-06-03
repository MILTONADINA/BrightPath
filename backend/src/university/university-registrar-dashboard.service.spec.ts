import { Test, TestingModule } from '@nestjs/testing';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UniversityRegistrarDashboardService', () => {
  let service: UniversityRegistrarDashboardService;

  const mockPrismaService = {
    students: { count: jest.fn(), findMany: jest.fn() },
    student_enrollments: { count: jest.fn() },
    transcript_requests: { count: jest.fn(), findMany: jest.fn() },
  };

  const TENANT = 'tenant-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityRegistrarDashboardService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UniversityRegistrarDashboardService>(
      UniversityRegistrarDashboardService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // getRegistrarStats
  // =========================================================================
  describe('getRegistrarStats', () => {
    it('should return registrar stats', async () => {
      mockPrismaService.students.count.mockResolvedValue(1000);
      mockPrismaService.student_enrollments.count.mockResolvedValue(800);
      mockPrismaService.transcript_requests.count.mockResolvedValue(10);

      const result = await service.getRegistrarStats(TENANT);

      expect(result.totalStudents).toBe(1000);
      expect(result.activeEnrollments).toBe(800);
      expect(result.pendingApplications).toBe(0);
      expect(result.transcriptRequests).toBe(10);
    });

    it('should return 0 when activeEnrollments is 0 (falsy fallback)', async () => {
      mockPrismaService.students.count.mockResolvedValue(10);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.transcript_requests.count.mockResolvedValue(0);

      const result = await service.getRegistrarStats(TENANT);

      expect(result.activeEnrollments).toBe(0);
    });
  });

  // =========================================================================
  // getRecentStudents
  // =========================================================================
  describe('getRecentStudents', () => {
    it('should return mapped recent students', async () => {
      mockPrismaService.students.findMany.mockResolvedValue([
        {
          id: 's1',
          first_name: 'Ayo',
          last_name: 'K',
          admission_number: 'ADM001',
          current_status: 'active',
          created_at: new Date(),
        },
      ]);

      const result = await service.getRecentStudents(TENANT);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('s1');
      expect(result[0].first_name).toBe('Ayo');
      expect(result[0].admission_number).toBe('ADM001');
      expect(result[0].status).toBe('active');
    });
  });

  // =========================================================================
  // getTranscriptRequests
  // =========================================================================
  describe('getTranscriptRequests', () => {
    it('should return transcript requests with includes', async () => {
      mockPrismaService.transcript_requests.findMany.mockResolvedValue([
        {
          id: 'tr1',
          students: { first_name: 'A' },
          users_transcript_requests_requested_byTousers: { email: 'a@b.com' },
        },
      ]);

      const result = await service.getTranscriptRequests(TENANT);

      expect(result).toHaveLength(1);
      expect(
        mockPrismaService.transcript_requests.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT },
        }),
      );
    });
  });
});
