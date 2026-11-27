import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  acceptInKindOffer,
  type AcceptancePorts,
  type AcceptContext,
} from './alumni-contribution-acceptance.helper';
import { AcceptContributionDto } from './dto/alumni-contribution-model.dto';
import { taxTreatmentFor } from './alumni-contribution-model-rules.helper';

// Spec: features/feature-44-alumni-contribution-model.md (US-44.4, FR-008, FR-009).
const TENANT = 'tenant-1';
const ORG = 'org-1';
const FAMILY = '33333333-3333-4333-8333-333333333333';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const POLICY = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const VERSION = '66666666-6666-4666-8666-666666666666';

const ctx: AcceptContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

const body: AcceptContributionDto = {
  intent_id: 'accept-1',
  relationship_version_id: VERSION,
} as AcceptContributionDto;

const readyPorts: AcceptancePorts = {
  approvedValuationPolicy: async () => ({ id: POLICY }),
  actorIsOfferingAlumnus: async () => false,
  schoolCalendar: async () => ({
    timezone: 'Africa/Nairobi',
    timezone_calendar_version: 'tz-2026a',
  }),
  relationshipFacts: async () => ({ alumnus_id: ALUMNUS, status: 'current' }),
};

function makeDeps(
  ports: AcceptancePorts = readyPorts,
  family: Record<string, unknown> | null = {
    id: FAMILY,
    state: 'OFFERED',
    alumni_id: ALUMNUS,
    leaf_organization_id: ORG,
  },
) {
  const prisma = {
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue(family),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    in_kind_acceptance_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockResolvedValue({ id: 'accept-row-1', version_no: 1 }),
    },
    alumni_contribution_instants: { create: jest.fn().mockResolvedValue({}) },
    alumni_contribution_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 't-1', version_no: 1 }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(async (cb: (t: unknown) => unknown) =>
    cb(prisma),
  );
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports,
    },
    prisma,
    audit,
  };
}

