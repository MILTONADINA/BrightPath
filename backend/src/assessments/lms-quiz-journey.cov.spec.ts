import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizJourneyAttemptService } from './lms-quiz-journey-attempt.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import { LmsQuizJourneyController } from './lms-quiz-journey.controller';
import {
  lmsRequestDigest,
  parseQuestionSnapshot,
  requireLmsIdempotencyKey,
} from './lms-quiz-journey.helper';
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
  attemptRow,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';

const startDto = { organization_id: SCHOOL, intent_id: INTENT, version: 1 };

function attemptSetup(learnerRow: unknown = { id: LEARNER }) {
  const { tx, prisma } = mockPrisma();
  const p = ports();
  tx.students.findFirst.mockResolvedValue(learnerRow);
  tx.lms_attempt_authorizations.findFirst.mockResolvedValue(null);
  tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
  tx.lms_attempt_timing.findFirst.mockResolvedValue(attemptRow());
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'cs' });
  return {
    tx,
    prisma,
    p,
    service: new LmsQuizJourneyAttemptService(
      prisma,
      p.accommodations,
      p.grants,
    ),
  };
}

describe('attempt start 404 paths', () => {
  it('404s when the caller is not a learner of the school', async () => {
    const { service, tx } = attemptSetup(null);
    await expect(
      service.start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('404s when a replayed intent belongs to another learner', async () => {
    const { service, tx } = attemptSetup();
    tx.lms_attempt_authorizations.findFirst.mockResolvedValue({
      attempt_id: ATTEMPT,
      learner_id: 'other',
      request_digest: 'x',
    });
    await expect(
      service.start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.lms_attempt_timing.create).not.toHaveBeenCalled();
  });

  it('404s when no publication exists for the quiz', async () => {
    const { service, tx } = attemptSetup();
    tx.lms_quiz_publications.findFirst.mockResolvedValue(null);
    await expect(
      service.start(LEARNER_USER, QUIZ, startDto, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      tx.lms_quiz_publications.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      quiz_id: QUIZ,
    });
  });
});

describe('attempt get for authorized staff', () => {
  it('returns the attempt without question snapshots when the staff holds the grant', async () => {
    const { service, tx, p } = attemptSetup({ id: 'someone-else' });
    const res = await service.get(TEACHER, ATTEMPT, SCHOOL, SCOPE, TENANT);
    expect(res.attempt_id).toBe(ATTEMPT);
    expect(p.grants.holds).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL },
      TEACHER,
      'lms.quiz.attempts_read',
    );
    expect(tx.class_subjects.findFirst).toHaveBeenCalled();
  });
});

describe('staff extend', () => {
  const dto = {
    organization_id: SCHOOL,
    intent_id: INTENT,
    extra_seconds: 60,
    reason: 'Fault',
  } as never;
  function staffSetup(attempt = attemptRow()) {
    const { tx, prisma } = mockPrisma();
    const p = ports();
    tx.lms_attempt_timing.findFirst.mockResolvedValue(attempt);
    tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
    tx.class_subjects.findFirst.mockResolvedValue({ id: 'cs' });
    tx.lms_attempt_extensions.findFirst.mockResolvedValue(null);
    return { tx, service: new LmsQuizJourneyStaffService(prisma, p.grants) };
  }

  it('replays a same-digest extension without a second write', async () => {
    const { tx, service } = staffSetup();
    tx.lms_attempt_extensions.findFirst.mockResolvedValue({
      attempt_id: ATTEMPT,
      request_digest: lmsRequestDigest({
        op: 'lms.attempt.extend',
        actorId: TEACHER,
        attemptId: ATTEMPT,
        seconds: 60,
        reason: 'Fault',
        accommodation: undefined,
      }),
    });
    const res = await service.extend(TEACHER, ATTEMPT, dto, SCOPE, TENANT);
    expect(res.attempt_id).toBe(ATTEMPT);
    expect(tx.lms_attempt_extensions.create).not.toHaveBeenCalled();
  });

  it('refuses a replay with a different digest', async () => {
    const { tx, service } = staffSetup();
    tx.lms_attempt_extensions.findFirst.mockResolvedValue({
      attempt_id: ATTEMPT,
      request_digest: 'different',
    });
    await expect(
      service.extend(TEACHER, ATTEMPT, dto, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses extending an already-final attempt', async () => {
    const { tx, service } = staffSetup(attemptRow({ status: 'submitted' }));
    const err = (await service
      .extend(TEACHER, ATTEMPT, dto, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    expect(err).toBeInstanceOf(DomainException);
    expect(err.code).toBe(ErrorCode.LMS_ATTEMPT_ALREADY_FINAL);
    expect(tx.lms_attempt_extensions.create).not.toHaveBeenCalled();
  });
});

describe('journey helper', () => {
  it('parses question snapshots defensively', () => {
    expect(parseQuestionSnapshot(null as never)).toEqual([]);
    expect(parseQuestionSnapshot({} as never)).toEqual([]);
    expect(
      parseQuestionSnapshot([
        null,
        'x',
        [1],
        { question_id: 1, question_version_id: 'v', position: 1 },
        { question_id: 'q', question_version_id: 'v', position: 'one' },
        { question_id: 'q', question_version_id: 'v', position: 2 },
      ] as never),
    ).toHaveLength(1);
  });

  it('requires a well-formed idempotency key', () => {
    expect(() => requireLmsIdempotencyKey(undefined)).toThrow(
      BadRequestException,
    );
    expect(() => requireLmsIdempotencyKey('!')).toThrow(BadRequestException);
  });
});

describe('LmsQuizJourneyController delegation', () => {
  const req = {
    user: { sub: TEACHER, tenant_id: TENANT },
    organizationScope: SCOPE,
  } as never;
  const key = 'quiz-idem';
  const publishing = { publish: jest.fn().mockResolvedValue('pub') };
  const reads = {
    listQuizzes: jest.fn().mockResolvedValue('quizzes'),
    listAttempts: jest.fn().mockResolvedValue('attempts'),
  };
  const staff = {
    extend: jest.fn().mockResolvedValue('ext'),
    reconcile: jest.fn().mockResolvedValue('rec'),
  };
  const ctrl = new LmsQuizJourneyController(
    publishing as never,
    reads as never,
    staff as never,
  );

  it('passes actor, scope and tenant to the read services', async () => {
    expect(await ctrl.listQuizzes(req, { limit: 5 } as never)).toBe('quizzes');
    expect(reads.listQuizzes).toHaveBeenCalledWith(
      TEACHER,
      { limit: 5 },
      SCOPE,
      TENANT,
    );
    expect(await ctrl.listAttempts(req, QUIZ, { limit: 1 } as never)).toBe(
      'attempts',
    );
    expect(reads.listAttempts).toHaveBeenCalledWith(
      TEACHER,
      QUIZ,
      { limit: 1 },
      SCOPE,
      TENANT,
    );
  });

  it('requires an idempotency key before publish and extend', async () => {
    expect(() => ctrl.publish(req, QUIZ, {} as never)).toThrow(
      BadRequestException,
    );
    expect(() => ctrl.extend(req, ATTEMPT, {} as never)).toThrow(
      BadRequestException,
    );
    expect(publishing.publish).not.toHaveBeenCalled();
    expect(await ctrl.publish(req, QUIZ, { a: 1 } as never, key)).toBe('pub');
    expect(publishing.publish).toHaveBeenCalledWith(
      TEACHER,
      QUIZ,
      { a: 1 },
      SCOPE,
      TENANT,
    );
    expect(await ctrl.extend(req, ATTEMPT, { b: 2 } as never, key)).toBe('ext');
    expect(staff.extend).toHaveBeenCalledWith(
      TEACHER,
      ATTEMPT,
      { b: 2 },
      SCOPE,
      TENANT,
    );
    expect(() => ctrl.reconcile(req, ATTEMPT, {} as never)).toThrow(
      BadRequestException,
    );
    expect(await ctrl.reconcile(req, ATTEMPT, { c: 3 } as never, key)).toBe(
      'rec',
    );
    expect(staff.reconcile).toHaveBeenCalledWith(
      TEACHER,
      ATTEMPT,
      { c: 3 },
      SCOPE,
      TENANT,
    );
  });
});
