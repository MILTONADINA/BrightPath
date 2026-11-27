import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  offerContribution,
  type ContributionModelPorts,
  type OfferContext,
} from './alumni-contribution-model.helper';
import { listContributionFamilies } from './alumni-contribution-projection.helper';
import type { CreateContributionOfferDto } from './dto/alumni-contribution-model.dto';
import type { ContributionIndexQueryDto } from './dto/alumni-contribution-index.dto';
import {
  CONTRIBUTION_FAMILIES,
  FORBIDDEN_TAX_AND_AMOUNT_KEYS,
} from '../common/graph-alumni-contribution-model-policy-helper';
import {
  canTransition,
  INSTANT_FIELDS,
  lifecycleStateFor,
  taxTreatmentFor,
} from './alumni-contribution-model-rules.helper';

// Spec: features/feature-44-alumni-contribution-model.md (FR-001, FR-007,
// FR-009, US-44.1, US-44.4). Each describe is named after its gap-row id.

const TENANT = 'tenant-1';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const ORG = 'org-1';
const VERSION = '22222222-2222-4222-8222-222222222222';
const AGGREGATE = '33333333-3333-4333-8333-333333333333';

function body(
  overrides: Record<string, unknown> = {},
): CreateContributionOfferDto {
  return {
    family: 'in_kind',
    relationship_version_id: VERSION,
    in_kind_aggregate_id: AGGREGATE,
    intent_id: 'intent-wiring-1',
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

function makeDeps() {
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
      ports: readyPorts,
    },
    prisma,
    tx,
    audit,
  };
}

describe('CONTRIBUTION_FAMILIES wired (graph-alumni-contribution-model-policy-helper:CONTRIBUTION_FAMILIES)', () => {
  it('refuses a discriminator that names a family other than the reference, before any write', async () => {
    const { deps, prisma, audit } = makeDeps();
    await expect(
      offerContribution(deps, ctx, body({ family: 'engagement' })),
    ).rejects.toMatchObject({
      response: { code: 'contribution_family_invalid' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('refuses a discriminator outside the declared families', async () => {
    const { deps, prisma } = makeDeps();
    await expect(
      offerContribution(deps, ctx, body({ family: 'finance' })),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('accepts the discriminator that matches the single in-kind reference', async () => {
    const { deps, prisma } = makeDeps();
    await offerContribution(deps, ctx, body({ family: 'in_kind' }));
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(CONTRIBUTION_FAMILIES).toEqual(['finance', 'in_kind', 'engagement']);
  });
});

describe('FORBIDDEN_TAX_AND_AMOUNT_KEYS wired (graph-alumni-contribution-model-policy-helper:FORBIDDEN_TAX_AND_AMOUNT_KEYS)', () => {
  it.each(FORBIDDEN_TAX_AND_AMOUNT_KEYS.map((key) => [key]))(
    'refuses a %s key at the offer write before any transaction',
    async (key) => {
      const { deps, prisma } = makeDeps();
      await expect(
        offerContribution(deps, ctx, body({ [key]: true })),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );
});

describe('LIFECYCLE_STATES wired (graph-alumni-contribution-model-rules-helper:LIFECYCLE_STATES)', () => {
  it('persists the offered state declared by the in-kind lifecycle', async () => {
    const { deps, tx } = makeDeps();
    await offerContribution(deps, ctx, body());
    expect(tx.alumni_contribution_families.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'OFFERED', family: 'in_kind' }),
      }),
    );
    expect(lifecycleStateFor('in_kind', 'OFFERED')).toBe('OFFERED');
  });

  it('refuses a state the family lifecycle does not declare', () => {
    expect(() => lifecycleStateFor('finance', 'ACCEPTED')).toThrow(
      'undeclared lifecycle state for finance: ACCEPTED',
    );
    expect(lifecycleStateFor('in_kind', 'ACCEPTED')).toBe('ACCEPTED');
  });
});

describe('LIFECYCLE_TRANSITIONS wired (graph-alumni-contribution-model-rules-helper:LIFECYCLE_TRANSITIONS)', () => {
  it('allows only the transitions each family declares', () => {
    expect(canTransition('in_kind', 'OFFERED', 'ACCEPTED')).toBe(true);
    expect(canTransition('finance', 'OFFERED', 'ALLOCATED')).toBe(false);
    expect(
      ['OFFERED', 'RECEIVED_SETTLED', 'ALLOCATED', 'LEGACY_UNVERIFIED'].filter(
        (to) => canTransition('finance', 'LEGACY_UNVERIFIED', to),
      ),
    ).toEqual([]);
  });
});

describe('INSTANT_FIELDS wired (graph-alumni-contribution-model-rules-helper:INSTANT_FIELDS)', () => {
  it('projects exactly the five authoritative instants, separately, through the index path', async () => {
    const instant = {
      kind: 'offer',
      local_value: '2026-11-10T09:00:00',
      timezone_calendar_version: 'tz-2026a',
      source: 'offer_operation',
    };
    const prisma = {
      alumni: {
        findFirst: jest.fn().mockResolvedValue({
          id: ALUMNUS,
          students: { organization_id: ORG },
        }),
      },
      alumni_contribution_families: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'family-1',
            family: 'in_kind',
            state: 'OFFERED',
            relationship_version_id: VERSION,
            finance_settlement_id: null,
            alumni_contribution_instants: [instant],
          },
        ]),
      },
    };
    const result = await listContributionFamilies(
      { prisma: prisma as unknown as PrismaService },
      { tenantId: TENANT, scope: ctx.scope },
      ALUMNUS,
      { limit: 10 } as ContributionIndexQueryDto,
    );
    const [item] = result.items;
    expect(Object.keys(item.instants)).toEqual([...INSTANT_FIELDS]);
    expect(item.instants.offer_at).toEqual({
      local: instant.local_value,
      timezone_calendar_version: 'tz-2026a',
      source: 'offer_operation',
    });
    expect(item.instants.receipt_at).toBeNull();
    expect(item.instants.service_completed_at).toBeNull();
  });
});

describe('taxTreatmentFor wired (graph-alumni-contribution-model-rules-helper:taxTreatmentFor)', () => {
  it('returns not_determined on the offer response and never a tax assertion', async () => {
    const { deps } = makeDeps();
    const result = await offerContribution(deps, ctx, body());
    expect(result).toMatchObject({ tax_treatment: 'not_determined' });
    expect(taxTreatmentFor({ tax_deductible: true })).toBe('not_determined');
    expect(JSON.stringify(result)).not.toContain('tax_deductible');
  });
});
