/**
 * F-1 containment (docs/evidence/authz-grade-release-routes-20261128.md).
 *
 * The legacy `grades.verified_at` fact is approval evidence only and never a
 * publication fact. A learner or guardian sees a grade only through the
 * academic-publication published read model, whose only FIRST_SCHOOL_PORTAL_V1
 * audience is AUTHORIZED_STAFF (feature 01 FR-014, O-01-2). So every legacy
 * grade reader a learner, guardian or payer session can reach answers nothing
 * to it, and staff readers are unchanged.
 *
 * Closed-world censuses discover controllers, notifiers, callers and export
 * readers; runtime guard metadata and behavioural calls prove containment.
 * Fixed senders must refuse before any effect, and the real data export and
 * publication filter must withhold unpublished grades regardless of legacy
 * facts. In-memory readers apply every predicate, including staff controls.
 */
// INV-VERIFY-024-CLASS: Enumerates all production controllers, grade notifiers, notifyGradePosted callers and GDPR grade readers to detect additional unclassified paths; fixed readers and senders are exercised behaviourally.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { assertReportCardStudentAccess } from '../academic/report-cards/report-card-class-authz.helper';
import { GRADE_PUBLICATION_AUDIENCES } from '../academic-publication/grade-version-states';
import {
  LEARNER_GRADE_AUDIENCES,
  assertLearnerGradesPublished,
  learnerPublishedGradeKeys,
} from '../academic-publication/learner-grade-publication.helper';
import { GdprDataService } from '../gdpr/gdpr-data.service';
import { readExportableGrades } from '../gdpr/gdpr-export-grades.helper';
import { UNPUBLISHED_GRADES_RESTRICTION } from '../gdpr/gdpr-export-withheld.helper';
import {
  gradeReleaseCoveredGrades,
  reportCardCoveredGrades,
} from '../notifications/learner-grade-notification-coverage.helper';
import { fanOutGradeRelease } from '../notifications/notification-grade-release.helper';
import { ReportCardEmailService } from '../notifications/report-card-email.service';
import { authorizedEventRows } from '../events/event-feed-authorization.helper';
import type { EventFeedRow } from '../events/event-feed.types';
import { loadCompleteStudentActivitySources } from '../students/student-activity-complete-read.helper';
import {
  learnerGradeVisibilityWhere,
  staffReportedGradeWhere,
} from './grades-learner-visibility.helper';
import { GradesReadsService } from './grades-reads.service';
import {
  queryGradeCardAverages,
  querySubjectTermCells,
} from './grades-student-report.helper';
import { LearnerGradeChannelClosedGuard } from './learner-grade-channel.guard';

jest.mock('./grades-read-authorization.helper', () => ({
  ...jest.requireActual('./grades-read-authorization.helper'),
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../assessments/assessment-read.helper', () => ({
  assertAssessmentReadable: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./hod-department-guard', () => ({
  assertHodDepartmentAuthority: jest.fn().mockResolvedValue(undefined),
}));

const SRC = join(__dirname, '..');
const LEARNER_ROLES = ['parent', 'student'];

/** Services that read the legacy `grades` table for a student. */
const LEGACY_GRADE_READER_SERVICES =
  /\b(GradesService|GradesReadsService|GradesStudentReportService|GradesStudentStatsService|GradesAcademicReportsService|GradesAcademicStandingService|ReportCardsService|StudentsPagesService)\b/;

/**
 * Learner-admitting handlers on those controllers that do not carry the guard,
 * each with the reason it reads no legacy grade for a learner-only session.
 */
const LEARNER_ROUTES_WITHOUT_GUARD: Record<string, string> = {
  'StudentsPagesController.activities':
    'learner-only: the grade source is never read (asserted in this file)',
  'StudentsPagesController.classSection': 'reads no grade',
  'GradesReportsController.getReportCard':
    'learner-only: refused by assertReportCardStudentAccess before any read (asserted in this file)',
};

function controllerFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return controllerFiles(path);
    return name.endsWith('.controller.ts') ? [path] : [];
  });
}