describe('alumni in-kind acceptance (US-44.4, FR-008)', () => {
  it('US-44.4 refuses acceptance without an approved valuation policy and writes nothing', async () => {
    const { deps, prisma, audit } = makeDeps({
      ...readyPorts,
      approvedValuationPolicy: async () => null,
    });
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'valuation_policy_required' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.in_kind_acceptance_versions.create).not.toHaveBeenCalled();
    // The refusal is audited by code only: no family or alumnus identifier.
    const audited = JSON.stringify(audit.logAwait.mock.calls);
    expect(audited).toContain('valuation_policy_required');
    expect(audited).not.toContain(FAMILY);
    expect(audited).not.toContain(ALUMNUS);
  });

  it('US-44.4 refuses a tax_deductible key on the acceptance DTO through the whitelist', async () => {
    const dto = plainToInstance(AcceptContributionDto, {
      intent_id: 'accept-1',
      tax_deductible: true,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const refused = errors.some(
      (e) =>
        e.property === 'tax_deductible' &&
        e.constraints?.whitelistValidation !== undefined,
    );
    expect(refused).toBe(true);
  });

  it('US-44.4 an approved policy writes one versioned acceptance citing the policy and no tax treatment', async () => {
    const { deps, prisma, audit } = makeDeps();
    const result = await acceptInKindOffer(deps, ctx, FAMILY, body);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const accepted =
      prisma.in_kind_acceptance_versions.create.mock.calls[0][0].data;
    expect(accepted).toMatchObject({
      contribution_family_id: FAMILY,
      version_no: 1,
      valuation_policy_version_id: POLICY,
      custody_outcome: 'pending',
      intent_id: 'accept-1',
    });
    expect(prisma.alumni_contribution_families.updateMany).toHaveBeenCalledWith(
      {
        where: {
          id: FAMILY,
          tenant_id: TENANT,
          leaf_organization_id: ORG,
          state: 'OFFERED',
        },
        data: { state: 'ACCEPTED' },
      },
    );
    expect(
      prisma.alumni_contribution_instants.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'acceptance',
      timezone_calendar_version: 'tz-2026a',
      source: 'acceptance_operation',
    });
    expect(audit.logAwait.mock.calls[0][1]).toHaveProperty('tx');
    expect(result).toMatchObject({
      state: 'ACCEPTED',
      settled: false,
      custody: false,
    });
    expect(result).not.toHaveProperty('tax_deductible');
    expect(taxTreatmentFor({ tax_deductible: true })).toBe('not_determined');
  });

  it('US-44.4 refuses self-acceptance of the alumnus offer with acceptance_conflict_of_interest', async () => {
    const { deps, prisma } = makeDeps({
      ...readyPorts,
      actorIsOfferingAlumnus: async () => true,
    });
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'acceptance_conflict_of_interest' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('US-44.4 refuses when no conflict link can establish the acceptor (never guessed)', async () => {
    const { deps, prisma } = makeDeps({
      ...readyPorts,
      actorIsOfferingAlumnus: async () => null,
    });
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'conflict_check_unavailable' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-008 a replayed intent returns the original acceptance even though the family is already ACCEPTED', async () => {
    const { deps, prisma } = makeDeps(readyPorts, {
      id: FAMILY,
      state: 'ACCEPTED',
      alumni_id: ALUMNUS,
      leaf_organization_id: ORG,
    });
    prisma.in_kind_acceptance_versions.findFirst.mockResolvedValue({
      id: 'accept-row-1',
      version_no: 1,
      contribution_family_id: FAMILY,
      custody_outcome: 'pending',
    });
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).resolves.toMatchObject({
      id: FAMILY,
      acceptance_id: 'accept-row-1',
      acceptance_version: 1,
      state: 'ACCEPTED',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('US-44.4 answers 404 for a record outside the caller school (existence not disclosed)', async () => {
    const { deps, prisma } = makeDeps(readyPorts, null);
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toBeInstanceOf(NotFoundException);
    const where =
      prisma.alumni_contribution_families.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: FAMILY,
      tenant_id: TENANT,
      family: 'in_kind',
      leaf_organization_id: { in: [ORG] },
    });
  });
});

describe('LIFECYCLE_TRANSITIONS wired through acceptance (graph-alumni-contribution-model-rules-helper:LIFECYCLE_TRANSITIONS)', () => {
  it.each([['CUSTODY_CONFIRMED'], ['CORRECTED'], ['ACCEPTED']])(
    'refuses acceptance of a family in %s, which the in-kind lifecycle does not allow from, and writes nothing',
    async (state) => {
      const { deps, prisma, audit } = makeDeps(readyPorts, {
        id: FAMILY,
        state,
        alumni_id: ALUMNUS,
        leaf_organization_id: ORG,
      });
      await expect(
        acceptInKindOffer(deps, ctx, FAMILY, body),
      ).rejects.toMatchObject({
        response: { code: 'contribution_state_conflict' },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.in_kind_acceptance_versions.create).not.toHaveBeenCalled();
      expect(
        prisma.alumni_contribution_families.updateMany,
      ).not.toHaveBeenCalled();
      expect(JSON.stringify(audit.logAwait.mock.calls)).toContain(
        'contribution_state_conflict',
      );
    },
  );

  it('allows acceptance of an OFFERED in-kind family through the same transition table', async () => {
    const { deps, prisma } = makeDeps();
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).resolves.toBeDefined();
    expect(prisma.alumni_contribution_families.updateMany).toHaveBeenCalled();
  });
});

describe('UNCONFIGURED_ACCEPTANCE_PORTS', () => {
  it('has no policy, relationship, calendar or conflict answer', async () => {
    const { UNCONFIGURED_ACCEPTANCE_PORTS } =
      await import('./alumni-contribution-acceptance.helper');
    await expect(
      UNCONFIGURED_ACCEPTANCE_PORTS.approvedValuationPolicy('t', 'o'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ACCEPTANCE_PORTS.actorIsOfferingAlumnus('t', 'a', 'u'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ACCEPTANCE_PORTS.schoolCalendar('t', 'o'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ACCEPTANCE_PORTS.relationshipFacts('t', 'r'),
    ).resolves.toBeNull();
  });
});

describe('in-kind acceptance replay, actor and calendar guards', () => {
  it('rejects an intent already used for a different contribution family', async () => {
    const { deps, prisma } = makeDeps();
    prisma.in_kind_acceptance_versions.findFirst.mockResolvedValue({
      id: 'accept-row-9',
      version_no: 1,
      contribution_family_id: 'other-family',
      custody_outcome: 'pending',
    });
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'intent_replay_mismatch' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses without an authenticated acceptor before the conflict-of-interest check', async () => {
    const actorIsOfferingAlumnus = jest.fn().mockResolvedValue(false);
    const { deps, prisma } = makeDeps({
      ...readyPorts,
      actorIsOfferingAlumnus,
    });
    await expect(
      acceptInKindOffer(deps, { ...ctx, actorUserId: null }, FAMILY, body),
    ).rejects.toThrow('An authenticated acceptor is required');
    expect(actorIsOfferingAlumnus).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses when the school calendar is not configured and audits only the code', async () => {
    const { deps, prisma, audit } = makeDeps({
      ...readyPorts,
      schoolCalendar: async () => null,
    });
    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'school_calendar_unconfigured' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(JSON.stringify(audit.logAwait.mock.calls)).toContain(
      'school_calendar_unconfigured',
    );
  });
});
