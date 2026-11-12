import { readFileSync } from 'fs';
import { join } from 'path';
import { assertLmsSubmitAllowed, legacyLatenessProjection } from '../../../lms/lms-submit-policy.helper';
import { submitStudentAssignment } from '../../assignment-submit.helper';
import { ASSIGNMENT, ATTEMPT, INTENT, LEARNER, STUDENT, TENANT, asPrisma, journeyPrismaMock, withAssignment } from '../lms-assignment-journey.spec-helper';

/**
 * FR-012 / LB-07-VALUES (legacy cutover): no penalty, mark reduction or refusal is applied to
 * late work. Late work is recorded as a fact and routed to a typed review (REVIEW_REQUIRED),
 * the treatment is the explicit value 'none', and no legacy path reads late_penalty_percent.
 */
describe('FR-012 legacy submit paths never penalise or refuse late work', () => {
  it('the LMS policy accepts late work even when allow_late_submission is false', async () => {
    const prisma = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          class_id: null,
          course_id: null,
          course_offering_id: null,
          due_date: new Date('2026-01-01T00:00:00Z'),
          is_published: true,
          allow_late_submission: false,
        }),
      },
    };
    const out = await assertLmsSubmitAllowed(prisma as never, {
      assignmentId: 'a1',
      tenantId: 't1',
      studentId: 's1',
      now: new Date('2026-01-02T00:00:00Z'),
    });
    expect(out).toMatchObject({ isLate: true, review: 'REVIEW_REQUIRED', lateTreatment: 'none' });
  });

  it('a late committed attempt answers REVIEW_REQUIRED and dual-writes no mark', async () => {
    const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
      assignment_submissions: Record<string, jest.Mock>;
    };
    withAssignment(prisma);
    prisma.assignment_submissions = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'l1' }),
      updateMany: jest.fn(),
    };
    prisma.assignment_attempts.findFirst.mockResolvedValue({ student_id: STUDENT, text_body: 'x', receipt_at: new Date() });
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({ classification: 'LATE' });
    const attempts = {
      submit: jest.fn().mockResolvedValue({
        replayed: false,
        body: { attemptId: ATTEMPT, attemptNo: 1, state: 'COMMITTED', submitted: true, lateness: 'LATE', receiptAt: null },
      }),
    };
    const out = await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: TENANT,
      dto: { intent_id: INTENT, text_content: 'x' },
      userId: LEARNER,
    });
    expect(out.body).toMatchObject({ review: 'REVIEW_REQUIRED', lateTreatment: 'none' });
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('score');
    expect(data).not.toHaveProperty('letter_grade');
  });

  it('every lateness classification maps to treatment none', () => {
    for (const c of ['ON_TIME', 'LATE', 'WITHIN_EXTENSION', 'REVIEW_REQUIRED', null]) {
      expect(legacyLatenessProjection(c).lateTreatment).toBe('none');
    }
  });

  it('no cutover source file reads late_penalty_percent', () => {
    const root = join(__dirname, '..', '..', '..');
    // DC-1 (stage3 merge a39639c17): the journey legacy-submit helper and
    // lms-submissions.service were dropped; the attempt is written by feature
    // 65's submit service and write helper, which must not read it either.
    const files = [
      'assignments/assignment-submit.helper.ts',
      'assignments/assignment-submissions.service.ts',
      'assignments/journey/legacy/lms-assignment-legacy-dual-write.helper.ts',
      'assignments/journey/legacy/lms-assignment-legacy-result.helper.ts',
      'lms/lms-attempt-submit.service.ts',
      'lms/lms-attempt-write.helper.ts',
    ];
    for (const file of files) {
      expect(readFileSync(join(root, file), 'utf8')).not.toContain('late_penalty_percent');
    }
    // The policy helper only mentions it in prose; it never selects it.
    const policy = readFileSync(join(root, 'lms/lms-submit-policy.helper.ts'), 'utf8');
    expect(policy).not.toMatch(/late_penalty_percent:\s*true/);
  });
});
