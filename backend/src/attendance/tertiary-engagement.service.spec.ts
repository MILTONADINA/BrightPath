import { TertiaryEngagementService } from './tertiary-engagement.service';
import {
  actor,
  approvedRule,
  asPrisma,
  grant,
  prismaMock,
  RULE,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const MODEL = {
  purpose: 'learner-support',
  minimum_cohort: 10,
  purpose_withdrawn: false,
  bias_evidence_valid: true,
};
const row = (id: string, cohortSize: number, sourceComplete = true) => ({
  id,
  cohort_key: `cohort-${id}`,
  cohort_size: cohortSize,
  source_complete: sourceComplete,
  indicator: { band: 'review' },
  interpretation: 'prompts a conversation',
  contestation_state: 'NONE',
});

describe('FR-006 / US-86.5 engagement inference is separate, approved and contestable', () => {
  let prisma: PrismaMock;
  let service: TertiaryEngagementService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryEngagementService(asPrisma(prisma));
    grant(prisma, 'tertiary.analytics.engagement.read');
  });

  it('FR-006 without an approved model nothing is published or even read', async () => {
    const page = await service.list(actor(), { model_rule_id: RULE });
    expect(page).toMatchObject({
      model: null,
      data: [],
      decides_academic_consequence: false,
    });
    expect(prisma.engagement_indicators.findMany).not.toHaveBeenCalled();
  });

  it('US-86.5 below the model minimum cohort the output is suppressed and routed to review', async () => {
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
    prisma.engagement_indicators.findMany.mockResolvedValue([
      row('a', 9),
      row('b', 10),
      row('c', 40, false),
    ]);
    const page = await service.list(actor(), { model_rule_id: RULE });
    expect(
      page.data.map((d) => [d.published, d.suppression, d.indicator]),
    ).toEqual([
      [false, 'below_minimum_cohort', null],
      [true, null, { band: 'review' }],
      [false, 'source_incomplete', null],
    ]);
    expect(page.data[1]).toMatchObject({
      contestation_state: 'NONE',
      interpretation: 'prompts a conversation',
    });
  });

  it('J149 returns school counts, never rankings or withheld totals, even in the wire object', async () => {
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
    const indicator = {
      measured: true,
      sessions: 0,
      recorded_marks: 15,
      states_withheld: false,
      rankings: [{ learner: 'private', rank: 1 }],
    };
    prisma.engagement_indicators.findMany.mockResolvedValue([
      { ...row('a', 20), indicator },
      { ...row('b', 20), indicator: { ...indicator, states_withheld: true } },
      { ...row('c', 20), indicator: { ...indicator, measured: false } },
    ]);
    const page = await service.list(actor(), { model_rule_id: RULE });
    expect(prisma.engagement_indicators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: actor().tenantId,
          organization_id: actor().organizationId,
          model_rule_id: RULE,
        },
      }),
    );
    expect(page.data.map((item) => item.indicator)).toEqual([
      {
        measured: true,
        sessions: 0,
        recorded_marks: 15,
        states_withheld: false,
      },
      { measured: true, sessions: 0, states_withheld: true },
      { measured: false },
    ]);
  });

  it('US-86.5 a withdrawn purpose suppresses every output', async () => {
    approvedRule(prisma, {
      ENGAGEMENT_MODEL: { ...MODEL, purpose_withdrawn: true },
    });
    prisma.engagement_indicators.findMany.mockResolvedValue([row('a', 100)]);
    const page = await service.list(actor(), { model_rule_id: RULE });
    expect(page.data[0]).toMatchObject({
      published: false,
      suppression: 'purpose_withdrawn',
      human_review: true,
    });
  });

  it('FR-006 a malformed model rule is treated as unapproved (no default cohort)', async () => {
    approvedRule(prisma, {
      ENGAGEMENT_MODEL: {
        purpose: 'x',
        purpose_withdrawn: false,
        bias_evidence_valid: true,
      },
    });
    await expect(
      service.list(actor(), { model_rule_id: RULE }),
    ).resolves.toMatchObject({ model: null, data: [] });
  });

  it('FR-006 without the read grant the indicator is not found', async () => {
    grant(prisma);
    await expect(
      service.list(actor(), { model_rule_id: RULE }),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });
});