/** Every non-spec, non-fixture TypeScript source file under `dir`. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.ts$/.test(name) && !/\.(spec|fixture|spec-helper)\.ts$/.test(name)
      ? [path]
      : [];
  });
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/** Grade notifiers that do not call the gate, each with the reason. */
const LEARNER_GRADE_NOTIFIERS_WITHOUT_GATE: Record<string, string> = {
  'notifications/notification-triggers.service.ts':
    'notifyGradePosted has no production caller (asserted in this file); fanOutGradeRelease delegates to the gated helper',
};

type Handler = (...args: unknown[]) => unknown;

function learnerHandlers(file: string) {
  const exported = jest.requireActual<Record<string, unknown>>(file);
  return Object.values(exported).flatMap((value) => {
    if (typeof value !== 'function' || !/Controller$/.test(value.name)) {
      return [];
    }
    const controller = value as { name: string; prototype: object };
    const classRoles: string[] =
      Reflect.getMetadata(ROLES_KEY, controller) ?? [];
    const classPath = String(
      Reflect.getMetadata(PATH_METADATA, controller) ?? '',
    );
    return Object.getOwnPropertyNames(controller.prototype)
      .filter((key) => key !== 'constructor')
      .map((key) => {
        const handler = (controller.prototype as Record<string, Handler>)[key];
        const handlerPath = String(
          Reflect.getMetadata(PATH_METADATA, handler) ?? '',
        );
        return {
          id: `${controller.name}.${key}`,
          handler,
          path: `${classPath}/${handlerPath}`,
        };
      })
      .filter(({ handler }) => {
        const roles: string[] =
          Reflect.getMetadata(ROLES_KEY, handler) ?? classRoles;
        return roles.some((role) => LEARNER_ROLES.includes(role));
      });
  });
}

type Row = Record<string, unknown>;

/** Applies the Prisma where subset these readers use; unknown keys throw. */
function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') {
      return (condition as Row[]).some((branch) => matches(row, branch));
    }
    if (key === 'AND') {
      return (condition as Row[]).every((branch) => matches(row, branch));
    }
    const value = row[key];
    if (key === 'assessments' || key === 'students' || key === 'subjects') {
      const nested = condition as Row;
      return matches((value ?? {}) as Row, (nested.is as Row) ?? nested);
    }
    if (condition === null) return value === null || value === undefined;
    if (typeof condition !== 'object') return value === condition;
    const ops = condition as Row;
    return Object.entries(ops).every(([op, operand]) => {
      if (op === 'in') return (operand as unknown[]).includes(value);
      if (op === 'not' && operand === null) {
        return value !== null && value !== undefined;
      }
      throw new Error(`unsupported operator ${key}.${op}`);
    });
  });
}

const T1 = 'tenant-1';
const T2 = 'tenant-2';
const OWN = 'learner-own';
const OTHER = 'learner-other';
const SIBLING_SCHOOL = 'learner-sibling-school';
const OTHER_TENANT = 'learner-other-tenant';
const APPROVED_AT = new Date('2026-11-20T10:00:00Z');

function grade(id: string, overrides: Row = {}): Row {
  return {
    id,
    tenant_id: T1,
    organization_id: 'school-a',
    student_id: OWN,
    assessment_id: 'assessment-1',
    term_id: 'term-1',
    deleted_at: null,
    // Approved by POST /hod/grades/verify (BP-GRADE-APPROVE-001 only), never
    // published through academic-publication.
    verified_at: APPROVED_AT,
    marks_obtained: 71,
    max_marks: 100,
    letter_grade: 'B',
    created_at: APPROVED_AT,
    assessments: { deleted_at: null, status: 'verified', term_id: 'term-1' },
    students: { deleted_at: null },
    subjects: { tenant_id: T1, name: 'Mathematics' },
    ...overrides,
  };
}

