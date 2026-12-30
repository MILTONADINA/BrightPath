import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  LmsQuizJourneyAnswerAckDto,
  LmsQuizJourneyAttemptDto,
} from './dto/lms-quiz-journey.dto';
import {
  LEARNER,
  LEARNER_USER,
  PUBLICATION,
  TEACHER,
  allKeys,
  mockPrisma,
  ports,
  publicationRow,
} from './lms-quiz-journey.spec-helper';

/**
 * BP-BLUEPRINT-0658-AC-001 shared world and scenario driver for the D3 (server primitives) and
 * D4 (joined journey through the attempt controller) anchors. The world is a stateful in-memory
 * stand-in for the journey tables so attempts, authorizations and reconciliations persist across
 * calls; every assertion of the three Gherkin scenarios lives in `runClockBackDisconnectScenario`.
 * Excluded from coverage as *.spec-helper.ts.
 */

export const OTHER_LEARNER_USER = 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0';
export const OTHER_LEARNER = 'f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1';
export const T0 = new Date('2026-11-12T08:00:00.000Z');

type Row = Record<string, unknown>;

export function timedQuizWorld() {
  const { tx, prisma } = mockPrisma();
  const p = ports();
  const attempts = new Map<string, Row>();
  const authorizations: Row[] = [];
  const reconciliations: Row[] = [];
  const state = {
    publication: publicationRow({
      window_opens_at: new Date(T0.getTime() - 3_600_000),
      window_closes_at: new Date(T0.getTime() + 8 * 3_600_000),
    }) as Row,
    relationshipCurrent: true,
  };
  tx.lms_quiz_publications.findFirst.mockImplementation(() =>
    Promise.resolve({ ...state.publication }),
  );
  tx.lms_quiz_cohort_members.findFirst.mockResolvedValue({ id: 'member-1' });
  tx.students.findFirst.mockImplementation(({ where }: { where: Row }) =>
    Promise.resolve(
      where.profile_id === LEARNER_USER
        ? { id: LEARNER }
        : where.profile_id === OTHER_LEARNER_USER
          ? { id: OTHER_LEARNER }
          : null,
    ),
  );
  tx.student_enrollments.findFirst.mockImplementation(() =>
    Promise.resolve(state.relationshipCurrent ? { id: 'enr-1' } : null),
  );
  tx.class_subjects.findFirst.mockImplementation(({ where }: { where: Row }) =>
    Promise.resolve(
      where.teacher_id === TEACHER ? { id: 'assignment-1' } : null,
    ),
  );
  tx.lms_attempt_authorizations.findFirst.mockImplementation(
    ({ where }: { where: Row }) =>
      Promise.resolve(
        authorizations.find((a) => a.intent_id === where.intent_id) ?? null,
      ),
  );
  tx.lms_attempt_authorizations.create.mockImplementation(
    ({ data }: { data: Row }) => {
      authorizations.push(data);
      return Promise.resolve(data);
    },
  );
  tx.lms_attempt_timing.create.mockImplementation(({ data }: { data: Row }) => {
    const row: Row = {
      last_sequence: 0,
      extension_seconds_total: 0,
      monotonic_samples: [],
      final_at: null,
      row_version: 0,
      submit_intent_id: null,
      receipt_id: null,
      ...data,
    };
    attempts.set(row.id as string, row);
    return Promise.resolve({ ...row });
  });
  tx.lms_attempt_timing.findFirst.mockImplementation(
    ({ where }: { where: Row }) => {
      const row = attempts.get(where.id as string);
      const inScope =
        row &&
        row.tenant_id === where.tenant_id &&
        row.organization_id === where.organization_id;
      return Promise.resolve(inScope ? { ...row } : null);
    },
  );
  tx.lms_attempt_timing.count.mockImplementation(({ where }: { where: Row }) =>
    Promise.resolve(
      [...attempts.values()].filter(
        (r) =>
          r.publication_id === where.publication_id &&
          r.learner_id === where.learner_id &&
          (where.status === undefined || r.status === where.status),
      ).length,
    ),
  );
  tx.lms_attempt_timing.updateMany.mockImplementation(
    ({ where, data }: { where: Row; data: Row }) => {
      const row = attempts.get(where.id as string);
      if (!row || row.row_version !== where.row_version)
        return Promise.resolve({ count: 0 });
      const { row_version: _rv, updated_at: _u, ...rest } = data;
      attempts.set(row.id as string, {
        ...row,
        ...rest,
        row_version: (row.row_version as number) + 1,
      });
      return Promise.resolve({ count: 1 });
    },
  );
  tx.lms_attempt_reconciliations.findFirst.mockImplementation(
    ({ where }: { where: Row }) =>
      Promise.resolve(
        reconciliations.find((r) => r.intent_id === where.intent_id) ?? null,
      ),
  );
  tx.lms_attempt_reconciliations.create.mockImplementation(
    ({ data }: { data: Row }) => {
      reconciliations.push(data);
      return Promise.resolve(data);
    },
  );
  return { tx, prisma, p, attempts, authorizations, reconciliations, state };
}

