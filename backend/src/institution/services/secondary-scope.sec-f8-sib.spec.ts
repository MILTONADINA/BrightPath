import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { InstitutionStatsService } from './institution-stats.service';
import { JssAssessmentsService } from './jss-assessments.service';
import { PrimaryService } from './primary.service';
import { PrePrimaryAssessmentsService } from './pre-primary-assessments.service';
import { PrePrimaryLogsService } from './pre-primary-logs.service';
import { PrePrimaryMilestonesService } from './pre-primary-milestones.service';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { SecondarySubjectCombinationService } from './secondary-subject-combination.service';
import { SecondaryUniversityService } from './secondary-university.service';

/**
 * SEC-F8-SIB (INV-TENANCY-002, ADR-006 one school per leaf): siblings of SEC-F8
 * left by the first pass. Each was a tenant-only query (or a staff
 * short-circuit) over learner-linked data, so a TEACHER@school-A reached
 * school B: the prefect board/duty roster, a named learner's subject
 * registrations, and staff create/update of university applications.
 */
type Row = { role: string; organization_id: string | null };

const STUDENT_B = { id: 'stu-b', organization_id: 'school-b' };

/** Honour a `students: { organization_id: { in } }` predicate like Postgres. */
function inScope(where: any): boolean {
  const allowed = where?.students?.organization_id?.in;
  return !allowed || allowed.includes(STUDENT_B.organization_id);
}

/** The guard's server-derived principal for the caller `u1` of tenant `t1`. */
const PRIMARY_ACTOR = { sub: 'u1', tenant_id: 't1' };

function prismaFor(rows: Row[]) {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ id: 'u1', tenant_id: 't1' }),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
    students: {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where.id !== STUDENT_B.id) return null;
        if (where.profile_id) return null; // stu-b is not the caller's own row
        const allowed = where.organization_id?.in;
        if (allowed && !allowed.includes(STUDENT_B.organization_id)) {
          return null;
        }
        return STUDENT_B;
      }),
    },
    guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    learner_relationships: { findFirst: jest.fn().mockResolvedValue(null) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({ id: 'ay-1' }),
    },
    prefect_board: {
      findMany: jest.fn().mockResolvedValue([]),
      // pf-b sits on school B's board.
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === 'pf-b' && inScope(where) ? { id: 'pf-b' } : null,
      ),
      create: jest.fn().mockResolvedValue({ id: 'pf-new' }),
      update: jest.fn().mockResolvedValue({ id: 'pf-b' }),
    },
    prefect_duty_roster: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'duty-1' }),
    },
    student_subject_combinations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === 'reg-b'
          ? { id: 'reg-b', student_id: STUDENT_B.id, tenant_id: 't1' }
          : null,
      ),
      create: jest.fn().mockResolvedValue({ id: 'reg-new' }),
      update: jest.fn().mockResolvedValue({ id: 'reg-b' }),
    },
    subject_combinations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'comb-1' }),
    },
    university_applications: {
      findFirst: jest.fn().mockResolvedValue({ student_id: STUDENT_B.id }),
      create: jest.fn().mockResolvedValue({ id: 'app-new' }),
      update: jest.fn().mockResolvedValue({ id: 'app-b' }),
    },
  } as any;
}

const teacherA: Row[] = [{ role: 'teacher', organization_id: 'school-a' }];
const teacherB: Row[] = [{ role: 'teacher', organization_id: 'school-b' }];
const adminA: Row[] = [{ role: 'admin', organization_id: 'school-a' }];
const studentA: Row[] = [{ role: 'student', organization_id: 'school-a' }];

