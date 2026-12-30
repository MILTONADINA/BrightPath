import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';
import { TertiaryEligibilityService } from './tertiary-eligibility.service';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import {
  actor,
  approvedRule,
  asPrisma,
  COHORT,
  EXAM,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const RULES = {
  ELIGIBILITY: { requires_attendance: true, attended_statuses: ['PRESENT'] },
};

const decisionDto = (
  projectionVersion: string,
  overrides: Record<string, unknown> = {},
) => ({
  intent_id: INTENT,
  learner_id: LEARNER,
  cohort_id: COHORT,
  exam_ref: EXAM,
  exam_version: 2,
  rule_id: RULE,
  projection_version: projectionVersion,
  base_version: 0,
  state: 'INELIGIBLE' as const,
  kind: 'DECISION' as const,
  reason: 'reviewed attendance with the learner',
  ...overrides,
});

describe('FR-001 / US-86.1 a percentage creates no eligibility, warning or bar by itself', () => {
  let prisma: PrismaMock;
  let service: TertiaryEligibilityService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryEligibilityService(asPrisma(prisma));
    learnerExists(prisma);
    prisma.$queryRaw.mockResolvedValue([
      {
        status: 'PRESENT',
        n: 1,
        commits: 1,
        last_commit: new Date('2026-11-01T00:00:00Z'),
        corrections: 0,
        last_correction: null,
      },
      {
        status: 'ABSENT',
        n: 9,
        commits: 9,
        last_commit: new Date('2026-11-09T00:00:00Z'),
        corrections: 0,
        last_correction: null,
      },
    ]);
  });

  it('FR-001 reading a low projection creates nothing and returns no percentage', async () => {
    grant(prisma, 'tertiary.attendance.projection.read');
    const view = await service.projection(actor(), {
      learner_id: LEARNER,
      cohort_id: COHORT,
    });
    expect(view).toMatchObject({
      denominator: 10,
      status_counts: { PRESENT: 1, ABSENT: 9 },
      signal: 'policy_missing',
    });
    expect(view).not.toHaveProperty('percentage');
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
    expect(prisma.attendance_notices.create).not.toHaveBeenCalled();
  });

  it('US-86.1 without an approved rule no decision is recorded', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    const projection = await computeTertiaryProjection(
      asPrisma(prisma),
      actor(),
      LEARNER,
      COHORT,
    );
    await expect(
      service.record(actor(), decisionDto(projection.projectionVersion)),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
    });
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('US-86.1 an authorised decision under an approved rule records one reasoned version with audit', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    approvedRule(prisma, RULES);
    const projection = await computeTertiaryProjection(
      asPrisma(prisma),
      actor(),
      LEARNER,
      COHORT,
    );
    prisma.attendance_eligibility_decisions.create.mockImplementation(
      ({ data }) =>
        Promise.resolve({
          ...data,
          id: 'decision-1',
          created_at: new Date(),
          appeal_window_ends: null,
          override_expires: null,
        }),
    );
    const view = await service.record(
      actor(),
      decisionDto(projection.projectionVersion),
    );
    expect(view).toMatchObject({
      state: 'INELIGIBLE',
      version_no: 1,
      numerator: 1,
      denominator: 10,
    });
    expect(prisma.attendance_eligibility_decisions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('US-86.1 an override must link the decision it supersedes and the current base', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    approvedRule(prisma, RULES);
    const projection = await computeTertiaryProjection(
      asPrisma(prisma),
      actor(),
      LEARNER,
      COHORT,
    );
    prisma.attendance_eligibility_decisions.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce({ id: 'decision-2', version_no: 2 }); // head moved on
    await expect(
      service.record(
        actor(),
        decisionDto(projection.projectionVersion, {
          kind: 'OVERRIDE',
          state: 'OVERRIDDEN',
          base_version: 1,
          supersedes_id: 'decision-1',
          override_expires: '2099-01-01T00:00:00Z',
        }),
      ),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
  });

  it('FR-001 a zero or incomplete denominator only admits PENDING or UNDER_REVIEW', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    approvedRule(prisma, RULES);
    prisma.attendance_sessions.count.mockResolvedValue(1);
    const projection = await computeTertiaryProjection(
      asPrisma(prisma),
      actor(),
      LEARNER,
      COHORT,
    );
    await expect(
      service.record(actor(), decisionDto(projection.projectionVersion)),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.EVIDENCE.PENDING',
    });
  });

  it('FR-001 the same intent with a different request is refused', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValueOnce({
      request_digest: 'other',
    });
    await expect(
      service.record(actor(), decisionDto('pv')),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('replays a stored decision intent as the stored view', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    const dto = decisionDto('pv-1');
    const created = new Date('2026-11-02T00:00:00Z');
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValueOnce({
      id: 'decision-1',
      learner_id: LEARNER,
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: RULE,
      projection_version: 'pv-1',
      numerator: 1,
      denominator: 10,
      version_no: 1,
      state: 'INELIGIBLE',
      kind: 'DECISION',
      reason: dto.reason,
      notice_reference: null,
      appeal_window_ends: null,
      override_expires: null,
      supersedes_id: null,
      decided_by: actor().userId,
      created_at: created,
      request_digest: tertiaryRequestDigest(dto),
    });
    const view = await service.record(actor(), dto);
    expect(view).toMatchObject({
      id: 'decision-1',
      state: 'INELIGIBLE',
      created_at: created.toISOString(),
    });
    expect(
      prisma.attendance_eligibility_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('pages the decision chain for one exam rule', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.read');
    const anchor = {
      learner_id: LEARNER,
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: RULE,
    };
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(anchor);
    const created = new Date('2026-11-02T00:00:00Z');
    prisma.attendance_eligibility_decisions.findMany.mockResolvedValue([
      {
        id: 'decision-1',
        ...anchor,
        projection_version: 'pv-1',
        numerator: 1,
        denominator: 10,
        version_no: 1,
        state: 'INELIGIBLE',
        kind: 'DECISION',
        reason: 'reviewed',
        notice_reference: null,
        appeal_window_ends: null,
        override_expires: null,
        supersedes_id: null,
        decided_by: actor().userId,
        created_at: created,
      },
    ]);
    const page = await service.history(actor(), 'decision-1', { limit: 10 });
    expect(page.data).toEqual([
      expect.objectContaining({ id: 'decision-1', version_no: 1 }),
    ]);
    expect(page.meta.limit).toBe(10);
    expect(
      prisma.attendance_eligibility_decisions.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          ...anchor,
        }),
      }),
    );
  });

  it('rejects an OVERRIDE that does not record OVERRIDDEN', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    await expect(
      service.record(
        actor(),
        decisionDto('pv', { kind: 'OVERRIDE', state: 'INELIGIBLE' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('rejects a correction that does not link a prior version', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    await expect(
      service.record(
        actor(),
        decisionDto('pv', { kind: 'CORRECTION', base_version: 0 }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('rejects an override with no future expiry', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    await expect(
      service.record(
        actor(),
        decisionDto('pv', {
          kind: 'OVERRIDE',
          state: 'OVERRIDDEN',
          base_version: 1,
          supersedes_id: 'decision-1',
          override_expires: '2000-01-01T00:00:00Z',
        }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('rejects a first decision that names a superseded id', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.decide');
    await expect(
      service.record(
        actor(),
        decisionDto('pv', { supersedes_id: 'decision-1' }),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('answers 404 when the decision is outside the leaf', async () => {
    grant(prisma, 'tertiary.attendance.eligibility.read');
    await expect(service.history(actor(), 'missing', {})).rejects.toMatchObject(
      {
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      },
    );
  });
});