export type TimedQuizWorld = ReturnType<typeof timedQuizWorld>;

/** The five operations of the scenario, bound either to services (D3) or to controllers (D4). */
export interface LmsAttemptJourneyApi {
  start(
    userId: string,
    version: number,
    intentId: string,
  ): Promise<LmsQuizJourneyAttemptDto>;
  save(
    userId: string,
    attemptId: string,
    questionId: string,
    sequence: number,
    response: Record<string, unknown>,
    clientElapsedMs?: number,
  ): Promise<LmsQuizJourneyAnswerAckDto>;
  submit(
    userId: string,
    attemptId: string,
    intentId: string,
    clientReportedAt?: string,
  ): Promise<LmsQuizJourneyAttemptDto>;
  get(userId: string, attemptId: string): Promise<LmsQuizJourneyAttemptDto>;
  reconcile(
    staffId: string,
    attemptId: string,
    intentId: string,
  ): Promise<LmsQuizJourneyAttemptDto>;
}

const intent = (n: number) =>
  `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`;
const FORBIDDEN_KEYS = [
  'score',
  'explanation',
  'explanations',
  'correct_answer',
  'answer_key',
  'key',
  'result',
  'results',
];

async function failure(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected the request to be refused');
    },
    (e: unknown) => e,
  );
}

function expectDenied(error: unknown, reason: string): void {
  expect(error).toBeInstanceOf(DomainException);
  expect((error as DomainException).code).toBe(
    ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED,
  );
  expect((error as DomainException).details).toEqual({ reason });
}

function expectNoLeak(responses: unknown[]): void {
  for (const response of responses) {
    const keys = allKeys(response);
    for (const forbidden of FORBIDDEN_KEYS)
      expect(keys).not.toContain(forbidden);
    expect(JSON.stringify(response)).not.toContain(OTHER_LEARNER);
  }
}

/**
 * Drives all three BP-BLUEPRINT-0658-AC-001 scenarios. The caller installs fake timers with the
 * system time at T0 before calling, and restores real timers afterwards.
 */
