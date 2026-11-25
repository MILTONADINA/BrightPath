// Feature 64 requirement BP-BLUEPRINT-0656-001 (lateness as facts, no automatic penalty),
// proven through the real lateness policy, review service and the feature 65 submit service.
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  classifyLateness,
  resolveEffectiveAssessmentPolicy,
  schoolLocalReceipt,
} from './lms-assignment-lateness.policy';
import { LmsAssignmentLatenessReviewService } from './lms-assignment-lateness-review.service';
import { LmsAssignmentLatenessFacts } from './lms-assignment-lateness-facts.helper';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { latestLatenessClassification } from './lms-assignment-attempt.helper';
import {
  LMS_JOURNEY_OPERATION_KEY,
  LmsJourneyAdmissionGuard,
} from './lms-assignment-journey-admission.guard';
import { LMS_JOURNEY_OPERATION } from './lms-assignment-journey.operations';
import { LmsAssignmentJourneyLatenessController } from './lms-assignment-journey-lateness.controller';
import { LmsAssignmentJourneyController } from '../lms-assignment-journey.controller';
import {
  LmsAssignmentJourneyLatenessReviewDto,
  LmsAssignmentJourneyPageQueryDto,
} from '../dto/lms-assignment-journey.dto';
import { LmsAttemptSubmitService } from '../../lms/lms-attempt-submit.service';
import { writeSubmission } from '../../lms/lms-attempt-write.helper';
import { legacyLatenessProjection } from '../../lms/lms-submit-policy.helper';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from '../../lms/lms-model-fake-prisma.spec-helper';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  ORG,
  OTHER_ORG,
  STUDENT,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

const mockGrant = { held: true };
jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        mockGrant.held
          ? new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY))
          : new Set(),
    };
  },
);

afterEach(() => {
  mockGrant.held = true;
});

const at = (iso: string) => new Date(iso);
const DUE = at('2026-11-05T15:00:00Z');

const openFact = {
  id: 'f1',
  fact_version: 1,
  receipt_at: at('2026-11-05T15:10:00Z'),
  school_local_receipt: '2026-11-05T18:10:00 Africa/Nairobi',
  version_id: VERSION,
  extension_version: 2,
  classification: 'REVIEW_REQUIRED',
  review_state: 'OPEN',
  review_outcome: null,
  reason_code: null,
  decided_by: null,
};

function reviewSetup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  withScopedAttempt(prisma);
  prisma.assignment_lateness_facts.findFirst.mockResolvedValue(openFact);
  return {
    prisma,
    service: new LmsAssignmentLatenessReviewService(asPrisma(prisma)),
  };
}

const review = (over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  outcome: 'ACCEPT' as const,
  reasonCode: 'NETWORK_DELAY',
  factVersion: 1,
  ...over,
});

