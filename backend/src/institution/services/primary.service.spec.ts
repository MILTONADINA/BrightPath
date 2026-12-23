import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PrimaryService } from './primary.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PrimaryService', () => {
  let service: PrimaryService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    profiles: { findUnique: jest.fn() },
    kcpe_prep_modules: {
      findMany: jest.fn(),
      findFirst: jest.fn().mockResolvedValue({ id: 'mod-1' }),
      count: jest.fn().mockResolvedValue(0),
    },
    kcpe_student_progress: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
      aggregate: jest.fn().mockResolvedValue({ _avg: { score: null } }),
    },
    students: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    reading_levels: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    staff: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    guardians: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrimaryService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrimaryService>(PrimaryService);
    jest.clearAllMocks();
    // R92: reading-assessment dedup defaults to "no prior row" so existing
    // create-path tests are unaffected; the dedup test overrides this.
    mockPrisma.reading_levels.findFirst.mockResolvedValue(null);
    // SEC-F8-SIB: default caller holds tenant-wide staff rows (no school).
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: null },
      { role: 'admin', organization_id: null },
    ]);
  });

  it('findAllModules scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);
    await service.findAllModules(userId);
    expect(mockPrisma.kcpe_prep_modules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('findAllModules throws ForbiddenException without tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      id: userId,
      tenant_id: null,
    });
    await expect(service.findAllModules(userId)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('getProgress scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_student_progress.findMany.mockResolvedValue([]);
    await service.getProgress(userId);
    expect(mockPrisma.kcpe_student_progress.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('getProgress: student projection is a narrow select excluding PII', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_student_progress.findMany.mockResolvedValue([]);
    await service.getProgress(userId);
    const arg = mockPrisma.kcpe_student_progress.findMany.mock.calls[0][0];
    const students = arg.include.students;
    // Whole-row include leak is gone; clamped select (TEACHER/STUDENT-exposed).
    expect(students.include).toBeUndefined();
    expect(students.select).toEqual({
      id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
      profiles: { select: { full_name: true } },
    });
    for (const banned of [
      'date_of_birth',
      'national_id',
      'guardian_name',
      'guardian_email',
      'guardian_phone',
      'notes',
      'special_needs',
    ]) {
      expect(students.select[banned]).toBeUndefined();
    }
  });

  it('getStats returns tenant-scoped statistics', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);
    mockPrisma.kcpe_prep_modules.count.mockResolvedValue(3);
    mockPrisma.kcpe_student_progress.count.mockResolvedValue(10);
    mockPrisma.kcpe_student_progress.aggregate.mockResolvedValue({
      _avg: { score: 72 },
      _count: 10,
    });
    // Per-subject averages come back from a full-set GROUP BY (no row cap).
    mockPrisma.$queryRaw.mockResolvedValue([
      { subject: 'Maths', avg_score: 90 },
      { subject: 'Science', avg_score: 40 },
    ]);
    mockPrisma.students.count.mockResolvedValue(5);
    const result = await service.getStats(userId);
    // top/weakest are derived from real per-subject averages, not hardcoded.
    expect(result.topSubject).toBe('Maths');
    expect(result.weakestSubject).toBe('Science');
  });

  it('getStats returns null top/weakest when no scored progress', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.count.mockResolvedValue(0);
    mockPrisma.kcpe_student_progress.aggregate.mockResolvedValue({
      _avg: { score: null },
      _count: 0,
    });
    mockPrisma.$queryRaw.mockResolvedValue([]);
    const result = await service.getStats(userId);
    expect(result.topSubject).toBeNull();
    expect(result.weakestSubject).toBeNull();
  });

  it('getStats skips rows with no subject and tolerates null averages; ranks a middling subject', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.count.mockResolvedValue(3);
    mockPrisma.kcpe_student_progress.aggregate.mockResolvedValue({
      _avg: { score: 60 },
      _count: 4,
    });
    // Full-set per-subject averages (already grouped DB-side).
    mockPrisma.$queryRaw.mockResolvedValue([
      // No subject → `if (!r.subject) continue`
      { subject: null, avg_score: 99 },
      // Null average → `Number(r.avg_score) || 0` falls to 0 → weakest
      { subject: 'English', avg_score: null },
      // Top
      { subject: 'Maths', avg_score: 95 },
      // Middle: not > topAvg and not < weakestAvg → both if-false arms
      { subject: 'Kiswahili', avg_score: 60 },
    ]);
    mockPrisma.students.count.mockResolvedValue(2);
    const result = await service.getStats(userId);
    // Maths (95) is top, English (0 from null average) is weakest.
    expect(result.topSubject).toBe('Maths');
    expect(result.weakestSubject).toBe('English');
  });

  // LOCK (sample-then-aggregate): top/weakest must come from a full-set
  // GROUP BY AVG(score) in SQL, NOT a capped findMany sample. This guards the
  // ranking for any tenant with more progress rows than the old take:1000 cap.
  it('getStats ranks over the FULL set via GROUP BY with no row cap and coerces Decimal averages', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.count.mockResolvedValue(4);
    mockPrisma.kcpe_student_progress.aggregate.mockResolvedValue({
      _avg: { score: 65 },
      _count: 5000,
    });
    // AVG(score) returns Decimal-as-string from $queryRaw — must be coerced.
    mockPrisma.$queryRaw.mockResolvedValue([
      { subject: 'Science', avg_score: '88.50' },
      { subject: 'Kiswahili', avg_score: '42.00' },
    ]);

    const result = await service.getStats(userId);
    expect(result.topSubject).toBe('Science');
    expect(result.weakestSubject).toBe('Kiswahili');

    // The aggregate path is the raw GROUP BY — never the capped sample findMany.
    expect(mockPrisma.kcpe_student_progress.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);

    const [strings, ...values] = mockPrisma.$queryRaw.mock.calls[0];
    const rawSql = Array.from(strings as string[]).join(' ');
    expect(rawSql).toMatch(/GROUP BY\s+m\.subject/i);
    expect(rawSql).toMatch(/AVG\(p\.score\)/i);
    // No row cap anywhere on the aggregate path.
    expect(rawSql).not.toMatch(/\bLIMIT\b/i);
    // Tenant scoping is carried as a bound parameter, not inlined.
    expect(values).toContain(tenantId);
  });

  it('getReadingLevels scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.reading_levels.findMany.mockResolvedValue([]);
    await service.getReadingLevels(userId);
    expect(mockPrisma.reading_levels.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('recordReadingAssessment scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-1' });
    await service.recordReadingAssessment(userId, {
      student_id: 's1',
      level: 'A',
      words_per_minute: 50,
    });
    expect(mockPrisma.reading_levels.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('returns the concurrent winner after an atomic same-id reading create race', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    const existing = {
      id: '00000000-0000-4000-8000-000000000201',
      tenant_id: tenantId,
    };
    mockPrisma.reading_levels.create.mockRejectedValueOnce({ code: 'P2002' });
    mockPrisma.reading_levels.findFirst.mockResolvedValue(existing);

    const result = await service.recordReadingAssessment(userId, {
      id: existing.id,
      student_id: 's1',
      level: 'A',
      date: '2026-06-01',
    });

    expect(result).toEqual(existing);
    expect(mockPrisma.reading_levels.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ id: existing.id, tenant_id: tenantId }),
    });
    expect(mockPrisma.reading_levels.findFirst).toHaveBeenCalledWith({
      where: { id: existing.id, tenant_id: tenantId },
    });
  });

  it('preserves two same-day reading assessments with distinct replay ids', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.reading_levels.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000201' });
    mockPrisma.reading_levels.create
      .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000201' })
      .mockResolvedValueOnce({ id: '00000000-0000-4000-8000-000000000202' });

    const first = await service.recordReadingAssessment(userId, {
      id: '00000000-0000-4000-8000-000000000201',
      student_id: 's1',
      reading_level: 'level-one-tag',
      assessment_date: '2026-06-01',
    });
    const second = await service.recordReadingAssessment(userId, {
      id: '00000000-0000-4000-8000-000000000202',
      student_id: 's1',
      reading_level: 'level-two-tag',
      assessment_date: '2026-06-01',
    });

    expect(first.id).toBe('00000000-0000-4000-8000-000000000201');
    expect(second.id).toBe('00000000-0000-4000-8000-000000000202');
    expect(mockPrisma.reading_levels.create).toHaveBeenCalledTimes(2);
    expect(
      mockPrisma.reading_levels.create.mock.calls.map(
        ([arg]) => arg.data.reading_level,
      ),
    ).toEqual(['level-one-tag', 'level-two-tag']);
  });

  // The DTO whitelists reading_level/fluency_wpm/accuracy_percent/
  // comprehension_score/assessment_date — the service must read those names
  // (not the legacy level/fluency/accuracy/date) and write them to the columns.
  describe('recordReadingAssessment — DTO field names', () => {
    it('maps reading_level/fluency_wpm/accuracy_percent/comprehension_score', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-1' });

      await service.recordReadingAssessment(userId, {
        student_id: 's1',
        assessment_date: '2026-05-01',
        reading_level: 'fluent',
        fluency_wpm: 90,
        accuracy_percent: 88,
        comprehension_score: 75,
        notes: 'great progress',
      });

      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: userId, tenant_id: tenantId },
      });
      expect(mockPrisma.reading_levels.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          assessment_date: new Date('2026-05-01'),
          reading_level: 'fluent',
          fluency_wpm: 90,
          accuracy_percent: 88,
          comprehension_score: 75,
          notes: 'great progress',
          assessed_by: 'staff-1',
        }),
      });
    });

    it('defaults assessment_date to now when omitted (no Invalid Date)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-1' });

      await service.recordReadingAssessment(userId, {
        student_id: 's1',
        reading_level: 'beginner',
      });

      const arg = mockPrisma.reading_levels.create.mock.calls[0][0];
      expect(arg.data.assessment_date).toBeInstanceOf(Date);
      expect(isNaN(arg.data.assessment_date.getTime())).toBe(false);
    });

    it('rejects an invalid assessment_date and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });

      await expect(
        service.recordReadingAssessment(userId, {
          student_id: 's1',
          reading_level: 'fluent',
          assessment_date: 'not-a-date',
        }),
      ).rejects.toThrow('Invalid assessment_date');
      expect(mockPrisma.reading_levels.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllModules — subject filter', () => {
    it('should filter by subject when provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);
      await service.findAllModules(userId, 'Mathematics');
      expect(mockPrisma.kcpe_prep_modules.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ subject: 'Mathematics' }),
        }),
      );
    });

    it('should not filter when subject is "All Subjects"', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);
      await service.findAllModules(userId, 'All Subjects');
      const call = mockPrisma.kcpe_prep_modules.findMany.mock.calls[0][0];
      expect(call.where.subject).toBeUndefined();
    });
  });

  describe('getProgress — with studentId', () => {
    it('should filter by studentId when provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.kcpe_student_progress.findMany.mockResolvedValue([]);
      await service.getProgress(userId, 'student-2');
      expect(mockPrisma.kcpe_student_progress.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 'student-2' }),
        }),
      );
    });

    it('should throw when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getProgress(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('updateProgress', () => {
    it('should upsert student progress', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // No student_id supplied → the caller upserts their OWN resolved row.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-s' });
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'mod-1' });
      (mockPrisma.kcpe_student_progress as any).upsert = jest
        .fn()
        .mockResolvedValue({ id: 'prog-1' });

      const result = await service.updateProgress(userId, {
        moduleId: 'mod-1',
        score: 85,
      });

      expect(result).toEqual({ id: 'prog-1' });
    });

    // The DTO whitelists progress_percentage/is_complete (not `score`).
    // Toggling to in_progress must persist the percent into `score`, set
    // status='in_progress', clear completed_at, and NOT bump attempts.
    it('maps progress_percentage→score, derives in_progress, no attempt bump', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-s' });
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'm1' });
      mockPrisma.kcpe_student_progress.upsert.mockResolvedValue({ id: 'p' });

      await service.updateProgress(userId, {
        module_id: 'm1',
        progress_percentage: 50,
        is_complete: false,
      });

      const arg = mockPrisma.kcpe_student_progress.upsert.mock.calls[0][0];
      expect(arg.update).toEqual({
        score: 50,
        status: 'in_progress',
        completed_at: null,
      });
      expect(arg.create).toMatchObject({
        score: 50,
        status: 'in_progress',
        completed_at: null,
        attempts: 0,
      });
    });

    // is_complete:true → status='completed', completed_at set, attempts bumped.
    it('maps is_complete→completed, sets completed_at, bumps attempts', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-s' });
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'm1' });
      mockPrisma.kcpe_student_progress.upsert.mockResolvedValue({ id: 'p' });

      await service.updateProgress(userId, {
        module_id: 'm1',
        progress_percentage: 100,
        is_complete: true,
      });

      const arg = mockPrisma.kcpe_student_progress.upsert.mock.calls[0][0];
      expect(arg.update.status).toBe('completed');
      expect(arg.update.completed_at).toBeInstanceOf(Date);
      expect(arg.update.attempts).toEqual({ increment: 1 });
      expect(arg.create.attempts).toBe(1);
    });

    it('should throw when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.updateProgress(userId, {})).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('getStats — throws without tenant', () => {
    it('should throw ForbiddenException when no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getStats(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('getReadingLevels — throws without tenant', () => {
    it('should throw ForbiddenException when no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getReadingLevels(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('recordReadingAssessment — fallback staff id', () => {
    it('should store null assessed_by when no staff record found', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-1' });

      await service.recordReadingAssessment(userId, {
        studentId: 's1',
        date: '2026-04-01',
        level: 'B',
        fluency: 120,
        accuracy: 95,
      });

      // assessed_by is a staff FK; userId is a profiles.id and must not be
      // written when the caller has no staff row (would violate the FK).
      expect(mockPrisma.reading_levels.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ assessed_by: null }),
        }),
      );
    });

    // R16-01 (sweep): the reading-assessment create writes a client-supplied
    // studentId; getReadingLevels's students include join leaks PII, so a
    // foreign-tenant id must 404 before the write.
    it('R16-01: rejects a foreign-tenant studentId and never creates', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.recordReadingAssessment(userId, { studentId: 'foreign-s' }),
      ).rejects.toThrow('not found');
      expect(mockPrisma.reading_levels.create).not.toHaveBeenCalled();
    });
  });

  // R16-01 (sweep): updateProgress upserts on (student_id, module_id); when a
  // client supplies a foreign studentId it must 404 before the upsert.
  describe('updateProgress R16-01 FK guard', () => {
    it('rejects a foreign-tenant studentId and never upserts', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.updateProgress(userId, {
          studentId: 'foreign-s',
          moduleId: 'm1',
          score: 50,
        }),
      ).rejects.toThrow('not found');
      expect(mockPrisma.kcpe_student_progress.upsert).not.toHaveBeenCalled();
    });
  });

  // R62 horizontal-IDOR: the @Roles(STUDENT, TEACHER) PATCH route upserts on the
  // global (student_id, module_id) key. A STUDENT supplying a classmate's
  // in-tenant students.id must be rejected (own-record-only) and never upsert,
  // while a TEACHER (staff) may write any in-tenant student's record.
  describe('updateProgress R62 own-record-only IDOR guard', () => {
    it('rejects a STUDENT clobbering an in-tenant classmate and never upserts', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // assertStudentInTenant → in-tenant (passes); self-check → not the caller.
      mockPrisma.students.findFirst
        .mockResolvedValueOnce({ id: 'classmate-s' }) // tenant membership
        .mockResolvedValueOnce(null); // validateParentChildAccess self-check
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.guardians.findFirst.mockResolvedValue(null);

      await expect(
        service.updateProgress(userId, {
          studentId: 'classmate-s',
          moduleId: 'm1',
          score: 99,
        }),
      ).rejects.toThrow("You can only access your own children's data");
      expect(mockPrisma.kcpe_student_progress.upsert).not.toHaveBeenCalled();
    });

    it('allows a STUDENT to upsert their OWN record', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // tenant membership + self-check both resolve the caller's own row.
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'self-s' });
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'm1' });
      mockPrisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      mockPrisma.kcpe_student_progress.upsert.mockResolvedValue({ id: 'p1' });

      const result = await service.updateProgress(userId, {
        studentId: 'self-s',
        moduleId: 'm1',
        score: 80,
      });
      expect(result).toEqual({ id: 'p1' });
      expect(mockPrisma.kcpe_student_progress.upsert).toHaveBeenCalled();
    });

    it('allows a TEACHER (staff override) to upsert any in-tenant student', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'pupil-s' });
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'm1' });
      mockPrisma.kcpe_student_progress.upsert.mockResolvedValue({ id: 'p2' });

      const result = await service.updateProgress(
        userId,
        { studentId: 'pupil-s', moduleId: 'm1', score: 70 },
        ['teacher'],
      );
      expect(result).toEqual({ id: 'p2' });
      expect(mockPrisma.kcpe_student_progress.upsert).toHaveBeenCalled();
    });
  });

  // R75: updateProgress upserts on (student_id, module_id) and getProgress's
  // include:{kcpe_prep_modules} leaks a foreign module definition. The module FK
  // must be tenant-validated BEFORE the upsert — and unconditionally, since a
  // STUDENT omitting student_id skips the student guard entirely.
  describe('updateProgress R75 module FK guard', () => {
    it('rejects a foreign-tenant module_id and never upserts (no student_id)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // No student_id supplied → student guard skipped; module is foreign.
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue(null);

      await expect(
        service.updateProgress(userId, {
          moduleId: 'foreign-module',
          score: 50,
        }),
      ).rejects.toThrow('not found');

      expect(mockPrisma.kcpe_prep_modules.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-module', tenant_id: tenantId },
        select: { id: true },
      });
      expect(mockPrisma.kcpe_student_progress.upsert).not.toHaveBeenCalled();
    });
  });

  // Progress rows key on students.id (students.profile_id → profiles.id), NOT
  // the auth id in userId. The module embed / upsert must resolve that id, or a
  // STUDENT's own progress silently never matches (empty embed) and an omitted
  // student_id writes an invalid FK (500).
  describe('caller students.id resolution (auth-id mismatch)', () => {
    it('findAllModules embeds progress keyed on the resolved students.id, not the auth id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'stud-99' });
      mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);

      await service.findAllModules(userId);

      const arg = mockPrisma.kcpe_prep_modules.findMany.mock.calls[0][0];
      expect(arg.include.kcpe_student_progress.where.student_id).toBe(
        'stud-99',
      );
      expect(arg.include.kcpe_student_progress.where.student_id).not.toBe(
        userId,
      );
      // Resolution scopes to the caller's own profile + tenant, excludes soft-deleted.
      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
        where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
    });

    it('findAllModules uses a no-match sentinel when the caller has no students row (staff)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);
      mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);

      await service.findAllModules(userId);

      const arg = mockPrisma.kcpe_prep_modules.findMany.mock.calls[0][0];
      expect(arg.include.kcpe_student_progress.where.student_id).toBe(
        '00000000-0000-0000-0000-000000000000',
      );
    });

    it('updateProgress without student_id upserts against the resolved students.id, not the auth id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({ id: 'own-s' });
      mockPrisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'm1' });
      mockPrisma.kcpe_student_progress.upsert.mockResolvedValue({ id: 'p' });

      await service.updateProgress(userId, { module_id: 'm1', score: 60 });

      const arg = mockPrisma.kcpe_student_progress.upsert.mock.calls[0][0];
      expect(arg.where.student_id_module_id.student_id).toBe('own-s');
      expect(arg.where.student_id_module_id.student_id).not.toBe(userId);
      expect(arg.create.student_id).toBe('own-s');
    });

    it('updateProgress without student_id 404s when the caller has no students row (no FK-violation 500)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue(null);

      await expect(
        service.updateProgress(userId, { module_id: 'm1', score: 60 }),
      ).rejects.toThrow('Student record not found');
      expect(mockPrisma.kcpe_student_progress.upsert).not.toHaveBeenCalled();
    });
  });

  describe('recordReadingAssessment no tenant (line 139)', () => {
    it('should throw', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.recordReadingAssessment('u1', {})).rejects.toThrow();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('updateProgress without a caller tenant is refused (Tenant not found)', async () => {
    const error = await Promise.resolve()
      .then(() => service.updateProgress())
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({ message: 'Tenant not found' });
    expect(mockPrisma.profiles.findUnique.mock.calls).toEqual([
      [{ where: { id: undefined } }],
    ]);
  });

  // ====================================================================
  // BRANCH COVERAGE: getProgress — studentId || fallback (L39 arm=0)
  // ====================================================================
  describe('getProgress — studentId provided', () => {
    it('getProgress with a studentId reads that student progress inside the caller tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tn1',
        school_id: 'sch1',
      });
      (mockPrisma as any).kcpe_student_progress = {
        findMany: jest.fn().mockResolvedValue([]),
      };

      const result = await service.getProgress('u1', 'student-1');
      expect(result).toEqual([]);
      expect(result).toBeDefined();
      expect(mockPrisma.profiles.findUnique.mock.calls).toEqual([
        [{ where: { id: 'u1' } }],
      ]);
      expect(mockPrisma.kcpe_student_progress.findMany.mock.calls).toEqual([
        [
          {
            where: { tenant_id: 'tn1', student_id: 'student-1' },
            include: {
              kcpe_prep_modules: true,
              students: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                  admission_number: true,
                  profiles: { select: { full_name: true } },
                },
              },
            },
            take: 100,
          },
        ],
      ]);
      expect(mockPrisma.user_roles.findMany.mock.calls).toEqual([
        [
          {
            where: { user_id: 'u1', tenant_id: 'tn1' },
            select: { role: true, organization_id: true },
            distinct: ['role', 'organization_id'],
          },
        ],
      ]);
    });
  });

  // L39 arm=0 — studentId is provided (truthy), overrides userId-based lookup
  describe('getProgress — studentId provided', () => {
    it('getProgress without a studentId reads the tenant progress rows (no student filter), capped at 100', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 't1',
        school_id: 'school-1',
      });
      mockPrisma.kcpe_student_progress.findMany.mockResolvedValue([]);
      const result = await service.getProgress('u1');
      expect(result).toEqual([]);
      expect(mockPrisma.kcpe_student_progress.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' }, take: 100 }),
      );
    });
  });
});
