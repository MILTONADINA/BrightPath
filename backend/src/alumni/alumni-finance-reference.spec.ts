import { UnprocessableEntityException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  linkFinanceContribution,
  type FinanceLinkContext,
  type FinanceLinkPorts,
} from './alumni-finance-link.helper';
import type { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';

// Spec: features/feature-44-alumni-contribution-model.md (FR-006, US-44.3, BP-BLUEPRINT-0697-001).
const TENANT = 'tenant-1';
const ORG = 'org-1';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const VERSION = '22222222-2222-4222-8222-222222222222';
const SETTLEMENT = '77777777-7777-4777-8777-777777777777';
const ALLOCATION = '88888888-8888-4888-8888-888888888888';
const MANDATE = '99999999-9999-4999-8999-999999999999';
const CORRECTION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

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
    intent_id: 'link-ref-1',
    ...overrides,
  } as LinkFinanceContributionDto;
}

function ports(
  references: Record<
    string,
    { currency: string; allocated_at?: Date | null } | null
  >,
): FinanceLinkPorts {
  return {
    relationshipFacts: async () => ({ alumnus_id: ALUMNUS, status: 'current' }),
    schoolCalendar: async () => ({
      timezone: 'Africa/Nairobi',
      timezone_calendar_version: 'tz-2026a',
    }),
    // FR-006: a proved settlement is a well-formed ledger fact.
    financeSettlement: async () => ({
      currency: 'KES',
      status: 'settled',
      amount: '5000.00',
      settled_at: new Date('2026-11-03T07:30:00.000Z'),
    }),
    financeReference: async (_tenant, id) => references[id] ?? null,
  };
}

function makeDeps(finance: FinanceLinkPorts) {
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
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports: finance,
    },
    tx,
    audit,
  };
}

describe('graph-alumni-contribution-model finance references FR-006', () => {
  it('FR-006 creates the claim when the allocation, mandate and correction all resolve in the same currency', async () => {
    const { deps, tx } = makeDeps(
      ports({
        // FR-007: an allocation carries the ledger's own allocation instant.
        [ALLOCATION]: {
          currency: 'KES',
          allocated_at: new Date('2026-11-04T09:00:00.000Z'),
        },
        [MANDATE]: { currency: 'KES' },
        [CORRECTION]: { currency: 'KES' },
      }),
    );

    await linkFinanceContribution(
      deps,
      ctx,
      body({
        restricted_allocation_id: ALLOCATION,
        mandate_id: MANDATE,
        correction_id: CORRECTION,
      }),
    );

    expect(tx.alumni_contribution_families.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          restricted_allocation_id: ALLOCATION,
          mandate_id: MANDATE,
          correction_id: CORRECTION,
        }),
      }),
    );
  });

  it('FR-006 refuses an allocation in another currency with contribution_currency_incompatible and writes nothing', async () => {
    const { deps, tx, audit } = makeDeps(
      ports({ [ALLOCATION]: { currency: 'UGX' } }),
    );

    const attempt = linkFinanceContribution(
      deps,
      ctx,
      body({ restricted_allocation_id: ALLOCATION }),
    );

    await expect(attempt).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'contribution_currency_incompatible' },
    });
    expect(tx.alumni_contribution_families.create).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: expect.stringContaining(
          'contribution_currency_incompatible',
        ),
      }),
      expect.anything(),
    );
  });

  it('FR-006 leaves the claim unproved when a mandate does not resolve in the ledger', async () => {
    const { deps, tx, audit } = makeDeps(ports({}));

    const attempt = linkFinanceContribution(
      deps,
      ctx,
      body({ mandate_id: MANDATE }),
    );

    await expect(attempt).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });
    expect(tx.alumni_contribution_families.create).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-006 leaves the claim unproved when a correction reference does not resolve, even with a valid settlement', async () => {
    const { deps, tx } = makeDeps(ports({ [ALLOCATION]: { currency: 'KES' } }));

    await expect(
      linkFinanceContribution(
        deps,
        ctx,
        body({
          restricted_allocation_id: ALLOCATION,
          correction_id: CORRECTION,
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });
    expect(tx.alumni_contribution_families.create).not.toHaveBeenCalled();
  });

  it('US-44.3 an unresolved finance reference emits finance_reference_unreconciled once and creates no received money', async () => {
    const { deps, tx, audit } = makeDeps(ports({}));

    await expect(
      linkFinanceContribution(deps, ctx, body({ mandate_id: MANDATE })),
    ).rejects.toMatchObject({
      response: { code: 'finance_reference_unreconciled' },
    });

    expect(tx.alumni_contribution_families.create).not.toHaveBeenCalled();
    expect(tx.alumni_contribution_instants.create).not.toHaveBeenCalled();
    const signals = audit.logAwait.mock.calls.filter(([fact]) =>
      JSON.stringify(fact).includes('finance_reference_unreconciled'),
    );
    expect(signals).toHaveLength(1);
    expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain(MANDATE);
  });
});
