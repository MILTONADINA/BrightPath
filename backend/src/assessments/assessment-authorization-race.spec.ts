import { serviceDriver } from './lms-quiz-acceptance.spec-helper';
import { ac0649 } from './lms-quiz-acceptance-scenarios.spec-helper';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteAssessmentWithoutGrades } from './assessment-delete-guard';
import { transitionAssessmentStatus } from './assessment-status-transition';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import { QUIZ, SCHOOL, SCOPE, TENANT } from './lms-quiz-journey.spec-helper';
import {
  T0,
  runClockBackDisconnectScenario,
  timedQuizWorld,
  type LmsAttemptJourneyApi,
} from './lms-quiz-journey-0658.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('assessment authorization snapshot races', () => {
  const authorized = {
    class_section_id: 'class-authorized',
    subject_id: 'subject-authorized',
  };

  it('status CAS fails when the assessment was reassigned after authorization', async () => {
    const db = {
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      assessments: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'assessment-1',
            status: 'draft',
            ...authorized,
          })
          .mockResolvedValueOnce(null),
        updateMany: jest.fn(async ({ where }: any) => ({
          count:
            where.class_section_id === authorized.class_section_id &&
            where.subject_id === authorized.subject_id
              ? 0
              : 1,
        })),
      },
    };
    staffedAt(db, 'school-1');
    const prisma = {
      ...db,
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
    } as unknown as PrismaService;
    staffedAt(prisma, 'school-1');

    await expect(
      transitionAssessmentStatus(
        prisma,
        'assessment-1',
        'tenant-1',
        'published',
        { userId: 'admin-1', roles: ['admin'] },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('delete fails before counting or deleting when the locked scope moved', async () => {
    const prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'assessment-1',
          class_section_id: 'class-moved',
          subject_id: 'subject-moved',
        },
      ]),
      grades: { count: jest.fn() },
      assessments: { deleteMany: jest.fn() },
    } as unknown as PrismaService;
    staffedAt(prisma, 'school-1');

    await expect(
      deleteAssessmentWithoutGrades(
        prisma,
        'assessment-1',
        'tenant-1',
        () => new Error('missing'),
        authorized,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.grades.count).not.toHaveBeenCalled();
    expect(prisma.assessments.deleteMany).not.toHaveBeenCalled();
  });
});

/**
 * BPB-LMS-QUIZ-MODEL D3 server primitives (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the real lms-quiz services on mocked Prisma
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0649-AC-001: Race attempt creation using a caller-selected attempt number', () =>
    ac0649(serviceDriver));
});
// BPB-LMS-QUIZ-JOURNEY D3 anchor (features/feature-70-lms-quiz-journey.md, Test Coverage Map):
// the timed-attempt server primitives, exercised directly as services against a stateful world.
describe('BPB-LMS-QUIZ-JOURNEY D3 server primitives', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
    });
    jest.setSystemTime(T0);
  });
  afterEach(() => jest.useRealTimers());

  it('BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz', async () => {
    const world = timedQuizWorld();
    const attempts = new LmsQuizJourneyAttemptService(
      world.prisma,
      world.p.accommodations,
      world.p.grants,
    );
    const answers = new LmsQuizJourneyAnswerService(
      world.prisma,
      world.p.answers,
    );
    const staff = new LmsQuizJourneyStaffService(world.prisma, world.p.grants);
    const api: LmsAttemptJourneyApi = {
      start: (userId, version, intentId) =>
        attempts.start(
          userId,
          QUIZ,
          { organization_id: SCHOOL, intent_id: intentId, version },
          SCOPE,
          TENANT,
        ),
      save: (
        userId,
        attemptId,
        questionId,
        sequence,
        response,
        clientElapsedMs,
      ) =>
        answers.save(
          userId,
          attemptId,
          questionId,
          {
            organization_id: SCHOOL,
            sequence,
            response,
            ...(clientElapsedMs === undefined
              ? {}
              : { client_elapsed_ms: clientElapsedMs }),
          },
          SCOPE,
          TENANT,
        ),
      submit: (userId, attemptId, intentId, clientReportedAt) =>
        answers.submit(
          userId,
          attemptId,
          {
            organization_id: SCHOOL,
            intent_id: intentId,
            ...(clientReportedAt
              ? { client_reported_at: clientReportedAt }
              : {}),
          },
          SCOPE,
          TENANT,
        ),
      get: (userId, attemptId) =>
        attempts.get(userId, attemptId, SCHOOL, SCOPE, TENANT),
      reconcile: (staffId, attemptId, intentId) =>
        staff.reconcile(
          staffId,
          attemptId,
          { organization_id: SCHOOL, intent_id: intentId },
          SCOPE,
          TENANT,
        ),
    };
    await runClockBackDisconnectScenario(world, api);
    // Server primitives: every attempt read and write carried the tenant and school predicates.
    for (const call of world.tx.lms_attempt_timing.findFirst.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    for (const call of world.tx.lms_attempt_timing.updateMany.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        row_version: expect.any(Number),
      });
    }
  });
});
