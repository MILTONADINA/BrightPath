/**
 * Follow-up 2 of F-1 (docs/evidence/authz-grade-release-routes-20261128.md,
 * "Follow-ups: GPA, notifications, export").
 *
 * `POST /notifications/grade-release` (push) and
 * `POST /notifications/send-report-card` (email) tell learners and guardians
 * about grades. Feature 01 FR-014: "no learner or guardian sees it through
 * BrightPath in the first profile"; FR-009: no notification "MAY expose an
 * unpublished value". So each is refused, to the staff caller, unless every
 * grade it covers is published to a learner/guardian audience through the
 * academic-publication model. The legacy `is_published` / `verified_at` facts
 * never admit. No such audience exists today, so both routes refuse before any
 * recipient read, claim, queue row or send. Who may call is unchanged.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertLearnerGradesPublished,
  LEARNER_GRADE_AUDIENCES,
  learnerPublishedGradeKeys,
} from '../academic-publication/learner-grade-publication.helper';
import { fanOutGradeRelease } from './notification-grade-release.helper';
import { ReportCardEmailService } from './report-card-email.service';

jest.mock('../assessments/assessment-read.helper', () => ({
  assertAssessmentReadable: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../grades/hod-department-guard', () => ({
  assertHodDepartmentAuthority: jest.fn().mockResolvedValue(undefined),
}));

const T1 = 'tenant-1';
const ASSESSMENT = 'assessment-1';
const OWN = 'learner-own';
const OTHER = 'learner-other';
const TEACHER = { userId: 'teacher-1', roles: ['teacher'] };
/** A learner/guardian audience a later profile may add (not in V1). */
const LATER_LEARNER_AUDIENCE = ['LEARNER_AND_GUARDIAN'];

type Row = Record<string, unknown>;

function refusal(error: unknown) {
  const e = error as { getStatus(): number; getResponse(): unknown };
  return { status: e.getStatus(), body: e.getResponse() };
}

const NOT_PUBLISHED = {
  status: 403,
  body: {
    code: 'OPERATION.NOT_PERMITTED',
    message:
      'This notification covers grades that are not published to learners or guardians.',
    details: {
      operation: 'learner_grade_notification',
      reasonClasses: ['GRADE_NOT_PUBLISHED'],
    },
  },
};