const GRADES: Row[] = [
  grade('g-own-approved'),
  grade('g-own-released', {
    assessment_id: 'assessment-2',
    verified_at: null,
    assessments: { deleted_at: null, status: 'released' },
  }),
  grade('g-own-withdrawn-student', {
    assessment_id: 'assessment-3',
    students: { deleted_at: APPROVED_AT },
  }),
  grade('g-other', { student_id: OTHER }),
  grade('g-sibling', {
    student_id: SIBLING_SCHOOL,
    organization_id: 'school-b',
  }),
  grade('g-other-tenant', { student_id: OTHER_TENANT, tenant_id: T2 }),
];

function gradesDb() {
  const findMany = jest.fn(({ where }: { where?: Row }) =>
    Promise.resolve(GRADES.filter((row) => matches(row, where))),
  );
  const count = jest.fn(({ where }: { where?: Row }) =>
    Promise.resolve(GRADES.filter((row) => matches(row, where)).length),
  );
  const findFirst = jest.fn(({ where }: { where?: Row }) =>
    Promise.resolve(GRADES.find((row) => matches(row, where)) ?? null),
  );
  return { findMany, count, findFirst };
}

function context(req: Row): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
}

function refusalOf(req: Row) {
  try {
    new LearnerGradeChannelClosedGuard().canActivate(context(req));
  } catch (error) {
    const refusal = error as {
      getStatus(): number;
      getResponse(): unknown;
    };
    return { status: refusal.getStatus(), body: refusal.getResponse() };
  }
  return null;
}

function gradeEvent(entityId: string): EventFeedRow {
  return {
    cursor: 1n,
    id: `event-${entityId}`,
    tenant_id: T1,
    organization_id: null,
    user_id: null,
    event_type: 'grade_posted',
    entity_type: 'grade',
    entity_id: entityId,
    payload: {},
    created_at: APPROVED_AT,
  };
}

