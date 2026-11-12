import { classifyLateness, schoolLocalReceipt } from './lms-assignment-lateness.policy';
import { writeAttempt } from './lms-assignment-attempt.helper';
import {
  ASSIGNMENT, ATTEMPT, CLASS, INTENT, ORG, STUDENT, TENANT, VERSION,
  journeyPrismaMock,
} from './lms-assignment-journey.spec-helper';

const due = new Date('2026-11-05T15:00:00Z');
const at = (iso: string) => new Date(iso);

describe('FR-011 receipt instant, versions and lateness fact recorded as facts', () => {
  it('classifies ON_TIME, LATE, WITHIN_EXTENSION and REVIEW_REQUIRED', () => {
    const base = { dueAt: due, extensionDueAt: null, transferStartedAt: null };
    expect(classifyLateness({ ...base, receiptAt: at('2026-11-05T14:59:59Z') }).classification).toBe('ON_TIME');
    expect(classifyLateness({ ...base, receiptAt: at('2026-11-05T15:00:01Z') }).classification).toBe('LATE');
    expect(classifyLateness({ ...base, receiptAt: at('2026-11-06T10:00:00Z'), extensionDueAt: at('2026-11-07T00:00:00Z') }).classification).toBe('WITHIN_EXTENSION');
    expect(classifyLateness({ ...base, receiptAt: at('2026-11-05T15:10:00Z'), transferStartedAt: at('2026-11-05T14:55:00Z') })).toEqual({
      classification: 'REVIEW_REQUIRED',
      reviewState: 'OPEN',
    });
    expect(classifyLateness({ ...base, dueAt: null, receiptAt: at('2030-01-01T00:00:00Z') }).classification).toBe('ON_TIME');
  });

  it('formats the authoritative school-local receipt instant', () => {
    expect(schoolLocalReceipt(at('2026-11-05T12:00:00Z'), 'Africa/Nairobi')).toBe('2026-11-05T15:00:00 Africa/Nairobi');
  });

  it('writes the lateness fact with assignment version and extension version, separate from marks', async () => {
    const tx = journeyPrismaMock();
    tx.assignment_attempts.create.mockResolvedValue({ id: ATTEMPT, attempt_no: 1, state: 'COMMITTED', receipt_at: due });
    await writeAttempt(tx as never, {
      scope: { tenantId: TENANT, organizationId: ORG, assignmentId: ASSIGNMENT, classId: CLASS, subjectId: null, title: 't', description: 'd', instructions: null, maxScore: null, dueAt: due },
      studentId: STUDENT, versionId: VERSION, attemptNo: 1, intentId: INTENT, idempotencyKey: 'intent:x-12345',
      effectDigest: 'a'.repeat(64), text: 'w', linkUrl: null, fileIds: [], receiptAt: due, timeZone: 'Africa/Lagos',
      extensionVersion: 2, lateness: { classification: 'WITHIN_EXTENSION', reviewState: 'NONE' },
    });
    const fact = tx.assignment_lateness_facts.create.mock.calls[0][0].data;
    expect(fact).toMatchObject({
      tenant_id: TENANT, organization_id: ORG, attempt_id: ATTEMPT, fact_version: 1, version_id: VERSION,
      extension_version: 2, classification: 'WITHIN_EXTENSION', school_local_receipt: '2026-11-05T16:00:00 Africa/Lagos',
    });
    expect(fact).not.toHaveProperty('score');
  });
});
