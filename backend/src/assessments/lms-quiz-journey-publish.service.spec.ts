import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import { lmsRequestDigest } from './lms-quiz-journey.helper';
import {
  INTENT,
  OTHER_SCHOOL,
  QUIZ,
  SCHOOL,
  SCOPE,
  SECTION,
  TEACHER,
  TENANT,
  Q4,
  allKeys,
  approvedDraft,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';
import type { LmsQuizJourneyPublishDto } from './dto/lms-quiz-journey.dto';

function futureLocal(daysAhead: number, hour: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00`;
}

function dto(
  overrides: Partial<LmsQuizJourneyPublishDto> = {},
): LmsQuizJourneyPublishDto {
  return {
    organization_id: SCHOOL,
    intent_id: INTENT,
    base_version: 3,
    window_opens_local: futureLocal(2, 8),
    window_closes_local: futureLocal(2, 17),
    timezone: 'Africa/Nairobi',
    calendar_version_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    ...overrides,
  };
}

function setup(draft = approvedDraft(), granted = true) {
  const { tx, prisma } = mockPrisma();
  const p = ports(draft, granted);
  const service = new LmsQuizJourneyPublishService(prisma, p.drafts, p.grants);
  tx.lms_quiz_publications.findFirst.mockResolvedValue(null);
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
  tx.student_enrollments.findMany.mockResolvedValue([
    { id: 'enr-1', student_id: 'learner-1' },
    { id: 'enr-2', student_id: 'learner-2' },
  ]);
  tx.lms_quiz_publications.create.mockImplementation(({ data }) =>
    Promise.resolve({
      ...publicationRow(),
      ...data,
      id: 'pub-1',
      created_at: new Date(),
    }),
  );
  return { tx, service, p };
}

async function refusal(promise: Promise<unknown>): Promise<DomainException> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(DomainException);
  return error as DomainException;
}

describe('FR-001 publish an immutable quiz version to the server-derived cohort', () => {
  it('FR-001: refuses an inaccessible question and an unapproved timing policy, naming both, and writes nothing', async () => {
    const draft = approvedDraft();
    draft.questions[3].hasAccessibleAlternative = false;
    draft.policies[0].approved = false;
    const { tx, service } = setup(draft);
    const error = await refusal(
      service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    );
    expect(error.code).toBe(ErrorCode.LMS_QUIZ_NOT_PUBLISHABLE);
    expect(error.getStatus()).toBe(422);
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
    expect(tx.lms_quiz_publications.create).not.toHaveBeenCalled();
    expect(tx.lms_quiz_cohort_members.createMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-003: without the capability there is no quiz, and nothing is read or written', async () => {
    const { tx, service } = setup(approvedDraft(), false);
    await expect(
      service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.lms_quiz_publications.findFirst).not.toHaveBeenCalled();
    expect(tx.lms_quiz_publications.create).not.toHaveBeenCalled();
  });

  it('FR-001: refuses a stale assignment, ambiguous window and empty cohort together', async () => {
    const { tx, service } = setup();
    tx.class_subjects.findFirst.mockResolvedValue(null);
    tx.student_enrollments.findMany.mockResolvedValue([]);
    const error = await refusal(
      service.publish(
        TEACHER,
        QUIZ,
        dto({
          window_opens_local: '2026-03-08T02:30',
          timezone: 'America/New_York',
        }),
        SCOPE,
        TENANT,
      ),
    );
    const details = (
      error.details?.reasons as { class: string; detail: string }[]
    ).map((r) => `${r.class}:${r.detail}`);
    expect(details).toEqual(
      expect.arrayContaining([
        'authority:ASSIGNMENT_STALE',
        'window:WINDOW_AMBIGUOUS',
        'cohort:COHORT_EMPTY',
      ]),
    );
  });

  it('FR-001: refuses missing approved policy values instead of defaulting them (LB-07)', async () => {
    const { service } = setup(
      approvedDraft({
        durationSeconds: null,
        attemptAllowance: null,
        capAtWindowClose: null,
      }),
    );
    const error = await refusal(
      service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    );
    expect(error.details?.reasons).toEqual(
      expect.arrayContaining([
        { class: 'policy', detail: 'POLICY_VALUE_MISSING', ref: 'timing' },
        { class: 'policy', detail: 'POLICY_VALUE_MISSING', ref: 'attempt' },
      ]),
    );
  });

  it('FR-001: never enables an unapproved assessment mode', async () => {
    const { service } = setup(
      approvedDraft({ requestedModes: ['online', 'proctored'] }),
    );
    const error = await refusal(
      service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    );
    expect(error.details?.reasons).toEqual([
      { class: 'mode', detail: 'MODE_NOT_APPROVED', ref: 'proctored' },
    ]);
  });

  it('FR-001: compare-and-set on the base version (409, nothing written)', async () => {
    const { tx, service } = setup();
    await expect(
      service.publish(TEACHER, QUIZ, dto({ base_version: 2 }), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.lms_quiz_publications.create).not.toHaveBeenCalled();
  });

  it('FR-001: a racing publication of the same base version loses with 409', async () => {
    const { tx, service } = setup();
    tx.lms_quiz_publications.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    await expect(
      service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-001: a foreign school or unknown draft answers 404 without a domain read leak', async () => {
    const { service } = setup();
    await expect(
      service.publish(
        TEACHER,
        QUIZ,
        dto({ organization_id: OTHER_SCHOOL }),
        SCOPE,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const missing = setup(null);
    await expect(
      missing.service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('US-70.1 publish an accessible quiz from approved immutable policies', () => {
  it('US-70.1: a complete approved version publishes once to the server-derived cohort, and the replay returns it', async () => {
    const { tx, service } = setup();
    const first = await service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT);
    expect(first).toMatchObject({
      quiz_id: QUIZ,
      version_no: 1,
      cohort_size: 2,
      question_count: 4,
    });
    expect(tx.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          class_section_id: SECTION,
        }),
        take: expect.any(Number),
      }),
    );
    expect(tx.lms_quiz_cohort_members.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          learner_id: 'learner-1',
        }),
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          learner_id: 'learner-2',
        }),
      ],
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(allKeys(first)).not.toContain('correct_answer');

    // Replay after a lost response: same intent, same request => the same version, no new write.
    const created = tx.lms_quiz_publications.create.mock.calls[0][0].data;
    tx.lms_quiz_publications.findFirst.mockResolvedValueOnce({
      ...publicationRow(),
      ...created,
      id: 'pub-1',
    });
    const replay = await service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT);
    expect(replay.id).toBe(first.id);
    expect(tx.lms_quiz_publications.create).toHaveBeenCalledTimes(1);
  });

  it('US-70.1: the same intent with a different request is refused', async () => {
    const { tx, service } = setup();
    tx.lms_quiz_publications.findFirst.mockResolvedValueOnce({
      ...publicationRow(),
      request_digest: lmsRequestDigest({ other: true }),
    });
    await expect(
      service.publish(TEACHER, QUIZ, dto(), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
