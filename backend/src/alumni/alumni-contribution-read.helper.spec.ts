import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  getContribution,
  listContributions,
} from './alumni-contribution-read.helper';

const VALIDATION = ErrorCode.VALIDATION_FIELD_INVALID;
const leaf = { tenantWide: false, organizationIds: ['o1'] };
const ctx = { tenantId: 't1', scope: leaf } as never;
const instants = [
  {
    kind: 'OFFER',
    local_value: '2026-01-02',
    timezone_calendar_version: 'v',
    source: 's',
  },
];
const fam = (id: string, family = 'engagement') => ({
  id,
  family,
  state: 'OFFERED',
  alumni_id: 'a1',
  leaf_organization_id: 'o1',
  relationship_version_id: null,
  finance_settlement_id: null,
  restricted_allocation_id: null,
  alumni_contribution_instants: instants,
});

function deps(rows: unknown[] = [], one: unknown = null) {
  return {
    prisma: {
      alumni_contribution_families: {
        findMany: jest.fn().mockResolvedValue(rows),
        findFirst: jest.fn().mockResolvedValue(one),
      },
      in_kind_acceptance_versions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      in_kind_custody_completions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    },
    ports: {
      approvedValuationPolicy: jest.fn().mockResolvedValue({ id: 'pol-1' }),
    },
  };
}

describe('listContributions', () => {
  it('predicates tenant and leaf schools and applies every filter and the period window', async () => {
    const d = deps([fam('a'), fam('b')]);
    const page = await listContributions(d as never, ctx, {
      limit: 1,
      family: 'engagement',
      state: 'OFFERED',
      alumni_id: 'a1',
      after: 'z',
      from: '2026-01-01',
      to: '2026-01-31',
    } as never);
    expect(page.next_cursor).toBe('a');
    expect(page.items).toHaveLength(1);
    const where =
      d.prisma.alumni_contribution_families.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't1',
      leaf_organization_id: { in: ['o1'] },
      family: 'engagement',
      state: 'OFFERED',
      alumni_id: 'a1',
      id: { gt: 'z' },
    });
    expect(where.alumni_contribution_instants.some.local_value).toEqual({
      gte: '2026-01-01',
      lt: '2026-02-01',
    });
  });

  it('allows an open-ended window and a tenant-wide scope', async () => {
    const d = deps([fam('a')]);
    const page = await listContributions(
      d as never,
      {
        tenantId: 't1',
        scope: { tenantWide: true, organizationIds: [] },
      } as never,
      { limit: 5, to: '2026-12-31' } as never,
    );
    expect(page.next_cursor).toBeNull();
    const where =
      d.prisma.alumni_contribution_families.findMany.mock.calls[0][0].where;
    expect(where.leaf_organization_id).toBeUndefined();
    expect(where.alumni_contribution_instants.some.local_value).toEqual({
      lt: '2027-01-01',
    });
    await listContributions(d as never, ctx, {
      limit: 5,
      from: '2026-03-01',
    } as never);
    expect(
      d.prisma.alumni_contribution_families.findMany.mock.calls[1][0].where
        .alumni_contribution_instants.some.local_value,
    ).toEqual({ gte: '2026-03-01' });
  });

  it('refuses an inverted window and a missing scope without reading', async () => {
    const d = deps();
    await expect(
      listContributions(d as never, ctx, {
        limit: 5,
        from: '2026-02-01',
        to: '2026-01-01',
      } as never),
    ).rejects.toMatchObject({ code: VALIDATION });
    await expect(
      listContributions(
        d as never,
        { tenantId: 't1', scope: undefined } as never,
        { limit: 5 } as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      d.prisma.alumni_contribution_families.findMany,
    ).not.toHaveBeenCalled();
  });
});

describe('getContribution', () => {
  it('404s a record outside the caller tenant and schools', async () => {
    const d = deps();
    await expect(getContribution(d as never, ctx, 'c1')).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    expect(
      d.prisma.alumni_contribution_families.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      leaf_organization_id: { in: ['o1'] },
      id: 'c1',
    });
  });

  it('returns a non in-kind record with empty custody fields and no in-kind reads', async () => {
    const d = deps([], fam('c1'));
    const r = await getContribution(d as never, ctx, 'c1');
    expect(r).toMatchObject({
      id: 'c1',
      acceptance_versions: [],
      custody_completion: null,
      approved_valuation_policy_version_id: null,
    });
    expect(
      d.prisma.in_kind_acceptance_versions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('returns in-kind acceptance versions (truncated at 100), completion and the approved policy', async () => {
    const d = deps([], fam('c1', 'in_kind'));
    const at = new Date('2026-01-01T00:00:00Z');
    d.prisma.in_kind_acceptance_versions.findMany.mockResolvedValue(
      Array.from({ length: 101 }, (_, i) => ({
        version_no: 101 - i,
        valuation_policy_version_id: 'p',
        custody_outcome: 'HELD',
        accepted_at: at,
        corrects_version_no: null,
      })),
    );
    d.prisma.in_kind_custody_completions.findFirst.mockResolvedValue({
      acceptance_version_no: 3,
      evidence_reference: 'e',
      custody_outcome: 'HELD',
      completed_at: at,
    });
    const r = await getContribution(d as never, ctx, 'c1');
    expect(r.acceptance_versions).toHaveLength(100);
    expect(r.acceptance_versions_truncated).toBe(true);
    expect(r.custody_completion).toEqual({
      acceptance_version_no: 3,
      evidence_reference: 'e',
      custody_outcome: 'HELD',
      completed_at: at.toISOString(),
    });
    expect(r.approved_valuation_policy_version_id).toBe('pol-1');
    expect(d.ports.approvedValuationPolicy).toHaveBeenCalledWith('t1', 'o1');
    expect(
      d.prisma.in_kind_acceptance_versions.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', contribution_family_id: 'c1' });
  });

  it('asks no policy without a leaf school and reports no completion', async () => {
    const d = deps([], { ...fam('c1', 'in_kind'), leaf_organization_id: null });
    d.ports.approvedValuationPolicy.mockClear();
    const r = await getContribution(d as never, ctx, 'c1');
    expect(d.ports.approvedValuationPolicy).not.toHaveBeenCalled();
    expect(r).toMatchObject({
      acceptance_versions_truncated: false,
      custody_completion: null,
      approved_valuation_policy_version_id: null,
    });
  });
});
