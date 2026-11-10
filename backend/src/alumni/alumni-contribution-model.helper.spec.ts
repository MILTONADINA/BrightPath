import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  offerContribution,
  type ContributionModelPorts,
  type OfferContext,
} from './alumni-contribution-model.helper';
import type { CreateContributionOfferDto } from './dto/alumni-contribution-model.dto';

// Spec: features/feature-44-alumni-contribution-model.md (US-44.1, US-44.2, FR-004).
const TENANT = 'tenant-1';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const ORG = 'org-1';
const VERSION = '22222222-2222-4222-8222-222222222222';
const AGGREGATE = '33333333-3333-4333-8333-333333333333';

function body(
  overrides: Partial<CreateContributionOfferDto> = {},
): CreateContributionOfferDto {
  return {
    family: 'in_kind',
    relationship_version_id: VERSION,
    in_kind_aggregate_id: AGGREGATE,
    intent_id: 'intent-1',
    description: 'Ten laptops',
    ...overrides,
  } as CreateContributionOfferDto;
}

const ctx: OfferContext = {
  tenantId: TENANT,
  alumniId: ALUMNUS,
  actorUserId: 'user-1',
  scope: { tenantWide: false, organizationIds: [ORG] } as OfferContext['scope'],
};

const readyPorts: ContributionModelPorts = {
  relationshipFacts: async () => ({ alumnus_id: ALUMNUS, status: 'current' }),
  schoolCalendar: async () => ({
    timezone: 'Africa/Nairobi',
    timezone_calendar_version: 'tz-2026a',
  }),
};

function makeDeps(ports: ContributionModelPorts = readyPorts) {
  const tx = {
    alumni_contribution_families: {
      create: jest.fn().mockResolvedValue({ id: 'family-1' }),
    },
    alumni_contribution_instants: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    alumni: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: ALUMNUS, students: { organization_id: ORG } }),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports,
    },
    prisma,
    tx,
    audit,
  };
}

describe('alumni contribution offer helper (FR-004, US-44.1)', () => {
  it('FR-004 refuses two family references before any write and audits by code only', async () => {
    const { deps, prisma, audit } = makeDeps();
    await expect(
      offerContribution(
        deps,
        ctx,
        body({ engagement_aggregate_id: AGGREGATE }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    const audited = JSON.stringify(audit.logAwait.mock.calls[0][0]);
    expect(audited).toContain('contribution_family_invalid');
    expect(audited).not.toContain(ALUMNUS);
    expect(audited).not.toContain(AGGREGATE);
  });

  it('FR-004 refuses zero family references with contribution_family_invalid', async () => {
    const { deps, prisma } = makeDeps();
    await expect(
      offerContribution(deps, ctx, body({ in_kind_aggregate_id: undefined })),
    ).rejects.toMatchObject({
      response: { code: 'contribution_family_invalid' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-004 refuses zero family references before any write and audits the refusal by code only', async () => {
    const { deps, prisma, audit } = makeDeps();
    await expect(
      offerContribution(deps, ctx, body({ in_kind_aggregate_id: undefined })),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    const audited = JSON.stringify(audit.logAwait.mock.calls[0][0]);
    expect(audited).toContain(
      'alumni_contribution_refusal:contribution_family_invalid',
    );
    expect(audited).not.toContain(ALUMNUS);
  });

  it('FR-004 refuses a relationship version that belongs to another alumnus as relationship_stale, audited by code only', async () => {
    const OTHER_ALUMNUS = '44444444-4444-4444-8444-444444444444';
    const { deps, prisma, audit } = makeDeps({
      ...readyPorts,
      relationshipFacts: async () => ({
        alumnus_id: OTHER_ALUMNUS,
        status: 'current',
      }),
    });
    await expect(offerContribution(deps, ctx, body())).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    const audited = JSON.stringify(audit.logAwait.mock.calls[0][0]);
    expect(audited).toContain('alumni_contribution_refusal:relationship_stale');
    expect(audited).not.toContain(OTHER_ALUMNUS);
    expect(audited).not.toContain(ALUMNUS);
  });

  it('US-44.2 a finance settlement plus an engagement reference answers 422 and writes nothing', async () => {
    const { deps, prisma, audit } = makeDeps();
    await expect(
      offerContribution(
        deps,
        ctx,
        body({
          in_kind_aggregate_id: undefined,
          engagement_aggregate_id: AGGREGATE,
          finance_settlement_id: AGGREGATE,
          family: 'engagement',
        }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-004 refuses a finance settlement reference: money is never offered', async () => {
    const { deps, prisma } = makeDeps();
    await expect(
      offerContribution(
        deps,
        ctx,
        body({
          in_kind_aggregate_id: undefined,
          finance_settlement_id: AGGREGATE,
        }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-004 refuses a stale or withdrawn relationship with relationship_stale and writes nothing', async () => {
    const { deps, prisma, audit } = makeDeps({
      ...readyPorts,
      relationshipFacts: async () => ({
        alumnus_id: ALUMNUS,
        status: 'withdrawn',
      }),
    });
    await expect(offerContribution(deps, ctx, body())).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(JSON.stringify(audit.logAwait.mock.calls[0][0])).toContain(
      'alumni_contribution_refusal:relationship_stale',
    );
  });

  it('FR-004 refuses when no relationship version is available (no provider configured)', async () => {
    const { deps, prisma } = makeDeps({
      ...readyPorts,
      relationshipFacts: async () => null,
    });
    await expect(offerContribution(deps, ctx, body())).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('US-44.1 refuses with school_calendar_unconfigured until the school calendar is configured', async () => {
    const { deps, prisma } = makeDeps({
      ...readyPorts,
      schoolCalendar: async () => null,
    });
    await expect(offerContribution(deps, ctx, body())).rejects.toMatchObject({
      response: { code: 'school_calendar_unconfigured' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('US-44.1 a valid offer writes one OFFERED family, one offer instant and an audit in the transaction', async () => {
    const { deps, tx, audit } = makeDeps();
    const result = await offerContribution(deps, ctx, body());
    expect(result).toMatchObject({
      id: 'family-1',
      settled: false,
      custody: false,
      completed: false,
      monetary_amount: null,
    });
    const familyData =
      tx.alumni_contribution_families.create.mock.calls[0][0].data;
    expect(familyData).toMatchObject({
      family: 'in_kind',
      state: 'OFFERED',
      leaf_organization_id: ORG,
      in_kind_aggregate_id: AGGREGATE,
      engagement_aggregate_id: null,
    });
    const instant =
      tx.alumni_contribution_instants.create.mock.calls[0][0].data;
    expect(instant).toMatchObject({
      kind: 'offer',
      timezone_calendar_version: 'tz-2026a',
      source: 'offer_operation',
    });
    expect(audit.logAwait.mock.calls[0][1]).toHaveProperty('tx');
  });
});
