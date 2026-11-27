import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  listContributionFamilies,
  type ContributionIndexContext,
} from './alumni-contribution-projection.helper';

// Spec: features/feature-44-alumni-contribution-model.md (US-44.1, FR-007).
const TENANT = 'tenant-1';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const ORG = 'org-1';
const FAMILY_A = '44444444-4444-4444-8444-444444444441';
const FAMILY_B = '44444444-4444-4444-8444-444444444442';

const ctx: ContributionIndexContext = {
  tenantId: TENANT,
  scope: {
    tenantWide: false,
    organizationIds: [ORG],
  } as ContributionIndexContext['scope'],
};

const query = { limit: 25 };

function instant(kind: string, local: string) {
  return {
    kind,
    local_value: local,
    timezone_calendar_version: 'tz-2026a',
    source: `${kind}_operation`,
  };
}

function makeDeps(
  families: Array<Record<string, unknown>>,
  alumniFound = true,
) {
  const prisma = {
    alumni: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          alumniFound
            ? { id: ALUMNUS, students: { organization_id: ORG } }
            : null,
        ),
    },
    alumni_contribution_families: {
      findMany: jest.fn().mockResolvedValue(families),
    },
  };
  return { deps: { prisma: prisma as unknown as PrismaService }, prisma };
}

describe('graph-alumni-contribution-model contribution index projection', () => {
  it('FR-007 returns offer, receipt, acceptance and allocation instants as separate fields and never uses the offer instant as accepted time', async () => {
    const { deps } = makeDeps([
      {
        id: FAMILY_A,
        family: 'in_kind',
        state: 'ACCEPTED',
        relationship_version_id: null,
        finance_settlement_id: null,
        alumni_contribution_instants: [
          instant('offer', '2026-03-01T09:00:00'),
          instant('acceptance', '2026-04-10T09:00:00'),
          instant('allocation', '2026-04-12T09:00:00'),
        ],
      },
    ]);

    const page = await listContributionFamilies(deps, ctx, ALUMNUS, query);
    const [item] = page.items;

    expect(item.instants.offer_at).toEqual({
      local: '2026-03-01T09:00:00',
      timezone_calendar_version: 'tz-2026a',
      source: 'offer_operation',
    });
    expect(item.instants.acceptance_at?.local).toBe('2026-04-10T09:00:00');
    expect(item.instants.allocation_at?.local).toBe('2026-04-12T09:00:00');
    // Offer time is never the accepted or completed time.
    expect(item.instants.acceptance_at?.local).not.toBe(
      item.instants.offer_at?.local,
    );
    expect(item.instants.service_completed_at).toBeNull();
    expect(item.instants.receipt_at).toBeNull();
  });

  it('FR-007 keeps a missing instant null and does not fill it from another kind', async () => {
    const { deps } = makeDeps([
      {
        id: FAMILY_A,
        family: 'engagement',
        state: 'OFFERED',
        relationship_version_id: null,
        finance_settlement_id: null,
        alumni_contribution_instants: [instant('offer', '2026-03-01T09:00:00')],
      },
    ]);

    const [item] = (await listContributionFamilies(deps, ctx, ALUMNUS, query))
      .items;

    expect(item.instants.acceptance_at).toBeNull();
    expect(item.instants.service_completed_at).toBeNull();
  });

  it('US-44.1 shows an OFFERED service offer with no completion, no monetary field and no custody', async () => {
    const { deps } = makeDeps([
      {
        id: FAMILY_B,
        family: 'engagement',
        state: 'OFFERED',
        relationship_version_id: null,
        finance_settlement_id: null,
        alumni_contribution_instants: [instant('offer', '2026-03-01T09:00:00')],
      },
    ]);

    const [item] = (await listContributionFamilies(deps, ctx, ALUMNUS, query))
      .items;

    expect(item.state).toBe('OFFERED');
    expect(item.instants.service_completed_at).toBeNull();
    expect(item.instants.acceptance_at).toBeNull();
    const keys = Object.keys(item);
    expect(keys).not.toEqual(
      expect.arrayContaining(['amount', 'currency', 'monetary_amount']),
    );
    expect(keys).not.toEqual(
      expect.arrayContaining(['tax_deductible', 'tax_receipt_issued']),
    );
  });

  it('US-44.1 scopes the family read to the caller leaf schools and the tenant', async () => {
    const { deps, prisma } = makeDeps([]);

    await listContributionFamilies(deps, ctx, ALUMNUS, query);

    expect(prisma.alumni_contribution_families.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          alumni_id: ALUMNUS,
          leaf_organization_id: { in: [ORG] },
        }),
        take: 26,
      }),
    );
  });

  it('US-44.1 answers 404 for an alumnus outside the tenant or scope without reading families', async () => {
    const { deps, prisma } = makeDeps([], false);

    await expect(
      listContributionFamilies(deps, ctx, ALUMNUS, query),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.alumni_contribution_families.findMany).not.toHaveBeenCalled();
  });

  it('US-44.1 pages at most the requested limit and returns a cursor when more rows exist', async () => {
    const rows = [FAMILY_A, FAMILY_B].map((id) => ({
      id,
      family: 'in_kind',
      state: 'OFFERED',
      relationship_version_id: null,
      finance_settlement_id: null,
      alumni_contribution_instants: [],
    }));
    const { deps } = makeDeps(rows);

    const page = await listContributionFamilies(deps, ctx, ALUMNUS, {
      limit: 1,
    });

    expect(page.items).toHaveLength(1);
    expect(page.next_cursor).toBe(FAMILY_A);
  });
});
