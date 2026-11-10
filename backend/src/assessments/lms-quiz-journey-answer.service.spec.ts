import { ConflictException, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizJourneyAnswerService } from './lms-quiz-journey-answer.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import {
  ATTEMPT,
  INTENT,
  LEARNER,
  LEARNER_USER,
  Q1,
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

function setup(attempt = attemptRow()) {
  const { tx, prisma } = mockPrisma();
  const p = ports();
  const answers = new LmsQuizJourneyAnswerService(prisma, p.answers);
  const staff = new LmsQuizJourneyStaffService(prisma, p.grants);
  let current: Record<string, unknown> = { ...attempt };
  tx.lms_attempt_timing.findFirst.mockImplementation(() => Promise.resolve({ ...current, submit_intent_id: current.submit_intent_id ?? null }));
  tx.lms_attempt_timing.updateMany.mockImplementation(({ data }) => {
    const { row_version: _rv, updated_at: _u, ...rest } = data as Record<string, unknown>;
    current = { ...current, ...rest, row_version: (current.row_version as number) + 1 };
    return Promise.resolve({ count: 1 });
  });
  tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
  tx.students.findFirst.mockResolvedValue({ id: LEARNER });
  tx.student_enrollments.findFirst.mockResolvedValue({ id: 'enr-1' });
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
  tx.lms_attempt_reconciliations.findFirst.mockResolvedValue(null);
  tx.lms_attempt_reconciliations.create.mockResolvedValue({});
  tx.lms_attempt_extensions.findFirst.mockResolvedValue(null);
  tx.lms_attempt_extensions.create.mockResolvedValue({ id: 'ext-1' });
  return { tx, p, answers, staff, state: () => current };
}

const save = (sequence: number, extra: Record<string, unknown> = {}) => ({
  organization_id: SCHOOL,
  sequence,
  response: { choice: 'b' },
  ...extra,
});

