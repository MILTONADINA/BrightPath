import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  linkFinanceContribution,
  type FinanceLinkContext,
  type FinanceLinkPorts,
} from './alumni-finance-link.helper';
import { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';

// Spec: features/feature-44-alumni-contribution-model.md (FR-005, US-44.3, BP-BLUEPRINT-0697-001).
const TENANT = 'tenant-1';
const ORG = 'org-1';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const OTHER_ALUMNUS = '66666666-6666-4666-8666-666666666666';
const VERSION = '22222222-2222-4222-8222-222222222222';
const SETTLEMENT = '77777777-7777-4777-8777-777777777777';

const ctx: FinanceLinkContext = {
  tenantId: TENANT,
  actorUserId: 'user-1',
  scope: { tenantWide: false, organizationIds: [ORG] },
};

function body(
  overrides: Partial<LinkFinanceContributionDto> = {},
): LinkFinanceContributionDto {
  return {
    alumni_id: ALUMNUS,
    relationship_version_id: VERSION,
    finance_settlement_id: SETTLEMENT,
    currency: 'KES',
    intent_id: 'link-1',
    ...overrides,
  } as LinkFinanceContributionDto;
}

// FR-006 / FR-007: a proved settlement is a well-formed ledger fact with an
// exact decimal amount and the ledger's own settlement instant.
const SETTLED_AT = new Date('2026-11-03T07:30:00.000Z');
const settled = (currency: string) => ({
  currency,
  status: 'settled' as const,
  amount: '5000.00',
  settled_at: SETTLED_AT,
});

const readyPorts: FinanceLinkPorts = {
  relationshipFacts: async () => ({ alumnus_id: ALUMNUS, status: 'current' }),
  schoolCalendar: async () => ({
    timezone: 'Africa/Nairobi',
    timezone_calendar_version: 'tz-2026a',
  }),
  financeSettlement: async () => settled('KES'),
  financeReference: async () => null,
};

function makeDeps(
  ports: FinanceLinkPorts = readyPorts,
  linked: Record<string, unknown> | null = null,
) {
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
    alumni_contribution_families: {
      // The actor's own intent is looked up first, then the settlement.
      findFirst: jest.fn(({ where }: { where: { link_intent_id?: string } }) =>
        Promise.resolve(
          (where.link_intent_id === undefined) === !linked?.ownIntent
            ? linked
            : null,
        ),
      ),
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

describe('alumni finance link (FR-005, US-44.3)', () => {
  it('FR-005 refuses a typed amount on the finance-link DTO through the whitelist', async () => {
    const dto = plainToInstance(LinkFinanceContributionDto, {
      ...body(),
      amount: 5000,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(
      errors.some(
        (e) =>
          e.property === 'amount' &&
          e.constraints?.whitelistValidation !== undefined,
      ),
    ).toBe(true);
    expect(LinkFinanceContributionDto.prototype).not.toHaveProperty('amount');
  });

  it('FR-005 an unresolved settlement is unproved: 422, nothing written, audited by code only', async () => {
    const { deps, prisma, audit } = makeDeps({
      ...readyPorts,
      financeSettlement: async () => null,
    });
    await expect(
      linkFinanceContribution(deps, ctx, body()),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    const audited = JSON.stringify(audit.logAwait.mock.calls);
    expect(audited).toContain('finance_reference_unreconciled');
    expect(audited).not.toContain(SETTLEMENT);
    expect(audited).not.toContain(ALUMNUS);
  });

  it('FR-005 a currency mismatch is refused as incompatible and creates no received money', async () => {
    const { deps, prisma } = makeDeps({
      ...readyPorts,
      financeSettlement: async () => settled('USD'),
    });
    const attempt = linkFinanceContribution(
      deps,
      ctx,
      body({ currency: 'KES' }),
    );
    await expect(attempt).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'contribution_currency_incompatible' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-005 a proved settlement creates one RECEIVED_SETTLED finance family with a receipt instant', async () => {
    const { deps, tx, audit } = makeDeps();
    const result = await linkFinanceContribution(deps, ctx, body());
    expect(result).toEqual({
      id: 'family-1',
      family: 'finance',
      state: 'RECEIVED_SETTLED',
    });
    const family = tx.alumni_contribution_families.create.mock.calls[0][0].data;
    expect(family).toMatchObject({
      family: 'finance',
      state: 'RECEIVED_SETTLED',
      finance_settlement_id: SETTLEMENT,
      leaf_organization_id: ORG,
    });
    expect(family).not.toHaveProperty('amount');
    expect(
      tx.alumni_contribution_instants.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'receipt',
      // FR-007: the receipt instant is the ledger settlement time, not the
      // link time, with the school-local value and calendar version.
      source: 'finance_settlement',
      instant_utc: SETTLED_AT,
      local_value: '2026-11-03T10:30:00',
      timezone_calendar_version: 'tz-2026a',
    });
    expect(audit.logAwait.mock.calls[0][1]).toHaveProperty('tx');
  });

  it('FR-005 a settlement already linked to another alumnus is refused with a conflict', async () => {
    const { deps, prisma } = makeDeps(readyPorts, {
      id: 'family-0',
      alumni_id: OTHER_ALUMNUS,
      state: 'RECEIVED_SETTLED',
    });
    await expect(
      linkFinanceContribution(deps, ctx, body()),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      linkFinanceContribution(deps, ctx, body()),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_already_linked' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-005 the same intent with the same content returns the existing record without a second write', async () => {
    const sent = body() as unknown as Record<string, unknown>;
    const { deps, prisma } = makeDeps(readyPorts, {
      ownIntent: true,
      id: 'family-0',
      leaf_organization_id: ORG,
      alumni_id: sent.alumni_id,
      relationship_version_id: sent.relationship_version_id,
      finance_settlement_id: sent.finance_settlement_id,
      restricted_allocation_id: sent.restricted_allocation_id ?? null,
      mandate_id: null,
      correction_id: null,
      state: 'ALLOCATED',
    });
    await expect(linkFinanceContribution(deps, ctx, body())).resolves.toEqual({
      id: 'family-0',
      family: 'finance',
      state: 'ALLOCATED',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
