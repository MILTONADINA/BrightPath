// Feature 64 requirement BP-BLUEPRINT-0655-001 (grading, versioned results, delivery vs read),
// proven through the real result service, grader list and result helpers; only Prisma is mocked.
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { LmsAssignmentGraderList } from './lms-assignment-grader-list.helper';
import { DisabledJourneyFileStatePort } from './lms-assignment-file-state.port';
import {
  boundedScore,
  recordResultDeliveryEvent,
} from './lms-assignment-result.helper';
import { LmsJourneyAdmissionGuard } from './lms-assignment-journey-admission.guard';
import { LmsAssignmentJourneyResultsController } from './lms-assignment-journey-results.controller';
import {
  LmsAssignmentJourneyGraderAttemptQueryDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyRecordResultDto,
} from '../dto/lms-assignment-journey.dto';
import {
  ASSIGNMENT,
  ATTEMPT,
  INTENT,
  LEARNER,
  ORG,
  OTHER_ORG,
  RESULT,
  STUDENT,
  TEACHER,
  TENANT,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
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

const save = (
  over: Partial<{
    score: string;
    feedback: string;
    baseResultVersion: number;
  }> = {},
) => ({
  intent_id: INTENT,
  score: '10',
  action: 'SAVE' as const,
  baseResultVersion: 0,
  ...over,
});

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  withScopedAttempt(prisma, { maxScore: new Prisma.Decimal('20.00') });
  prisma.assignment_results.create.mockResolvedValue({
    id: 'r-new',
    result_version: 1,
    state: 'DRAFT',
  });
  return { prisma, service: new LmsAssignmentResultService(asPrisma(prisma)) };
}

const resultRow = (over: Record<string, unknown> = {}) => ({
  id: RESULT,
  result_version: 1,
  score: new Prisma.Decimal('12.50'),
  feedback: 'Good',
  state: 'PUBLISHED',
  supersedes_id: null,
  delivery_state: 'DELIVERED',
  created_at: new Date('2026-11-10T10:00:00Z'),
  ...over,
});