describe('BP-BLUEPRINT-0656-001 lateness facts and review', () => {
  it('BP-BLUEPRINT-0656-001 FR-011: the receipt, assignment version, extension version and lateness fact are written as facts with no mark column', async () => {
    const tx = {
      lms_assignment_attempts: {
        create: jest.fn().mockResolvedValue({ id: ATTEMPT, attempt_no: 1 }),
      },
      lms_attempt_versions: {
        create: jest.fn().mockResolvedValue({ id: 'av-1' }),
      },
      lms_submission_receipts: {
        create: jest.fn().mockResolvedValue({ id: 'rc-1' }),
      },
      lms_lateness_facts: { create: jest.fn() },
      audit_logs: { create: jest.fn() },
    };
    const ctx = {
      tenantId: TENANT,
      student: { id: STUDENT, organization_id: ORG },
      assignment: {
        id: ASSIGNMENT,
        assignment_version: 4,
        organization_id: ORG,
      },
      policy: {
        version: 3,
        due_instant: DUE,
        tz_name: 'Africa/Nairobi',
        tz_calendar_version: '2026a',
      },
      audienceVersion: 'aud-1',
    };
    const received = at('2026-11-05T18:00:00Z');
    await writeSubmission(
      tx as never,
      {
        ctx: ctx as never,
        userId: LEARNER,
        intentId: INTENT,
        idempotencyKey: 'intent:k-12345',
        digest: 'b'.repeat(64),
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
      received_at: received,
      assignment_version: 4,
      policy_version: 3,
      tz_name: 'Africa/Nairobi',
    });
    const fact = tx.lms_lateness_facts.create.mock.calls[0][0].data;
    expect(fact).toMatchObject({
      extension_version: 3,
      deadline_instant: DUE,
      is_late: true,
      late_by_seconds: 10800,
      receipt_id: 'rc-1',
    });
    expect(
      Object.keys(fact).filter((k) => /score|mark|penalt|misconduct/.test(k)),
    ).toEqual([]);
    expect(schoolLocalReceipt(received, 'Africa/Nairobi')).toBe(
      '2026-11-05T21:00:00 Africa/Nairobi',
    );
  });

  it('BP-BLUEPRINT-0656-001 FR-011: a lateness fact is ON_TIME, LATE, WITHIN_EXTENSION or REVIEW_REQUIRED from the server receipt, and a device clock can only route to review', () => {
    const base = { dueAt: DUE, extensionDueAt: null, transferStartedAt: null };
    const kind = (over: Partial<Parameters<typeof classifyLateness>[0]>) =>
      classifyLateness({ ...base, receiptAt: DUE, ...over }).classification;
    expect(kind({ receiptAt: DUE })).toBe('ON_TIME');
    expect(kind({ receiptAt: at('2026-11-05T15:00:00.001Z') })).toBe('LATE');
    expect(
      kind({
        receiptAt: at('2026-11-06T09:00:00Z'),
        extensionDueAt: at('2026-11-06T12:00:00Z'),
      }),
    ).toBe('WITHIN_EXTENSION');
    expect(
      kind({
        receiptAt: at('2026-11-06T13:00:00Z'),
        extensionDueAt: at('2026-11-06T12:00:00Z'),
      }),
    ).toBe('LATE');
    expect(
      kind({
        receiptAt: at('2026-11-05T15:20:00Z'),
        transferStartedAt: at('2026-11-05T14:50:00Z'),
      }),
    ).toBe('REVIEW_REQUIRED');
    // a skewed device claiming a capture after the deadline, or an on-time server receipt, never changes the verdict
    expect(
      kind({
        receiptAt: at('2026-11-05T15:20:00Z'),
        transferStartedAt: at('2026-11-05T16:00:00Z'),
      }),
    ).toBe('LATE');
    expect(
      kind({
        receiptAt: at('2026-11-05T14:00:00Z'),
        transferStartedAt: at('2026-11-05T20:00:00Z'),
      }),
    ).toBe('ON_TIME');
  });

  it('BP-BLUEPRINT-0656-001 FR-011: the committed submission records one lateness fact with the policy version in force and leaves marks untouched', async () => {
    jest.useFakeTimers({
      now: at('2026-11-20T11:30:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const { prisma, tables } = buildFakePrisma();
      seedPublishedAssignment(tables);
      const out = await new LmsAttemptSubmitService(prisma as never).submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'late work' } as never,
        'idem-late-1',
      );
      expect(out.attempt.state).toBe('submitted');
      expect(tables.lms_lateness_facts.rows).toHaveLength(1);
      expect(tables.lms_lateness_facts.rows[0]).toMatchObject({
        is_late: true,
        extension_version: 1,
        late_by_seconds: 1800,
        assignment_id: 'asg-1',
      });
      expect(tables.lms_submission_receipts.rows[0]).toMatchObject({
        assignment_version: 2,
        policy_version: 1,
        tz_name: 'Africa/Nairobi',
      });
      expect(tables.lms_submission_receipts.rows[0].received_at).toEqual(
        at('2026-11-20T11:30:00Z'),
      );
      for (const table of [
        tables.lms_lateness_facts,
        tables.lms_submission_receipts,
        tables.lms_assignment_attempts,
      ]) {
        for (const row of table.rows)
          expect(
            Object.keys(row).filter((k) =>
              /score|mark|penalt|misconduct/.test(k),
            ),
          ).toEqual([]);
      }
    } finally {
      jest.useRealTimers();
    }
  });

  it('BP-BLUEPRINT-0656-001 FR-012: with no approved policy late work is accepted, routed to an open review, and no penalty or reduced mark exists', async () => {
    expect(
      resolveEffectiveAssessmentPolicy(
        { tenantId: TENANT, organizationId: ORG },
        new Date(),
      ),
    ).toBeNull();
    expect(
      classifyLateness({
        receiptAt: at('2026-11-07T00:00:00Z'),
        dueAt: DUE,
        extensionDueAt: null,
        transferStartedAt: null,
      }),
    ).toEqual({ classification: 'LATE', reviewState: 'OPEN' });
    expect(
      classifyLateness({
        receiptAt: at('2026-11-05T15:30:00Z'),
        dueAt: DUE,
        extensionDueAt: null,
        transferStartedAt: at('2026-11-05T14:30:00Z'),
      }),
    ).toEqual({ classification: 'REVIEW_REQUIRED', reviewState: 'OPEN' });
    expect(legacyLatenessProjection('LATE')).toEqual({
      status: 'late',
      review: 'REVIEW_REQUIRED',
      lateTreatment: 'none',
    });
    expect(legacyLatenessProjection('REVIEW_REQUIRED').review).toBe(
      'REVIEW_REQUIRED',
    );
    expect(legacyLatenessProjection('ON_TIME').review).toBe('NONE');
    jest.useFakeTimers({
      now: at('2026-11-20T12:00:00Z'),
      doNotFake: ['nextTick', 'setImmediate'],
    });
    try {
      const { prisma, tables } = buildFakePrisma();
      seedPublishedAssignment(tables);
      const out = await new LmsAttemptSubmitService(prisma as never).submit(
        'u-student',
        'asg-1',
        { intent_id: INTENT, text: 'late' } as never,
        'idem-late-2',
      );
      expect(out.attempt.state).toBe('submitted');
      expect(tables.lms_assignment_attempts.rows).toHaveLength(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('BP-BLUEPRINT-0656-001 FR-012: an indeterminate-delay receipt reads as REVIEW_REQUIRED and the derived fact never downgrades a late verdict', async () => {
    const mk = (fact: unknown, receipt: unknown) => ({
      assignment_lateness_facts: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      lms_lateness_facts: { findFirst: jest.fn().mockResolvedValue(fact) },
      lms_submission_receipts: {
        findFirst: jest.fn().mockResolvedValue(receipt),
      },
    });
    const scope = { tenantId: TENANT, organizationId: ORG };
    const deadline = DUE;
    const delayed = mk(
      { is_late: true, deadline_instant: deadline, receipt_id: 'r1' },
      {
        received_at: at('2026-11-05T15:08:00Z'),
        client_captured_at: at('2026-11-05T14:58:00Z'),
      },
    );
    expect(
      await latestLatenessClassification(delayed as never, scope, ATTEMPT),
    ).toBe('REVIEW_REQUIRED');
    const plain = mk(
      { is_late: true, deadline_instant: deadline, receipt_id: 'r1' },
      { received_at: at('2026-11-05T15:08:00Z'), client_captured_at: null },
    );
    expect(
      await latestLatenessClassification(plain as never, scope, ATTEMPT),
    ).toBe('LATE');
    const onTime = mk(
      { is_late: false, deadline_instant: deadline, receipt_id: 'r1' },
      null,
    );
    expect(
      await latestLatenessClassification(onTime as never, scope, ATTEMPT),
    ).toBe('ON_TIME');
    expect(
      plain.lms_submission_receipts.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, attempt_id: ATTEMPT });
  });

  it('BP-BLUEPRINT-0656-001 FR-012: a policy-based penalty outcome is refused without an approved policy and writes no fact, mark or misconduct label', async () => {
    const { prisma, service } = reviewSetup();
    expect(
      await codeOf(
        service.review(
          TENANT,
          TEACHER,
          ATTEMPT,
          review({ outcome: 'APPLY_POLICY', reasonCode: 'LATE_WORK' }),
        ),
      ),
    ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.assignment_lateness_facts.create).not.toHaveBeenCalled();
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    // a result cannot be returned or published (and so no mark published) without the review rule either
    const results = new LmsAssignmentResultService(asPrisma(prisma));
    expect(
      await codeOf(
        results.record(TENANT, TEACHER, ATTEMPT, {
          intent_id: INTENT,
          score: '1',
          action: 'PUBLISH',
          baseResultVersion: 0,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');
  });

  it('BP-BLUEPRINT-0656-001 FR-012: a typed review appends the next fact version, keeps the original classification and decision trail, and a replay writes nothing', async () => {
    const { prisma, service } = reviewSetup();
    prisma.assignment_lateness_facts.create.mockResolvedValue({
      ...openFact,
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'ACCEPT',
      reason_code: 'NETWORK_DELAY',
      decided_by: TEACHER,
    });
    const out = await service.review(TENANT, TEACHER, ATTEMPT, review());
    expect(out).toEqual({
      replayed: false,
      body: {
        factVersion: 2,
        classification: 'REVIEW_REQUIRED',
        reviewState: 'REVIEWED',
        reviewOutcome: 'ACCEPT',
      },
    });
    const data = prisma.assignment_lateness_facts.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
      fact_version: 2,
      receipt_at: openFact.receipt_at,
      school_local_receipt: openFact.school_local_receipt,
      version_id: VERSION,
      extension_version: 2,
      classification: 'REVIEW_REQUIRED',
      review_outcome: 'ACCEPT',
      reason_code: 'NETWORK_DELAY',
      decided_by: TEACHER,
    });
    expect(prisma.assignment_lateness_facts.updateMany).not.toHaveBeenCalled();
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    // replaying the same decision answers from the stored fact
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({
      ...openFact,
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'ACCEPT',
      reason_code: 'NETWORK_DELAY',
      decided_by: TEACHER,
    });
    prisma.assignment_lateness_facts.create.mockClear();
    expect(
      (await service.review(TENANT, TEACHER, ATTEMPT, review())).replayed,
    ).toBe(true);
    expect(prisma.assignment_lateness_facts.create).not.toHaveBeenCalled();
    // a different reviewer cannot reuse the decided fact
    expect(
      await codeOf(
        service.review(
          TENANT,
          'someone-else',
          ATTEMPT,
          review({ reasonCode: 'OTHER_REASON' }),
        ),
      ),
    ).toBe('LMS.ASSIGNMENT.REVIEW_NOT_OPEN');
  });

  it('BP-BLUEPRINT-0656-001 FR-012: reviewing lateness needs the lateness-review capability and a current staff assignment in the attempt leaf', async () => {
    mockGrant.held = false;
    const noGrant = reviewSetup();
    expect(
      await codeOf(noGrant.service.review(TENANT, TEACHER, ATTEMPT, review())),
    ).toBe('LMS.ASSIGNMENT.CAPABILITY_REQUIRED');
    mockGrant.held = true;
    const stale = reviewSetup();
    stale.prisma.class_subjects.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(stale.service.review(TENANT, TEACHER, ATTEMPT, review())),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    const foreign = reviewSetup();
    withScopedAttempt(foreign.prisma, { org: OTHER_ORG });
    expect(
      await codeOf(foreign.service.review(TENANT, TEACHER, ATTEMPT, review())),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    for (const { prisma } of [noGrant, stale, foreign]) {
      expect(prisma.assignment_lateness_facts.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0656-001 FR-013: every lateness read and write predicates tenant, school leaf and attempt', async () => {
    const { prisma, service } = reviewSetup();
    prisma.assignment_lateness_facts.create.mockResolvedValue({
      ...openFact,
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'ACCEPT',
    });
    await service.review(TENANT, TEACHER, ATTEMPT, review());
    expect(
      prisma.assignment_lateness_facts.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, organization_id: ORG, attempt_id: ATTEMPT });
    expect(
      prisma.assignment_lateness_facts.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
    });
    prisma.assignment_lateness_facts.findMany.mockResolvedValue([]);
    const facts = new LmsAssignmentLatenessFacts(asPrisma(prisma));
    await facts.list(TENANT, TEACHER, ATTEMPT, {});
    expect(
      prisma.assignment_lateness_facts.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT, organization_id: ORG, attempt_id: ATTEMPT });
    expect(
      prisma.class_subjects.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, teacher_id: TEACHER });
  });

  it('BP-BLUEPRINT-0656-001 FR-014: the review DTO needs a uuid intent, a typed outcome and reason, the fact list is capped at 100 and the lateness routes are admission guarded', async () => {
    const bad = await validate(
      plainToInstance(LmsAssignmentJourneyLatenessReviewDto, {
        outcome: 'PENALISE',
        reasonCode: 'lower',
        factVersion: 0,
      }),
    );
    expect(bad.map((e) => e.property).sort()).toEqual([
      'factVersion',
      'intent_id',
      'outcome',
      'reasonCode',
    ]);
    expect(
      await validate(
        plainToInstance(LmsAssignmentJourneyLatenessReviewDto, review()),
      ),
    ).toEqual([]);
    expect(
      (
        await validate(
          plainToInstance(LmsAssignmentJourneyPageQueryDto, { limit: 101 }),
        )
      ).map((e) => e.property),
    ).toEqual(['limit']);
    const { prisma } = reviewSetup();
    prisma.assignment_lateness_facts.findMany.mockResolvedValue([]);
    await new LmsAssignmentLatenessFacts(asPrisma(prisma)).list(
      TENANT,
      TEACHER,
      ATTEMPT,
      { limit: 100 },
    );
    expect(
      prisma.assignment_lateness_facts.findMany.mock.calls[0][0].take,
    ).toBe(101);
    for (const controller of [
      LmsAssignmentJourneyLatenessController,
      LmsAssignmentJourneyController,
    ]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toContain(
        LmsJourneyAdmissionGuard,
      );
    }
  });

  it('BP-BLUEPRINT-0656-001 FR-015: lateness review and reads are online-only and denied by the admission guard until a profile admits them', () => {
    // no-store behaviour is proven on the real handlers in lms-assignment-journey-proof-http.spec.ts.
    const codeSync = (fn: () => unknown) => {
      try {
        fn();
        return 'ADMITTED';
      } catch (error) {
        return (error as { getResponse: () => { code: string } }).getResponse()
          .code;
      }
    };
    const routes: Array<[object, string, string]> = [
      [
        LmsAssignmentJourneyController.prototype,
        'reviewLateness',
        LMS_JOURNEY_OPERATION.REVIEW_LATENESS,
      ],
      [
        LmsAssignmentJourneyLatenessController.prototype,
        'list',
        LMS_JOURNEY_OPERATION.READ_LATENESS,
      ],
    ];
    for (const [proto, method, operation] of routes) {
      const handler = (proto as Record<string, () => void>)[method];
      expect(typeof handler).toBe('function');
      for (const profile of [
        undefined,
        'FIRST_SCHOOL_PORTAL_V1',
        'any-profile',
      ]) {
        const guard = new LmsJourneyAdmissionGuard(
          new Reflector(),
          () => profile,
        );
        const context = {
          getHandler: () => handler,
          getClass: () => proto.constructor,
        };
        expect(Reflect.getMetadata(LMS_JOURNEY_OPERATION_KEY, handler)).toBe(
          operation,
        );
        expect(codeSync(() => guard.canActivate(context as never))).toBe(
          'RELEASE.OPERATION.DISABLED',
        );
      }
    }
  });
});
