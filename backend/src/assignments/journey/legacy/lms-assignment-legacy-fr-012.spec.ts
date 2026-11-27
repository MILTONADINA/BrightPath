import { readFileSync } from 'fs';
import { join } from 'path';
import { assertLmsSubmitAllowed, legacyLatenessProjection } from '../../../lms/lms-submit-policy.helper';
import { submitStudentAssignment } from '../../assignment-submit.helper';
import { ASSIGNMENT, LEARNER, STUDENT, TENANT, asPrisma, journeyPrismaMock } from '../lms-assignment-journey.spec-helper';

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

  it('a late legacy submission is accepted as late and writes no mark', async () => {
    // DC-1 (stage3 merge a39639c17): the legacy route is the fenced single-row path. Late work
    // past the due date is accepted (never refused) even when allow_late_submission is false,
    // recorded as the fact 'late', and no mark is written. The typed REVIEW_REQUIRED body of
    // the journey cutover is not returned by this path any more (recorded cross-area gap).
    const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
      assignment_submissions: Record<string, jest.Mock>;
      student_enrollments: Record<string, jest.Mock>;
    };
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.student_enrollments = { findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }) };
    prisma.lms_assignments.findFirst.mockResolvedValue({
      id: ASSIGNMENT,
      class_id: 'class-1',
      due_date: new Date('2026-01-01T00:00:00Z'),
      is_published: true,
      allow_late_submission: false,
      anchor_kind: 'legacy',
    });
    prisma.assignment_submissions = {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'l1', status: 'late' }),
      updateMany: jest.fn(),
    };
    await expect(
      submitStudentAssignment(asPrisma(prisma), {
        assignmentId: ASSIGNMENT,
        tenantId: TENANT,
        dto: { text_content: 'x' },
        userId: LEARNER,
      }),
    ).resolves.toMatchObject({ status: 'late' });
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data.status).toBe('late');
    expect(data).not.toHaveProperty('score');
    expect(data).not.toHaveProperty('letter_grade');
  });

  it('every lateness classification maps to treatment none', () => {
    for (const c of ['ON_TIME', 'LATE', 'WITHIN_EXTENSION', 'REVIEW_REQUIRED', null]) {
      expect(legacyLatenessProjection(c).lateTreatment).toBe('none');
    }
  });

  it('behaviour: a configured late_penalty_percent is never selected nor applied by the policy or the legacy submit', async () => {
    const policyDb = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          class_id: null,
          course_id: null,
          course_offering_id: null,
          due_date: new Date('2026-01-01T00:00:00Z'),
          is_published: true,
          allow_late_submission: false,
          late_penalty_percent: 50,
        }),
      },
    };
    const out = await assertLmsSubmitAllowed(policyDb as never, {
      assignmentId: 'a1',
      tenantId: 't1',
      studentId: 's1',
      now: new Date('2026-01-02T00:00:00Z'),
    });
    expect(out).toMatchObject({ isLate: true, review: 'REVIEW_REQUIRED', lateTreatment: 'none' });
    expect(JSON.stringify(policyDb.lms_assignments.findFirst.mock.calls)).not.toContain('late_penalty_percent');

    const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
      assignment_submissions: Record<string, jest.Mock>;
      student_enrollments: Record<string, jest.Mock>;
    };
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.student_enrollments = { findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }) };
    prisma.lms_assignments.findFirst.mockResolvedValue({
      id: ASSIGNMENT,
      class_id: 'class-1',
      due_date: new Date('2026-01-01T00:00:00Z'),
      is_published: true,
      allow_late_submission: false,
      anchor_kind: 'legacy',
      late_penalty_percent: 50,
    });
    prisma.assignment_submissions = {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'l1', status: 'late' }),
      updateMany: jest.fn(),
    };
    await expect(
      submitStudentAssignment(asPrisma(prisma), {
        assignmentId: ASSIGNMENT,
        tenantId: TENANT,
        dto: { text_content: 'x' },
        userId: LEARNER,
      }),
    ).resolves.toMatchObject({ status: 'late' });
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('score');
    expect(data).not.toHaveProperty('penalty');
    expect(JSON.stringify(prisma.lms_assignments.findFirst.mock.calls)).not.toContain('late_penalty_percent');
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
