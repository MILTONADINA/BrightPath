import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import type { LmsQuizJourneyPublishDto } from './dto/lms-quiz-journey.dto';
import {
  ATTEMPT,
  INTENT,
  LEARNER,
  LEARNER_USER,
  Q1,
  Q4,
  QUIZ,
  SCHOOL,
  SCOPE,
  TEACHER,
  TENANT,
  allKeys,
  approvedDraft,
  attemptRow,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';

function localAhead(days: number, hour: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00`;
}

const publishDto: LmsQuizJourneyPublishDto = {
  organization_id: SCHOOL,
  intent_id: INTENT,
  base_version: 3,
  window_opens_local: localAhead(2, 8),
  window_closes_local: localAhead(2, 17),
  timezone: 'Africa/Nairobi',
  calendar_version_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
};

function publishWorld(draft = approvedDraft()) {
  const { tx, prisma } = mockPrisma();
  const p = ports(draft, true);
  const service = new LmsQuizJourneyPublishService(prisma, p.drafts, p.grants);
  tx.lms_quiz_publications.findFirst.mockResolvedValue(null);
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
  tx.student_enrollments.findMany.mockResolvedValue([
    { id: 'enr-1', student_id: 'learner-1' },
  ]);
  tx.lms_quiz_publications.create.mockImplementation(({ data }) =>
    Promise.resolve({
      ...publicationRow(),
      ...data,
      id: 'pub-1',
      created_at: new Date(),
    }),
  );
  return { tx, service };
}

describe('BP-BLUEPRINT-0657-001 FR-001 publication is all-or-nothing and immutable', () => {
  it('BP-BLUEPRINT-0657-001 FR-001: names the inaccessible question and unapproved policy, allocates no attempt, then publishes once and replays the same version', async () => {
    const draft = approvedDraft();
    draft.questions[3].hasAccessibleAlternative = false;
    draft.policies[0].approved = false;
    const refused = publishWorld(draft);
    const error = (await refused.service
      .publish(TEACHER, QUIZ, publishDto, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    expect(error.code).toBe(ErrorCode.LMS_QUIZ_NOT_PUBLISHABLE);
    expect(error.details?.reasons).toEqual(
      expect.arrayContaining([
        {
          class: 'accessibility',
          detail: 'MISSING_ACCESSIBLE_ALTERNATIVE',
          ref: Q4,
        },
        { class: 'policy', detail: 'POLICY_NOT_APPROVED', ref: 'timing' },
      ]),
    );
    expect(refused.tx.lms_quiz_publications.create).not.toHaveBeenCalled();
    expect(refused.tx.lms_attempt_timing.create).not.toHaveBeenCalled();
    expect(refused.tx.lms_attempt_authorizations.create).not.toHaveBeenCalled();

    const ok = publishWorld();
    const first = await ok.service.publish(
      TEACHER,
      QUIZ,
      publishDto,
      SCOPE,
      TENANT,
    );
    expect(first).toMatchObject({
      quiz_id: QUIZ,
      version_no: 1,
      question_count: 4,
      cohort_size: 1,
    });
    const created = ok.tx.lms_quiz_publications.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    ok.tx.lms_quiz_publications.findFirst.mockResolvedValueOnce({
      ...publicationRow(),
      ...created,
      id: 'pub-1',
    });
    const replay = await ok.service.publish(
      TEACHER,
      QUIZ,
      publishDto,
      SCOPE,
      TENANT,
    );
    expect(replay.id).toBe(first.id);
    expect(ok.tx.lms_quiz_publications.create).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0657-001 FR-001: refuses stale authority, an ambiguous window, an empty cohort and an unapproved mode with nothing written', async () => {
    const { tx, service } = publishWorld(
      approvedDraft({ requestedModes: ['online', 'offline'] }),
    );
    tx.class_subjects.findFirst.mockResolvedValue(null);
    tx.student_enrollments.findMany.mockResolvedValue([]);
    const dto = {
      ...publishDto,
      window_opens_local: '2026-03-08T02:30',
      timezone: 'America/New_York',
    };
    const error = (await service
      .publish(TEACHER, QUIZ, dto, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    const seen = (
      error.details?.reasons as { class: string; detail: string }[]
    ).map((r) => `${r.class}:${r.detail}`);
    expect(seen).toEqual(
      expect.arrayContaining([
        'authority:ASSIGNMENT_STALE',
        'window:WINDOW_AMBIGUOUS',
        'cohort:COHORT_EMPTY',
        'mode:MODE_NOT_APPROVED',
      ]),
    );
    expect(tx.lms_quiz_publications.create).not.toHaveBeenCalled();
    expect(tx.lms_quiz_cohort_members.createMany).not.toHaveBeenCalled();
  });
});

function attemptWorld(attempt = attemptRow()) {
  const { tx, prisma } = mockPrisma();
  const p = ports();
  const attempts = new LmsQuizJourneyAttemptService(
    prisma,
    p.accommodations,
    p.grants,
  );
  const answers = new LmsQuizJourneyAnswerService(prisma, p.answers);
  let current: Record<string, unknown> = { ...attempt };
  tx.lms_attempt_timing.findFirst.mockImplementation(() =>
    Promise.resolve({
      ...current,
      submit_intent_id: current.submit_intent_id ?? null,
    }),
  );
  tx.lms_attempt_timing.updateMany.mockImplementation(({ data }) => {
    const {
      row_version: _rv,
      updated_at: _u,
      ...rest
    } = data as Record<string, unknown>;
    current = {
      ...current,
      ...rest,
      row_version: (current.row_version as number) + 1,
    };
    return Promise.resolve({ count: 1 });
  });
  tx.students.findFirst.mockResolvedValue({ id: LEARNER });
  tx.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
  tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
  tx.lms_quiz_cohort_members.findFirst.mockResolvedValue({ id: 'member-1' });
  tx.lms_attempt_authorizations.findFirst.mockResolvedValue(null);
  tx.lms_attempt_authorizations.create.mockResolvedValue({});
  tx.lms_attempt_timing.count.mockResolvedValue(0);
  tx.lms_attempt_timing.create.mockImplementation(({ data }) =>
    Promise.resolve({
      ...attemptRow(),
      ...data,
      last_sequence: 0,
      final_at: null,
    }),
  );
  tx.lms_attempt_reconciliations.findFirst.mockResolvedValue(null);
  tx.lms_attempt_reconciliations.create.mockResolvedValue({});
  return { tx, p, attempts, answers, state: () => current };
}

describe('BP-BLUEPRINT-0658-001 FR-002 timed attempt authority, deadline and reconciliation', () => {
  it('BP-BLUEPRINT-0658-001 FR-002: server deadline ignores the client clock; a post-deadline save is refused; reconnect reconciles to the original attempt with results unpublished', async () => {
    const started = await attemptWorld().attempts.start(
      LEARNER_USER,
      QUIZ,
      { organization_id: SCHOOL, intent_id: INTENT, version: 1 },
      SCOPE,
      TENANT,
    );
    expect(
      new Date(started.deadline_at).getTime() -
        new Date(started.server_started_at).getTime(),
    ).toBe(1800 * 1000);
    expect(started.questions).toHaveLength(4);
    expect(started.results_available).toBe(false);
    for (const leaked of [
      'correct_answer',
      'answer_key',
      'score',
      'explanation',
    ])
      expect(allKeys(started)).not.toContain(leaked);

    const deadline = new Date(Date.now() - 3_600_000);
    const w = attemptWorld(attemptRow({ server_deadline_at: deadline }));
    const late = (await w.answers
      .save(
        LEARNER_USER,
        ATTEMPT,
        Q1,
        {
          organization_id: SCHOOL,
          sequence: 4,
          response: { choice: 'a' },
          client_elapsed_ms: 1,
        },
        SCOPE,
        TENANT,
      )
      .catch((e: unknown) => e)) as DomainException;
    expect(late.code).toBe(ErrorCode.LMS_ATTEMPT_EXPIRED);
    expect(w.p.answers.save).not.toHaveBeenCalled();

    const rolledBack = new Date(Date.now() - 7_200_000).toISOString();
    const outcome = await w.answers.submit(
      LEARNER_USER,
      ATTEMPT,
      {
        organization_id: SCHOOL,
        intent_id: INTENT,
        client_reported_at: rolledBack,
      },
      SCOPE,
      TENANT,
    );
    expect(outcome.attempt_id).toBe(ATTEMPT);
    expect(outcome.status).toBe('auto_submitted');
    expect(w.state().final_at).toEqual(deadline);
    for (const leaked of [
      'correct_answer',
      'answer_key',
      'score',
      'explanation',
    ])
      expect(allKeys(outcome)).not.toContain(leaked);
  });

  it('BP-BLUEPRINT-0658-001 FR-002: submission is idempotent and another learner or a revoked relationship gets 404', async () => {
    const w = attemptWorld();
    const first = await w.answers.submit(
      LEARNER_USER,
      ATTEMPT,
      { organization_id: SCHOOL, intent_id: INTENT },
      SCOPE,
      TENANT,
    );
    const again = await w.answers.submit(
      LEARNER_USER,
      ATTEMPT,
      { organization_id: SCHOOL, intent_id: INTENT },
      SCOPE,
      TENANT,
    );
    expect(again.status).toBe(first.status);
    expect(again.attempt_id).toBe(first.attempt_id);
    expect(w.tx.lms_attempt_timing.updateMany).toHaveBeenCalledTimes(1);

    const other = attemptWorld();
    other.tx.students.findFirst.mockResolvedValue({ id: 'other-learner' });
    await expect(
      other.attempts.get(LEARNER_USER, ATTEMPT, SCHOOL, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);

    const revoked = attemptWorld();
    revoked.tx.student_enrollments.findFirst.mockResolvedValue(null);
    const denied = (await revoked.answers
      .save(
        LEARNER_USER,
        ATTEMPT,
        Q1,
        { organization_id: SCHOOL, sequence: 4, response: { choice: 'a' } },
        SCOPE,
        TENANT,
      )
      .catch((e: unknown) => e)) as DomainException;
    expect(denied.code).toBe(ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED);
  });
});
