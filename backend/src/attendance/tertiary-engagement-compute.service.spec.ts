import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  actor,
  approvedRule,
  asPrisma,
  grant,
  INTENT,
  RULE,
  SCHOOL,
  TENANT,
} from './tertiary-attendance-fixture.spec-helper';
import {
  lifecycleMock,
  type LifecycleMock,
} from './tertiary-lifecycle-fake.spec-helper';
import { TertiaryEngagementComputeController } from './tertiary-engagement-compute.controller';
import { TertiaryEngagementComputeService } from './tertiary-engagement-compute.service';
import { TertiaryEngagementService } from './tertiary-engagement.service';
import { TertiaryLifecycleRuntimeGuard } from './tertiary-lifecycle-runtime.guard';

jest.mock('./tertiary-attendance-decisions.helper', () => ({
  ...jest.requireActual('./tertiary-attendance-decisions.helper'),
  resolveTertiaryActor: jest.fn().mockResolvedValue('actor'),
}));

const OFFERING = '44444444-4444-4444-8444-444444444444';
const MODEL = {
  purpose: 'learner-support',
  minimum_cohort: 8,
  purpose_withdrawn: false,
  bias_evidence_valid: true,
  interpretation: 'Recorded attendance; prompts a conversation.',
};
const dto = {
  intent_id: INTENT,
  model_rule_id: RULE,
  offering_id: OFFERING,
};
const measured = {
  measured: true,
  sessions: 3,
  recorded_marks: 24,
  by_state: { absent: 4, present: 20 },
};

