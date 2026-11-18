import { ConflictException } from '@nestjs/common';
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

// Spec: features/feature-44-alumni-contribution-model.md (FR-003, BP-BLUEPRINT-0696-001).
const TENANT = 'tenant-1';
const ORG = 'org-1';
const FAMILY = '33333333-3333-4333-8333-333333333333';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const OTHER_ALUMNUS = '12121212-1212-4121-8121-121212121212';
const POLICY = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const VERSION = '66666666-6666-4666-8666-666666666666';

const ctx: AcceptContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

const body = {
  intent_id: 'accept-rel-1',
  relationship_version_id: VERSION,
} as AcceptContributionDto;

function ports(
  relationship: {
    alumnus_id: string;
    status: 'current' | 'stale' | 'withdrawn';
  } | null,
): AcceptancePorts {
  return {
    approvedValuationPolicy: async () => ({ id: POLICY }),
    actorIsOfferingAlumnus: async () => false,
    schoolCalendar: async () => ({
      timezone: 'Africa/Nairobi',
      timezone_calendar_version: 'tz-2026a',
    }),
    relationshipFacts: async () => relationship,
  };
}

function makeDeps(finance: AcceptancePorts) {
  const models = {
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue({
        id: FAMILY,
        state: 'OFFERED',
        alumni_id: ALUMNUS,
        leaf_organization_id: ORG,
      }),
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
  };
  const prisma = {
    ...models,
    $transaction: jest.fn(async (cb: (t: typeof models) => unknown) =>
      cb(models),
    ),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports: finance,
    },
    prisma,
    audit,
  };
}

describe('graph-alumni-contribution-model acceptance relationship binding FR-003', () => {
  it('FR-003 accepts when the relationship version is current and belongs to the offering alumnus', async () => {
    const { deps, prisma } = makeDeps(
      ports({ alumnus_id: ALUMNUS, status: 'current' }),
    );

    await acceptInKindOffer(deps, ctx, FAMILY, body);

    expect(prisma.in_kind_acceptance_versions.create).toHaveBeenCalledTimes(1);
  });

  it('FR-003 refuses a withdrawn relationship with relationship_stale, leaves the offer OFFERED and writes nothing', async () => {
    const { deps, prisma, audit } = makeDeps(
      ports({ alumnus_id: ALUMNUS, status: 'withdrawn' }),
    );

    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expect(
      prisma.alumni_contribution_families.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.in_kind_acceptance_versions.create).not.toHaveBeenCalled();
    const audited = JSON.stringify(audit.logAwait.mock.calls);
    expect(audited).toContain('relationship_stale');
    expect(audited).not.toContain(ALUMNUS);
    expect(audited).not.toContain(FAMILY);
  });

  it('FR-003 refuses a stale version and a version that belongs to another alumnus with the same stable code', async () => {
    const stale = makeDeps(ports({ alumnus_id: ALUMNUS, status: 'stale' }));
    await expect(
      acceptInKindOffer(stale.deps, ctx, FAMILY, body),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      acceptInKindOffer(stale.deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });

    const other = makeDeps(
      ports({ alumnus_id: OTHER_ALUMNUS, status: 'current' }),
    );
    await expect(
      acceptInKindOffer(other.deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expect(
      other.prisma.in_kind_acceptance_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-003 refuses an unknown relationship version (no provider configured) before any write', async () => {
    const { deps, prisma } = makeDeps(ports(null));

    await expect(
      acceptInKindOffer(deps, ctx, FAMILY, body),
    ).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003 rejects an acceptance request without a relationship version at the DTO boundary', async () => {
    const dto = plainToInstance(AcceptContributionDto, {
      intent_id: 'accept-rel-1',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((e) => e.property === 'relationship_version_id')).toBe(
      true,
    );
  });
});