describe('SEC-F8-SIB-1 prefect board and duty roster are school-scoped', () => {
  it('SEC-F8-SIB-1 the board list is filtered to the caller school, never tenant-wide', async () => {
    const prisma = prismaFor(teacherA);
    await new SecondaryPrefectService(prisma).getPrefectBoard('u1');
    expect(prisma.prefect_board.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          students: { organization_id: { in: ['school-a'] } },
        },
      }),
    );
  });

  it('SEC-F8-SIB-1 a STUDENT@A sees only its own school board', async () => {
    const prisma = prismaFor(studentA);
    await new SecondaryPrefectService(prisma).getPrefectBoard('u1');
    expect(prisma.prefect_board.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      students: { organization_id: { in: ['school-a'] } },
    });
  });

  it('SEC-F8-SIB-1 the duty roster carries the same school predicate', async () => {
    const prisma = prismaFor(teacherA);
    await new SecondaryPrefectService(prisma).getPrefectDutyRoster('u1');
    expect(prisma.prefect_duty_roster.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      prefect_board: {
        tenant_id: 't1',
        students: { organization_id: { in: ['school-a'] } },
      },
    });
  });

  it('SEC-F8-SIB-1 a TEACHER@A cannot appoint a school-B learner as prefect', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryPrefectService(prisma).appointPrefect('u1', {
        student_id: STUDENT_B.id,
        position: 'Head Prefect',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_board.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-1 a TEACHER@A cannot remove a school-B prefect', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryPrefectService(prisma).removePrefect('u1', 'pf-b'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_board.update).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-1 an ADMIN@A cannot assign a duty to a school-B prefect', async () => {
    const prisma = prismaFor(adminA);
    await expect(
      new SecondaryPrefectService(prisma).assignPrefectDuty('u1', {
        id: '00000000-0000-4000-8000-000000000001',
        prefect_id: 'pf-b',
        duty_date: '2026-11-18',
        duty: 'gate',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.prefect_duty_roster.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-1 a TEACHER@B still removes its own school prefect', async () => {
    const prisma = prismaFor(teacherB);
    await new SecondaryPrefectService(prisma).removePrefect('u1', 'pf-b');
    expect(prisma.prefect_board.update).toHaveBeenCalled();
  });
});

describe('SEC-F8-SIB-2 subject registrations of a named learner are school/ownership-scoped', () => {
  it('SEC-F8-SIB-2 a TEACHER@A cannot read a school-B learner registrations', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondarySubjectCombinationService(
        prisma,
      ).getStudentSubjectRegistrations('u1', STUDENT_B.id, ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_subject_combinations.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-2 an unrelated PARENT is refused at the service, not only by the guard', async () => {
    const prisma = prismaFor([{ role: 'parent', organization_id: 'school-b' }]);
    await expect(
      new SecondarySubjectCombinationService(
        prisma,
      ).getStudentSubjectRegistrations('u1', STUDENT_B.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_subject_combinations.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-2 a TEACHER@B still reads its own learner registrations', async () => {
    const prisma = prismaFor(teacherB);
    await expect(
      new SecondarySubjectCombinationService(
        prisma,
      ).getStudentSubjectRegistrations('u1', STUDENT_B.id, ['teacher']),
    ).resolves.toEqual([]);
  });

  it('SEC-F8-SIB-2 a TEACHER@A cannot register or withdraw a school-B learner', async () => {
    const prisma = prismaFor(teacherA);
    const svc = new SecondarySubjectCombinationService(prisma);
    await expect(
      svc.registerSubjectCombination(
        'u1',
        { student_id: STUDENT_B.id, combination_id: 'comb-1' } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      svc.withdrawSubjectCombination(
        'u1',
        { registration_id: 'reg-b' } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_subject_combinations.create).not.toHaveBeenCalled();
    expect(prisma.student_subject_combinations.update).not.toHaveBeenCalled();
  });
});

describe('SEC-F8-SIB-3 staff writes to university applications are school-scoped', () => {
  it('SEC-F8-SIB-3 a TEACHER@A cannot create an application for a school-B learner', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryUniversityService(prisma).createUniversityApplication(
        'u1',
        {
          id: '00000000-0000-4000-8000-000000000002',
          student_id: STUDENT_B.id,
          university_name: 'U',
        } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.university_applications.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-3 a TEACHER@A cannot overwrite the decision on a school-B application', async () => {
    const prisma = prismaFor(teacherA);
    await expect(
      new SecondaryUniversityService(prisma).updateUniversityApplication(
        'u1',
        'app-b',
        { status: 'rejected' } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.university_applications.update).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-3 a TEACHER@B still updates its own school application', async () => {
    const prisma = prismaFor(teacherB);
    await new SecondaryUniversityService(prisma).updateUniversityApplication(
      'u1',
      'app-b',
      { status: 'accepted' } as any,
      ['teacher'],
    );
    expect(prisma.university_applications.update).toHaveBeenCalledWith({
      where: { id: 'app-b' },
      data: { status: 'accepted', notes: undefined },
    });
  });
});

describe('SEC-F8-SIB-4 pre-primary care logs, milestones and assessments are school-scoped', () => {
  function ecdPrisma(rows: Row[]) {
    const prisma = prismaFor(rows);
    const table = () => ({
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'new' }),
    });
    for (const t of [
      'daily_activity_reports',
      'feeding_logs',
      'nap_logs',
      'toilet_training_logs',
      'child_milestone_progress',
      'activity_assessments',
    ]) {
      prisma[t] = table();
    }
    prisma.developmental_milestones = {
      findFirst: jest.fn().mockResolvedValue({ id: 'm1' }),
    };
    prisma.students.findMany = jest.fn().mockResolvedValue([]);
    return prisma;
  }

  it('SEC-F8-SIB-4 a TEACHER@A cannot read a school-B child care logs or milestones', async () => {
    const prisma = ecdPrisma(teacherA);
    const logs = new PrePrimaryLogsService(prisma);
    await expect(logs.getFeedingLogs('u1', STUDENT_B.id)).rejects.toBeInstanceOf(ForbiddenException); // prettier-ignore
    await expect(logs.getNapLogs('u1', STUDENT_B.id)).rejects.toBeInstanceOf(ForbiddenException); // prettier-ignore
    await expect(logs.getToiletLogs('u1', STUDENT_B.id)).rejects.toBeInstanceOf(ForbiddenException); // prettier-ignore
    await expect(logs.getDailyReports('u1', STUDENT_B.id)).rejects.toBeInstanceOf(ForbiddenException); // prettier-ignore
    await expect(
      new PrePrimaryMilestonesService(prisma).getMilestoneProgress('u1', STUDENT_B.id),
    ).rejects.toBeInstanceOf(ForbiddenException); // prettier-ignore
    await expect(
      new PrePrimaryAssessmentsService(prisma).findAll('u1', STUDENT_B.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.feeding_logs.findMany).not.toHaveBeenCalled();
    expect(prisma.child_milestone_progress.findMany).not.toHaveBeenCalled();
    expect(prisma.activity_assessments.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-4 a TEACHER@B still reads its own school child logs', async () => {
    const prisma = ecdPrisma(teacherB);
    await expect(
      new PrePrimaryLogsService(prisma).getFeedingLogs('u1', STUDENT_B.id),
    ).resolves.toEqual([]);
  });

  it('SEC-F8-SIB-4 the unfiltered daily-report list is bounded to the caller school', async () => {
    const prisma = ecdPrisma(teacherA);
    await new PrePrimaryLogsService(prisma).getDailyReports('u1');
    expect(
      prisma.daily_activity_reports.findMany.mock.calls[0][0].where,
    ).toEqual(
      expect.objectContaining({
        tenant_id: 't1',
        students: { organization_id: { in: ['school-a'] } },
      }),
    );
  });

  it('SEC-F8-SIB-4 a PARENT naming no child gets no tenant-wide daily-report dump', async () => {
    const prisma = ecdPrisma([{ role: 'parent', organization_id: 'school-a' }]);
    await expect(
      new PrePrimaryLogsService(prisma).getDailyReports('u1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.daily_activity_reports.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-4 a TEACHER@A cannot write a log, milestone or assessment for a school-B child', async () => {
    const prisma = ecdPrisma(teacherA);
    await expect(
      new PrePrimaryLogsService(prisma).recordFeedingLog('u1', {
        student_id: STUDENT_B.id,
        log_date: '2026-11-18',
        meal_type: 'lunch',
        feeding_time: '2026-11-18T12:00:00Z',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      new PrePrimaryMilestonesService(prisma).recordMilestoneProgress('u1', {
        student_id: STUDENT_B.id,
        milestone_id: 'm1',
        status: 'achieved',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      new PrePrimaryAssessmentsService(prisma).create('u1', {
        student_id: STUDENT_B.id,
        activity_type: 'play',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.feeding_logs.create).not.toHaveBeenCalled();
    expect(prisma.child_milestone_progress.create).not.toHaveBeenCalled();
    expect(prisma.activity_assessments.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-4 stats tiles and the active roster carry the school predicate', async () => {
    const prisma = ecdPrisma(teacherA);
    const svc = new PrePrimaryAssessmentsService(prisma);
    await svc.getStats('u1');
    await svc.getDailyReportStats('u1');
    await svc.getActiveStudents('u1');
    for (const [arg] of prisma.activity_assessments.count.mock.calls) {
      expect(arg.where.students).toEqual({
        organization_id: { in: ['school-a'] },
      });
    }
    expect(
      prisma.daily_activity_reports.count.mock.calls[0][0].where.students,
    ).toEqual({
      organization_id: { in: ['school-a'] },
    });
    expect(prisma.students.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ organization_id: { in: ['school-a'] } }),
    );
  });
});

describe('SEC-F8-SIB-5 primary KCPE/reading, JSS scores and phase counters are school-scoped', () => {
  function sibPrisma(rows: Row[]) {
    const prisma = prismaFor(rows);
    const table = () => ({
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      aggregate: jest.fn().mockResolvedValue({ _avg: { score: null } }),
      create: jest.fn().mockResolvedValue({ id: 'new' }),
      upsert: jest.fn().mockResolvedValue({ id: 'up' }),
    });
    for (const t of [
      'kcpe_student_progress',
      'kcpe_prep_modules',
      'reading_levels',
      'jss_practical_scores',
      'jss_practical_assessments',
      'child_milestone_progress',
      'daily_activity_reports',
      'lms_assignments',
      'subject_combinations',
      'student_clubs',
      'student_pathway_selections',
    ]) {
      prisma[t] = table();
    }
    prisma.kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'm1' });
    prisma.jss_practical_assessments.findFirst.mockResolvedValue({
      id: 'as1',
      max_score: 100,
    });
    prisma.prefect_board.count = jest.fn().mockResolvedValue(0);
    prisma.university_applications.count = jest.fn().mockResolvedValue(0);
    prisma.$queryRaw = jest.fn().mockResolvedValue([]);
    return prisma;
  }
  const SCHOOL_A = { organization_id: { in: ['school-a'] } };

  it('SEC-F8-SIB-5 a TEACHER@A cannot read a school-B learner KCPE progress or practical scores', async () => {
    const prisma = sibPrisma(teacherA);
    await expect(
      new PrimaryService(prisma).getProgress(PRIMARY_ACTOR, STUDENT_B.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      new JssAssessmentsService(prisma).getScores(
        'u1',
        undefined,
        STUDENT_B.id,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.kcpe_student_progress.findMany).not.toHaveBeenCalled();
    expect(prisma.jss_practical_scores.findMany).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-5 unfiltered progress, scores and reading levels are bounded to the caller school', async () => {
    const prisma = sibPrisma(teacherA);
    await new PrimaryService(prisma).getProgress(PRIMARY_ACTOR);
    await new PrimaryService(prisma).getReadingLevels(PRIMARY_ACTOR);
    await new JssAssessmentsService(prisma).getScores('u1');
    expect(
      prisma.kcpe_student_progress.findMany.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
    expect(
      prisma.reading_levels.findMany.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
    expect(
      prisma.jss_practical_scores.findMany.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
  });

  it('SEC-F8-SIB-5 KCPE stats refuse a school-B learner and scope the aggregates', async () => {
    const prisma = sibPrisma(teacherA);
    const svc = new PrimaryService(prisma);
    await expect(
      svc.getStats(PRIMARY_ACTOR, STUDENT_B.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    await svc.getStats(PRIMARY_ACTOR);
    expect(
      prisma.kcpe_student_progress.aggregate.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
    expect(
      prisma.kcpe_student_progress.count.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
    // Tagged-template call: [strings, tenantId, scopeSql]; the school id must be
    // a bound value of the interpolated predicate.
    const sqlArgs: any[] = prisma.$queryRaw.mock.calls[0].slice(1);
    expect(sqlArgs.some((a) => a?.values?.includes('school-a'))).toBe(true);
  });

  it('SEC-F8-SIB-5 a TEACHER@A cannot write KCPE progress, a reading assessment or a JSS score for a school-B learner', async () => {
    const prisma = sibPrisma(teacherA);
    await expect(
      new PrimaryService(prisma).updateProgress(PRIMARY_ACTOR, {
        student_id: STUDENT_B.id,
        module_id: 'm1',
        score: 50,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      new PrimaryService(prisma).recordReadingAssessment(PRIMARY_ACTOR, {
        id: 'r1',
        student_id: STUDENT_B.id,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      new JssAssessmentsService(prisma).recordScore(
        'u1',
        { assessment_id: 'as1', student_id: STUDENT_B.id, score: 50 } as any,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.kcpe_student_progress.upsert).not.toHaveBeenCalled();
    expect(prisma.reading_levels.create).not.toHaveBeenCalled();
  });

  it('SEC-F8-SIB-5 learner-linked phase counters carry the school predicate', async () => {
    const prisma = sibPrisma(teacherA);
    const svc = new InstitutionStatsService(prisma, {
      admittedLevels: [
        'PRE_PRIMARY',
        'PRIMARY',
        'JUNIOR_SECONDARY',
        'SECONDARY',
      ],
    } as any);
    (svc as any).admit = () => undefined;
    await svc.prePrimaryStats('u1');
    await svc.primaryStats('u1');
    await svc.secondaryStats('u1');
    expect(
      prisma.child_milestone_progress.count.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
    expect(
      prisma.daily_activity_reports.count.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
    expect(prisma.prefect_board.count.mock.calls[0][0].where.students).toEqual(
      SCHOOL_A,
    );
    expect(
      prisma.university_applications.count.mock.calls[0][0].where.students,
    ).toEqual(SCHOOL_A);
  });
});