describe('BP-BLUEPRINT-0655-001 grading and results', () => {
  it('BP-BLUEPRINT-0655-001 FR-008: a recorded result needs the grade capability and a current staff assignment, and a denied caller writes nothing', async () => {
    const ok = setup();
    await ok.service.record(TENANT, TEACHER, ATTEMPT, save());
    expect(
      ok.prisma.assignment_results.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
      decided_by: TEACHER,
      result_version: 1,
    });
    // assigned teacher whose grant was revoked
    mockGrant.held = false;
    const revoked = setup();
    expect(
      await codeOf(revoked.service.record(TENANT, TEACHER, ATTEMPT, save())),
    ).toBe('LMS.ASSIGNMENT.CAPABILITY_REQUIRED');
    expect(revoked.prisma.$transaction).not.toHaveBeenCalled();
    // capability held but the staff assignment is stale or ended
    mockGrant.held = true;
    const stale = setup();
    stale.prisma.class_subjects.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(stale.service.record(TENANT, TEACHER, ATTEMPT, save())),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(
      await codeOf(stale.service.history(TENANT, TEACHER, ATTEMPT, {})),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(stale.prisma.assignment_results.create).not.toHaveBeenCalled();
    expect(stale.prisma.assignment_results.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0655-001 FR-008: another-school, another-tenant and draft attempts deny with the same neutral 404 so existence is not confirmed', async () => {
    const results = new Set<string | undefined>();
    const otherSchool = setup();
    withScopedAttempt(otherSchool.prisma, { org: OTHER_ORG });
    results.add(
      await codeOf(
        otherSchool.service.record(TENANT, TEACHER, ATTEMPT, save()),
      ),
    );
    const missing = setup();
    missing.prisma.lms_assignment_attempts.findFirst.mockResolvedValue(null);
    results.add(
      await codeOf(missing.service.record(TENANT, TEACHER, ATTEMPT, save())),
    );
    expect(
      missing.prisma.lms_assignment_attempts.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: ATTEMPT, tenant_id: TENANT });
    expect(
      missing.prisma.lms_assignment_attempts.findFirst.mock.calls[0][0].where
        .state.in,
    ).not.toContain('draft');
    const noStaff = setup();
    noStaff.prisma.class_subjects.findFirst.mockResolvedValue(null);
    results.add(
      await codeOf(noStaff.service.record(TENANT, TEACHER, ATTEMPT, save())),
    );
    expect([...results]).toEqual(['LMS.ASSIGNMENT.NOT_FOUND']);
    // a leaf mismatch is denied before any staff-assignment or result lookup
    expect(otherSchool.prisma.class_subjects.findFirst).not.toHaveBeenCalled();
    expect(otherSchool.prisma.assignment_results.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0655-001 FR-008: listing submissions needs the same authority and a revoked grant looks exactly like a missing assignment', async () => {
    const make = () => {
      const prisma = journeyPrismaMock();
      withAssignment(prisma);
      withStaffAssignment(prisma);
      prisma.lms_assignment_attempts.findMany.mockResolvedValue([]);
      return {
        prisma,
        list: new LmsAssignmentGraderList(
          asPrisma(prisma),
          new DisabledJourneyFileStatePort(),
        ),
      };
    };
    const allowed = make();
    expect(await allowed.list.list(TENANT, TEACHER, ASSIGNMENT, {})).toEqual({
      data: [],
      nextCursor: null,
    });
    expect(
      allowed.prisma.lms_assignment_attempts.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
    });
    mockGrant.held = false;
    const revoked = make();
    expect(
      await codeOf(revoked.list.list(TENANT, TEACHER, ASSIGNMENT, {})),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    mockGrant.held = true;
    const stale = make();
    stale.prisma.class_subjects.findFirst.mockResolvedValue(null);
    expect(await codeOf(stale.list.list(TENANT, TEACHER, ASSIGNMENT, {}))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
    expect(
      revoked.prisma.lms_assignment_attempts.findMany,
    ).not.toHaveBeenCalled();
    expect(
      stale.prisma.lms_assignment_attempts.findMany,
    ).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0655-001 FR-008: returning or publishing a result is refused until the school review rule exists, while a draft save works', async () => {
    const { prisma, service } = setup();
    for (const action of ['RETURN', 'PUBLISH'] as const) {
      expect(
        await codeOf(
          service.record(TENANT, TEACHER, ATTEMPT, { ...save(), action }),
        ),
      ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');
    }
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
    const saved = await service.record(TENANT, TEACHER, ATTEMPT, save());
    expect(saved.body.state).toBe('DRAFT');
  });

  it('BP-BLUEPRINT-0655-001 FR-009: marks are exact decimals bounded by the attempt policy version maximum and the stored value keeps its precision', async () => {
    expect(boundedScore('20.00', new Prisma.Decimal('20.00')).toString()).toBe(
      '20',
    );
    expect(boundedScore('0', new Prisma.Decimal(20)).toString()).toBe('0');
    expect(boundedScore('19.995', new Prisma.Decimal(20)).toString()).toBe(
      '19.995',
    );
    expect(() => boundedScore('-0.01', new Prisma.Decimal(20))).toThrow();
    expect(() => boundedScore('20.001', new Prisma.Decimal(20))).toThrow();
    const { prisma, service } = setup();
    await service.record(TENANT, TEACHER, ATTEMPT, save({ score: '17.25' }));
    const stored = prisma.assignment_results.create.mock.calls[0][0].data
      .score as Prisma.Decimal;
    expect(stored).toBeInstanceOf(Prisma.Decimal);
    expect(stored.toString()).toBe('17.25');
    // the bound is the maximum of the version the attempt is bound to, read inside tenant and leaf
    expect(
      prisma.lms_assignment_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
      version: 1,
    });
    expect(
      await codeOf(
        service.record(TENANT, TEACHER, ATTEMPT, save({ score: '20.01' })),
      ),
    ).toBe('LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE');
  });

  it('BP-BLUEPRINT-0655-001 FR-009: a correction appends version 2 pointing at version 1 and never updates or deletes the earlier row', async () => {
    const { prisma, service } = setup();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESULT, result_version: 1 });
    prisma.assignment_results.create.mockResolvedValue({
      id: 'r2',
      result_version: 2,
      state: 'DRAFT',
    });
    const out = await service.record(
      TENANT,
      TEACHER,
      ATTEMPT,
      save({ score: '18', baseResultVersion: 1 }),
    );
    expect(out).toEqual({
      replayed: false,
      body: { resultId: 'r2', resultVersion: 2, state: 'DRAFT' },
    });
    expect(
      prisma.assignment_results.create.mock.calls[0][0].data,
    ).toMatchObject({ result_version: 2, supersedes_id: RESULT });
    expect(prisma.assignment_results.updateMany).not.toHaveBeenCalled();
    expect(prisma.assignment_results.create).toHaveBeenCalledTimes(1);
    // the version lookup is bound to tenant, leaf and attempt, so another attempt's lineage cannot be superseded
    expect(prisma.assignment_results.findFirst.mock.calls[1][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
    });
    // a writer that read an older version is refused instead of overwriting
    prisma.assignment_results.findFirst.mockReset();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'r2', result_version: 2 });
    expect(
      await codeOf(
        service.record(
          TENANT,
          TEACHER,
          ATTEMPT,
          save({ baseResultVersion: 1 }),
        ),
      ),
    ).toBe('LMS.ASSIGNMENT.STALE_BASE_RESULT');
  });

  it('BP-BLUEPRINT-0655-001 FR-009: the lineage lists every version newest first with its supersession link and is bounded to 100', async () => {
    const { prisma, service } = setup();
    prisma.assignment_results.findMany.mockResolvedValue([
      resultRow({
        id: 'r2',
        result_version: 2,
        score: new Prisma.Decimal('15'),
        supersedes_id: RESULT,
      }),
      resultRow({
        id: RESULT,
        result_version: 1,
        score: new Prisma.Decimal('12.50'),
      }),
    ]);
    const page = await service.history(TENANT, TEACHER, ATTEMPT, {
      limit: 100000,
    });
    expect(
      page.data.map((r) => [r.resultVersion, r.score, r.supersedesId]),
    ).toEqual([
      [2, '15', RESULT],
      [1, '12.5', null],
    ]);
    const args = prisma.assignment_results.findMany.mock.calls[0][0];
    expect(args.take).toBe(100);
    expect(args.orderBy).toEqual({ result_version: 'desc' });
    expect(args.where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
    });
  });

  it('BP-BLUEPRINT-0655-001 FR-010: a provider acknowledgement moves delivery state only and never records a human read', async () => {
    const ref = { tenantId: TENANT, organizationId: ORG, resultId: RESULT };
    for (const [outcome, state] of [
      ['ACCEPTED', 'PROVIDER_ACCEPTED'],
      ['DELIVERED', 'DELIVERED'],
      ['FAILED', 'FAILED'],
      ['LOST', 'INDETERMINATE'],
    ] as const) {
      const prisma = journeyPrismaMock();
      expect(
        await recordResultDeliveryEvent(asPrisma(prisma), ref, outcome),
      ).toBe(state);
      const call = prisma.assignment_results.updateMany.mock.calls[0][0];
      expect(call.where).toEqual({
        id: RESULT,
        tenant_id: TENANT,
        organization_id: ORG,
      });
      expect(Object.keys(call.data).sort()).toEqual([
        'delivery_state',
        'delivery_updated_at',
      ]);
      expect(prisma.assignment_result_reads.createMany).not.toHaveBeenCalled();
      expect(prisma.assignment_result_reads.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0655-001 FR-010: the learner projection carries delivery state and read time as separate fields and shows the corrected version beside the earlier one', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT },
    ]);
    prisma.assignment_results.findMany.mockResolvedValue([
      resultRow({
        id: 'r2',
        result_version: 2,
        supersedes_id: RESULT,
        delivery_state: 'PROVIDER_ACCEPTED',
        score: new Prisma.Decimal('15'),
      }),
      resultRow({ id: RESULT, result_version: 1 }),
    ]);
    prisma.assignment_result_reads.findMany.mockResolvedValue([
      { result_id: RESULT, read_at: new Date('2026-11-11T08:00:00Z') },
    ]);
    const { data } = await new LmsAssignmentResultService(
      asPrisma(prisma),
    ).learnerResults(TENANT, LEARNER, ASSIGNMENT);
    expect(
      data.map((r) => [r.resultVersion, r.deliveryState, r.readAt]),
    ).toEqual([
      [2, 'PROVIDER_ACCEPTED', null],
      [1, 'DELIVERED', '2026-11-11T08:00:00.000Z'],
    ]);
    // only released states are visible to the learner, and the read lookup is scoped to this learner
    expect(
      prisma.assignment_results.findMany.mock.calls[0][0].where.state,
    ).toEqual({ in: ['RETURNED', 'PUBLISHED'] });
    expect(
      prisma.assignment_result_reads.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: STUDENT,
    });
    expect(
      prisma.lms_assignment_attempts.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      student_id: STUDENT,
      assignment_id: ASSIGNMENT,
      tenant_id: TENANT,
    });
  });

  it('BP-BLUEPRINT-0655-001 FR-010: a learner read is its own idempotent event, only for released results of the learner own attempt', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    prisma.assignment_results.findFirst.mockResolvedValue({
      id: RESULT,
      attempt_id: ATTEMPT,
      organization_id: ORG,
    });
    withScopedAttempt(prisma);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    const service = new LmsAssignmentResultService(asPrisma(prisma));
    await service.markRead(TENANT, LEARNER, RESULT);
    await service.markRead(TENANT, LEARNER, RESULT);
    for (const [args] of prisma.assignment_result_reads.createMany.mock.calls) {
      expect(args).toMatchObject({
        skipDuplicates: true,
        data: [
          {
            tenant_id: TENANT,
            organization_id: ORG,
            result_id: RESULT,
            student_id: STUDENT,
          },
        ],
      });
    }
    expect(
      prisma.assignment_results.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: RESULT,
      tenant_id: TENANT,
      state: { in: ['RETURNED', 'PUBLISHED'] },
    });
    expect(prisma.assignment_results.updateMany).not.toHaveBeenCalled();
    prisma.assignment_results.findFirst.mockResolvedValue(null);
    expect(await codeOf(service.markRead(TENANT, LEARNER, RESULT))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
  });

  it('BP-BLUEPRINT-0655-001 FR-013: every result read and write predicates tenant, school leaf and attempt, and the grader identity comes from the principal', async () => {
    const { prisma, service } = setup();
    await service.record(TENANT, TEACHER, ATTEMPT, save({ feedback: 'ok' }));
    expect(
      prisma.lms_assignment_attempts.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: ATTEMPT, tenant_id: TENANT });
    expect(
      prisma.assignment_results.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT });
    expect(
      prisma.assignment_results.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      attempt_id: ATTEMPT,
      decided_by: TEACHER,
    });
    expect(
      prisma.class_subjects.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, teacher_id: TEACHER });
    const dto = plainToInstance(LmsAssignmentJourneyRecordResultDto, {
      ...save(),
      decided_by: 'someone',
      tenant_id: 'x',
      student_id: 'y',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'decided_by',
      'student_id',
      'tenant_id',
    ]);
  });

  it('BP-BLUEPRINT-0655-001 FR-014: the result DTO needs intent, exact decimal score and base version, lists cap at 100, and a replayed intent writes no second version', async () => {
    const bad = await validate(
      plainToInstance(LmsAssignmentJourneyRecordResultDto, {
        action: 'SAVE',
        score: '1.234',
        baseResultVersion: -1,
      }),
    );
    expect(bad.map((e) => e.property).sort()).toEqual([
      'baseResultVersion',
      'intent_id',
      'score',
    ]);
    expect(
      (
        await validate(
          plainToInstance(LmsAssignmentJourneyRecordResultDto, {
            ...save(),
            action: 'DELETE',
          }),
        )
      ).map((e) => e.property),
    ).toEqual(['action']);
    expect(
      (
        await validate(
          plainToInstance(LmsAssignmentJourneyPageQueryDto, { limit: 101 }),
        )
      ).map((e) => e.property),
    ).toEqual(['limit']);
    expect(
      (
        await validate(
          plainToInstance(LmsAssignmentJourneyGraderAttemptQueryDto, {
            limit: 101,
          }),
        )
      ).map((e) => e.property),
    ).toEqual(['limit']);
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        LmsAssignmentJourneyResultsController,
      ),
    ).toContain(LmsJourneyAdmissionGuard);
    const { prisma, service } = setup();
    await service.record(TENANT, TEACHER, ATTEMPT, save());
    const stored = prisma.assignment_results.create.mock.calls[0][0].data;
    prisma.assignment_results.findFirst.mockResolvedValue({
      id: 'r-new',
      result_version: 1,
      state: 'DRAFT',
      effect_digest: stored.effect_digest,
    });
    const again = await service.record(TENANT, TEACHER, ATTEMPT, save());
    expect(again).toEqual({
      replayed: true,
      body: { resultId: 'r-new', resultVersion: 1, state: 'DRAFT' },
    });
    expect(prisma.assignment_results.create).toHaveBeenCalledTimes(1);
    // the same intent with a different mark is refused
    expect(
      await codeOf(
        service.record(TENANT, TEACHER, ATTEMPT, save({ score: '11' })),
      ),
    ).toBe('LMS.ASSIGNMENT.INTENT_REUSED_WITH_DIFFERENT_REQUEST');
  });
});