describe('SL-ENGAGE engagement indicators from recorded attendance', () => {
  let prisma: LifecycleMock;
  let service: TertiaryEngagementComputeService;
  const table = () =>
    prisma.engagement_indicators as typeof prisma.engagement_indicators & {
      deleteMany: jest.Mock;
      update: jest.Mock;
    };

  function facts(learners: number, missing = 0) {
    // Replace the facts of an earlier call: the first matching row set answers.
    const own = ['FROM public.course_offerings', 'AS by_state', 'AS learners'];
    prisma.raw = prisma.raw.filter(([f]) => !own.includes(f));
    prisma.raw.push(
      ['FROM public.course_offerings', [{ id: OFFERING }]],
      [
        'AS by_state',
        learners === 0
          ? []
          : [
              { by_state: 'present', marks: 20 },
              { by_state: 'absent', marks: 4 },
            ],
      ],
      ['AS learners', [{ learners, sessions: 3, missing }]],
    );
  }

  beforeEach(() => {
    prisma = lifecycleMock();
    Object.assign(prisma.engagement_indicators, {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      update: jest.fn().mockResolvedValue({ id: 'ind' }),
    });
    table().create.mockResolvedValue({ id: 'ind' });
    service = new TertiaryEngagementComputeService(asPrisma(prisma));
    grant(prisma, 'tertiary.analytics.engagement.read');
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
  });

  it('J149 stores counts of recorded states with the model interpretation', async () => {
    facts(8);
    await expect(service.compute(actor(), dto)).resolves.toEqual({
      availability: 'AVAILABLE',
      indicator_id: 'ind',
      reason: null,
    });
    expect(table().create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          model_rule_id: RULE,
          cohort_key: OFFERING,
          cohort_size: 8,
          source_complete: true,
          indicator: measured,
          interpretation: MODEL.interpretation,
          contestation_state: 'NONE',
          intent_id: INTENT,
        }),
      }),
    );
    const sql = prisma.$queryRaw.mock.calls
      .map(([q]: [{ sql: string }]) => q.sql)
      .filter((q: string) => q.includes('course_attendance'));
    expect(sql).toHaveLength(2);
    for (const statement of sql) {
      expect(statement).not.toContain('attendance_capture_signals');
      expect(statement).toContain("<> 'unmarked'");
      expect(statement).toContain('course_attendance_corrections');
    }
  });

  it('J149 an unrecorded rostered learner marks the source incomplete', async () => {
    facts(8, 1);
    await service.compute(actor(), dto);
    expect(table().create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ source_complete: false }),
      }),
    );
  });

  it.each([
    ['nothing recorded', 0, MODEL, 'NOT_RECORDED'],
    ['below the model minimum', 7, MODEL, 'GROUP_TOO_SMALL'],
    [
      'below the floor of five',
      4,
      { ...MODEL, minimum_cohort: 1 },
      'GROUP_TOO_SMALL',
    ],
    [
      'a withdrawn purpose',
      30,
      { ...MODEL, purpose_withdrawn: true },
      'MODEL_SUPPRESSED',
    ],
    [
      'invalid bias evidence',
      30,
      { ...MODEL, bias_evidence_valid: false },
      'MODEL_SUPPRESSED',
    ],
  ])(
    'J149 %s is not available: no figure is stored',
    async (_name, learners, model, reason) => {
      approvedRule(prisma, { ENGAGEMENT_MODEL: model });
      facts(learners);
      await expect(service.compute(actor(), dto)).resolves.toEqual({
        availability: 'NOT_AVAILABLE',
        indicator_id: null,
        reason,
      });
      expect(table().create).not.toHaveBeenCalled();
      expect(table().update).not.toHaveBeenCalled();
      expect(table().deleteMany).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          model_rule_id: RULE,
          cohort_key: OFFERING,
        },
      });
    },
  );

  it('J149 unchanged facts write nothing; changed facts update the one row', async () => {
    facts(8);
    table().findFirst.mockResolvedValue({
      id: 'ind',
      cohort_size: 8,
      source_complete: true,
      indicator: measured,
      interpretation: MODEL.interpretation,
    });
    await service.compute(actor(), dto);
    expect(table().update).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    facts(9);
    await service.compute(actor(), dto);
    expect(table().update).toHaveBeenCalledTimes(1);
    expect(table().create).not.toHaveBeenCalled();
  });

  it('J149 needs a model in force, the capability and a course of this school', async () => {
    facts(8);
    approvedRule(prisma, {});
    await expect(service.compute(actor(), dto)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
    });
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
    prisma.raw = prisma.raw.filter(
      ([f]) => f !== 'FROM public.course_offerings',
    );
    await expect(service.compute(actor(), dto)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    grant(prisma);
    await expect(service.compute(actor(), dto)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    expect(table().create).not.toHaveBeenCalled();
  });

  it('J149 the read answers not available when no indicator is published', async () => {
    const reader = new TertiaryEngagementService(asPrisma(prisma));
    await expect(
      reader.list(actor(), { model_rule_id: RULE }),
    ).resolves.toMatchObject({ availability: 'NOT_AVAILABLE', data: [] });
    table().findMany.mockResolvedValue([
      {
        id: 'ind',
        cohort_key: OFFERING,
        cohort_size: 8,
        source_complete: true,
        indicator: measured,
        interpretation: MODEL.interpretation,
        contestation_state: 'NONE',
      },
    ]);
    await expect(
      reader.list(actor(), { model_rule_id: RULE }),
    ).resolves.toMatchObject({ availability: 'AVAILABLE' });
    approvedRule(prisma, {});
    await expect(
      reader.list(actor(), { model_rule_id: RULE }),
    ).resolves.toMatchObject({ availability: 'NOT_AVAILABLE', model: null });
  });

  it('J149 the route delegates with the server actor behind the release refusal', async () => {
    const compute = jest.fn();
    await new TertiaryEngagementComputeController(
      {} as never,
      { compute } as never,
    ).compute({} as never, dto);
    expect(compute).toHaveBeenCalledWith('actor', dto);
    const [first] = Reflect.getMetadata(
      GUARDS_METADATA,
      TertiaryEngagementComputeController,
    ) as unknown[];
    expect(first).toBe(TertiaryLifecycleRuntimeGuard);
  });
});
