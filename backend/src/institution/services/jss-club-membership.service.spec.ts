import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { JssClubMembershipService } from './jss-club-membership.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('JssClubMembershipService', () => {
  let service: JssClubMembershipService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    student_clubs: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
    club_memberships: {
      findFirst: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    // R86-05: when max_members is set, joinClub recounts + creates inside an
    // interactive $transaction. R62: the uncapped path ALSO runs inside an
    // advisory-locked $transaction (dup re-check). The mock passes the same
    // Prisma mock as the `tx` handle so the count/create assertions still
    // observe the calls.
    $transaction: jest.fn((cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma),
    ),
    // R62: advisory lock guarding the uncapped-join dedup.
    $executeRaw: jest.fn().mockResolvedValue(0),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JssClubMembershipService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<JssClubMembershipService>(JssClubMembershipService);
    jest.clearAllMocks();
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('joinClub', () => {
    it('throws ForbiddenException without a tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.joinClub(userId, { club_id: 'club-1' } as never),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException for a foreign-tenant club', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue(null);
      await expect(
        service.joinClub(userId, {
          club_id: 'foreign',
          student_id: 'stu-1',
        } as never),
      ).rejects.toThrow('Club not found');
    });

    it('creates the membership for a staff caller (guard no-ops)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      // Staff caller: resolveRestrictedRoles returns admin, IDOR guard no-ops.
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-1' });

      await service.joinClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as never);

      expect(mockPrisma.club_memberships.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          club_id: 'club-1',
          student_id: 'stu-1',
          role: 'member',
        }),
      });
    });

    // Horizontal-IDOR: a STUDENT supplies a classmate's students.id.
    it('forbids a STUDENT enrolling a non-owned in-tenant peer', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // Not their own students row, and no guardian link.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'classmate',
        } as never),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });

    it('allows a STUDENT enrolling their own student record', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      // students.findFirst by {id, profile_id} resolves -> self (and existence).
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-self' });

      await service.joinClub(userId, {
        club_id: 'club-1',
        student_id: 'self',
      } as never);

      expect(mockPrisma.club_memberships.create).toHaveBeenCalled();
    });

    it('resolves an omitted student_id through the student profile link', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst
        .mockResolvedValueOnce({ id: 'student-row-tag' })
        .mockResolvedValueOnce({ id: 'student-row-tag' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-self' });

      await service.joinClub(userId, { club_id: 'club-1' } as never);

      expect(mockPrisma.students.findFirst.mock.calls[0][0]).toEqual({
        where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      expect(mockPrisma.club_memberships.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ student_id: 'student-row-tag' }),
      });
    });

    it('requires staff callers to supply an explicit student_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);

      await expect(
        service.joinClub(userId, { club_id: 'club-1' } as never),
      ).rejects.toThrow('student_id is required for staff callers');
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the student is not in the tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'foreign-student',
        } as never),
      ).rejects.toThrow('Student not found');
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-student', tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
    });

    it('throws ConflictException when already a member', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue({ id: 'mem-x' });

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'stu-1',
        } as never),
      ).rejects.toThrow(ConflictException);
    });

    // R86-05: capacity cap — when the club is at max_members the join is
    // rejected inside the $transaction (no create).
    it('rejects a join when the club is at capacity', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        max_members: 3,
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      // In-tx recount sees the club already full.
      mockPrisma.club_memberships.count.mockResolvedValue(3);

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'stu-1',
        } as never),
      ).rejects.toThrow('club is full');
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      const txOpts = mockPrisma.$transaction.mock.calls[0][1];
      expect(txOpts.isolationLevel).toBe('Serializable');
    });

    it('allows a join below capacity (recount inside the tx)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        max_members: 5,
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.count.mockResolvedValue(2);
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-ok' });

      const result = await service.joinClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as never);

      expect(result).toEqual({ id: 'mem-ok' });
      expect(mockPrisma.club_memberships.count).toHaveBeenCalledWith({
        where: {
          club_id: 'club-1',
          tenant_id: tenantId,
          is_active: { not: false },
        },
      });
    });

    it('R62: uncapped join runs in an advisory-locked tx (dedup) and creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        max_members: null,
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.create.mockResolvedValue({
        id: 'mem-uncapped',
      });

      await service.joinClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as never);

      // The @@unique is defeated by a NULL academic_year_id, so the uncapped
      // path must serialize on an advisory lock and re-check inside the tx.
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
      expect(mockPrisma.club_memberships.create).toHaveBeenCalled();
    });

    it('R62: uncapped join throws Conflict when the in-tx dedup finds a dup (race loser)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        max_members: null,
      });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      // Outer guard misses (null), but the advisory-locked re-check inside the
      // tx sees the winner's committed row → ConflictException, no duplicate.
      mockPrisma.club_memberships.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'mem-existing' });

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'stu-1',
        } as never),
      ).rejects.toThrow('Already a member');
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });
  });

  describe('leaveClub', () => {
    it('throws ForbiddenException without a tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.leaveClub(userId, { club_id: 'club-1' } as never),
      ).rejects.toThrow(ForbiddenException);
    });

    // Horizontal-IDOR: a STUDENT supplies a classmate's students.id to remove.
    it('forbids a STUDENT removing a non-owned in-tenant peer', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.leaveClub(userId, {
          club_id: 'club-1',
          student_id: 'classmate',
        } as never),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.club_memberships.deleteMany).not.toHaveBeenCalled();
    });

    it('records departure without deleting membership history', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue({
        id: 'mem-1',
        tenant_id: tenantId,
        student_clubs: { organization_id: null },
      });
      mockPrisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
      mockPrisma.club_memberships.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.leaveClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as never);

      expect(result.count).toBe(1);
      expect(mockPrisma.club_memberships.updateMany).toHaveBeenCalledWith({
        where: { id: 'mem-1', tenant_id: tenantId },
        data: {
          is_active: false,
          left_date: expect.any(Date),
        },
      });
      expect(mockPrisma.club_memberships.deleteMany).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the membership is absent', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);

      await expect(
        service.leaveClub(userId, {
          club_id: 'club-1',
          student_id: 'stu-1',
        } as never),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('joined_date is tenant-local (@db.Date off-by-one lock)', () => {
    afterEach(() => jest.useRealTimers());

    it('stores UTC-midnight of the UTC+3 local day, not the raw instant', async () => {
      // 2026-07-19T22:30:00Z is already 2026-07-20 01:30 in Africa/Nairobi (UTC+3).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-19T22:30:00Z'));
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'admin' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        tenant_id: tenantId,
        max_members: null,
      });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-1' });

      await service.joinClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as never);

      const written = mockPrisma.club_memberships.create.mock.calls[0][0].data
        .joined_date as Date;
      expect(written.toISOString()).toBe('2026-07-20T00:00:00.000Z');
    });
  });
});
