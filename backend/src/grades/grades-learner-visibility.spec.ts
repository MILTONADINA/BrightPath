import { GradesReadController } from './grades-read.controller';
import { GradesReadsService } from './grades-reads.service';
import { GradesGradingService } from './grades-grading.service';
import {
  queryGradeCardAverages,
  querySubjectTermCells,
} from './grades-student-report.helper';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { GradesReportsService } from './grades-reports.service';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesAcademicReportsController } from './grades-academic-reports.controller';
import { GradesAcademicStandingController } from './grades-academic-standing.controller';
import { randomUUID } from 'crypto';
import { AwardProjectionService } from './award-projection.service';
import { AwardProjectionController } from './award-projection.controller';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';
import { TranscriptRecognitionController } from './transcript-recognition.controller';
import { makeTable } from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

// F-1 containment: a learner-only read matches no legacy grade row; neither
// `verified_at` (approval evidence) nor the legacy `released` status admits it.
const LEARNER_VISIBILITY = {
  assessments: { deleted_at: null },
  id: { in: [] },
};
// Staff report cards keep the legacy verified-or-released selection.
const STAFF_REPORTED = {
  assessments: { deleted_at: null },
  OR: [{ verified_at: { not: null } }, { assessments: { status: 'released' } }],
};

describe('learner grade visibility', () => {
  it('classifies grade reads from route-authorized roles only', () => {
    const grades = {
      findAll: jest.fn(),
      findByStudent: jest.fn(),
      calculateStudentAverage: jest.fn(),
    };
    const controller = new GradesReadController(grades as any);
    const req = {
      user: { tenant_id: 'tenant-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as any;

    expect(() => controller.findAll({} as any, req)).toThrow(
      'studentId is required for parent/student accounts',
    );

    controller.findAll({ studentId: 'student-1' } as any, req);
    const query = { termId: 'term-1' } as any;
    controller.findByStudent('student-1', query, req);
    controller.calculateAverage('student-1', 'subject-1', 'term-1', req);
    expect(grades.findAll).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ learnerOnly: true }),
      { userId: undefined, roles: ['parent'] },
    );
    expect(grades.findByStudent).toHaveBeenCalledWith(
      'student-1',
      'tenant-1',
      'term-1',
      true,
      query,
      { userId: undefined, roles: ['parent'] },
    );
    expect(grades.calculateStudentAverage).toHaveBeenCalledWith(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
      true,
      { userId: undefined, roles: ['parent'] },
    );
  });

  it('threads learner-only visibility through all three learner read routes', () => {
    const grades = {
      findAll: jest.fn(),
      findByStudent: jest.fn(),
      calculateStudentAverage: jest.fn(),
    };
    const controller = new GradesReadController(grades as any);
    const req = {
      user: { tenant_id: 'tenant-1' },
      userRoles: ['student'],
    } as any;

    controller.findAll({ studentId: 'student-1' } as any, req);
    const query = { termId: 'term-1' } as any;
    controller.findByStudent('student-1', query, req);
    controller.calculateAverage('student-1', 'subject-1', 'term-1', req);

    expect(grades.findAll).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ studentId: 'student-1', learnerOnly: true }),
      { userId: undefined, roles: ['student'] },
    );
    expect(grades.findByStudent).toHaveBeenCalledWith(
      'student-1',
      'tenant-1',
      'term-1',
      true,
      query,
      { userId: undefined, roles: ['student'] },
    );
    expect(grades.calculateStudentAverage).toHaveBeenCalledWith(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
      true,
      { userId: undefined, roles: ['student'] },
    );
  });

  it('closes the learner channel on list and student queries', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const service = new GradesReadsService({
      grades: { findMany, count },
    } as any);

    await service.findAll('tenant-1', {
      studentId: 'student-1',
      learnerOnly: true,
    });
    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(count.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);

    await service.findByStudent('student-1', 'tenant-1', 'term-1', true);
    expect(findMany.mock.calls[1][0].where).toMatchObject(LEARNER_VISIBILITY);
  });

  it('preserves the staff draft-grade view', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const service = new GradesReadsService({
      grades: { findMany, count },
    } as any);

    await service.findByStudent('student-1', 'tenant-1');

    expect(findMany.mock.calls[0][0].where).toMatchObject({
      assessments: { deleted_at: null },
    });
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('OR');
  });

  it('gates the average query and rounds an exact Decimal tie half-up', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([
        {
          marks_obtained: '25.69',
          max_marks: 40,
          assessment_id: 'quiz',
        },
        {
          marks_obtained: '25.69',
          max_marks: 40,
          assessment_id: 'exam',
        },
      ])
      .mockResolvedValueOnce([
        { id: 'quiz', weight: '30.00' },
        { id: 'exam', weight: '70.00' },
      ]);
    const prisma = {
      grades: { findMany },
      assessments: { findMany },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'student-1', organization_id: 'org-a' }),
      },
    };
    const grading = new GradesGradingService(
      prisma as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('D'),
      } as any,
      {} as any,
    );

    const result = await grading.calculateStudentAverage(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
      true,
    );

    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(result).toMatchObject({ average: 64.23, totalWeight: 100 });
  });

  it('calculates the weighted average after exhausting every grade page', async () => {
    const gradeRows = Array.from({ length: 501 }, (_, index) => ({
      id: `grade-${index}`,
      assessment_id: `assessment-${index}`,
      marks_obtained: index === 500 ? 0 : 100,
      max_marks: 100,
    }));
    const gradeFindMany = jest.fn(
      ({
        cursor,
        skip = 0,
        take,
      }: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const cursorIndex = cursor
          ? gradeRows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(gradeRows.slice(start, start + take));
      },
    );
    const weights = gradeRows.map((row, index) => ({
      id: row.assessment_id,
      weight: index === 500 ? 500 : 1,
    }));
    const assessmentFindMany = jest.fn(({ take }: { take: number }) =>
      Promise.resolve(weights.slice(0, take)),
    );
    const grading = new GradesGradingService(
      {
        grades: { findMany: gradeFindMany },
        assessments: { findMany: assessmentFindMany },
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'student-1', organization_id: 'org-a' }),
        },
      } as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('E'),
      } as any,
      {} as any,
    );

    const result = await grading.calculateStudentAverage(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
    );

    // INV-TRUTH-004 regression: the heavily weighted 501st grade must count.
    expect(result).toMatchObject({ average: 50, totalWeight: 1000 });
    expect(gradeFindMany).toHaveBeenCalledTimes(2);
    expect(assessmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 501 }),
    );
  });

  it('gates raw-SQL student card and subject-performance aggregates', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = { $queryRaw: queryRaw } as any;

    await queryGradeCardAverages(prisma, 'tenant-1', 'student-1', true);
    await querySubjectTermCells(prisma, 'tenant-1', 'student-1', true);
    await queryGradeCardAverages(prisma, 'tenant-1', 'student-1', false);
    await querySubjectTermCells(prisma, 'tenant-1', 'student-1', false);

    expect(queryRaw.mock.calls.length).toBeGreaterThan(0);
    for (const [query] of queryRaw.mock.calls) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).toContain('a.deleted_at IS NULL');
    }
    // The learner variants match nothing: no `verified_at`, no legacy release.
    for (const [query] of queryRaw.mock.calls.slice(0, 2)) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).toContain('a.tenant_id = g.tenant_id');
      expect(sql).not.toContain('g.verified_at IS NOT NULL');
      expect(sql).not.toContain("a.status = 'released'");
      expect(sql).toContain('FALSE');
    }
    // The `false` (staff) variants carry no learner-visibility filter.
    for (const [query] of queryRaw.mock.calls.slice(2)) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).not.toContain('g.verified_at');
      expect(sql).not.toContain("a.status = 'released'");
    }
  });

  it('gates every student-stats aggregate and detail query', async () => {
    const count = jest.fn().mockResolvedValue(0);
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _avg: { percentage: null } });
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new GradesStudentStatsService(
      {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
        grades: { count, aggregate, findMany },
      } as any,
      {} as any,
    );

    await service.studentStats('user-1', 'student-1', undefined, true);

    for (const [query] of [...count.mock.calls, ...aggregate.mock.calls]) {
      expect(query.where).toMatchObject(LEARNER_VISIBILITY);
    }
    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      student_id: 'student-1',
    });
  });

  it('gates recent assessment detail and academic-performance aggregates', async () => {
    const recentFindMany = jest.fn().mockResolvedValue([]);
    const tenantProfile = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    };
    const reports = new GradesAcademicReportsService({
      profiles: tenantProfile,
      grades: { findMany: recentFindMany },
    } as any);
    await reports.recentGradesWithAssessments('user-1', 'student-1', 5, true);
    expect(recentFindMany.mock.calls[0][0].where).toMatchObject(
      LEARNER_VISIBILITY,
    );

    const groupBy = jest.fn().mockResolvedValue([]);
    const standing = new GradesAcademicStandingService({
      profiles: tenantProfile,
      grades: { groupBy },
    } as any);
    await standing.performance('user-1', 'student-1', 'term-1', true);
    expect(groupBy.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
  });

  it('gates official report-card grade rows', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new GradesReportsService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue(null) },
        grades: { findMany },
      } as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('N/A'),
      } as any,
    );

    await service.generateReportCard('student-1', 'term-1', 'tenant-1');

    expect(findMany.mock.calls[0][0].where).toMatchObject(STAFF_REPORTED);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      student_id: 'student-1',
    });
  });

  it('threads learner-only mode through every mixed-role report controller', () => {
    const req = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as any;
    const report = {
      gradeCard: jest.fn(),
      subjectPerformance: jest.fn(),
    };
    const stats = { studentStats: jest.fn() };
    const studentController = new GradesStudentReportController(
      report as any,
      stats as any,
    );
    studentController.studentStats('student-1', {} as any, req);
    studentController.studentGradeCard('student-1', req);
    studentController.studentSubjectPerformance('student-1', req);
    expect(stats.studentStats).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      undefined,
      true,
      { userId: 'user-1', roles: ['parent'] },
    );
    expect(report.gradeCard).toHaveBeenCalledWith('user-1', 'student-1', true, {
      userId: 'user-1',
      roles: ['parent'],
    });
    expect(report.subjectPerformance).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      true,
      { userId: 'user-1', roles: ['parent'] },
    );

    const recent = { recentGradesWithAssessments: jest.fn() };
    new GradesAcademicReportsController(recent as any).withAssessments(
      'student-1',
      {} as any,
      req,
    );
    expect(recent.recentGradesWithAssessments).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      5,
      true,
    );

    const standing = { performance: jest.fn() };
    new GradesAcademicStandingController(standing as any).performance(
      'student-1',
      {} as any,
      req,
    );
    expect(standing.performance).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      undefined,
      true,
    );
  });

  it('preserves draft visibility when a staff role actually authorized the report route', () => {
    const req = {
      user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
      userRoles: ['parent', 'teacher'],
      authorizedRoles: ['parent', 'teacher'],
    } as any;
    const report = {
      gradeCard: jest.fn(),
      subjectPerformance: jest.fn(),
    };
    const stats = { studentStats: jest.fn() };
    const controller = new GradesStudentReportController(
      report as any,
      stats as any,
    );

    controller.studentStats('student-1', {} as any, req);
    controller.studentGradeCard('student-1', req);
    controller.studentSubjectPerformance('student-1', req);

    expect(stats.studentStats).toHaveBeenCalledWith(
      'teacher-1',
      'student-1',
      undefined,
      false,
      { userId: 'teacher-1', roles: ['parent', 'teacher'] },
    );
    expect(report.gradeCard).toHaveBeenCalledWith(
      'teacher-1',
      'student-1',
      false,
      { userId: 'teacher-1', roles: ['parent', 'teacher'] },
    );
    expect(report.subjectPerformance).toHaveBeenCalledWith(
      'teacher-1',
      'student-1',
      false,
      { userId: 'teacher-1', roles: ['parent', 'teacher'] },
    );
  });

  it('preserves staff draft views on mixed-role report services', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    await queryGradeCardAverages(
      { $queryRaw: queryRaw } as any,
      'tenant-1',
      'student-1',
    );
    const sql = (
      queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join(' ');
    expect(sql).not.toContain('g.verified_at IS NOT NULL');

    const findMany = jest.fn().mockResolvedValue([]);
    const profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    };
    await new GradesAcademicReportsService({
      profiles,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      grades: { findMany },
    } as any).recentGradesWithAssessments('user-1', 'student-1');
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('OR');
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.11 (BP-BLUEPRINT-0589-001). Reaching a high GPA makes
 * nothing visible: no recognition (dean's list, honours) is published without an
 * activated, versioned award rule AND an approved award decision with consent, and it
 * reaches an issuer only through that issuer's approved disclosure policy. Driven
 * through the real award-projection and recognition controllers and services over
 * migration-equivalent tables with the real school-scope helpers.
 */
describe('grades learner visibility', () => {
  const TENANT = 'tenant-A';
  const REGISTRAR = 'registrar-1';
  const SCHOOL = 'school-1';
  const ISSUER = 'univ-issuer-01';
  const OTHER_ISSUER = 'univ-issuer-02';
  const CODE = 'HONOURS';
  const LEARNER = '30000000-0000-4000-8000-000000000071';
  const REQUEST = '40000000-0000-4000-8000-000000000071';

  function setup(gpa: string) {
    let seq = 0;
    const projections: Row[] = [];
    const byTenantIntent = (r: Row, d: Row) =>
      r.tenant_id === d.tenant_id && r.intent_id === d.intent_id;
    const db: Row = {
      students: makeTable([
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          profile_id: null,
          deleted_at: null,
        },
      ]),
      user_roles: makeTable([
        {
          user_id: REGISTRAR,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SCHOOL,
        },
      ]),
      transcript_requests: makeTable([
        {
          id: REQUEST,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: LEARNER,
        },
      ]),
      // The learner's GPA is high. Nothing below may read it to recognise anything.
      gpa_projections: makeTable([
        { tenant_id: TENANT, student_id: LEARNER, gpa, version_no: 1 },
      ]),
      transcript_award_rules: makeTable([], [byTenantIntent]),
      transcript_award_decisions: makeTable([], [byTenantIntent], (row) => {
        seq += 1;
        row.recorded_seq = seq;
      }),
      transcript_award_projections: makeTable(projections, [
        byTenantIntent,
        (r, d) =>
          r.tenant_id === d.tenant_id &&
          r.student_id === d.student_id &&
          r.award_code === d.award_code &&
          r.projection_no === d.projection_no,
      ]),
      transcript_disclosure_policies: makeTable([], [byTenantIntent]),
    };
    db.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(db));
    const audit = { logAwait: jest.fn(async () => undefined) };
    return {
      db,
      projections,
      awards: new AwardProjectionController(
        new AwardProjectionService(db as never, audit as never),
      ),
      recognition: new TranscriptRecognitionController(
        new TranscriptRecognitionService(db as never, audit as never),
        new TranscriptRecognitionReadService(db as never, audit as never),
      ),
      req: {
        user: { sub: REGISTRAR, tenant_id: TENANT },
        authorizedRoles: ['registrar'],
      } as never,
    };
  }
  const ruleDto = () =>
    ({
      intent_id: randomUUID(),
      award_code: CODE,
      eligibility: 'approved_award_decision',
      exclusions: 'withdrawn_or_pending',
      ties: 'not_ranked',
      correction: 'linked_correction',
      consent: 'granted_required',
      audience: 'issuer_transcript',
      publication: 'on_approved_decision',
    }) as never;
  const publishDto = () =>
    ({
      intent_id: randomUUID(),
      student_id: LEARNER,
      award_code: CODE,
    }) as never;
  const fields = (issuer: string) => ({ issuer_id: issuer }) as never;

  it('BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision', async () => {
    for (const gpa of ['3.5', '4.0']) {
      const env = setup(gpa);
      // No award rule: nothing is published, automatically or on request.
      await expect(
        env.awards.publish(publishDto(), env.req),
      ).rejects.toMatchObject({
        response: { code: 'AWARD.RULE.NOT_CONFIGURED' },
      });
      // A versioned rule but no award decision: still nothing.
      await env.awards.activateRule(ruleDto(), env.req);
      await expect(
        env.awards.publish(publishDto(), env.req),
      ).rejects.toMatchObject({
        response: { code: 'AWARD.DECISION.NONE' },
      });
      expect(env.projections).toHaveLength(0);

      // An approved, consented decision, but no issuer disclosure decision yet.
      await env.recognition.recordAwardDecision(
        {
          intent_id: randomUUID(),
          student_id: LEARNER,
          award_code: CODE,
          status: 'approved',
          consent: 'granted',
        } as never,
        env.req,
      );
      const undisclosed = await env.recognition.recognitionFields(
        REQUEST,
        fields(ISSUER),
        env.req,
      );
      expect(undisclosed.published).toEqual([]);
      expect(undisclosed.withheld).toEqual([
        { award_code: CODE, reason: 'policy_not_configured' },
      ]);

      // Only the issuer whose approved policy names the award may carry it.
      await env.recognition.approveDisclosurePolicy(
        {
          intent_id: randomUUID(),
          issuer_id: ISSUER,
          disclosed_recognition_fields: [CODE],
        } as never,
        env.req,
      );
      const lawful = await env.recognition.recognitionFields(
        REQUEST,
        fields(ISSUER),
        env.req,
      );
      expect(lawful.published).toEqual([CODE]);
      const other = await env.recognition.recognitionFields(
        REQUEST,
        fields(OTHER_ISSUER),
        env.req,
      );
      expect(other.published).toEqual([]);
    }
  });
});
