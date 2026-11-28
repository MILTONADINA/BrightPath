import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import {
  CreateCounselingSessionDto,
  UpdateCounselingSessionDto,
} from './dto/disciplinary.dto';

/**
 * FR-020 (feature 60): every counseling read/write takes the server-derived
 * actor and predicates tenant AND the school leaf (the session's student). The
 * row is built from the validated DTO plus server-derived tenant and counselor;
 * each write is audited in its transaction. Feature 10 FR-007: the school
 * scope is the one CounselingCapabilityGuard set (the schools holding the
 * counseling capability), and the caller's own counselor staff row is the
 * assignment predicate of every read and write.
 */
describe('DisciplinaryCounselingService', () => {
  let service: DisciplinaryCounselingService;

  const mockPrismaService = {
    user_roles: { findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
    staff: { findFirst: jest.fn() },
    counseling_sessions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const m = mockPrismaService;

  // Real v4 UUIDs (variant nibble [89ab]) so the fixtures read as plausible ids.
  const TENANT_A = '11111111-1111-4111-8111-111111111111';
  const STUDENT_A = '22222222-2222-4222-8222-222222222222';
  const STUDENT_B = '33333333-3333-4333-8333-333333333333';
  const ACTOR_SUB = '44444444-4444-4444-8444-444444444444';
  const actorOf = (tenantId: string) => ({ tenantId, actorId: ACTOR_SUB });
  const SCHOOL = '55555555-5555-4555-8555-555555555555';
  const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
  const studentsOf = (tenantId: string) => ({
    tenant_id: tenantId,
    organization_id: { in: [SCHOOL] },
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryCounselingService,
        CounselingLegacyAccessService,
        { provide: AuditService, useValue: { log: jest.fn() } },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DisciplinaryCounselingService>(
      DisciplinaryCounselingService,
    );
    m.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    m.audit_logs.create.mockResolvedValue({});
    m.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    m.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(mockPrismaService),
    );
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createCounselingSession', () => {
    const dto: CreateCounselingSessionDto = {
      student_id: STUDENT_A,
      reason: 'Follow-up',
      session_date: '2026-03-02',
      session_type: 'individual',
    };

    it('should create a counseling session when the student is in scope', async () => {
      m.students.findFirst.mockResolvedValue({ id: STUDENT_A });
      m.counseling_sessions.create.mockResolvedValue({ id: 'cs-1' });

      const result = await service.createCounselingSession(
        actorOf(TENANT_A),
        SCOPE,
        dto,
      );

      expect(result.id).toBe('cs-1');
      // The student FK is validated against the caller's tenant (and school
      // leaf) before the write.
      expect(m.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: STUDENT_A,
          tenant_id: TENANT_A,
          deleted_at: null,
          organization_id: { in: [SCHOOL] },
        },
        select: { id: true },
      });
      // counselor_id is the caller's staff row, never a client value.
      expect(m.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: ACTOR_SUB, tenant_id: TENANT_A, deleted_at: null },
        select: { id: true },
      });
      expect(m.counseling_sessions.create).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT_A,
          student_id: STUDENT_A,
          counselor_id: 'staff-1',
          reason: 'Follow-up',
          session_date: new Date('2026-03-02'),
          session_type: 'individual',
          notes: undefined,
          recommendations: undefined,
          status: undefined,
        },
      });
      expect(m.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFound and never create when student_id is foreign', async () => {
      // Student belongs to tenant B; resolving it within tenant A returns null.
      m.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createCounselingSession(actorOf(TENANT_A), SCOPE, {
          ...dto,
          student_id: STUDENT_B,
        }),
      ).rejects.toThrow(`Student ${STUDENT_B} not found`);

      expect(m.counseling_sessions.create).not.toHaveBeenCalled();
      expect(m.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('findCounselingSessions', () => {
    beforeEach(() => {
      m.counseling_sessions.findMany.mockResolvedValue([]);
    });

    it('should return counseling sessions for the caller leaf only', async () => {
      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE);

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            students: studentsOf('tenant-1'),
            counselor_id: 'staff-1',
          },
        }),
      );
    });

    it('should filter by studentId', async () => {
      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
        studentId: 's-1',
      });

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            students: studentsOf('tenant-1'),
            counselor_id: 'staff-1',
            student_id: 's-1',
          },
        }),
      );
    });

    it('should filter by counselorId only when it names the caller own staff row', async () => {
      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
        counselorId: 'staff-1',
      });

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ counselor_id: 'staff-1' }),
        }),
      );
      await expect(
        service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
          counselorId: 'c-1',
        }),
      ).rejects.toThrow('assigned to their own counselor');
      expect(m.counseling_sessions.findMany).toHaveBeenCalledTimes(1);
    });

    it('should filter by session type', async () => {
      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
        type: 'group',
      });

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ session_type: 'group' }),
        }),
      );
    });

    it('should filter by date range (fromDate + toDate)', async () => {
      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-06-30');

      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
        fromDate,
        toDate,
      });

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { gte: fromDate, lte: toDate },
          }),
        }),
      );
    });

    it('should set only fromDate when toDate is undefined', async () => {
      const fromDate = new Date('2026-01-01');

      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
        fromDate,
      });

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { gte: fromDate },
          }),
        }),
      );
    });

    it('should set only toDate when fromDate is undefined', async () => {
      const toDate = new Date('2026-06-30');

      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE, {
        toDate,
      });

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { lte: toDate },
          }),
        }),
      );
    });

    it('should order by session_date desc (id tiebreak) and take 100', async () => {
      await service.findCounselingSessions(actorOf('tenant-1'), SCOPE);

      expect(m.counseling_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ session_date: 'desc' }, { id: 'desc' }],
          take: 100,
        }),
      );
    });
  });

  describe('updateCounselingSession', () => {
    it('should update the in-scope session and return the re-read row', async () => {
      m.counseling_sessions.updateMany.mockResolvedValue({ count: 1 });
      m.counseling_sessions.findFirst.mockResolvedValue({
        id: 'cs-1',
        notes: 'Updated',
      });

      const result = await service.updateCounselingSession(
        'cs-1',
        actorOf('tenant-1'),
        SCOPE,
        { notes: 'Updated' },
      );

      expect(result!.notes).toBe('Updated');
      expect(m.counseling_sessions.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'cs-1',
          tenant_id: 'tenant-1',
          students: studentsOf('tenant-1'),
          counselor_id: 'staff-1',
        },
        data: expect.objectContaining({
          notes: 'Updated',
          updated_at: expect.any(Date),
        }),
      });
      expect(m.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when the session is missing or out of scope', async () => {
      m.counseling_sessions.findFirst.mockResolvedValue({ id: 'bad' });
      m.counseling_sessions.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateCounselingSession('bad', actorOf('tenant-1'), SCOPE, {}),
      ).rejects.toThrow('Counseling session not found');
      expect(m.audit_logs.create).not.toHaveBeenCalled();
    });

    it('refuses a session not assigned to the caller before any write', async () => {
      m.counseling_sessions.findFirst.mockResolvedValue(null);

      await expect(
        service.updateCounselingSession(
          'other',
          actorOf('tenant-1'),
          SCOPE,
          {},
        ),
      ).rejects.toThrow('Counseling session other not found');
      expect(m.counseling_sessions.updateMany).not.toHaveBeenCalled();
      expect(m.audit_logs.create).not.toHaveBeenCalled();
    });

    it('never re-points a session at another student (student_id is not writable)', async () => {
      m.counseling_sessions.updateMany.mockResolvedValue({ count: 1 });
      m.counseling_sessions.findFirst.mockResolvedValue({ id: 'cs-1' });
      // A stray key that the DTO whitelist would reject never reaches the row.
      const dto = Object.assign(new UpdateCounselingSessionDto(), {
        student_id: STUDENT_B,
      });

      await service.updateCounselingSession(
        'cs-1',
        actorOf(TENANT_A),
        SCOPE,
        dto,
      );

      const arg = m.counseling_sessions.updateMany.mock.calls[0][0];
      expect(arg.data).not.toHaveProperty('student_id');
      expect(arg.where.students).toEqual(studentsOf(TENANT_A));
    });
  });
});
