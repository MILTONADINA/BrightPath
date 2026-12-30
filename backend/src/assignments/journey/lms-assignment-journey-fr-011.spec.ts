import {
  classifyLateness,
  schoolLocalReceipt,
} from './lms-assignment-lateness.policy';
import { writeSubmission } from '../../lms/lms-attempt-write.helper';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  ORG,
  STUDENT,
  TENANT,
} from './lms-assignment-journey.spec-helper';

const due = new Date('2026-11-05T15:00:00Z');
const at = (iso: string) => new Date(iso);

describe('FR-011 receipt instant, versions and lateness fact recorded as facts', () => {
  it('classifies ON_TIME, LATE, WITHIN_EXTENSION and REVIEW_REQUIRED', () => {
    const base = { dueAt: due, extensionDueAt: null, transferStartedAt: null };
    expect(
      classifyLateness({ ...base, receiptAt: at('2026-11-05T14:59:59Z') })
        .classification,
    ).toBe('ON_TIME');
    expect(
      classifyLateness({ ...base, receiptAt: at('2026-11-05T15:00:01Z') })
        .classification,
    ).toBe('LATE');
    expect(
      classifyLateness({
        ...base,
        receiptAt: at('2026-11-06T10:00:00Z'),
        extensionDueAt: at('2026-11-07T00:00:00Z'),
      }).classification,
    ).toBe('WITHIN_EXTENSION');
    expect(
      classifyLateness({
        ...base,
        receiptAt: at('2026-11-05T15:10:00Z'),
        transferStartedAt: at('2026-11-05T14:55:00Z'),
      }),
    ).toEqual({
      classification: 'REVIEW_REQUIRED',
      reviewState: 'OPEN',
    });
    expect(
      classifyLateness({
        ...base,
        dueAt: null,
        receiptAt: at('2030-01-01T00:00:00Z'),
      }).classification,
    ).toBe('ON_TIME');
  });

  it('formats the authoritative school-local receipt instant', () => {
    expect(
      schoolLocalReceipt(at('2026-11-05T12:00:00Z'), 'Africa/Nairobi'),
    ).toBe('2026-11-05T15:00:00 Africa/Nairobi');
  });

  // DC-1 (stage3 merge a39639c17): the journey's own attempt writer was dropped; the receipt and
  // lateness facts are written by feature 65's writeSubmission, which this case now exercises.
  it('writes the receipt (versions, school-local instant) and a lateness fact separate from marks', async () => {
    const tx = {
      lms_assignment_attempts: {
        create: jest.fn().mockResolvedValue({ id: ATTEMPT, attempt_no: 1 }),
      },
      lms_attempt_versions: {
        create: jest.fn().mockResolvedValue({ id: 'attempt-version-1' }),
      },
      lms_submission_receipts: {
        create: jest.fn().mockResolvedValue({ id: 'receipt-1' }),
      },
      lms_lateness_facts: { create: jest.fn() },
      audit_logs: { create: jest.fn() },
    };
    const ctx = {
      tenantId: TENANT,
      student: { id: STUDENT, organization_id: ORG },
      assignment: {
        id: ASSIGNMENT,
        assignment_version: 3,
        organization_id: ORG,
      },
      policy: {
        version: 2,
        due_instant: due,
        tz_name: 'Africa/Lagos',
        tz_calendar_version: '2026a',
      },
      audienceVersion: 'audience-1',
    };
    const received = at('2026-11-05T15:00:30Z');
    await writeSubmission(
      tx as never,
      {
        ctx: ctx as never,
        userId: LEARNER,
        intentId: INTENT,
        idempotencyKey: 'intent:x-12345',
        digest: 'a'.repeat(64),
        draft: null,
        attempts: [],
        payload: { payload_type: 'text', text_content: 'w' } as never,
      },
      received,
      null,
    );
    expect(
      tx.lms_submission_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      assignment_id: ASSIGNMENT,
      attempt_id: ATTEMPT,
      attempt_version_id: 'attempt-version-1',
      received_at: received,
      tz_name: 'Africa/Lagos',
      policy_version: 2,
      assignment_version: 3,
      local_value: at('2026-11-05T16:00:30.000Z'),
      operation_id: 'lms.assignment.submission.receipt',
    });
    const fact = tx.lms_lateness_facts.create.mock.calls[0][0].data;
    expect(fact).toEqual({
      tenant_id: TENANT,
      assignment_id: ASSIGNMENT,
      attempt_id: ATTEMPT,
      receipt_id: 'receipt-1',
      policy_version: 2,
      deadline_instant: due,
      extension_version: 2,
      is_late: true,
      late_by_seconds: 30,
      operation_id: 'lms.assignment.lateness.record',
    });
    expect(fact).not.toHaveProperty('score');
  });
});