describe('FR-002 durable, sequence-checked answers and idempotent submission', () => {
  it('FR-002: accepts the next sequence before the deadline and records client time as evidence only', async () => {
    const { answers, p, state } = setup();
    const ack = await answers.save(LEARNER_USER, ATTEMPT, Q1, save(4, { client_elapsed_ms: 999_999_999 }), SCOPE, TENANT);
    expect(ack.outcome).toBe('saved');
    expect(p.answers.save).toHaveBeenCalledTimes(1);
    expect(state().last_sequence).toBe(4);
    // The skewed client value changed nothing about the deadline.
    expect(ack.deadline_at).toBe((attemptRow().server_deadline_at as Date).toISOString());
  });

  it('FR-002: a replayed sequence returns the stored outcome; a different body under it conflicts', async () => {
    const { answers, p } = setup();
    expect((await answers.save(LEARNER_USER, ATTEMPT, Q1, save(3), SCOPE, TENANT)).outcome).toBe('replayed');
    p.answers.save.mockResolvedValueOnce({ kind: 'conflict' });
    await expect(answers.save(LEARNER_USER, ATTEMPT, Q1, save(2), SCOPE, TENANT)).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-002: refuses a sequence gap, a post-deadline save (O-70-2) and a save on a final attempt', async () => {
    const gap = (await setup().answers.save(LEARNER_USER, ATTEMPT, Q1, save(6), SCOPE, TENANT).catch((e: unknown) => e)) as DomainException;
    expect(gap.code).toBe(ErrorCode.LMS_ATTEMPT_SEQUENCE_GAP);
    const expiredAttempt = attemptRow({ server_deadline_at: new Date(Date.now() - 1000) });
    const late = (await setup(expiredAttempt).answers.save(LEARNER_USER, ATTEMPT, Q1, save(4), SCOPE, TENANT).catch((e: unknown) => e)) as DomainException;
    expect(late.code).toBe(ErrorCode.LMS_ATTEMPT_EXPIRED);
    const final = (await setup(attemptRow({ status: 'submitted' })).answers.save(LEARNER_USER, ATTEMPT, Q1, save(4), SCOPE, TENANT).catch((e: unknown) => e)) as DomainException;
    expect(final.code).toBe(ErrorCode.LMS_ATTEMPT_ALREADY_FINAL);
  });

  it('FR-002: denies saves after the learner relationship is revoked', async () => {
    const { tx, answers } = setup();
    tx.student_enrollments.findFirst.mockResolvedValue(null);
    const error = (await answers.save(LEARNER_USER, ATTEMPT, Q1, save(4), SCOPE, TENANT).catch((e: unknown) => e)) as DomainException;
    expect(error.code).toBe(ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED);
  });

  it('FR-002: another learner, an unknown question or an oversize answer is refused', async () => {
    const other = setup();
    other.tx.students.findFirst.mockResolvedValue({ id: 'other-learner' });
    await expect(other.answers.save(LEARNER_USER, ATTEMPT, Q1, save(4), SCOPE, TENANT)).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      setup().answers.save(LEARNER_USER, ATTEMPT, '00000000-0000-4000-8000-000000000000', save(4), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      setup().answers.save(LEARNER_USER, ATTEMPT, Q1, save(4, { response: { text: 'x'.repeat(17 * 1024) } }), SCOPE, TENANT),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });
});

describe('US-70.2 take a timed attempt that survives clock changes and disconnections', () => {
  it('US-70.2: any number of submit retries yields one final status and one receipt (SC-004)', async () => {
    const { tx, answers, state } = setup();
    const first = await answers.submit(LEARNER_USER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT }, SCOPE, TENANT);
    expect(first.status).toBe('submitted');
    const receipt = state().receipt_id;
    expect(receipt).toEqual(expect.any(String));
    for (let i = 0; i < 5; i += 1) {
      const again = await answers.submit(LEARNER_USER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT }, SCOPE, TENANT);
      expect(again.status).toBe('submitted');
    }
    expect(state().receipt_id).toBe(receipt);
    expect(tx.lms_attempt_timing.updateMany).toHaveBeenCalledTimes(1);
    // A different submit on a final attempt returns the existing outcome as ALREADY_FINAL.
    const dup = (await answers
      .submit(LEARNER_USER, ATTEMPT, { organization_id: SCHOOL, intent_id: 'dddddddd-0000-4000-8000-000000000000' }, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    expect(dup.code).toBe(ErrorCode.LMS_ATTEMPT_ALREADY_FINAL);
    expect(dup.details).toEqual({ status: 'submitted' });
  });

  it('US-70.2: reconnecting after the deadline reconciles to the original attempt, finalized at the deadline', async () => {
    const deadline = new Date(Date.now() - 3_600_000);
    const { tx, answers, state } = setup(attemptRow({ server_deadline_at: deadline }));
    // The device clock was rolled back an hour: the client-reported time is evidence only.
    const reportedLocal = new Date(Date.now() - 7_200_000).toISOString();
    const outcome = await answers.submit(
      LEARNER_USER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT, client_reported_at: reportedLocal }, SCOPE, TENANT,
    );
    expect(outcome.attempt_id).toBe(ATTEMPT);
    expect(outcome.status).toBe('auto_submitted');
    expect(state().final_at).toEqual(deadline);
    expect(outcome.deadline_at).toBe(deadline.toISOString());
    expect(tx.lms_attempt_reconciliations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ attempt_id: ATTEMPT, case_kind: 'reconnect', final_status: 'auto_submitted' }),
    });
    const keys = allKeys(outcome);
    for (const leaked of ['score', 'explanation', 'correct_answer']) expect(keys).not.toContain(leaked);
    expect(outcome.results_available).toBe(false);
  });

  it('US-70.2: an attempt with no durable answers expires at the deadline', async () => {
    const { answers } = setup(attemptRow({ server_deadline_at: new Date(Date.now() - 1000), last_sequence: 0 }));
    const outcome = await answers.submit(LEARNER_USER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT }, SCOPE, TENANT);
    expect(outcome.status).toBe('expired');
  });

  it('US-70.2: staff reconcile an expired attempt once; a repeat records a duplicate without a second final', async () => {
    const { tx, p, staff, state } = setup(attemptRow({ server_deadline_at: new Date(Date.now() - 1000) }));
    const first = await staff.reconcile(TEACHER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT }, SCOPE, TENANT);
    expect(first.status).toBe('auto_submitted');
    expect(p.grants.holds).toHaveBeenCalledWith({ tenantId: TENANT, organizationId: SCHOOL }, TEACHER, 'lms.attempt.reconcile');
    const second = await staff.reconcile(
      TEACHER, ATTEMPT, { organization_id: SCHOOL, intent_id: 'eeeeeeee-0000-4000-8000-000000000000' }, SCOPE, TENANT,
    );
    expect(second.status).toBe('auto_submitted');
    expect(tx.lms_attempt_reconciliations.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ case_kind: 'duplicate', outcome: 'unchanged' }),
    });
    expect(state().row_version).toBe(5);
  });

  it('US-70.2: staff cannot close an attempt that is still open', async () => {
    const error = (await setup().staff
      .reconcile(TEACHER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT }, SCOPE, TENANT)
      .catch((e: unknown) => e)) as DomainException;
    expect(error.details).toEqual({ reason: 'ATTEMPT_STILL_OPEN' });
  });

  it('US-70.2: the deadline moves only by a reasoned, attributed extension record', async () => {
    const { tx, staff, state } = setup();
    const before = (attemptRow().server_deadline_at as Date).getTime();
    const outcome = await staff.extend(
      TEACHER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT, extra_seconds: 300, reason: 'Power cut at the centre' }, SCOPE, TENANT,
    );
    expect(new Date(outcome.deadline_at).getTime()).toBe(before + 300_000);
    expect(state().extension_seconds_total).toBe(300);
    expect(tx.lms_attempt_extensions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ granted_by: TEACHER, reason: 'Power cut at the centre', extra_seconds: 300 }),
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('US-70.2: staff without a capability grant or a live assignment see 404', async () => {
    const { tx, p, staff } = setup();
    p.grants.holds.mockResolvedValue(false);
    await expect(
      staff.extend(TEACHER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT, extra_seconds: 60, reason: 'Fault' }, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
    p.grants.holds.mockResolvedValue(true);
    tx.class_subjects.findFirst.mockResolvedValue(null);
    await expect(
      staff.reconcile(TEACHER, ATTEMPT, { organization_id: SCHOOL, intent_id: INTENT }, SCOPE, TENANT),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
