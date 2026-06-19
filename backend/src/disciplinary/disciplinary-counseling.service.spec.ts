import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DisciplinaryCounselingService', () => {
  let service: DisciplinaryCounselingService;

  const mockPrismaService = {
    counseling_sessions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
  };

  // Real v4 UUIDs (variant nibble [89ab]) so the fixtures read as plausible ids.
  const TENANT_A = '11111111-1111-4111-8111-111111111111';
  const STUDENT_A = '22222222-2222-4222-8222-222222222222';
  const STUDENT_B = '33333333-3333-4333-8333-333333333333';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryCounselingService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DisciplinaryCounselingService>(
      DisciplinaryCounselingService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createCounselingSession', () => {
    it('should create a counseling session when the student is in-tenant', async () => {
      const data = {
        tenant_id: TENANT_A,
        student_id: STUDENT_A,
        counselor_id: 'c-1',
        session_type: 'individual',
      };
      mockPrismaService.students.findFirst.mockResolvedValue({ id: STUDENT_A });
      mockPrismaService.counseling_sessions.create.mockResolvedValue({
        id: 'cs-1',
        ...data,
      });

      const result = await service.createCounselingSession(data as any);

      expect(result.id).toBe('cs-1');
      // The student FK is validated against the caller's tenant before the write.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: STUDENT_A, tenant_id: TENANT_A, deleted_at: null },
        select: { id: true },
      });
      expect(mockPrismaService.counseling_sessions.create).toHaveBeenCalledWith(
        { data },
      );
    });

    it('should throw NotFound and never create when student_id is foreign-tenant', async () => {
      // Student belongs to tenant B; resolving it within tenant A returns null.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createCounselingSession({
          tenant_id: TENANT_A,
          student_id: STUDENT_B,
          counselor_id: 'c-1',
          session_type: 'individual',
        } as any),
      ).rejects.toThrow(`Student ${STUDENT_B} not found`);

      expect(
        mockPrismaService.counseling_sessions.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findCounselingSessions', () => {
    beforeEach(() => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValue([]);
    });

    it('should return counseling sessions for a tenant', async () => {
      await service.findCounselingSessions('tenant-1');

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should filter by studentId', async () => {
      await service.findCounselingSessions('tenant-1', { studentId: 's-1' });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's-1' }),
        }),
      );
    });

    it('should filter by counselorId', async () => {
      await service.findCounselingSessions('tenant-1', { counselorId: 'c-1' });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ counselor_id: 'c-1' }),
        }),
      );
    });

    it('should filter by session type', async () => {
      await service.findCounselingSessions('tenant-1', { type: 'group' });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ session_type: 'group' }),
        }),
      );
    });

    it('should filter by date range (fromDate + toDate)', async () => {
      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-06-30');

      await service.findCounselingSessions('tenant-1', { fromDate, toDate });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { gte: fromDate, lte: toDate },
          }),
        }),
      );
    });

    it('should set only fromDate when toDate is undefined', async () => {
      const fromDate = new Date('2026-01-01');

      await service.findCounselingSessions('tenant-1', { fromDate });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { gte: fromDate },
          }),
        }),
      );
    });

    it('should set only toDate when fromDate is undefined', async () => {
      const toDate = new Date('2026-06-30');

      await service.findCounselingSessions('tenant-1', { toDate });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { lte: toDate },
          }),
        }),
      );
    });

    it('should order by session_date desc and take 100', async () => {
      await service.findCounselingSessions('tenant-1');

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { session_date: 'desc' },
          take: 100,
        }),
      );
    });
  });

  describe('updateCounselingSession', () => {
    it('should update session after verifying existence', async () => {
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue({
        id: 'cs-1',
      });
      mockPrismaService.counseling_sessions.update.mockResolvedValue({
        id: 'cs-1',
        notes: 'Updated',
      });

      const result = await service.updateCounselingSession('cs-1', 'tenant-1', {
        notes: 'Updated',
      } as any);

      expect(result.notes).toBe('Updated');
      expect(mockPrismaService.counseling_sessions.update).toHaveBeenCalledWith(
        {
          where: { id: 'cs-1' },
          data: expect.objectContaining({
            notes: 'Updated',
            updated_at: expect.any(Date),
          }),
        },
      );
    });

    it('should throw NotFoundException when session not found', async () => {
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue(null);

      await expect(
        service.updateCounselingSession('bad', 'tenant-1', {} as any),
      ).rejects.toThrow('Counseling session not found');
    });

    it('should validate a reassigned in-tenant student_id before updating', async () => {
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue({
        id: 'cs-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({ id: STUDENT_A });
      mockPrismaService.counseling_sessions.update.mockResolvedValue({
        id: 'cs-1',
      });

      await service.updateCounselingSession('cs-1', TENANT_A, {
        student_id: STUDENT_A,
      } as any);

      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: { id: STUDENT_A, tenant_id: TENANT_A, deleted_at: null },
        select: { id: true },
      });
      expect(mockPrismaService.counseling_sessions.update).toHaveBeenCalled();
    });

    it('should throw NotFound and never update on a foreign-tenant student_id', async () => {
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue({
        id: 'cs-1',
      });
      // Reassigning to a tenant-B student resolves to null within tenant A.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.updateCounselingSession('cs-1', TENANT_A, {
          student_id: STUDENT_B,
        } as any),
      ).rejects.toThrow(`Student ${STUDENT_B} not found`);

      expect(
        mockPrismaService.counseling_sessions.update,
      ).not.toHaveBeenCalled();
    });
  });
});