describe('F-1 census: no learner-reachable legacy grade reader keys on verified_at', () => {
  const files = controllerFiles(SRC).filter((file) =>
    LEGACY_GRADE_READER_SERVICES.test(readFileSync(file, 'utf8')),
  );

  it('finds the controllers over the legacy grade readers', () => {
    expect(files.length).toBeGreaterThanOrEqual(12);
  });

  it('refuses every learner-admitting handler before ParentChildGuard, or names why it reads no grade', () => {
    const uncontained: string[] = [];
    const contained: string[] = [];
    for (const file of files) {
      for (const { id, handler } of learnerHandlers(file)) {
        const guards: unknown[] =
          Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
        if (guards[0] === LearnerGradeChannelClosedGuard) {
          const parentChild = guards.indexOf(ParentChildGuard);
          expect(parentChild === -1 || parentChild > 0).toBe(true);
          contained.push(id);
        } else if (!(id in LEARNER_ROUTES_WITHOUT_GUARD)) {
          uncontained.push(`${relative(SRC, file)} ${id}`);
        }
      }
    }
    expect(uncontained).toEqual([]);
    expect(contained.sort()).toEqual([
      'GradesAcademicReportsController.withAssessments',
      'GradesAcademicStandingController.currentGpa',
      'GradesAcademicStandingController.gpaRecords',
      'GradesAcademicStandingController.myGpaRecords',
      'GradesAcademicStandingController.performance',
      'GradesReadController.calculateAverage',
      'GradesReadController.findAll',
      'GradesReadController.findByStudent',
      'GradesStudentReportController.studentGradeCard',
      'GradesStudentReportController.studentStats',
      'GradesStudentReportController.studentSubjectPerformance',
      'ReportCardsController.generateReportCard',
    ]);
  });

  it('refuses every learner-admitting GPA route of any controller before ParentChildGuard (FR-014 follow-up)', () => {
    // A GPA is derived from grades, whatever table it is read from: a new
    // learner-reachable GPA route without the guard first fails here.
    const gpaRoutes: string[] = [];
    const uncontained: string[] = [];
    const gpaControllers = controllerFiles(SRC).filter((file) =>
      /gpa/i.test(readFileSync(file, 'utf8')),
    );
    for (const file of gpaControllers) {
      for (const { id, handler, path } of learnerHandlers(file)) {
        if (!/gpa/i.test(path)) continue;
        gpaRoutes.push(id);
        const guards: unknown[] =
          Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
        if (guards[0] !== LearnerGradeChannelClosedGuard) {
          uncontained.push(`${relative(SRC, file)} ${id} ${path}`);
        }
      }
    }
    expect(uncontained).toEqual([]);
    expect(gpaRoutes.sort()).toEqual([
      'GradesAcademicStandingController.currentGpa',
      'GradesAcademicStandingController.gpaRecords',
      'GradesAcademicStandingController.myGpaRecords',
    ]);
  });

  it('the learner Prisma predicate names neither verified_at nor a legacy release', () => {
    const learner = JSON.stringify(learnerGradeVisibilityWhere(true));
    expect(learner).not.toContain('verified_at');
    expect(learner).not.toContain('released');
    expect(learnerGradeVisibilityWhere(true)).toMatchObject({
      id: { in: [] },
    });
    // The staff report-card predicate keeps the approval evidence (unchanged).
    expect(JSON.stringify(staffReportedGradeWhere())).toContain('verified_at');
  });

  it('the learner raw-SQL aggregates name neither verified_at nor a legacy release', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = { $queryRaw: queryRaw } as never;
    await queryGradeCardAverages(prisma, T1, OWN, true);
    await querySubjectTermCells(prisma, T1, OWN, true);
    expect(queryRaw).toHaveBeenCalledTimes(2);
    for (const [query] of queryRaw.mock.calls) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).not.toContain('verified_at');
      expect(sql).not.toContain("'released'");
      expect(sql).toMatch(/AND\s+FALSE/);
    }
  });

  it('a learner-only event-feed principal reads no legacy grade row', async () => {
    const grades = gradesDb();
    await authorizedEventRows(
      { grades } as never,
      { tenantId: T1, userId: 'guardian-1' },
      [{ role: 'parent', organization_id: null }] as never,
      [gradeEvent('g-own-approved')],
    );
    expect(grades.findFirst).not.toHaveBeenCalled();
  });

  it('a learner-only activity feed reads no legacy grade row', async () => {
    const grades = gradesDb();
    const empty = { findMany: jest.fn().mockResolvedValue([]) };
    await loadCompleteStudentActivitySources(
      { grades, attendance: empty, payments: empty } as never,
      { tenant_id: T1, student_id: OWN },
      true,
    );
    expect(grades.findMany).not.toHaveBeenCalled();
    expect(empty.findMany).toHaveBeenCalledTimes(2);
  });

  it('the academic-publication model has no learner or guardian audience (O-01-2)', () => {
    expect(GRADE_PUBLICATION_AUDIENCES).toEqual(['AUTHORIZED_STAFF']);
  });

  it('enumerates every learner-directed grade notifier (FR-014 follow-up)', () => {
    // A grade-category push or a report-card email reaches learners and
    // guardians; it must call assertLearnerGradesPublished before it sends,
    // whatever legacy fact (is_published, verified_at) it also checks.
    const senders: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const code = stripComments(readFileSync(file, 'utf8'));
      const gradePush = /category:\s*'grade'/.test(code);
      const reportCardEmail =
        /\.generateReportCard\(/.test(code) && /\.sendEmail\(/.test(code);
      if (!gradePush && !reportCardEmail) continue;
      const id = relative(SRC, file);
      senders.push(id);
    }
    expect(Object.keys(LEARNER_GRADE_NOTIFIERS_WITHOUT_GATE)).toEqual([
      'notifications/notification-triggers.service.ts',
    ]);
    expect(senders.sort()).toEqual([
      'notifications/notification-grade-release.helper.ts',
      'notifications/notification-triggers.service.ts',
      'notifications/report-card-email.service.ts',
    ]);
  });

  it('notifyGradePosted (the ungated grade push) has no production caller', () => {
    const callers = sourceFiles(SRC)
      .filter((file) =>
        /\.notifyGradePosted\(/.test(stripComments(readFileSync(file, 'utf8'))),
      )
      .map((file) => relative(SRC, file));
    // NotificationService only delegates to NotificationTriggersService.
    expect(callers).toEqual(['notifications/notification.service.ts']);
  });

  it('the data-subject export reads legacy grades only through the publication filter (FR-014 follow-up)', () => {
    // A new export path that returns legacy grade rows to the subject without
    // readExportableGrades (which withholds unpublished ones) fails here.
    const readers = sourceFiles(join(SRC, 'gdpr'))
      .filter((file) =>
        /\bgrades\.find|FROM\s+grades\b|JOIN\s+grades\b/.test(
          stripComments(readFileSync(file, 'utf8')),
        ),
      )
      .map((file) => relative(SRC, file));
    expect(readers).toEqual(['gdpr/gdpr-export-grades.helper.ts']);
  });

  it('the learner publication gate and its coverage ignore legacy release facts', async () => {
    const rows = [
      grade('approved'),
      grade('draft', { verified_at: null, is_published: false }),
      grade('released', {
        is_published: true,
        assessments: {
          deleted_at: null,
          status: 'released',
          term_id: 'term-1',
        },
      }),
    ];
    const grades = {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(rows.filter((row) => matches(row, where))),
      ),
    };
    const db = {
      grades,
      grade_current_projections: { findMany: jest.fn().mockResolvedValue([]) },
      grade_publications: { findMany: jest.fn().mockResolvedValue([]) },
    };
    expect(
      await gradeReleaseCoveredGrades(db as never, T1, 'assessment-1'),
    ).toEqual(rows);
    expect(
      await reportCardCoveredGrades(db as never, T1, OWN, 'term-1'),
    ).toEqual(rows);
    expect(
      await learnerPublishedGradeKeys(db as never, T1, rows as never),
    ).toEqual(new Set());
    const loadCovered = jest.fn().mockResolvedValue(rows);
    await expect(
      assertLearnerGradesPublished(db as never, T1, loadCovered),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
    });
    expect(loadCovered).not.toHaveBeenCalled();
    expect(db.grade_current_projections.findMany).not.toHaveBeenCalled();
    expect(LEARNER_GRADE_AUDIENCES).toEqual([]);
  });
});