export async function runClockBackDisconnectScenario(
  world: TimedQuizWorld,
  api: LmsAttemptJourneyApi,
): Promise<void> {
  const { p, attempts, authorizations, reconciliations, state } = world;
  const responses: unknown[] = [];
  const published = (
    state.publication.question_snapshot as Array<{ question_id: string }>
  ).map((q) => q.question_id);
  p.accommodations.currentFor.mockResolvedValue({
    versionId: 'acc-version-1',
    extraSeconds: 600,
  });

  // Scenario 3 (continued): before the window opens, after it closes, for a question set that is not
  // the published version, each request is denied without allocating an attempt.
  const window = {
    opens: state.publication.window_opens_at,
    closes: state.publication.window_closes_at,
  };
  state.publication.window_opens_at = new Date(T0.getTime() + 3_600_000);
  expectDenied(
    await failure(api.start(LEARNER_USER, 1, intent(90))),
    'WINDOW_NOT_OPEN',
  );
  state.publication.window_opens_at = new Date(T0.getTime() - 7_200_000);
  state.publication.window_closes_at = new Date(T0.getTime() - 1);
  expectDenied(
    await failure(api.start(LEARNER_USER, 1, intent(91))),
    'WINDOW_CLOSED',
  );
  state.publication.window_opens_at = window.opens;
  state.publication.window_closes_at = window.closes;
  expectDenied(
    await failure(api.start(LEARNER_USER, 2, intent(92))),
    'VERSION_MISMATCH',
  );
  // Scenario 2: a learner whose relationship was revoked is denied (404, no existence leak).
  state.relationshipCurrent = false;
  expect(await failure(api.start(LEARNER_USER, 1, intent(93)))).toBeInstanceOf(
    NotFoundException,
  );
  state.relationshipCurrent = true;
  expect(attempts.size).toBe(0);
  expect(authorizations).toHaveLength(0);

  // Scenario 3: a current relationship, an open window and remaining allowance is authorized for
  // exactly the published questions with the accommodated deadline.
  const started = await api.start(LEARNER_USER, 1, intent(1));
  responses.push(started);
  expect(started.questions?.map((q) => q.question_id)).toEqual(published);
  const D = new Date(started.deadline_at);
  expect(D.getTime()).toBe(T0.getTime() + (1800 + 600) * 1000);
  expect(new Date(started.server_started_at).getTime()).toBe(T0.getTime());
  expect(authorizations[0]).toMatchObject({
    attempt_id: started.attempt_id,
    accommodation_version_id: 'acc-version-1',
    allowance_remaining: 1,
    attempt_no: 1,
  });
  // A replay of the same start intent returns the same attempt, never a second one.
  expect((await api.start(LEARNER_USER, 1, intent(1))).attempt_id).toBe(
    started.attempt_id,
  );
  expect(attempts.size).toBe(1);

  // Scenario 1: Given an authorized attempt with deadline D and three answered questions.
  for (let n = 1; n <= 3; n += 1) {
    jest.setSystemTime(new Date(T0.getTime() + n * 60_000));
    const ack = await api.save(
      LEARNER_USER,
      started.attempt_id,
      published[n - 1],
      n,
      { choice: `c${n}` },
      n * 60_000,
    );
    responses.push(ack);
    expect(ack).toMatchObject({
      outcome: 'saved',
      sequence: n,
      deadline_at: D.toISOString(),
    });
    // The monotonic countdown is seeded from server time on every response.
    expect(ack.remaining_ms).toBe(D.getTime() - (T0.getTime() + n * 60_000));
  }
  // When the device clock is set back one hour (the client wall clock reads T0 - 1 h) and the
  // connection is lost until after D.
  const deviceClock = new Date(
    T0.getTime() - 3_600_000 + 4 * 60_000,
  ).toISOString();
  jest.setSystemTime(new Date(D.getTime() + 5 * 60_000));
  const lateSave = await failure(
    api.save(
      LEARNER_USER,
      started.attempt_id,
      published[3],
      4,
      { choice: 'late' },
      4 * 60_000,
    ),
  );
  expect((lateSave as DomainException).code).toBe(
    ErrorCode.LMS_ATTEMPT_EXPIRED,
  );
  // Then the deadline does not pause or extend, and the local display uses monotonic time: the
  // server re-seeds the countdown from its own clock (0 ms left) and kept only elapsed-time evidence.
  const reconnected = await api.get(LEARNER_USER, started.attempt_id);
  responses.push(reconnected);
  expect(reconnected.deadline_at).toBe(D.toISOString());
  expect(reconnected.remaining_ms).toBe(0);
  expect(reconnected.server_now).toBe(
    new Date(D.getTime() + 5 * 60_000).toISOString(),
  );
  const samples = attempts.get(started.attempt_id)!.monotonic_samples as Array<{
    clientElapsedMs: number;
  }>;
  expect(samples.map((s) => s.clientElapsedMs)).toEqual([
    60_000, 120_000, 180_000,
  ]);
  // And my durable answers are preserved; score and explanations stay unpublished.
  expect(reconnected.last_sequence).toBe(3);
  expect(p.answers.save.mock.calls).toHaveLength(3);
  expect(reconnected.results_available).toBe(false);
  // And on reconnect the attempt reconciles to its original identity and a final status.
  const final = await api.submit(
    LEARNER_USER,
    started.attempt_id,
    intent(2),
    deviceClock,
  );
  responses.push(final);
  expect(final.attempt_id).toBe(started.attempt_id);
  expect(['submitted', 'auto_submitted', 'expired']).toContain(final.status);
  expect(final.status).toBe('auto_submitted');
  expect(final.final_at).toBe(D.toISOString());
  expect(final.deadline_at).toBe(D.toISOString());
  expect(final.results_available).toBe(false);
  expect(attempts.get(started.attempt_id)!.client_reported_at).toBe(
    deviceClock,
  );
  expect(reconciliations).toEqual([
    expect.objectContaining({
      attempt_id: started.attempt_id,
      case_kind: 'reconnect',
      final_status: 'auto_submitted',
    }),
  ]);

  // Scenario 2: a learner who resends the final submit gets the existing outcome with one final attempt.
  const receipt = attempts.get(started.attempt_id)!.receipt_id;
  for (let i = 0; i < 3; i += 1) {
    const resend = await api.submit(
      LEARNER_USER,
      started.attempt_id,
      intent(2),
      deviceClock,
    );
    responses.push(resend);
    expect(resend).toMatchObject({
      attempt_id: started.attempt_id,
      status: 'auto_submitted',
      final_at: D.toISOString(),
    });
  }
  expect(attempts.get(started.attempt_id)!.receipt_id).toBe(receipt);
  const racing = (await failure(
    api.submit(LEARNER_USER, started.attempt_id, intent(3)),
  )) as DomainException;
  expect(racing.code).toBe(ErrorCode.LMS_ATTEMPT_ALREADY_FINAL);
  expect(racing.details).toEqual({ status: 'auto_submitted' });
  expect(attempts.size).toBe(1);

  // Scenario 2: an indeterminate submission shows an explicit pending state and reconciles without
  // creating a second attempt. The second (last allowed) attempt loses its connection before submit.
  const second = await api.start(LEARNER_USER, 1, intent(4));
  responses.push(second);
  expect(second.attempt_no).toBe(2);
  expect(attempts.size).toBe(2);
  jest.setSystemTime(new Date(new Date(second.deadline_at).getTime() + 60_000));
  const pending = await api.get(LEARNER_USER, second.attempt_id);
  responses.push(pending);
  expect(pending).toMatchObject({
    status: 'in_progress',
    remaining_ms: 0,
    final_at: null,
  });
  const reconciled = await api.reconcile(TEACHER, second.attempt_id, intent(5));
  responses.push(reconciled);
  expect(reconciled.attempt_id).toBe(second.attempt_id);
  expect(reconciled.status).toBe('expired');
  expect(reconciled.final_at).toBe(second.deadline_at);
  expect(attempts.size).toBe(2);
  expect(reconciliations[1]).toMatchObject({
    attempt_id: second.attempt_id,
    case_kind: 'expiry',
    final_status: 'expired',
  });
  // A repeated reconcile of the same intent changes nothing.
  expect(
    (await api.reconcile(TEACHER, second.attempt_id, intent(5))).status,
  ).toBe('expired');
  expect(reconciliations).toHaveLength(2);

  // Scenario 2/3: the exhausted learner (allowance of two used) is denied without allocating.
  expectDenied(
    await failure(api.start(LEARNER_USER, 1, intent(6))),
    'ALLOWANCE_EXHAUSTED',
  );
  expect(attempts.size).toBe(2);
  expect(authorizations).toHaveLength(2);

  // Scenario 2: no answer key and no other learner's attempt is exposed in any response.
  // A learner holds no staff capability (grants are deny-by-default), so another learner's read is 404.
  p.grants.holds.mockResolvedValue(false);
  expect(
    await failure(api.get(OTHER_LEARNER_USER, started.attempt_id)),
  ).toBeInstanceOf(NotFoundException);
  expect(
    await failure(api.get(OTHER_LEARNER_USER, second.attempt_id)),
  ).toBeInstanceOf(NotFoundException);
  expectNoLeak(responses);
  expect(
    [...attempts.values()].every(
      (a) => a.publication_id === PUBLICATION && a.learner_id === LEARNER,
    ),
  ).toBe(true);
}
