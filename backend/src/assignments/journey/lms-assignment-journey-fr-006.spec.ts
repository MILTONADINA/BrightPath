// DC-1 (stage3 merge a39639c17): the journey attempt service was dropped; submitting is
// feature 65's LmsAttemptSubmitService over lms_assignment_attempts. A committed outcome is a
// `submitted` attempt; a refused outcome is a typed error before any write.
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';

const ASSIGNMENT = 'asg-1';
const LEARNER = 'u-student';
const INTENT = '00000000-0000-4000-8000-000000000009';
const OTHER_INTENT = '00000000-0000-4000-8000-00000000000e';

function setup(policy: Record<string, unknown> = {}) {
  const { prisma, tables } = buildFakePrisma();
  seedPublishedAssignment(tables, policy);
  return { tables, service: new LmsAttemptSubmitService(prisma as never) };
}

const errorOf = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) => e as { code?: string },
  );

describe('FR-006 numbered, version-bound, intent-keyed attempts', () => {
  beforeEach(() =>
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    }),
  );
  afterEach(() => jest.useRealTimers());

  it('commits attempt 1 bound to the published version', async () => {
    const { tables, service } = setup();
    const out = await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'my work' } as never,
      'idem-1',
    );
    expect(out.attempt.state).toBe('submitted');
    expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
    expect(tables.lms_assignment_attempts.rows[0]).toMatchObject({
      attempt_no: 1,
      assignment_version: 2,
      policy_version: 1,
      intent_id: INTENT,
      idempotency_key: 'idem-1',
    });
  });

  it('a retry with the same intent returns the same attempt', async () => {
    const { tables, service } = setup();
    const first = await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'my work' } as never,
      'idem-1',
    );
    const again = await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'my work' } as never,
      'idem-1',
    );
    expect(again.attempt.id).toBe(first.attempt.id);
    expect(again.receipt).toEqual(first.receipt);
    expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
  });

  it('the same intent with a different request is refused', async () => {
    const { tables, service } = setup();
    await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'my work' } as never,
      'idem-1',
    );
    const error = await errorOf(
      service.submit(
        LEARNER,
        ASSIGNMENT,
        { intent_id: INTENT, text: 'x' } as never,
        'idem-1',
      ),
    );
    expect(error).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(tables.lms_attempt_versions.rows).toHaveLength(1);
  });

  it('a second distinct attempt is refused while redo is undecided (single-attempt policy)', async () => {
    // Redo is a school policy value (LB-07, Q3); a single-attempt policy refuses the second.
    const { tables, service } = setup({ attempts_allowed: 1 });
    await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'x' } as never,
      'idem-1',
    );
    const error = await errorOf(
      service.submit(
        LEARNER,
        ASSIGNMENT,
        { intent_id: OTHER_INTENT, text: 'y' } as never,
        'idem-2',
      ),
    );
    expect(error).toMatchObject({ code: 'SUBMISSION_ATTEMPTS_EXHAUSTED' });
    expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
  });

  it('an empty attempt is rejected before commit', async () => {
    const { tables, service } = setup();
    const error = await errorOf(
      service.submit(
        LEARNER,
        ASSIGNMENT,
        { intent_id: INTENT } as never,
        'idem-1',
      ),
    );
    expect(error).toMatchObject({ code: 'SUBMISSION_PAYLOAD_INVALID' });
    expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
  });

  it('a lost commit leaves nothing that reads as submitted', async () => {
    // Feature 65 surfaces a lost commit as the error itself and rolls back every row, so
    // nothing reads as submitted. (The explicit INDETERMINATE body of feature 64 FR-006 has
    // no surviving implementation after DC-1; recorded as a cross-area gap.)
    const { tables, service } = setup();
    tables.audit_logs.create.mockRejectedValueOnce(
      new Error('connection lost'),
    );
    await expect(
      service.submit(
        LEARNER,
        ASSIGNMENT,
        { intent_id: INTENT, text: 'x' } as never,
        'idem-1',
      ),
    ).rejects.toThrow('connection lost');
    expect(tables.lms_assignment_attempts.rows).toHaveLength(0);
    expect(tables.lms_submission_receipts.rows).toHaveLength(0);
  });
});

// Feature 64 FR-006 / US-64.2: the learner sees one attempt in an explicit state (committed,
// rejected, pending, conflicted or indeterminate) on feature 65's submit path (DC-1).
describe('FR-006 explicit outcome states (feature 64 contract on the feature 65 submit path)', () => {
  beforeEach(() =>
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    }),
  );
  afterEach(() => jest.useRealTimers());

  it('a second distinct attempt past attempts_allowed is SUBMISSION_ATTEMPTS_EXHAUSTED', async () => {
    const { service } = setup({ attempts_allowed: 1 });
    await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'x' } as never,
      'idem-1',
    );
    const error = await errorOf(
      service.submit(
        LEARNER,
        ASSIGNMENT,
        { intent_id: OTHER_INTENT, text: 'y' } as never,
        'idem-2',
      ),
    );
    // A used-up allowance is a definitive rejection, not a version conflict (feature 65
    // L103/L107; BLUEPRINT L2440-2452; Canvas Submission#ensure_attempts_are_in_range).
    // CONFLICTED stays unused until a spec defines its trigger.
    expect(error).toMatchObject({ code: 'SUBMISSION_ATTEMPTS_EXHAUSTED' });
  });

  it('a lost commit answer is INDETERMINATE, never submitted', async () => {
    // Setup targets the post-commit boundary (RELEASE-AUTH-AC-010): the transaction body
    // finishes and its writes stand, then the commit answer is lost. A failure inside the
    // body (e.g. the audit write) is pre-commit, rolls back and stays an error (see above).
    const { prisma, tables } = buildFakePrisma();
    seedPublishedAssignment(tables, {});
    const service = new LmsAttemptSubmitService(prisma as never);
    const commit = prisma.$transaction.getMockImplementation()!;
    prisma.$transaction.mockImplementationOnce(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        await commit(fn);
        throw new Error('connection lost');
      },
    );
    const out = await service
      .submit(
        LEARNER,
        ASSIGNMENT,
        { intent_id: INTENT, text: 'x' } as never,
        'idem-1',
      )
      .catch((e: unknown) => ({ thrown: e }));
    expect(out).toMatchObject({ attempt: { state: 'INDETERMINATE' } });
  });

  it('a retry after an INDETERMINATE answer converges on the one committed attempt', async () => {
    const { prisma, tables } = buildFakePrisma();
    seedPublishedAssignment(tables, {});
    const service = new LmsAttemptSubmitService(prisma as never);
    const commit = prisma.$transaction.getMockImplementation()!;
    prisma.$transaction.mockImplementationOnce(
      async (fn: (tx: unknown) => Promise<unknown>) => {
        await commit(fn);
        throw new Error('connection lost');
      },
    );
    const lost = await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'x' } as never,
      'idem-1',
    );
    expect(lost).toMatchObject({
      attempt: { state: 'INDETERMINATE' },
      receipt: null,
    });
    const retried = await service.submit(
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'x' } as never,
      'idem-1',
    );
    expect(retried.attempt.state).toBe('submitted');
    expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
    expect(tables.lms_submission_receipts.rows).toHaveLength(1);
  });
});