/** A grade-release database whose legacy facts all say "released". */
function releaseDb() {
  return {
    assessments: {
      findFirst: jest.fn().mockResolvedValue({
        id: ASSESSMENT,
        is_published: true,
        name: 'Mid-term',
        courses: { course_name: 'Maths' },
        classes: { name: '7A' },
      }),
    },
    grades: {
      findMany: jest.fn().mockResolvedValue([
        { assessment_id: ASSESSMENT, student_id: OWN },
        { assessment_id: ASSESSMENT, student_id: OTHER },
      ]),
    },
    grade_current_projections: { findMany: jest.fn().mockResolvedValue([]) },
    grade_publications: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue([{ profile_id: 'profile-1' }]),
    $executeRaw: jest.fn().mockResolvedValue(0),
    notifications: { findMany: jest.fn().mockResolvedValue([]) },
    notification_preferences: { findMany: jest.fn().mockResolvedValue([]) },
    message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('FR-014 / FR-009 POST /notifications/grade-release: no push off legacy facts', () => {
  it('refuses the staff caller with a registered error before any recipient read, claim or send', async () => {
    const prisma = releaseDb();
    const delivery = { sendNotification: jest.fn().mockResolvedValue('sent') };
    const error = await fanOutGradeRelease(
      prisma as never,
      delivery as never,
      T1,
      ASSESSMENT,
      TEACHER,
    ).catch((caught: unknown) => caught);
    expect(refusal(error)).toEqual(NOT_PUBLISHED);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.notifications.findMany).not.toHaveBeenCalled();
    expect(delivery.sendNotification).not.toHaveBeenCalled();
    // No grade or publication row is even read: V1 has no learner audience.
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    expect(JSON.stringify(refusal(error))).not.toContain('learner-');
  });

  it('who may call is unchanged: authorization refusals still come first', async () => {
    const prisma = releaseDb();
    const delivery = { sendNotification: jest.fn() };
    await expect(
      fanOutGradeRelease(prisma as never, delivery as never, T1, ASSESSMENT, {
        userId: 'x',
        roles: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    prisma.assessments.findFirst.mockResolvedValueOnce(null);
    await expect(
      fanOutGradeRelease(
        prisma as never,
        delivery as never,
        T1,
        ASSESSMENT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(delivery.sendNotification).not.toHaveBeenCalled();
  });

  it('first profile: the only publication audience is staff, so no learner audience exists', () => {
    expect(LEARNER_GRADE_AUDIENCES).toEqual([]);
  });
});

/** In-memory publication model that applies the helper's predicates. */
function publicationDb(projections: Row[], publications: Row[]) {
  const inList = (value: unknown, cond: unknown) =>
    !cond ||
    (typeof cond === 'object' && 'in' in (cond as Row)
      ? ((cond as Row).in as unknown[]).includes(value)
      : value === cond);
  return {
    grade_current_projections: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          projections.filter(
            (p) =>
              p.tenant_id === where.tenant_id &&
              p.state === where.state &&
              p.current_publication_id !== null &&
              inList(p.assessment_id, where.assessment_id) &&
              inList(p.learner_id, where.learner_id),
          ),
        ),
      ),
    },
    grade_publications: {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          publications.filter(
            (p) =>
              p.tenant_id === where.tenant_id &&
              inList(p.id, where.id) &&
              inList(p.audience, where.audience) &&
              p.withdrawn_at === null &&
              p.superseded_by_publication_id === null,
          ),
        ),
      ),
    },
  };
}

function projection(learner: string, publicationId: string, overrides = {}) {
  return {
    tenant_id: T1,
    assessment_id: ASSESSMENT,
    learner_id: learner,
    state: 'PUBLISHED',
    current_publication_id: publicationId,
    ...overrides,
  };
}

function publication(id: string, overrides = {}) {
  return {
    id,
    tenant_id: T1,
    audience: LATER_LEARNER_AUDIENCE[0],
    withdrawn_at: null,
    superseded_by_publication_id: null,
    ...overrides,
  };
}

const COVERED = [
  { assessment_id: ASSESSMENT, student_id: OWN },
  { assessment_id: ASSESSMENT, student_id: OTHER },
];

describe('FR-009 the publication gate itself (every covered grade, or nothing)', () => {
  const check = (db: ReturnType<typeof publicationDb>, audiences: string[]) =>
    assertLearnerGradesPublished(
      db as never,
      T1,
      () => Promise.resolve(COVERED),
      audiences,
    ).then(
      () => 'admitted',
      (error: unknown) => refusal(error),
    );

  it('admits only when every covered grade is published to a learner audience', async () => {
    const db = publicationDb(
      [projection(OWN, 'pub-1'), projection(OTHER, 'pub-2')],
      [publication('pub-1'), publication('pub-2')],
    );
    expect(await check(db, LATER_LEARNER_AUDIENCE)).toBe('admitted');
  });

  it.each([
    [
      'one covered grade unpublished (partial cohort)',
      [projection(OWN, 'pub-1')],
      [publication('pub-1')],
    ],
    [
      'one publication withdrawn',
      [projection(OWN, 'pub-1'), projection(OTHER, 'pub-2')],
      [
        publication('pub-1'),
        publication('pub-2', { withdrawn_at: new Date() }),
      ],
    ],
    [
      'one publication superseded',
      [projection(OWN, 'pub-1'), projection(OTHER, 'pub-2')],
      [
        publication('pub-1'),
        publication('pub-2', { superseded_by_publication_id: 'pub-3' }),
      ],
    ],
    [
      'one published to AUTHORIZED_STAFF only (FR-014)',
      [projection(OWN, 'pub-1'), projection(OTHER, 'pub-2')],
      [
        publication('pub-1'),
        publication('pub-2', { audience: 'AUTHORIZED_STAFF' }),
      ],
    ],
    [
      'one projection not PUBLISHED (approved only)',
      [
        projection(OWN, 'pub-1'),
        projection(OTHER, 'pub-2', { state: 'APPROVED' }),
      ],
      [publication('pub-1'), publication('pub-2')],
    ],
    [
      'one published in another tenant',
      [
        projection(OWN, 'pub-1'),
        projection(OTHER, 'pub-2', { tenant_id: 'tenant-2' }),
      ],
      [publication('pub-1'), publication('pub-2', { tenant_id: 'tenant-2' })],
    ],
  ])('refuses when %s', async (_label, projections, publications) => {
    const db = publicationDb(projections, publications);
    expect(await check(db, LATER_LEARNER_AUDIENCE)).toEqual(NOT_PUBLISHED);
  });

  it('in the first profile even a fully staff-published cohort is refused, before any read', async () => {
    const db = publicationDb(
      [projection(OWN, 'pub-1'), projection(OTHER, 'pub-2')],
      [
        publication('pub-1', { audience: 'AUTHORIZED_STAFF' }),
        publication('pub-2', { audience: 'AUTHORIZED_STAFF' }),
      ],
    );
    const loadCovered = jest.fn().mockResolvedValue(COVERED);
    const outcome = await assertLearnerGradesPublished(
      db as never,
      T1,
      loadCovered,
    ).catch((error: unknown) => refusal(error));
    expect(outcome).toEqual(NOT_PUBLISHED);
    expect(loadCovered).not.toHaveBeenCalled();
    expect(db.grade_current_projections.findMany).not.toHaveBeenCalled();
    expect(await learnerPublishedGradeKeys(db as never, T1, COVERED)).toEqual(
      new Set(),
    );
  });
});

describe('FR-014 / FR-009 POST /notifications/send-report-card: no report card off legacy facts', () => {
  function emailSetup(roles: string[]) {
    const prisma = {
      $transaction: jest.fn(),
      $executeRaw: jest.fn(),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T1 }) },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: OWN,
          first_name: 'Ada',
          last_name: 'Lee',
          guardian_email: 'parent@example.com',
        }),
      },
      student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
      grades: { findMany: jest.fn().mockResolvedValue(COVERED.slice(0, 1)) },
      report_card_email_log: { findFirst: jest.fn(), create: jest.fn() },
    };
    const email = { sendEmail: jest.fn() };
    const reportCards = { generateReportCard: jest.fn() };
    const service = new ReportCardEmailService(
      prisma as never,
      email as never,
      reportCards as never,
    );
    const send = () =>
      service
        .send(
          'staff-1',
          {
            studentId: OWN,
            termId: 'term-1',
            recipientEmail: 'parent@example.com',
          },
          roles as never,
          { schoolId: 'school-1', byNamedGrant: false, sessionId: null },
        )
        .catch((error: unknown) => error);
    return { prisma, email, reportCards, send };
  }

  it.each([['admin'], ['principal'], ['school_admin']])(
    'refuses a %s caller with a registered error before the queued row, render or send',
    async (role) => {
      const { prisma, email, reportCards, send } = emailSetup([role]);
      expect(refusal(await send())).toEqual(NOT_PUBLISHED);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.report_card_email_log.create).not.toHaveBeenCalled();
      expect(reportCards.generateReportCard).not.toHaveBeenCalled();
      expect(email.sendEmail).not.toHaveBeenCalled();
    },
  );

  it('who may call is unchanged: a non-sending role is still refused by the access check first', async () => {
    const { email, send } = emailSetup(['parent']);
    const error = await send();
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(refusal(error).body).toMatchObject({
      message: 'You cannot send student report cards',
    });
    expect(email.sendEmail).not.toHaveBeenCalled();
  });
});
