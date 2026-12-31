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
import type { RoleScopedRequest } from '../auth/roles.guard';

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
  recorded_marks: 29,
  by_state: { absent: 9, present: 20 },
  states_withheld: false,
};
type Cell = { by_state: string; marks: number; learners: number };
const whole: Cell[] = [
  { by_state: 'present', marks: 20, learners: 8 },
  { by_state: 'absent', marks: 9, learners: 8 },
];

describe('SL-ENGAGE engagement indicators from recorded attendance', () => {
  let prisma: LifecycleMock;
  let service: TertiaryEngagementComputeService;
  const table = () =>
    prisma.engagement_indicators as typeof prisma.engagement_indicators & {
      deleteMany: jest.Mock;
      update: jest.Mock;
    };

  function facts(learners: number, missing = 0, cells: Cell[] = whole) {
    // Replace the facts of an earlier call: the first matching row set answers.
    const own = ['FROM public.course_offerings', 'AS by_state', 'AS learners'];
    prisma.raw = prisma.raw.filter(([f]) => !own.includes(f));
    prisma.raw.push(
      ['FROM public.course_offerings', [{ id: OFFERING }]],
      ['AS by_state', learners === 0 ? [] : cells],
      ['AS learners', [{ learners, sessions: 3, missing, recorded: learners }]],
    );
  }

  const storedIndicator = async (cells: Cell[]) => {
    facts(30, 0, cells);
    await service.compute(actor(), dto);
    const calls = table().create.mock.calls as Array<
      [{ data: { indicator: Record<string, unknown> } }]
    >;
    return calls[calls.length - 1][0].data.indicator;
  };
  const cell = (by_state: string, marks: number, learners: number): Cell => ({
    by_state,
    marks,
    learners,
  });

  it('J149 one learner in a state publishes no count and nothing to subtract from', async () => {
    const indicator = await storedIndicator([
      cell('present', 87, 30),
      cell('absent', 12, 1),
      cell('late', 9, 9),
    ]);
    // The small cell and, with it, the smallest other cell; no total at all.
    expect(indicator).toEqual({
      measured: true,
      sessions: 3,
      by_state: { present: 87 },
      states_withheld: true,
    });
  });

  it('J149 with two states, one of them small, no state count is published', async () => {
    await expect(
      storedIndicator([cell('present', 89, 30), cell('absent', 1, 1)]),
    ).resolves.toEqual({
      measured: true,
      sessions: 3,
      by_state: {},
      states_withheld: true,
    });
  });

  it('J149 small states alone are withheld together with a sizeable one', async () => {
    await expect(
      storedIndicator([
        cell('present', 80, 30),
        cell('absent', 2, 2),
        cell('excused', 1, 1),
        cell('late', 10, 9),
      ]),
    ).resolves.toMatchObject({ by_state: { present: 80 } });
  });

  it('J149 sessions recording fewer people than the floor are left out of the source', async () => {
    facts(8);
    await service.compute(actor(), dto);
    const [query] = prisma.$queryRaw.mock.calls
      .map(([q]: [{ sql: string; values: unknown[] }]) => q)
      .filter((q) => q.sql.includes('AS by_state'));
    expect(query.sql).toContain('COUNT(DISTINCT learner_id) >= ?');
    expect(query.sql).toContain('COUNT(DISTINCT learner_id)::int AS learners');
    expect(query.values).toContain(MODEL.minimum_cohort);
  });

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

  // Each statement spells the whole source chain out (the schema-dependency
  // scan reads one template at a time), so the two copies must not drift.
  it('J149 counts and totals read one identical source chain', async () => {
    facts(8);
    await service.compute(actor(), dto);
    // The chain ends where its last CTE closes; the two SELECTs differ after it.
    const end = 'q.session_id = m.session_id )';
    const chains = prisma.$queryRaw.mock.calls
      .map(([q]: [{ sql: string }]) => q.sql.replace(/\s+/g, ' ').trim())
      .filter((q: string) => q.startsWith('WITH held AS ('))
      .map((q: string) => q.slice(0, q.indexOf(end) + end.length));
    expect(chains).toHaveLength(2);
    expect(chains[0]).toContain('s.ends_at <= clock_timestamp()');
    expect(chains[0].endsWith(end)).toBe(true);
    expect(chains[1]).toBe(chains[0]);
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
    const prisma = asPrisma({});
    const service = new TertiaryEngagementComputeService(prisma);
    const compute = jest
      .spyOn(service, 'compute')
      .mockImplementation(jest.fn());
    const req: RoleScopedRequest = { user: { sub: '' } };
    await new TertiaryEngagementComputeController(prisma, service).compute(
      req,
      dto,
    );
    expect(compute).toHaveBeenCalledWith('actor', dto);
    const [first] = Reflect.getMetadata(
      GUARDS_METADATA,
      TertiaryEngagementComputeController,
    ) as unknown[];
    expect(first).toBe(TertiaryLifecycleRuntimeGuard);
  });
});
