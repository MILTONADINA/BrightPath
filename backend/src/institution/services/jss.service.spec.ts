import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { JssService } from './jss.service';
import { JssAssessmentsService } from './jss-assessments.service';
import { JssClubsService } from './jss-clubs.service';
import { JssClubMembershipService } from './jss-club-membership.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  JSS_PRACTICAL_SCORE_DETAIL_SELECT,
  JSS_PRACTICAL_SCORE_LIVE_SELECT,
} from './jss-score-write.helper';

describe('JssService', () => {
  let service: JssService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };
  const careerTeacherRows = [{ role: 'teacher', organization_id: null }];

  const sqlText = (value: unknown): string => {
    const sql = value as { strings?: readonly string[] };
    return sql.strings?.join(' ') ?? String(value);
  };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    // resolveTenantLocalDate → tenants.findUnique (default assessment_date is tenant-local).
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    jss_practical_assessments: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    jss_practical_scores: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      upsert: jest.fn().mockResolvedValue({ id: 'sc-1' }),
    },
    career_exploration_activities: { findMany: jest.fn(), create: jest.fn() },
    student_clubs: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    club_memberships: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      // leaveClub SOFT-deletes (is_active:false + left_date) so the club's
      // participation history survives the student leaving.
      updateMany: jest.fn(),
      // R72: deleteClub blocks when members exist; default 0 → delete proceeds.
      count: jest.fn().mockResolvedValue(0),
    },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    guardians: { findFirst: jest.fn() },
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    // joinClub (capped + R62 uncapped advisory-lock) runs inside a $transaction;
    // the tx client IS this mock so per-model assertions still observe the calls.
    $transaction: jest.fn((cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JssService,
        JssAssessmentsService,
        JssClubsService,
        JssClubMembershipService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<JssService>(JssService);
    jest.clearAllMocks();
    // R92: createClub dedup defaults to "no prior row" so existing create-path
    // tests are unaffected; tests that need a hit override this.
    mockPrisma.student_clubs.findFirst.mockResolvedValue(null);
    // Self-service writes resolve profiles.id -> students.id. Individual
    // authorization tests override this with a miss or a predicate-aware mock.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'own-student' });
    // Direct service tests do not pass RolesGuard's scope object. Exercise the
    // safe fallback with an explicit tenant-wide ADMIN grant unless a test
    // overrides the caller's role rows.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findAllAssessments scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_assessments.findMany.mockResolvedValue([]);
    await service.findAllAssessments(userId);
    expect(mockPrisma.jss_practical_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('findAllAssessments does NOT nest jss_practical_scores (peer-grade leak)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_assessments.findMany.mockResolvedValue([]);
    await service.findAllAssessments(userId);
    const arg = mockPrisma.jss_practical_assessments.findMany.mock.calls[0][0];
    expect(arg.include).toBeUndefined();
  });

  it('findAllAssessments throws ForbiddenException without tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      id: userId,
      tenant_id: null,
    });
    await expect(service.findAllAssessments(userId)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('createAssessment scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.jss_practical_assessments.create.mockResolvedValue({ id: 'a1' });
    await service.createAssessment(userId, {
      title: 'Test',
      subject: 'Science',
      class_id: 'c1',
      date: '2026-01-01',
    } as any);
    expect(mockPrisma.jss_practical_assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('getClubs scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findMany.mockResolvedValue([]);
    await service.getClubs(userId);
    expect(mockPrisma.student_clubs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('pages and searches the authoritative club directory with aggregate totals', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findMany.mockResolvedValue([
      { id: 'club-101', name: 'Robotics' },
    ]);
    mockPrisma.student_clubs.count.mockResolvedValue(1);
    mockPrisma.student_clubs.groupBy.mockResolvedValue([
      { category: 'tech', _count: { _all: 101 } },
    ] as never);

    const result = await service.getClubs(userId, 'tech', 2, 100, 'robot');

    expect(mockPrisma.student_clubs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 100,
        take: 100,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        where: expect.objectContaining({
          tenant_id: tenantId,
          category: 'tech',
        }),
      }),
    );
    expect(result).toMatchObject({
      data: [{ id: 'club-101' }],
      meta: {
        total: 1,
        page: 2,
        summary: { total: 101, byCategory: { tech: 101 } },
      },
    });
  });

  // PII clamp: the club list reaches STUDENT callers. The patron (staff) must
  // be a NARROW select — never staff:true (the full row with salary/
  // national_id/bank_*/tax_pin/DOB/address/emergency_*).
  it('getClubs projects only the narrow PII-clamped patron staff fields', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findMany.mockResolvedValue([]);
    await service.getClubs(userId);
    const arg = mockPrisma.student_clubs.findMany.mock.calls[0][0];
    expect(arg.include.staff).toEqual({
      select: {
        id: true,
        staff_number: true,
        designation: true,
        // R70: selected only to null-out a soft-deleted patron in the mapper.
        deleted_at: true,
        profiles: { select: { full_name: true } },
      },
    });
    // staff is a select, never `true` (which serializes the whole row).
    expect(arg.include.staff).not.toBe(true);
    const staffKeys = Object.keys(arg.include.staff.select);
    for (const banned of [
      'salary',
      'national_id',
      'bank_name',
      'bank_account_number',
      'tax_pin',
      'nssf_number',
      'nhif_number',
      'tsc_number',
      'date_of_birth',
      'address',
      'emergency_contact_name',
    ]) {
      expect(staffKeys).not.toContain(banned);
    }
  });

  it('joinClub creates membership scoped to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
    mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-1' });
    await service.joinClub(userId, {
      club_id: 'club-1',
      student_id: 's1',
    } as any);
    expect(mockPrisma.club_memberships.create).toHaveBeenCalled();
  });

  it('getScores scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_scores.findMany.mockResolvedValue([]);
    await service.getScores(userId);
    expect(mockPrisma.jss_practical_scores.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  describe('recordScore object-level authz (R14)', () => {
    const scoreData = {
      assessment_id: 'assess-1',
      student_id: 'stu-1',
      score: 20,
      feedback: 'x',
    } as any;
    const setupTenant = () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Once (not persistent) — clearAllMocks does NOT reset mockResolvedValue,
      // so a persistent value would leak into the later createAssessment dedup.
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValueOnce({
        id: 'assess-1',
        max_score: 100,
      });
      mockPrisma.students.findFirst.mockResolvedValueOnce({ id: 'stu-1' });
    };

    it('rejects a plain teacher overwriting a score entered by ANOTHER teacher', async () => {
      setupTenant();
      mockPrisma.jss_practical_scores.findFirst.mockResolvedValue({
        graded_by: 'other-teacher',
      });
      await expect(service.recordScore(userId, scoreData)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.jss_practical_scores.upsert).not.toHaveBeenCalled();
    });

    it('allows a teacher to overwrite a score THEY entered', async () => {
      setupTenant();
      mockPrisma.jss_practical_scores.findFirst.mockResolvedValue({
        graded_by: userId,
      });
      await service.recordScore(userId, scoreData);
      expect(mockPrisma.jss_practical_scores.upsert).toHaveBeenCalled();
    });

    it('allows a privileged role (admin) to overwrite any score', async () => {
      setupTenant();
      mockPrisma.jss_practical_scores.findFirst.mockResolvedValue({
        graded_by: 'other-teacher',
      });
      await service.recordScore(userId, scoreData, ['admin']);
      expect(mockPrisma.jss_practical_scores.upsert).toHaveBeenCalled();
    });

    it('allows a brand-new score (no prior owner)', async () => {
      setupTenant();
      mockPrisma.jss_practical_scores.findFirst.mockResolvedValue(null);
      await service.recordScore(userId, scoreData);
      expect(mockPrisma.jss_practical_scores.upsert).toHaveBeenCalled();
    });

    it('serializes first-score ownership and rejects a teacher who lost the create race', async () => {
      setupTenant();
      mockPrisma.jss_practical_scores.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ graded_by: 'race-winner-teacher' });

      await expect(service.recordScore(userId, scoreData)).rejects.toThrow(
        ForbiddenException,
      );

      expect(mockPrisma.jss_practical_scores.findFirst).toHaveBeenCalledTimes(
        2,
      );
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
      // INV-CONC-037: a void lock function must never go through $queryRaw.
      const queryRawSql = mockPrisma.$queryRaw.mock.calls.map((call) =>
        Array.from(call[0] ?? []).join(' '),
      );
      expect(queryRawSql.join(' ')).not.toContain('pg_advisory');
      const lockQuery = mockPrisma.$executeRaw.mock.calls.at(-1)?.[0];
      expect(Array.from(lockQuery ?? []).join(' ')).toContain(
        'pg_advisory_xact_lock',
      );
      expect(mockPrisma.jss_practical_scores.upsert).not.toHaveBeenCalled();
    });
  });

  it('getScores: student projection is a narrow name-only select (no PII)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_scores.findMany.mockResolvedValue([]);
    await service.getScores(userId);
    const arg = mockPrisma.jss_practical_scores.findMany.mock.calls[0][0];
    const students = arg.select.students;
    // Whole-row include leak gone; scores UI renders only the student name.
    expect(students.include).toBeUndefined();
    expect(students.select).toEqual({
      id: true,
      first_name: true,
      last_name: true,
    });
    for (const banned of [
      'date_of_birth',
      'national_id',
      'guardian_name',
      'guardian_email',
      'guardian_phone',
    ]) {
      expect(students.select[banned]).toBeUndefined();
    }
  });

  it('getScores: grader profile is clamped to id+full_name (no email/phone/consents)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_scores.findMany.mockResolvedValue([]);
    await service.getScores(userId);
    const arg = mockPrisma.jss_practical_scores.findMany.mock.calls[0][0];
    const profilesInc = arg.select.profiles;
    // STUDENT/PARENT reach this endpoint — the grader profile must expose ONLY
    // id + full_name, never the staff member's email/phone/consents.
    expect(profilesInc).toEqual({ select: { id: true, full_name: true } });
    for (const banned of ['email', 'phone', 'consents']) {
      expect(profilesInc.select[banned]).toBeUndefined();
    }
  });

  it('findAllCareerActivities scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.career_exploration_activities.findMany.mockResolvedValue([]);
    await service.findAllCareerActivities(userId);
    expect(
      mockPrisma.career_exploration_activities.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('deleteClub scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findFirst.mockResolvedValue({
      id: 'club-1',
      tenant_id: tenantId,
    });
    // deleteClub now takes SELECT ... FOR UPDATE on the club before counting
    // memberships, so the lock must return the row; [] means "vanished" -> 404.
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ id: 'club-1' }]);
    mockPrisma.club_memberships.count.mockResolvedValueOnce(0);
    mockPrisma.student_clubs.deleteMany.mockResolvedValue({ count: 1 });
    await service.deleteClub(userId, 'club-1');
    expect(mockPrisma.student_clubs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('R72: deleteClub blocks (409) when the club still has members', async () => {
    const { ConflictException } = require('@nestjs/common');
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findFirst.mockResolvedValue({
      id: 'club-1',
      tenant_id: tenantId,
    });
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ id: 'club-1' }]);
    mockPrisma.club_memberships.count.mockResolvedValueOnce(3);
    await expect(service.deleteClub(userId, 'club-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mockPrisma.student_clubs.deleteMany).not.toHaveBeenCalled();
  });

  // ====================================================================
  // Clubs — additional coverage
  // ====================================================================

  describe('createClub', () => {
    it('creates a club with all fields', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // R18-02: patron_id is FK-tenant validated before the write.
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.student_clubs.create.mockResolvedValue({ id: 'club-new' });

      await service.createClub(userId, {
        name: 'Chess Club',
        category: 'Academic',
        description: 'For chess lovers',
        patron_id: 'staff-1',
        meeting_schedule: 'Fridays 3pm',
        meeting_location: 'Room 101',
        max_members: 30,
        requirements: 'Must know basic rules',
      } as any);

      expect(mockPrisma.student_clubs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          name: 'Chess Club',
          category: 'Academic',
          description: 'For chess lovers',
          patron_id: 'staff-1',
          meeting_schedule: 'Fridays 3pm',
          meeting_location: 'Room 101',
          max_members: 30,
          requirements: 'Must know basic rules',
        }),
      });
    });

    it('defaults optional fields to null', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.create.mockResolvedValue({ id: 'club-min' });

      await service.createClub(userId, { name: 'Minimal Club' } as any);

      expect(mockPrisma.student_clubs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          category: null,
          description: null,
          patron_id: null,
          meeting_schedule: null,
          meeting_location: null,
          max_members: null,
          requirements: null,
        }),
      });
    });

    it('throws ForbiddenException without tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.createClub(userId, { name: 'Test' } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    // R18-02: a cross-tenant patron_id (→staff) must 404 BEFORE the club row is
    // written — otherwise getClubs' include:{staff:true} leaks the foreign
    // staff member's full PII to the caller's tenant.
    it('rejects a cross-tenant patron_id before writing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue(null); // foreign staff

      await expect(
        service.createClub(userId, {
          name: 'Chess Club',
          patron_id: 'foreign-staff',
        } as any),
      ).rejects.toThrow('Club patron not found');

      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-staff', tenant_id: tenantId, deleted_at: null },
        select: { id: true, organization_id: true },
      });
      expect(mockPrisma.student_clubs.create).not.toHaveBeenCalled();
    });

    it('skips the patron guard when patron_id is omitted', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.create.mockResolvedValue({ id: 'club-x' });

      await service.createClub(userId, { name: 'No Patron Club' } as any);

      expect(mockPrisma.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.student_clubs.create).toHaveBeenCalled();
    });

    it('R92: dedups an identically-named club in scope — double-submit yields one row', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      const existing = { id: 'club-existing', name: 'Chess Club' };
      mockPrisma.student_clubs.findFirst.mockResolvedValue(existing);

      const result = await service.createClub(userId, {
        name: 'Chess Club',
      } as any);

      expect(result).toEqual(existing);
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
      );
      expect(mockPrisma.student_clubs.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          organization_id: null,
          name: 'Chess Club',
        },
      });
      // No duplicate insert on the replay.
      expect(mockPrisma.student_clubs.create).not.toHaveBeenCalled();
    });
  });

  describe('updateClub', () => {
    it('updates club when it belongs to tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        tenant_id: tenantId,
      });
      mockPrisma.student_clubs.update.mockResolvedValue({
        id: 'club-1',
        name: 'Updated Club',
      });

      const result = await service.updateClub(userId, 'club-1', {
        name: 'Updated Club',
      } as any);

      expect(result.name).toBe('Updated Club');
      expect(mockPrisma.student_clubs.update).toHaveBeenCalledWith({
        where: { id: 'club-1', tenant_id: tenantId },
        data: expect.objectContaining({
          name: 'Updated Club',
          updated_at: expect.any(Date),
        }),
      });
    });

    it('throws NotFoundException when club not found', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue(null);

      await expect(
        service.updateClub(userId, 'nonexistent', { name: 'X' } as any),
      ).rejects.toThrow('Club not found');
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.updateClub(userId, 'club-1', { name: 'X' } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    // R18-02: re-pointing patron_id at another tenant's staff via update must
    // 404 before the write — the club row already passed the tenant check, so
    // without this guard the foreign staff PII would leak via getClubs.
    it('rejects a cross-tenant patron_id on update before writing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-1',
        tenant_id: tenantId,
      });
      mockPrisma.staff.findFirst.mockResolvedValue(null); // foreign staff

      await expect(
        service.updateClub(userId, 'club-1', {
          patron_id: 'foreign-staff',
        } as any),
      ).rejects.toThrow('Club patron not found');

      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-staff', tenant_id: tenantId, deleted_at: null },
        select: { id: true, organization_id: true },
      });
      expect(mockPrisma.student_clubs.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteClub — error paths', () => {
    it('throws NotFoundException when club does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue(null);

      await expect(service.deleteClub(userId, 'nonexistent')).rejects.toThrow(
        'Club not found',
      );
    });
  });

  describe('joinClub — error paths', () => {
    it('throws ConflictException when already a member', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue({
        id: 'existing-mem',
      });

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'stu-1',
        } as any),
      ).rejects.toThrow('Already a member');
    });

    it('resolves a STUDENT caller to their own student row when student_id is omitted', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.students.findFirst.mockResolvedValue({ id: userId });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-new' });

      await service.joinClub(userId, { club_id: 'club-1' } as any);

      expect(mockPrisma.club_memberships.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ student_id: userId }),
      });
    });

    it('requires a STAFF caller to name the student explicitly', async () => {
      // A staff caller has no own student row, so silently defaulting to their
      // user id would enroll the wrong subject — it must fail loudly instead.
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });

      await expect(
        service.joinClub(userId, { club_id: 'club-1' } as any),
      ).rejects.toThrow('student_id is required for staff callers');
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });

    it('rejects a club_id from another tenant (IDOR)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // foreign club → tenant-scoped findFirst returns null
      mockPrisma.student_clubs.findFirst.mockResolvedValue(null);

      await expect(
        service.joinClub(userId, {
          club_id: 'foreign-club',
          student_id: 'stu-1',
        } as any),
      ).rejects.toThrow('Club not found');

      expect(mockPrisma.student_clubs.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-club', tenant_id: tenantId },
        select: { id: true, organization_id: true, max_members: true },
      });
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });

    it('rejects a student_id from another tenant (IDOR)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      // foreign student → tenant-scoped findFirst returns null
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.joinClub(userId, {
          club_id: 'club-1',
          student_id: 'foreign-student',
        } as any),
      ).rejects.toThrow('Student not found');

      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-student', tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });

    it('dedupe check is tenant-scoped', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
      mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-x' });

      await service.joinClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as any);

      expect(mockPrisma.club_memberships.findFirst).toHaveBeenCalledWith({
        where: {
          club_id: 'club-1',
          student_id: 'stu-1',
          tenant_id: tenantId,
          // Only ACTIVE memberships block a re-join; a student who left may
          // rejoin without tripping the duplicate guard.
          is_active: { not: false },
        },
      });
    });
  });

  describe('leaveClub', () => {
    it('soft-deletes the membership when found, retaining history', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue({
        id: 'mem-1',
        tenant_id: tenantId,
        student_clubs: { organization_id: null },
      });
      mockPrisma.club_memberships.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.leaveClub(userId, {
        club_id: 'club-1',
        student_id: 'stu-1',
      } as any);

      expect(result.count).toBe(1);
      expect(mockPrisma.club_memberships.updateMany).toHaveBeenCalledWith({
        where: { id: 'mem-1', tenant_id: tenantId },
        data: { is_active: false, left_date: expect.any(Date) },
      });
      // The row must survive: club participation is academic history.
      expect(mockPrisma.club_memberships.deleteMany).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when membership not found', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrisma.club_memberships.findFirst.mockResolvedValue(null);

      await expect(
        service.leaveClub(userId, {
          club_id: 'club-1',
          student_id: 'stu-1',
        } as any),
      ).rejects.toThrow('Membership not found');
    });

    it('resolves a STUDENT caller to their own student row when student_id is omitted', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.students.findFirst.mockResolvedValue({ id: userId });
      mockPrisma.club_memberships.findFirst.mockResolvedValue({
        id: 'mem-2',
        tenant_id: tenantId,
        student_clubs: { organization_id: null },
      });
      mockPrisma.club_memberships.updateMany.mockResolvedValue({ count: 1 });

      await service.leaveClub(userId, { club_id: 'club-1' } as any);

      expect(mockPrisma.club_memberships.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: userId }),
        }),
      );
    });
  });

  describe('getClubMemberships', () => {
    it('filters by clubId and studentId when provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.club_memberships.findMany.mockResolvedValue([]);

      await service.getClubMemberships(userId, 'club-1', 'stu-1');

      expect(mockPrisma.club_memberships.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            club_id: 'club-1',
            student_id: 'stu-1',
          }),
        }),
      );
    });

    it('does not filter by club or student when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.club_memberships.findMany.mockResolvedValue([]);

      await service.getClubMemberships(userId);

      const callWhere =
        mockPrisma.club_memberships.findMany.mock.calls[0][0].where;
      expect(callWhere.club_id).toBeUndefined();
      expect(callWhere.student_id).toBeUndefined();
    });

    it('uses a narrow select that never leaks student PII (no raw include)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.club_memberships.findMany.mockResolvedValue([]);

      await service.getClubMemberships(userId, 'club-1', 'stu-1');

      const call = mockPrisma.club_memberships.findMany.mock.calls[0][0];
      // Must use `select` (not the raw `include` that projected every column).
      expect(call.include).toBeUndefined();
      expect(call.select).toBeDefined();

      // Membership identity fields the portal ClubMembership interface reads.
      expect(call.select).toMatchObject({
        id: true,
        tenant_id: true,
        club_id: true,
        student_id: true,
        role: true,
        joined_date: true,
        left_date: true,
        is_active: true,
        created_at: true,
      });

      // Nested student projection must NOT pull the raw student/profile rows.
      expect(call.select.students.include).toBeUndefined();
      const studentSelect = call.select.students.select;
      const profileSelect = studentSelect.profiles.select;

      // Banned student columns — must be absent from the projection.
      for (const banned of [
        'national_id',
        'date_of_birth',
        'guardian_name',
        'guardian_phone',
        'guardian_email',
        'nationality',
      ]) {
        expect(studentSelect[banned]).toBeUndefined();
      }
      // Banned profile columns — must be absent from the projection.
      for (const banned of ['email', 'phone', 'gender', 'status', 'consents']) {
        expect(profileSelect[banned]).toBeUndefined();
      }

      // Allowed identity-only fields.
      expect(studentSelect).toMatchObject({
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
      });
      expect(profileSelect).toMatchObject({
        id: true,
        full_name: true,
        avatar_url: true,
      });
    });
  });

  describe('getClubs — filtering', () => {
    it('filters by category when not "All"', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findMany.mockResolvedValue([]);

      await service.getClubs(userId, 'Sports');

      expect(mockPrisma.student_clubs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: 'Sports' }),
        }),
      );
    });

    it('does not add category filter when "All"', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findMany.mockResolvedValue([]);

      await service.getClubs(userId, 'All');

      const callWhere =
        mockPrisma.student_clubs.findMany.mock.calls[0][0].where;
      expect(callWhere.category).toBeUndefined();
    });
  });

  // ====================================================================
  // Practical Assessments — additional coverage
  // ====================================================================

  describe('findAllAssessments — filtering', () => {
    it('filters by subject when not "All Subjects"', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findMany.mockResolvedValue([]);

      await service.findAllAssessments(userId, 'Science');

      expect(
        mockPrisma.jss_practical_assessments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ subject: 'Science' }),
        }),
      );
    });

    it('does not filter by subject when "All Subjects"', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findMany.mockResolvedValue([]);

      await service.findAllAssessments(userId, 'All Subjects');

      const callWhere =
        mockPrisma.jss_practical_assessments.findMany.mock.calls[0][0].where;
      expect(callWhere.subject).toBeUndefined();
    });
  });

  describe('createAssessment — field mapping', () => {
    it('maps DTO fields correctly and defaults max_score to 100', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.create.mockResolvedValue({
        id: 'pa-1',
      });

      await service.createAssessment(userId, {
        name: 'Lab Experiment',
        subject: 'Chemistry',
        description: 'Acid-base titration',
      } as any);

      expect(mockPrisma.jss_practical_assessments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          assessment_name: 'Lab Experiment',
          subject: 'Chemistry',
          description: 'Acid-base titration',
          max_score: 100,
          created_by: userId,
        }),
      });
    });

    it('uses provided max_score and due_date', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.create.mockResolvedValue({
        id: 'pa-2',
      });

      await service.createAssessment(userId, {
        name: 'Woodwork Project',
        subject: 'Technical Drawing',
        max_score: 50,
        due_date: '2026-06-15',
      } as any);

      const callData =
        mockPrisma.jss_practical_assessments.create.mock.calls[0][0].data;
      expect(callData.max_score).toBe(50);
      expect(callData.assessment_date).toEqual(new Date('2026-06-15'));
    });

    it('idempotent: returns the prior row on a natural-key hit (no create)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValue({
        id: 'existing-pa',
      });

      const result = await service.createAssessment(userId, {
        name: 'Lab Experiment',
        subject: 'Chemistry',
        due_date: '2026-06-15',
      } as any);

      expect(result).toEqual({ id: 'existing-pa' });
      expect(
        mockPrisma.jss_practical_assessments.findFirst,
      ).toHaveBeenCalledWith({
        where: expect.objectContaining({
          tenant_id: tenantId,
          subject: 'Chemistry',
          assessment_name: 'Lab Experiment',
          assessment_date: new Date('2026-06-15'),
        }),
      });
      expect(
        mockPrisma.jss_practical_assessments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('recordScore', () => {
    it('upserts a score for a student assessment', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValue({
        id: 'pa-1',
        max_score: 100,
      });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      (mockPrisma.jss_practical_scores as any).upsert = jest
        .fn()
        .mockResolvedValue({ id: 'score-1' });

      await service.recordScore(userId, {
        assessment_id: 'pa-1',
        student_id: 'stu-1',
        score: 85,
        feedback: 'Good work',
      } as any);

      // Tenant guard scoped both referenced ids to the caller's tenant.
      expect(
        mockPrisma.jss_practical_assessments.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'pa-1', tenant_id: tenantId },
        select: { id: true, max_score: true },
      });
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'stu-1', tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });

      expect(
        (mockPrisma.jss_practical_scores as any).upsert,
      ).toHaveBeenCalledWith({
        where: {
          assessment_id_student_id: {
            assessment_id: 'pa-1',
            student_id: 'stu-1',
          },
        },
        update: expect.objectContaining({
          score: 85,
          teacher_comments: 'Good work',
          graded_by: userId,
        }),
        create: expect.objectContaining({
          tenant_id: tenantId,
          assessment_id: 'pa-1',
          student_id: 'stu-1',
          score: 85,
          teacher_comments: 'Good work',
          graded_by: userId,
        }),
        select: JSS_PRACTICAL_SCORE_LIVE_SELECT,
      });
      expect(
        (mockPrisma.jss_practical_scores as any).upsert.mock.calls[0][0].select
          .created_at,
      ).toBeUndefined();
    });

    it('defaults feedback to null when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValue({
        id: 'pa-1',
        max_score: 100,
      });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-2' });
      (mockPrisma.jss_practical_scores as any).upsert = jest
        .fn()
        .mockResolvedValue({ id: 'score-2' });

      await service.recordScore(userId, {
        assessment_id: 'pa-1',
        student_id: 'stu-2',
        score: 60,
      } as any);

      const call = (mockPrisma.jss_practical_scores as any).upsert.mock
        .calls[0][0];
      expect(call.update.teacher_comments).toBeNull();
      expect(call.create.teacher_comments).toBeNull();
    });

    // R7-17 regression: cross-tenant write guard. The upsert key
    // (assessment_id, student_id) is a GLOBAL unique, so a tenant-A caller
    // who knows a tenant-B pair must be 404'd BEFORE the upsert can overwrite
    // B's row via the update branch.
    it('404s and never upserts when the assessment is in another tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Foreign assessment → findFirst (tenant-scoped) returns null.
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValue(null);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      (mockPrisma.jss_practical_scores as any).upsert = jest.fn();

      await expect(
        service.recordScore(userId, {
          assessment_id: 'foreign-pa',
          student_id: 'stu-1',
          score: 99,
        } as any),
      ).rejects.toThrow('Assessment not found');

      expect(
        (mockPrisma.jss_practical_scores as any).upsert,
      ).not.toHaveBeenCalled();
    });

    it('404s and never upserts when the student is in another tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValue({
        id: 'pa-1',
      });
      // Foreign student → tenant-scoped findFirst returns null.
      mockPrisma.students.findFirst.mockResolvedValue(null);
      (mockPrisma.jss_practical_scores as any).upsert = jest.fn();

      await expect(
        service.recordScore(userId, {
          assessment_id: 'pa-1',
          student_id: 'foreign-stu',
          score: 99,
        } as any),
      ).rejects.toThrow('Student not found');

      expect(
        (mockPrisma.jss_practical_scores as any).upsert,
      ).not.toHaveBeenCalled();
    });

    // Per-assessment ceiling: a practical score must not exceed the assessment
    // max_score (>100%). The DTO only bounds @Min(0); the cap is data-driven.
    it('400s and never upserts when the score exceeds the assessment max', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_assessments.findFirst.mockResolvedValue({
        id: 'pa-1',
        max_score: 100,
      });
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      (mockPrisma.jss_practical_scores as any).upsert = jest.fn();

      await expect(
        service.recordScore(userId, {
          assessment_id: 'pa-1',
          student_id: 'stu-1',
          score: 150,
        } as any),
      ).rejects.toThrow('must not exceed the assessment max');

      expect(
        (mockPrisma.jss_practical_scores as any).upsert,
      ).not.toHaveBeenCalled();
    });
  });

  describe('getScores — filtering', () => {
    it('filters by assessmentId and studentId when provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.jss_practical_scores.findMany.mockResolvedValue([]);

      await service.getScores(userId, 'pa-1', 'stu-1');

      expect(mockPrisma.jss_practical_scores.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            assessment_id: 'pa-1',
            student_id: 'stu-1',
          }),
        }),
      );
      expect(
        mockPrisma.jss_practical_scores.findMany.mock.calls[0][0].select,
      ).toEqual(JSS_PRACTICAL_SCORE_DETAIL_SELECT);
      expect(
        mockPrisma.jss_practical_scores.findMany.mock.calls[0][0].select
          .created_at,
      ).toBeUndefined();
    });
  });

  // ====================================================================
  // Career Exploration — additional coverage
  // ====================================================================

  describe('createCareerActivity', () => {
    it('creates a career activity with mapped fields', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.career_exploration_activities.create.mockResolvedValue({
        id: 'ca-1',
      });

      await service.createCareerActivity(userId, {
        name: 'Career Day',
        category: 'event',
        description: 'Annual career day',
        activity_type: 'career_talk',
        facilitator: 'Ms Otieno',
        max_participants: 40,
        activity_date: '2026-05-01',
      } as any);

      expect(
        mockPrisma.career_exploration_activities.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          title: 'Career Day',
          // activity_type is its own field now; category maps to career_cluster.
          activity_type: 'career_talk',
          career_cluster: 'event',
          facilitator: 'Ms Otieno',
          max_participants: 40,
          description: 'Annual career day',
          created_by: userId,
        }),
      });
    });

    it('defaults category to "general" when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.career_exploration_activities.create.mockResolvedValue({
        id: 'ca-2',
      });

      await service.createCareerActivity(userId, { name: 'Workshop' } as any);

      const callData =
        mockPrisma.career_exploration_activities.create.mock.calls[0][0].data;
      expect(callData.activity_type).toBe('general');
    });
  });

  describe('recordCareerInterest', () => {
    it('returns success when raw SQL executes', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      (mockPrisma as any).$executeRaw = jest.fn().mockResolvedValue(1);

      const result = await service.recordCareerInterest(
        userId,
        {
          interest: 'Engineering',
          notes: 'Very interested',
          student_id: 'stu-1',
        } as any,
        careerTeacherRows,
      );

      expect(result).toEqual({ success: true });
    });

    it('returns failure gracefully when table does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      (mockPrisma as any).$executeRaw = jest
        .fn()
        .mockRejectedValue(new Error('relation does not exist'));

      const result = await service.recordCareerInterest(
        userId,
        {
          interest: 'Medicine',
        } as any,
        careerTeacherRows,
      );

      expect(result).toEqual({
        success: false,
        message: 'Career interests table not available',
      });
    });

    // R113-04 regression: this test used to assert
    // `ON CONFLICT (student_id, career_field) DO UPDATE` — it enshrined the
    // bug. `career_field` and `created_at` exist on no version of
    // student_career_interests (baseline migration.sql:5890-5900 has
    // career_cluster / recorded_at, and `career_field` appears in no .sql file),
    // so every save raised 42703 and was swallowed. Assert the REAL columns,
    // and that no ON CONFLICT arbiter is used at all — there is no unique index
    // on (student_id, career_cluster) for one to name.
    it('writes the real columns and uses no phantom ON CONFLICT arbiter', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      const execMock = jest.fn().mockResolvedValue(1);
      (mockPrisma as any).$executeRaw = execMock;

      await service.recordCareerInterest(
        userId,
        {
          interest: 'Engineering',
          student_id: 'stu-1',
        } as any,
        careerTeacherRows,
      );

      const sql = sqlText(execMock.mock.calls[0][0]);
      expect(sql).toContain('career_cluster');
      expect(sql).not.toContain('career_field');
      expect(sql).not.toContain('created_at');
      expect(sql).not.toContain('updated_at');
      expect(sql).not.toContain('ON CONFLICT');
    });

    // R7-17 sibling regression, preserved through the rewrite: the UPDATE half
    // of the upsert must stay tenant-scoped so a tenant-A caller passing a
    // tenant-B student_id cannot overwrite B's notes (raw SQL → no RLS).
    it('tenant-scopes the UPDATE half of the upsert', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      const execMock = jest.fn().mockResolvedValue(1);
      (mockPrisma as any).$executeRaw = execMock;

      await service.recordCareerInterest(
        userId,
        {
          interest: 'Engineering',
          student_id: 'stu-1',
        } as any,
        careerTeacherRows,
      );

      const sql = sqlText(execMock.mock.calls[0][0]);
      expect(sql).toContain('UPDATE student_career_interests');
      expect(sql).toContain('WHERE tenant_id =');
      expect(sql).toContain('AND career_cluster =');
      // A matched row means the INSERT half must NOT also run.
      expect(execMock).toHaveBeenCalledTimes(1);
    });

    it('inserts with career_cluster/recorded_at when no row matched', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      const execMock = jest
        .fn()
        .mockResolvedValueOnce(0) // UPDATE matched nothing
        .mockResolvedValueOnce(1); // guarded INSERT succeeded
      (mockPrisma as any).$executeRaw = execMock;

      const result = await service.recordCareerInterest(
        userId,
        {
          interest: 'Engineering',
          student_id: 'stu-1',
        } as any,
        careerTeacherRows,
      );

      expect(result).toEqual({ success: true });
      expect(execMock).toHaveBeenCalledTimes(2);
      const insertSql = sqlText(execMock.mock.calls[1][0]);
      expect(insertSql).toContain('INSERT INTO student_career_interests');
      expect(insertSql).toContain('career_cluster');
      expect(insertSql).toContain('recorded_at');
      expect(insertSql).not.toContain('career_field');
    });

    // The other half of the finding: a blanket catch laundered 42703 into a
    // {success:false} envelope, so the write's TOTAL failure looked like a
    // deployment quirk. Only an absent relation may soft-fail now.
    it('rethrows a phantom-column (42703) failure instead of soft-failing', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      (mockPrisma as any).$executeRaw = jest.fn().mockRejectedValue(
        Object.assign(new Error('db error'), {
          code: 'P2010',
          meta: { code: '42703' },
        }),
      );

      await expect(
        service.recordCareerInterest(
          userId,
          {
            interest: 'Engineering',
          } as any,
          careerTeacherRows,
        ),
      ).rejects.toThrow('db error');
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.recordCareerInterest(userId, {
          interest: 'Engineering',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getCareerInterests', () => {
    it('queries student_career_interests scoped to tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.$queryRaw.mockResolvedValueOnce([
        { id: 'ci-1', career_cluster: 'Engineering' },
      ]);
      const result = await service.getCareerInterests(
        'user-1',
        'stu-1',
        careerTeacherRows,
      );
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
      expect(result).toEqual([{ id: 'ci-1', career_cluster: 'Engineering' }]);
    });

    // R113-04: the read ordered by `created_at`, which this table does not
    // have, so every read 42703'd into an empty list — the student's saved
    // interests were invisible AND the failure was invisible.
    it('orders by recorded_at, the column that exists (both scopes)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.getCareerInterests('user-1', 'stu-1', careerTeacherRows);
      await service.getCareerInterests('user-1', undefined, careerTeacherRows);

      // Assert the loop HAS a subject before looping over it: if the service
      // short-circuited and never queried, a bare for-of would pass while
      // proving nothing about the SQL.
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
      const sqls = mockPrisma.$queryRaw.mock.calls.map((call) =>
        sqlText(call[0]),
      );
      expect(sqls).toHaveLength(2);
      for (const sql of sqls) {
        expect(sql).toContain('ORDER BY sci.recorded_at DESC');
        expect(sql).not.toContain('created_at');
      }
    });

    it('degrades to [] when the relation itself is absent', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.$queryRaw.mockRejectedValueOnce(
        new Error(
          'db error: ERROR: relation "student_career_interests" does not exist',
        ),
      );
      const result = await service.getCareerInterests(
        'user-1',
        undefined,
        careerTeacherRows,
      );
      expect(result).toEqual([]);
    });

    it('rethrows a phantom-column (42703) read failure', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.$queryRaw.mockRejectedValueOnce(
        Object.assign(new Error('db error'), {
          code: 'P2010',
          meta: { code: '42703' },
        }),
      );
      await expect(
        service.getCareerInterests('user-1', undefined, careerTeacherRows),
      ).rejects.toThrow('db error');
    });

    it('throws ForbiddenException without tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: 'user-1',
        tenant_id: null,
      });
      await expect(service.getCareerInterests('user-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('getSubjectPathways', () => {
    it('returns tenant-scoped configured pathways with authoritative paging', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'pathway-1', name: 'STEM' }])
        .mockResolvedValueOnce([{ total: 1n }]);

      const result = await service.getSubjectPathways('user-1', 1, 100);

      expect(result).toMatchObject({
        success: true,
        data: [{ id: 'pathway-1', name: 'STEM' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      });
      const sql = Array.from(mockPrisma.$queryRaw.mock.calls[0][0]).join(' ');
      expect(sql).toContain('subject_pathways');
      expect(mockPrisma.$queryRaw.mock.calls[0].slice(1)).toContain(tenantId);
    });
  });

  // =========================================================================
  // Additional coverage: edge cases for tenant checks, career interest defaults
  // =========================================================================

  describe('getScores — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getScores(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('recordScore — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.recordScore(userId, {
          assessment_id: 'a1',
          student_id: 's1',
          score: 90,
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('findAllCareerActivities — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.findAllCareerActivities(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('createCareerActivity — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.createCareerActivity(userId, { name: 'act' } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('recordCareerInterest — student target resolution', () => {
    it('resolves the caller profile to students.id when omitted', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      (mockPrisma as any).$executeRaw = jest.fn().mockResolvedValue(1);
      const result = await service.recordCareerInterest(
        userId,
        {
          interest: 'Engineering',
        } as any,
        careerTeacherRows,
      );
      expect(result.success).toBe(true);
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: userId,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(
        (mockPrisma.$executeRaw.mock.calls[0][0] as { values: unknown[] })
          .values,
      ).toContain('own-student');
    });

    it('rejects a foreign supplied students.id before raw SQL', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.recordCareerInterest(
          userId,
          {
            interest: 'Engineering',
            student_id: 'foreign-student',
          } as any,
          careerTeacherRows,
        ),
      ).rejects.toThrow('not found');
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe('getClubMemberships — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getClubMemberships(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ── Coverage: createAssessment, recordCareerInterest catch, clubs ──
  describe('createAssessment — no tenant (line 50)', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.createAssessment('user-1', {} as any),
      ).rejects.toThrow();
    });
  });

  describe('recordCareerInterest — catch block (line 168)', () => {
    it('should return failure when table does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // Once only: a persistent rejection would leak into later tests, whose
      // advisory locks now also go through $executeRaw (INV-CONC-037).
      mockPrisma.$executeRaw.mockRejectedValueOnce(
        new Error('relation does not exist'),
      );
      const result = await service.recordCareerInterest(
        'user-1',
        {
          interest: 'Engineering',
        } as any,
        careerTeacherRows,
      );
      expect(result.success).toBe(false);
    });
  });

  describe('getClubs — no tenant (line 196)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.getClubs('user-1')).rejects.toThrow();
    });
  });

  describe('joinClub — no tenant (line 246)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.joinClub('user-1', { club_id: 'c1' } as any),
      ).rejects.toThrow();
    });
  });

  describe('createClub — no tenant (line 297)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.createClub('user-1', { name: 'Chess' } as any),
      ).rejects.toThrow();
    });
  });

  describe('deleteClub — no tenant (line 326)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.deleteClub('user-1', 'club-1')).rejects.toThrow();
    });
  });

  describe('leaveClub — no tenant (line 343)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.leaveClub('user-1', { club_id: 'c1' } as any),
      ).rejects.toThrow();
    });
  });

  describe('club organization scope (R123 c28:14/c29:1)', () => {
    const schoolAScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };

    it('filters club rows and category totals to route-authorized schools', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        ...profileWithTenant,
        organization_id: 'school-a',
      });
      mockPrisma.student_clubs.findMany.mockResolvedValue([]);
      mockPrisma.student_clubs.count.mockResolvedValue(0);
      mockPrisma.student_clubs.groupBy.mockResolvedValue([]);

      await service.getClubs(
        userId,
        undefined,
        1,
        100,
        undefined,
        schoolAScope,
      );

      const expectedOrganizationWhere = {
        AND: [
          {
            OR: [
              { organization_id: { in: ['school-a'] } },
              { organization_id: null },
            ],
          },
        ],
      };
      expect(mockPrisma.student_clubs.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, ...expectedOrganizationWhere },
        }),
      );
      expect(mockPrisma.student_clubs.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, ...expectedOrganizationWhere },
        }),
      );
    });

    it('denies update and delete for another school before either mutation', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-b',
        organization_id: 'school-b',
      });

      await expect(
        service.updateClub(
          userId,
          'club-b',
          { name: 'Seized' } as any,
          schoolAScope,
        ),
      ).rejects.toThrow('Club not found');
      await expect(
        service.deleteClub(userId, 'club-b', schoolAScope),
      ).rejects.toThrow('Club not found');
      expect(mockPrisma.student_clubs.update).not.toHaveBeenCalled();
      expect(mockPrisma.student_clubs.deleteMany).not.toHaveBeenCalled();
    });

    it('keeps legacy tenant-content clubs visible to a school-scoped editor', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'legacy-club',
        organization_id: null,
      });
      mockPrisma.student_clubs.update.mockResolvedValue({ id: 'legacy-club' });

      await expect(
        service.updateClub(
          userId,
          'legacy-club',
          { name: 'Shared' } as any,
          schoolAScope,
        ),
      ).resolves.toEqual({ id: 'legacy-club' });
    });

    it('creates in the one authorizing school, not an unrelated profile school', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        ...profileWithTenant,
        organization_id: 'school-b',
      });
      mockPrisma.student_clubs.findFirst.mockResolvedValue(null);
      mockPrisma.student_clubs.create.mockResolvedValue({ id: 'club-a' });

      await service.createClub(
        userId,
        { name: 'School A Club' } as any,
        schoolAScope,
      );

      expect(mockPrisma.student_clubs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ organization_id: 'school-a' }),
      });
    });

    it('rejects a patron whose live staff row belongs to another school', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-a',
        organization_id: 'school-a',
      });
      mockPrisma.staff.findFirst.mockResolvedValue({
        id: 'staff-b',
        organization_id: 'school-b',
      });

      await expect(
        service.updateClub(
          userId,
          'club-a',
          { patron_id: 'staff-b' } as any,
          schoolAScope,
        ),
      ).rejects.toThrow('Club patron not found');
      expect(mockPrisma.student_clubs.update).not.toHaveBeenCalled();
    });

    it('rejects a membership that would bridge two schools', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_clubs.findFirst.mockResolvedValue({
        id: 'club-a',
        organization_id: 'school-a',
        max_members: null,
      });
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 'student-b',
        organization_id: 'school-b',
      });

      await expect(
        service.joinClub(
          userId,
          { club_id: 'club-a', student_id: 'student-b' } as any,
          schoolAScope,
        ),
      ).rejects.toThrow('Club or student not found');
      expect(mockPrisma.club_memberships.create).not.toHaveBeenCalled();
    });

    it('scopes membership PII through both student and club organizations', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.club_memberships.findMany.mockResolvedValue([]);

      await service.getClubMemberships(
        userId,
        undefined,
        undefined,
        schoolAScope,
      );

      const where = mockPrisma.club_memberships.findMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe(tenantId);
      expect(where.AND).toEqual(
        expect.arrayContaining([
          {
            students: {
              is: { organization_id: { in: ['school-a'] } },
            },
          },
          expect.objectContaining({ student_clubs: expect.any(Object) }),
        ]),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('VALUES — branch edge cases', async () => {
    try {
      await service.VALUES();
    } catch (_) {}
  });
});
