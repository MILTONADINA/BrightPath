import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PREFECT_BOARD_SELECT } from './prefect-board-select';

describe('SecondaryPrefectService', () => {
  let service: SecondaryPrefectService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    prefect_board: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    prefect_duty_roster: { findFirst: jest.fn(), create: jest.fn() },
    tenants: { findUnique: jest.fn() },
    // SEC-F8-SIB: default caller is tenant-wide staff (no school on the row).
    user_roles: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryPrefectService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondaryPrefectService>(SecondaryPrefectService);
    jest.clearAllMocks();
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // R16-01 (sweep): appointPrefect writes a client-supplied student_id;
  // getPrefectBoard's students include join leaks PII, so a foreign-tenant id
  // must 404 before the prefect_board row is created.
  describe('appointPrefect (R16-01)', () => {
    it('rejects a foreign-tenant student_id and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.appointPrefect(userId, {
          student_id: 'foreign-stu',
          position: 'head',
        } as any),
      ).rejects.toThrow('not found');
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-stu', tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      expect(mockPrisma.prefect_board.create).not.toHaveBeenCalled();
    });

    it('creates for an in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.prefect_board.create.mockResolvedValue({ id: 'pb-1' });

      const result = await service.appointPrefect(userId, {
        student_id: 'stu-1',
        position: 'head',
      } as any);

      expect(result.id).toBe('pb-1');
      expect(mockPrisma.prefect_board.create).toHaveBeenCalled();
    });
  });

  // PII clamp: getPrefectBoard is served to STUDENT callers. It must project
  // only non-PII board fields + a narrow student identity (id/first_name/
  // last_name) — never the full students row (national_id/date_of_birth/
  // guardian_*) nor its profiles relation.
  describe('getPrefectBoard PII clamp', () => {
    it('queries with the narrow select, never an eager full-row include', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findMany.mockResolvedValue([]);

      await service.getPrefectBoard(userId);

      const arg = mockPrisma.prefect_board.findMany.mock.calls[0][0];
      expect(arg).toEqual({
        where: { tenant_id: tenantId },
        select: PREFECT_BOARD_SELECT,
        take: 100,
      });
      // No eager `include` (which would serialize the whole students/profiles row).
      expect(arg.include).toBeUndefined();
      // Student relation is itself a narrow select of identity-only keys + the
      // public prefect photo (no admission_number / national_id / dob / guardian).
      expect(PREFECT_BOARD_SELECT.students).toEqual({
        select: {
          id: true,
          first_name: true,
          last_name: true,
          photo_url: true,
        },
      });
      const boardKeys = Object.keys(PREFECT_BOARD_SELECT);
      for (const banned of [
        'national_id',
        'date_of_birth',
        'guardian_name',
        'guardian_phone',
        'guardian_email',
        'profiles',
      ]) {
        expect(boardKeys).not.toContain(banned);
      }
    });
  });

  // R79: assignPrefectDuty stamps a client-supplied prefect_id into the roster;
  // a foreign-tenant prefect must 404 before the row is created (else the eager
  // prefect_board include on roster reads leaks that tenant's data).
  describe('assignPrefectDuty (R79)', () => {
    const dutyDto = {
      id: '00000000-0000-4000-8000-000000000101',
      prefect_id: 'pf-1',
      duty_date: '2026-06-20',
      duty: 'gate',
    } as any;

    it('rejects a foreign-tenant prefect_id and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue(null);

      await expect(service.assignPrefectDuty(userId, dutyDto)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrisma.prefect_board.findFirst).toHaveBeenCalledWith({
        where: { id: 'pf-1', tenant_id: tenantId },
        select: { id: true },
      });
      expect(mockPrisma.prefect_duty_roster.create).not.toHaveBeenCalled();
    });

    it('creates a roster row for an in-tenant prefect and files notes into the notes column', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pf-1' });
      mockPrisma.prefect_duty_roster.create.mockResolvedValue({ id: 'dr-1' });

      const result = await service.assignPrefectDuty(userId, {
        ...dutyDto,
        notes: 'bring first-aid kit',
      });

      expect(result.id).toBe('dr-1');
      expect(mockPrisma.prefect_duty_roster.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ notes: 'bring first-aid kit' }),
      });
      // notes must not leak into the location column
      const createArg = mockPrisma.prefect_duty_roster.create.mock.calls[0][0];
      expect(createArg.data).not.toHaveProperty('location');
    });

    it('returns the concurrent winner after an atomic same-id create race', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pf-1' });
      const winner = {
        id: 'existing-dr',
        tenant_id: tenantId,
      };
      mockPrisma.prefect_duty_roster.create.mockRejectedValueOnce({
        code: 'P2002',
      });
      mockPrisma.prefect_duty_roster.findFirst.mockResolvedValue(winner);

      const result = await service.assignPrefectDuty(userId, dutyDto);

      expect(result).toEqual(winner);
      expect(mockPrisma.prefect_duty_roster.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ id: dutyDto.id, tenant_id: tenantId }),
      });
      expect(mockPrisma.prefect_duty_roster.findFirst).toHaveBeenCalledWith({
        where: { id: dutyDto.id, tenant_id: tenantId },
      });
    });

    it('preserves a same-day same-duty assignment in a different shift', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pf-1' });
      mockPrisma.prefect_duty_roster.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: dutyDto.id });
      mockPrisma.prefect_duty_roster.create
        .mockResolvedValueOnce({ id: dutyDto.id })
        .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000102' });

      const morning = await service.assignPrefectDuty(userId, {
        ...dutyDto,
        shift: 'morning-tag',
      });
      const evening = await service.assignPrefectDuty(userId, {
        ...dutyDto,
        id: '00000000-0000-4000-8000-000000000102',
        shift: 'evening-tag',
      });

      expect(morning.id).toBe(dutyDto.id);
      expect(evening.id).toBe('00000000-0000-4000-8000-000000000102');
      expect(mockPrisma.prefect_duty_roster.create).toHaveBeenCalledTimes(2);
      expect(
        mockPrisma.prefect_duty_roster.create.mock.calls.map(
          ([arg]) => arg.data.time_slot,
        ),
      ).toEqual(['morning-tag', 'evening-tag']);
    });
  });

  describe('removePrefect', () => {
    it('resolves the prefect tenant-scoped before updating', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({
        id: 'prefect-1',
        tenant_id: tenantId,
      });
      mockPrisma.prefect_board.update.mockResolvedValue({
        id: 'prefect-1',
        is_active: false,
      });

      const result = await service.removePrefect(userId, 'prefect-1');

      // Existence/ownership is checked against the caller's tenant.
      expect(mockPrisma.prefect_board.findFirst).toHaveBeenCalledWith({
        where: { id: 'prefect-1', tenant_id: tenantId },
      });
      expect(mockPrisma.prefect_board.update).toHaveBeenCalledWith({
        where: { id: 'prefect-1', tenant_id: tenantId },
        data: expect.objectContaining({ is_active: false }),
      });
      expect(result.is_active).toBe(false);
    });

    it('throws NotFoundException and never updates when the prefect belongs to another tenant (IDOR)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Cross-tenant row: findFirst scoped to the caller tenant returns null.
      mockPrisma.prefect_board.findFirst.mockResolvedValue(null);

      await expect(
        service.removePrefect(userId, 'other-tenant-prefect'),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.prefect_board.findFirst).toHaveBeenCalledWith({
        where: { id: 'other-tenant-prefect', tenant_id: tenantId },
      });
      // The bare-id update must NOT fire on a foreign-tenant row.
      expect(mockPrisma.prefect_board.update).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(service.removePrefect(userId, 'prefect-1')).rejects.toThrow(
        ForbiddenException,
      );

      expect(mockPrisma.prefect_board.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.prefect_board.update).not.toHaveBeenCalled();
    });

    describe('end_date is tenant-local (@db.Date off-by-one lock)', () => {
      afterEach(() => jest.useRealTimers());

      it('stores UTC-midnight of the UTC+3 local day, not the raw instant', async () => {
        // 2026-07-19T22:30:00Z is already 2026-07-20 in Africa/Nairobi (UTC+3).
        jest.useFakeTimers().setSystemTime(new Date('2026-07-19T22:30:00Z'));
        mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
        mockPrisma.prefect_board.findFirst.mockResolvedValue({
          id: 'prefect-1',
          tenant_id: tenantId,
        });
        mockPrisma.tenants.findUnique.mockResolvedValue({
          timezone: 'Africa/Nairobi',
        });
        mockPrisma.prefect_board.update.mockResolvedValue({ id: 'prefect-1' });

        await service.removePrefect(userId, 'prefect-1');

        const written = mockPrisma.prefect_board.update.mock.calls[0][0].data
          .end_date as Date;
        expect(written.toISOString()).toBe('2026-07-20T00:00:00.000Z');
      });
    });
  });
});
