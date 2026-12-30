import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { lmsRequestDigest } from './lms-quiz-journey.helper';
import {
  ATTEMPT,
  INTENT,
  LEARNER,
  LEARNER_USER,
  QUIZ,
  SCHOOL,
  SCOPE,
  TEACHER,
  TENANT,
  allKeys,
  attemptRow,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';

function setup() {
  const { tx, prisma } = mockPrisma();
  const p = ports();
  const service = new LmsQuizJourneyAttemptService(
    prisma,
    p.accommodations,
    p.grants,
  );
  tx.students.findFirst.mockResolvedValue({ id: LEARNER });
  tx.lms_attempt_authorizations.findFirst.mockResolvedValue(null);
  tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
  tx.lms_quiz_cohort_members.findFirst.mockResolvedValue({ id: 'member-1' });
  tx.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
  tx.lms_attempt_timing.count.mockResolvedValue(0);
  tx.lms_attempt_authorizations.create.mockResolvedValue({});
  tx.lms_attempt_timing.create.mockImplementation(({ data }) =>
    Promise.resolve({
      ...attemptRow(),
      ...data,
      last_sequence: 0,
      final_at: null,
    }),
  );
  return { tx, prisma, service, p };
}

const startDto = { organization_id: SCHOOL, intent_id: INTENT, version: 1 };

describe('FR-002 authorize a timed attempt against the exact version, window, accommodation and allowance', () => {
  it('FR-002: authorizes the published questions with a server deadline and no keys', async () => {
    const { tx, service, p } = setup();
    p.accommodations.currentFor.mockResolvedValue({
      versionId: 'acc-1',
      extraSeconds: 600,
    });
    const before = Date.now();
    const attempt = await service.start(
      LEARNER_USER,
      QUIZ,
      startDto,
      SCOPE,
      TENANT,
    );
    expect(attempt.status).toBe('in_progress');
    expect(attempt.questions).toHaveLength(4);
    const deadline = new Date(attempt.deadline_at).getTime();
    const started = new Date(attempt.server_started_at).getTime();
    expect(deadline - started).toBe((1800 + 600) * 1000);
    expect(started).toBeGreaterThanOrEqual(before);
    expect(attempt.results_available).toBe(false);
    const keys = allKeys(attempt);
    for (const leaked of [
      'correct_answer',
      'answer_key',
      'score',
      'explanation',
    ])
      expect(keys).not.toContain(leaked);
    expect(tx.lms_attempt_authorizations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accommodation_version_id: 'acc-1',
        allowance_remaining: 1,
        attempt_no: 1,
      }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'before the window opens',
      { window_opens_at: new Date(Date.now() + 3_600_000) },
      'WINDOW_NOT_OPEN',
    ],
    [
      'after the window closes',
      { window_closes_at: new Date(Date.now() - 60_000) },
      'WINDOW_CLOSED',
    ],
    [
      'for a version that is not the published one',
      { version_no: 2 },
      'VERSION_MISMATCH',
    ],
  ])(
    'FR-002: denies %s without allocating an attempt',
    async (_label, override, reason) => {
      const { tx, service } = setup();
      tx.lms_quiz_publications.findFirst.mockResolvedValue(
        publicationRow(override),
      );
      const error = (await service
        .start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT)
        .catch((e: unknown) => e)) as DomainException;
      expect(error).toBeInstanceOf(DomainException);
      expect(error.code).toBe(ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED);
      expect(error.details).toEqual({ reason });
      expect(tx.lms_attempt_timing.create).not.toHaveBeenCalled();
      expect(tx.lms_attempt_authorizations.create).not.toHaveBeenCalled();
    },
  );

  it('FR-002: denies after the allowance is used', async () => {
    const { tx, service } = setup();
    tx.lms_attempt_timing.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(0);
    const error = (await service
      .start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    expect(error.details).toEqual({ reason: 'ALLOWANCE_EXHAUSTED' });
    expect(tx.lms_attempt_timing.create).not.toHaveBeenCalled();
  });

  it('FR-002: a revoked relationship or a learner outside the cohort answers 404 (no existence leak)', async () => {
    const revoked = setup();
    revoked.tx.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(
      revoked.service.start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    const outsider = setup();
    outsider.tx.lms_quiz_cohort_members.findFirst.mockResolvedValue(null);
    await expect(
      outsider.service.start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-002: a replayed start returns the original attempt identity', async () => {
    const { tx, service } = setup();
    tx.lms_attempt_authorizations.findFirst.mockResolvedValue({
      attempt_id: ATTEMPT,
      learner_id: LEARNER,
      request_digest: lmsRequestDigest({
        op: 'lms.attempt.start',
        userId: LEARNER_USER,
        quizId: QUIZ,
        organizationId: SCHOOL,
        version: 1,
      }),
    });
    tx.lms_attempt_timing.findFirst.mockResolvedValue(attemptRow());
    const replay = await service.start(
      LEARNER_USER,
      QUIZ,
      startDto,
      SCOPE,
      TENANT,
    );
    expect(replay.attempt_id).toBe(ATTEMPT);
    expect(tx.lms_attempt_timing.create).not.toHaveBeenCalled();
  });

  it('FR-002: another learner reading an attempt gets 404; staff without a grant too', async () => {
    const { tx, prisma } = setup();
    tx.lms_attempt_timing.findFirst.mockResolvedValue(attemptRow());
    tx.students.findFirst.mockResolvedValue({ id: 'someone-else' });
    const p = ports(undefined, false);
    const denying = new LmsQuizJourneyAttemptService(
      prisma,
      p.accommodations,
      p.grants,
    );
    await expect(
      denying.get(TEACHER, ATTEMPT, SCHOOL, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-002: the owning learner reads state with server time and no results', async () => {
    const { tx, service } = setup();
    tx.lms_attempt_timing.findFirst.mockResolvedValue(attemptRow());
    const state = await service.get(
      LEARNER_USER,
      ATTEMPT,
      SCHOOL,
      SCOPE,
      TENANT,
    );
    expect(state.attempt_id).toBe(ATTEMPT);
    expect(state.remaining_ms).toBeGreaterThan(0);
    expect(state.results_available).toBe(false);
  });
});
