import { readFileSync } from 'fs';
import { join } from 'path';
import {
  assertLmsSubmitAllowed,
  legacyLatenessProjection,
} from '../../../lms/lms-submit-policy.helper';
import { submitStudentAssignment } from '../../assignment-submit.helper';
import { Prisma } from '@prisma/client';
import { AssignmentSubmissionsService } from '../../assignment-submissions.service';
import { LmsAssignmentResultService } from '../lms-assignment-result.service';
import { dualWriteLegacyResult } from './lms-assignment-legacy-dual-write.helper';
import { recordLegacyGrade } from './lms-assignment-legacy-result.helper';
import { LmsAttemptSubmitService } from '../../../lms/lms-attempt-submit.service';
import { writeSubmission } from '../../../lms/lms-attempt-write.helper';
import { loadLearnerContext } from '../../../lms/lms-attempt-context.helper';
import { validateLmsSubmissionPayload } from '../../../lms/lms-submission-payload.helper';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../../lms/lms-model-fake-prisma.spec-helper';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  ORG,
  RESULT,
  STUDENT,
  TEACHER,
  TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from '../lms-assignment-journey.spec-helper';

jest.mock(
  '../../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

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
    expect(out).toMatchObject({
      isLate: true,
      review: 'REVIEW_REQUIRED',
      lateTreatment: 'none',
    });
  });

  it('a late legacy submission is accepted as late and writes no mark', async () => {
    // DC-1 (stage3 merge a39639c17): the legacy route is the fenced single-row path. Late work
    // past the due date is accepted (never refused) even when allow_late_submission is false,
    // recorded as the fact 'late', and no mark is written. The typed REVIEW_REQUIRED body of
    // the journey cutover is not returned by this path any more (recorded cross-area gap).
    const prisma = journeyPrismaMock() as ReturnType<
      typeof journeyPrismaMock
    > & {
      assignment_submissions: Record<string, jest.Mock>;
      student_enrollments: Record<string, jest.Mock>;
    };
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.student_enrollments = {
      findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
    };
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
    for (const c of [
      'ON_TIME',
      'LATE',
      'WITHIN_EXTENSION',
      'REVIEW_REQUIRED',
      null,
    ]) {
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
    expect(out).toMatchObject({
      isLate: true,
      review: 'REVIEW_REQUIRED',
      lateTreatment: 'none',
    });
    expect(
      JSON.stringify(policyDb.lms_assignments.findFirst.mock.calls),
    ).not.toContain('late_penalty_percent');

    const prisma = journeyPrismaMock() as ReturnType<
      typeof journeyPrismaMock
    > & {
      assignment_submissions: Record<string, jest.Mock>;
      student_enrollments: Record<string, jest.Mock>;
    };
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.student_enrollments = {
      findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
    };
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
    expect(
      JSON.stringify(prisma.lms_assignments.findFirst.mock.calls),
    ).not.toContain('late_penalty_percent');
  });

  it('behaviour: the legacy grade path and its dual-write never select late_penalty_percent nor discount the mark', async () => {
    const latest = {
      result_version: 1,
      score: new Prisma.Decimal('18.00'),
      feedback: null,
      created_at: new Date(),
    };
    const gradeSetup = async () => {
      const prisma = journeyPrismaMock() as ReturnType<
        typeof journeyPrismaMock
      > & {
        assignment_submissions: Record<string, jest.Mock>;
      };
      withAssignment(prisma, { due_date: new Date('2026-01-01T00:00:00Z') });
      const assignmentRow: Record<string, unknown> =
        await prisma.lms_assignments.findFirst();
      prisma.lms_assignments.findFirst.mockResolvedValue({
        ...assignmentRow,
        late_penalty_percent: 50,
      });
      withStaffAssignment(prisma);
      prisma.assignment_submissions = {
        findFirst: jest.fn().mockResolvedValue({
          id: 'sub-1',
          assignment_id: ASSIGNMENT,
          student_id: STUDENT,
          status: 'late',
          lms_assignments: { anchor_kind: 'legacy', late_penalty_percent: 50 },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
      withScopedAttempt(prisma, { maxScore: new Prisma.Decimal(20) });
      prisma.assignment_results.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValue(latest);
      prisma.assignment_results.create.mockResolvedValue({
        id: RESULT,
        result_version: 1,
        state: 'DRAFT',
      });
      return {
        prisma,
        results: new LmsAssignmentResultService(asPrisma(prisma)),
      };
    };
    const callsOf = (prisma: ReturnType<typeof journeyPrismaMock>) =>
      JSON.stringify(
        Object.values(prisma).flatMap((model) =>
          typeof model === 'function'
            ? []
            : Object.values(model).flatMap((fn) => fn.mock.calls),
        ),
      );
    const dto = { intent_id: INTENT, score: 18, base_result_version: 0 };

    const viaService = await gradeSetup();
    await new AssignmentSubmissionsService(
      asPrisma(viaService.prisma),
      viaService.results,
    ).grade('sub-1', TENANT, dto, TEACHER);
    expect(
      viaService.prisma.assignment_results.create.mock.calls[0][0].data.score,
    ).toEqual(new Prisma.Decimal('18'));
    expect(
      viaService.prisma.assignment_submissions.updateMany.mock.calls[0][0].data
        .score,
    ).toEqual(new Prisma.Decimal('18.00'));
    expect(callsOf(viaService.prisma)).not.toContain('late_penalty_percent');

    const viaHelper = await gradeSetup();
    const direct = await recordLegacyGrade(
      asPrisma(viaHelper.prisma),
      viaHelper.results,
      {
        tenantId: TENANT,
        actorId: TEACHER,
        submissionId: 'sub-1',
        dto,
      },
    );
    expect(direct.body.submissionId).toBe('sub-1');
    expect(
      viaHelper.prisma.assignment_results.create.mock.calls[0][0].data.score,
    ).toEqual(new Prisma.Decimal('18'));

    viaHelper.prisma.assignment_submissions.updateMany.mockClear();
    await dualWriteLegacyResult(asPrisma(viaHelper.prisma), {
      scope: { tenantId: TENANT, organizationId: ORG },
      submission: {
        id: 'sub-1',
        assignment_id: ASSIGNMENT,
        student_id: STUDENT,
      },
      attemptId: ATTEMPT,
      resultVersion: 1,
      state: 'SAVED',
      actorId: TEACHER,
    });
    expect(
      viaHelper.prisma.assignment_submissions.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      score: new Prisma.Decimal('18.00'),
      status: 'graded',
    });
    expect(callsOf(viaHelper.prisma)).not.toContain('late_penalty_percent');
  });

  it('behaviour: a late feature-65 attempt on an assignment carrying late_penalty_percent records a fact and no penalty', async () => {
    const lateAt = new Date('2026-11-20T12:00:00Z');
    const reads: unknown[] = [];
    const recorded = (prisma: object) =>
      new Proxy(prisma, {
        get(target, prop, receiver) {
          const model: unknown = Reflect.get(target, prop, receiver);
          if (!model || typeof model !== 'object') return model;
          return new Proxy(model, {
            get(m, method, r) {
              const fn: unknown = Reflect.get(m, method, r);
              return typeof fn === 'function'
                ? (...args: unknown[]) => {
                    reads.push(args);
                    return (fn as (...a: unknown[]) => unknown).apply(m, args);
                  }
                : fn;
            },
          });
        },
      });
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(lateAt);
    try {
      const viaService = buildFakePrisma();
      seedPublishedAssignment(viaService.tables);
      viaService.tables.lms_assignments.rows[0].late_penalty_percent = 50;
      const out = await new LmsAttemptSubmitService(
        recorded(viaService.prisma) as never,
      ).submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'late answer' } as never,
        'idem-late-1',
      );
      expect(out.lateness).toMatchObject({
        is_late: true,
        late_by_seconds: 3600,
      });

      const viaHelper = buildFakePrisma();
      seedPublishedAssignment(viaHelper.tables);
      viaHelper.tables.lms_assignments.rows[0].late_penalty_percent = 50;
      const tx = recorded(viaHelper.prisma) as never;
      const ctx = await loadLearnerContext(tx, 'u-student', 'asg-1');
      const payload = validateLmsSubmissionPayload(
        { intent_id: INTENT, text: 'late answer' } as never,
        ctx.policy,
      );
      await writeSubmission(
        tx,
        {
          ctx,
          userId: 'u-student',
          intentId: INTENT,
          idempotencyKey: 'idem-late-2',
          digest: 'd',
          draft: null,
          attempts: [],
          payload,
        },
        lateAt,
        null,
      );
      for (const { tables } of [viaService, viaHelper]) {
        expect(tables.lms_lateness_facts.rows).toHaveLength(1);
        expect(tables.lms_lateness_facts.rows[0]).toMatchObject({
          is_late: true,
          late_by_seconds: 3600,
        });
        expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
        for (const table of [
          'lms_assignment_attempts',
          'lms_submission_receipts',
          'lms_lateness_facts',
        ]) {
          expect(Object.keys(tables[table].rows[0]).join()).not.toMatch(
            /penalt|deduct|score|percent/,
          );
        }
      }
      expect(JSON.stringify(reads)).not.toContain('late_penalty_percent');
    } finally {
      jest.useRealTimers();
    }
  });

  it('no cutover source file reads late_penalty_percent', () => {
    const root = join(__dirname, '..', '..', '..');
    // DC-1 (stage3 merge a39639c17): the journey legacy-submit helper and
    // lms-submissions.service were dropped; the attempt is written by feature
    // 65's submit service and write helper, which must not read it either.
    // Each module below is also driven with late_penalty_percent=50 in the
    // behaviour tests above.
    for (const source of [
      readFileSync(
        join(root, 'assignments/assignment-submit.helper.ts'),
        'utf8',
      ),
      readFileSync(
        join(root, 'assignments/assignment-submissions.service.ts'),
        'utf8',
      ),
      readFileSync(
        join(
          root,
          'assignments/journey/legacy/lms-assignment-legacy-dual-write.helper.ts',
        ),
        'utf8',
      ),
      readFileSync(
        join(
          root,
          'assignments/journey/legacy/lms-assignment-legacy-result.helper.ts',
        ),
        'utf8',
      ),
      readFileSync(join(root, 'lms/lms-attempt-submit.service.ts'), 'utf8'),
      readFileSync(join(root, 'lms/lms-attempt-write.helper.ts'), 'utf8'),
    ]) {
      expect(source).not.toContain('late_penalty_percent');
    }
    // The policy helper only mentions it in prose; it never selects it.
    const policy = readFileSync(
      join(root, 'lms/lms-submit-policy.helper.ts'),
      'utf8',
    );
    expect(policy).not.toMatch(/late_penalty_percent:\s*true/);
  });
});