describe('F-1 behaviour: notification and export publication boundaries', () => {
  it('refuses the real grade-release sender before any recipient read, claim or send', async () => {
    const prisma = {
      assessments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assessment-1',
          is_published: true,
          name: 'Exam',
        }),
      },
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
    };
    const delivery = { sendNotification: jest.fn() };
    await expect(
      fanOutGradeRelease(
        prisma as never,
        delivery as never,
        T1,
        'assessment-1',
        { userId: 'staff-1', roles: ['admin'] },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(delivery.sendNotification).not.toHaveBeenCalled();
  });

  it('refuses the real report-card sender before any queue row, render or email', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T1 }) },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: OWN,
          guardian_email: 'parent@example.com',
        }),
      },
      // No person on this learner has a hold (feature 21 P3-34).
      $queryRaw: jest.fn().mockResolvedValue([]),
      student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
      $transaction: jest.fn(),
      report_card_email_log: { create: jest.fn() },
    };
    const email = { sendEmail: jest.fn() };
    const reportCards = { generateReportCard: jest.fn() };
    const service = new ReportCardEmailService(
      prisma as never,
      email as never,
      reportCards as never,
    );
    await expect(
      service.send(
        'staff-1',
        {
          studentId: OWN,
          termId: 'term-1',
          recipientEmail: 'parent@example.com',
        },
        ['admin'],
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.report_card_email_log.create).not.toHaveBeenCalled();
    expect(reportCards.generateReportCard).not.toHaveBeenCalled();
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  function exportDb() {
    const empty = { findMany: jest.fn().mockResolvedValue([]) };
    return {
      students: { findMany: jest.fn().mockResolvedValue([{ id: OWN }]) },
      profiles: { findFirst: jest.fn().mockResolvedValue(null) },
      student_enrollments: empty,
      grades: gradesDb(),
      attendance_entries: empty,
      student_medical_records: empty,
      notifications: empty,
      tenant_settings: empty,
      parental_consents: empty,
      security_audit_events: {
        ...empty,
        create: jest.fn().mockResolvedValue({}),
      },
      clinic_visits: { count: jest.fn().mockResolvedValue(0) },
      grade_current_projections: { findMany: jest.fn().mockResolvedValue([]) },
      grade_publications: { findMany: jest.fn().mockResolvedValue([]) },
    };
  }

  it('the real self-service data export withholds legacy approvals and releases with a receipt', async () => {
    const db = exportDb();
    const service = new GdprDataService(
      db as never,
      { decryptRecord: jest.fn() } as never,
    );
    const result = await service.requestDataExport('learner-user', 'json', T1);
    expect(result.data.grades).toEqual([]);
    expect(result.data.restrictions).toEqual([UNPUBLISHED_GRADES_RESTRICTION]);
    expect(db.grades.findMany).toHaveBeenCalledTimes(1);
    expect(db.grade_current_projections.findMany).not.toHaveBeenCalled();
  });

  it('the export filter uses publication membership, never legacy approval or release facts', async () => {
    const db = exportDb();
    // A later profile's learner audience exercises the publication lookup,
    // including its positive case; V1's empty audience alone cannot prove it.
    db.grade_current_projections.findMany.mockResolvedValue([
      {
        assessment_id: 'assessment-2',
        learner_id: OWN,
        current_publication_id: 'pub-1',
      },
    ] as never);
    db.grade_publications.findMany.mockResolvedValue([
      { id: 'pub-1' },
    ] as never);
    const published = await readExportableGrades(
      db as never,
      T1,
      [OWN],
      { rows: 0 },
      true,
      ['LEARNER_AND_GUARDIAN'],
    );
    expect(published.grades.map((row) => row.id)).toEqual(['g-own-released']);
    expect(db.grade_current_projections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: T1, state: 'PUBLISHED' }),
      }),
    );
    db.grade_publications.findMany.mockResolvedValue([]);
    const unpublished = await readExportableGrades(
      db as never,
      T1,
      [OWN],
      { rows: 0 },
      true,
      ['LEARNER_AND_GUARDIAN'],
    );
    expect(unpublished.grades).toEqual([]);
    expect(unpublished.restriction).toEqual(UNPUBLISHED_GRADES_RESTRICTION);
    const staff = await readExportableGrades(
      db as never,
      T1,
      [OWN],
      { rows: 0 },
      false,
    );
    expect(staff.grades.map((row) => row.id)).toEqual([
      'g-own-approved',
      'g-own-released',
      'g-own-withdrawn-student',
    ]);
    expect(staff.restriction).toBeNull();
  });
});

