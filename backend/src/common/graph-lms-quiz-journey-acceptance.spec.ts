import { NotFoundException } from '@nestjs/common';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { LmsQuizJourneyPublishService } from '../assessments/lms-quiz-journey-publish.service';
import { LmsQuizJourneyAttemptService } from '../assessments/lms-quiz-journey-attempt.service';
import { LmsQuizJourneyAnswerService } from '../assessments/lms-quiz-journey-answer.service';
import {
  DenyAllLmsQuizCapabilityGrants,
  UnboundLmsQuizDraftSource,
} from '../assessments/lms-quiz-journey-ports';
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
} from '../assessments/lms-quiz-journey.spec-helper';

function local(daysAhead: number, hour: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00`;
}

const publishDto = {
  organization_id: SCHOOL,
  intent_id: INTENT,
  base_version: 3,
  window_opens_local: local(2, 8),
  window_closes_local: local(2, 17),
  timezone: 'Africa/Nairobi',
  calendar_version_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
};

describe('graph-lms-quiz-journey acceptance', () => {
  it('BP-BLUEPRINT-0657-AC-001: Publish an inaccessible question or an unapproved timing policy', async () => {
    // Adverse: inaccessible question 4 + unapproved timing policy, valid content and dates.
    const { tx, prisma } = mockPrisma();
    const draft = approvedDraft();
    draft.questions[3].hasAccessibleAlternative = false;
    draft.policies[0].approved = false;
    const p = ports(draft);
    const service = new LmsQuizJourneyPublishService(
      prisma,
      p.drafts,
      p.grants,
    );
    tx.lms_quiz_publications.findFirst.mockResolvedValue(null);
    tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
    tx.student_enrollments.findMany.mockResolvedValue([
      { id: 'enr-1', student_id: LEARNER },
    ]);
    const error = (await service
      .publish(TEACHER, QUIZ, publishDto, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    expect(error.code).toBe(ErrorCode.LMS_QUIZ_NOT_PUBLISHABLE);
    const refs = (error.details?.reasons as { ref?: string }[]).map(
      (r) => r.ref,
    );
    expect(refs).toEqual(expect.arrayContaining([Q4, 'timing']));
    // No learner attempt and no version is allocated by the failed request.
    expect(tx.lms_attempt_timing.create).not.toHaveBeenCalled();
    expect(tx.lms_quiz_publications.create).not.toHaveBeenCalled();

    // Recovery: the corrected draft publishes once; a replay returns the same version.
    const fixed = ports(approvedDraft());
    const ok = new LmsQuizJourneyPublishService(
      prisma,
      fixed.drafts,
      fixed.grants,
    );
    tx.lms_quiz_publications.create.mockImplementation(({ data }) =>
      Promise.resolve({
        ...publicationRow(),
        ...data,
        id: 'pub-1',
        created_at: new Date(),
      }),
    );
    const published = await ok.publish(
      TEACHER,
      QUIZ,
      publishDto,
      SCOPE,
      TENANT,
    );
    tx.lms_quiz_publications.findFirst.mockResolvedValueOnce({
      ...publicationRow(),
      ...tx.lms_quiz_publications.create.mock.calls[0][0].data,
      id: 'pub-1',
    });
    expect(
      (await ok.publish(TEACHER, QUIZ, publishDto, SCOPE, TENANT)).id,
    ).toBe(published.id);
    expect(tx.lms_quiz_publications.create).toHaveBeenCalledTimes(1);

    // Default bindings fail closed: no grant source (OWNER-GRANT-001) and no quiz model bound.
    await expect(new DenyAllLmsQuizCapabilityGrants().holds()).resolves.toBe(
      false,
    );
    await expect(
      new UnboundLmsQuizDraftSource().loadDraft(),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_QUIZ_MODEL_UNAVAILABLE,
    });
  });

  it('BP-BLUEPRINT-0658-AC-001: Roll the device clock backward and disconnect during a timed quiz', async () => {
    const { tx, prisma } = mockPrisma();
    const p = ports();
    const attempts = new LmsQuizJourneyAttemptService(
      prisma,
      p.accommodations,
      p.grants,
    );
    const answers = new LmsQuizJourneyAnswerService(prisma, p.answers);
    // An authorized attempt with server deadline D, three answers acknowledged.
    const deadline = new Date(Date.now() - 1_000);
    let current: Record<string, unknown> = attemptRow({
      server_deadline_at: deadline,
      last_sequence: 3,
    });
    tx.lms_attempt_timing.findFirst.mockImplementation(() =>
      Promise.resolve({ ...current }),
    );
    tx.lms_attempt_timing.updateMany.mockImplementation(({ data }) => {
      const {
        row_version: _r,
        updated_at: _u,
        ...rest
      } = data as Record<string, unknown>;
      current = { ...current, ...rest };
      return Promise.resolve({ count: 1 });
    });
    tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
    tx.students.findFirst.mockResolvedValue({ id: LEARNER });
    tx.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
    tx.lms_attempt_reconciliations.create.mockResolvedValue({});

    // Device clock rolled back one hour, disconnected until after D: the save sent on
    // reconnect carries a skewed client time and is refused; nothing extends D.
    const late = (await answers
      .save(
        LEARNER_USER,
        ATTEMPT,
        Q1,
        {
          organization_id: SCHOOL,
          sequence: 4,
          response: { c: 1 },
          client_elapsed_ms: 1,
        },
        SCOPE,
        TENANT,
      )
      .catch((e: unknown) => e)) as DomainException;
    expect(late.code).toBe(ErrorCode.LMS_ATTEMPT_EXPIRED);
    const state = await attempts.get(
      LEARNER_USER,
      ATTEMPT,
      SCHOOL,
      SCOPE,
      TENANT,
    );
    expect(state.deadline_at).toBe(deadline.toISOString());
    expect(state.remaining_ms).toBe(0);

    // Reconnect: the attempt reconciles to its original identity and a final status.
    const final = await answers.submit(
      LEARNER_USER,
      ATTEMPT,
      {
        organization_id: SCHOOL,
        intent_id: INTENT,
        client_reported_at: new Date(Date.now() - 3_600_000).toISOString(),
      },
      SCOPE,
      TENANT,
    );
    expect(final.attempt_id).toBe(ATTEMPT);
    expect(final.status).toBe('auto_submitted');
    expect(current.final_at).toEqual(deadline);
    // Durable answers preserved; scores and explanations stay unpublished.
    expect(p.answers.save).not.toHaveBeenCalled();
    expect(final.results_available).toBe(false);
    for (const leaked of ['score', 'explanation', 'correct_answer'])
      expect(allKeys(final)).not.toContain(leaked);

    // Another learner's attempt is never exposed.
    tx.students.findFirst.mockResolvedValue({ id: 'another-learner' });
    p.grants.holds.mockResolvedValue(false);
    await expect(
      attempts.get(LEARNER_USER, ATTEMPT, SCHOOL, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