describe('F-1 behaviour: an approved-but-unpublished grade', () => {
  const learnerSessions = {
    student: { authorizedRoles: ['student'] },
    guardian: { authorizedRoles: ['parent'] },
    'guardian via userRoles': { userRoles: ['parent'] },
    'guardian and student': { authorizedRoles: ['parent', 'student'] },
  };

  it.each(Object.entries(learnerSessions))(
    'is refused to a %s session identically for every target (no existence oracle)',
    (_label, session) => {
      const refusals = [
        { studentId: OWN, tenant: T1 },
        { studentId: OTHER, tenant: T1 },
        { studentId: SIBLING_SCHOOL, tenant: T1 },
        { studentId: OTHER_TENANT, tenant: T2 },
        { studentId: 'learner-that-does-not-exist', tenant: T1 },
      ].map(({ studentId, tenant }) =>
        refusalOf({
          ...session,
          user: { sub: 'caller', tenant_id: tenant },
          params: { studentId },
          query: { studentId },
        }),
      );
      expect(refusals[0]).toEqual({
        status: 403,
        body: expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
      });
      for (const refusal of refusals) expect(refusal).toEqual(refusals[0]);
      expect(JSON.stringify(refusals[0])).not.toContain('learner-');
    },
  );

  it.each([
    ['teacher', ['teacher']],
    ['HOD', ['hod']],
    ['exam officer', ['exam_officer']],
    ['administrator', ['admin']],
    ['staff member who is also a guardian', ['parent', 'teacher']],
  ])('passes the route guard for a %s session', (_label, roles) => {
    expect(refusalOf({ authorizedRoles: roles })).toBeNull();
  });

  it('is absent from the learner service read even when the route is bypassed', async () => {
    const grades = gradesDb();
    const service = new GradesReadsService({ grades } as never);
    const learner = await service.findByStudent(OWN, T1, undefined, true, {
      page: 1,
    });
    expect(learner).toMatchObject({ data: [], meta: { total: 0 } });
    const list = await service.findAll(T1, {
      studentId: OWN,
      learnerOnly: true,
    });
    expect(list).toMatchObject({ data: [], meta: { total: 0 } });
  });

  it('gets no report card for a learner-only session, before any read', async () => {
    const refusals: unknown[] = [];
    for (const roles of [['parent'], ['student'], ['parent', 'student']]) {
      for (const [tenant, studentId] of [
        [T1, OWN],
        [T1, OTHER],
        [T1, SIBLING_SCHOOL],
        [T2, OTHER_TENANT],
      ]) {
        const students = { findFirst: jest.fn() };
        const error = await assertReportCardStudentAccess(
          { students } as never,
          tenant,
          studentId,
          'term-1',
          'caller',
          roles as never,
        ).catch((caught: { getStatus(): number; getResponse(): unknown }) => ({
          status: caught.getStatus(),
          body: caught.getResponse(),
        }));
        expect(students.findFirst).not.toHaveBeenCalled();
        refusals.push(error);
      }
    }
    expect(refusals[0]).toEqual({
      status: 403,
      body: expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
    });
    for (const refusal of refusals) expect(refusal).toEqual(refusals[0]);
  });

  it('stays visible to staff, withdrawn learners included (history kept)', async () => {
    const grades = gradesDb();
    const service = new GradesReadsService({ grades } as never);
    const staff = (await service.findByStudent(OWN, T1, undefined, false, {
      page: 1,
    })) as { data: Row[] };
    expect(staff.data.map((row) => row.id).sort()).toEqual([
      'g-own-approved',
      'g-own-released',
      'g-own-withdrawn-student',
    ]);
    // A staff report card still selects the verified (approved) grade.
    const reported = GRADES.filter((row) =>
      matches(row, { student_id: OWN, ...staffReportedGradeWhere() }),
    ).map((row) => row.id);
    expect(reported).toContain('g-own-approved');
    expect(reported).toContain('g-own-withdrawn-student');
  });

  it('gives no event-feed hint to a learner and keeps it for staff', async () => {
    const learnerDb = gradesDb();
    const learner = await authorizedEventRows(
      { grades: learnerDb } as never,
      { tenantId: T1, userId: 'learner-user' },
      [{ role: 'student', organization_id: null }] as never,
      [gradeEvent('g-own-approved')],
    );
    expect(learner).toEqual([]);

    const staffDb = gradesDb();
    const staff = await authorizedEventRows(
      { grades: staffDb } as never,
      { tenantId: T1, userId: 'teacher-user' },
      [{ role: 'teacher', organization_id: null }] as never,
      [gradeEvent('g-own-approved')],
    );
    expect(staff.map((row) => row.entity_id)).toEqual(['g-own-approved']);
  });

  it('is omitted from a learner activity feed and kept in the staff feed', async () => {
    const empty = { findMany: jest.fn().mockResolvedValue([]) };
    const learner = await loadCompleteStudentActivitySources(
      { grades: gradesDb(), attendance: empty, payments: empty } as never,
      { tenant_id: T1, student_id: OWN },
      true,
    );
    expect(learner.grades).toEqual([]);
    const staff = await loadCompleteStudentActivitySources(
      { grades: gradesDb(), attendance: empty, payments: empty } as never,
      { tenant_id: T1, student_id: OWN },
    );
    expect(staff.grades.map((row) => row.id)).toContain('g-own-approved');
  });
});
