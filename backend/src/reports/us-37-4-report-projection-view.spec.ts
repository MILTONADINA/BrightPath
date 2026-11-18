import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ReportProjectionService, type ReportCaller } from './report-projection.service';
import {
  clearReportProjectionsForTest,
  registerReportProjection,
  type ReportSourceQuery,
} from './report-projection.registry';

function prismaWithVersion(version: unknown) {
  return {
    report_projection_versions: { findFirst: jest.fn().mockResolvedValue(version) },
  } as unknown as PrismaService;
}

const caller: ReportCaller = {
  principalId: 'p-1',
  tenantId: 't',
  organizationIds: ['A'],
  capabilities: ['report.view.fee-balances'],
  resourceAuthorities: [],
};

describe('US-37.4 one authorized, bounded report projection with declared consistency', () => {
  afterEach(() => clearReportProjectionsForTest());

  it('US-37.4: an unknown or ungranted projection is 404, indistinguishable from absence', async () => {
    const service = new ReportProjectionService(prismaWithVersion({ version: '1', rule_version: 'r1' }));
    const err = await service.view(caller, 'fee-balances', {}).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    registerReportProjection({
      name: 'fee-balances',
      capability: 'report.view.fee-balances',
      requiredAuthority: 'FINANCE',
      readSource: () => Promise.resolve([]),
    });
    const denied = await service
      .view({ ...caller, capabilities: [] }, 'fee-balances', {})
      .catch((e: unknown) => e);
    expect((denied as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('US-37.4: with resource authority the caller gets a LIVE page of attributed rows, labelled LIVE + CAPPED, with no page totals', async () => {
    const seen: ReportSourceQuery[] = [];
    registerReportProjection({
      name: 'fee-balances',
      capability: 'report.view.fee-balances',
      requiredAuthority: 'FINANCE',
      readSource: (_prisma, query) => {
        seen.push(query);
        return Promise.resolve(
          Array.from({ length: query.take }, (_, i) => ({
            id: `r${i}`,
            tenant_id: 't',
            organization_id: 'A',
            currency: 'KES',
            amount: '1',
            detail: { learner: `L${i}` },
          })),
        );
      },
    });
    const service = new ReportProjectionService(prismaWithVersion({ version: '3', rule_version: 'r7' }));
    const view = await service.view({ ...caller, resourceAuthorities: ['FINANCE'] }, 'fee-balances', { limit: 2 });
    expect(seen[0]).toMatchObject({ tenantId: 't', organizationIds: ['A'], take: 3, seekId: null });
    expect(view.consistency.labels).toEqual(['CAPPED', 'LIVE']);
    expect(view.consistency.complete_exact_cohort).toBe(false);
    expect(view.version).toBe('3');
    expect(view.rule_version).toBe('r7');
    expect(view.result).toMatchObject({ shape: 'NETWORK_PAGE' });
    expect(JSON.stringify(view.result)).not.toMatch(/totals|row_count/);
    expect(view.meta).toMatchObject({ consistency: 'LIVE_KEYSET', complete_cohort: false });
  });

  it('US-37.4: without resource authority only the database aggregate is returned, filtered to current schools', async () => {
    const base = {
      name: 'fee-balances',
      capability: 'report.view.fee-balances',
      requiredAuthority: 'FINANCE' as const,
      readSource: () => Promise.reject(new Error('learner rows must not be read')),
    };
    registerReportProjection(base);
    const service = new ReportProjectionService(prismaWithVersion({ version: '1', rule_version: 'r1' }));
    const noAggregate = await service.view(caller, 'fee-balances', {}).catch((e: unknown) => e);
    expect((noAggregate as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    clearReportProjectionsForTest();
    registerReportProjection({
      ...base,
      aggregateSource: () =>
        Promise.resolve([
          { organization_id: 'A', row_count: 40 },
          { organization_id: 'B', row_count: 9 },
        ]),
    });
    const view = await service.view(caller, 'fee-balances', {});
    expect(view.result).toEqual({
      shape: 'MINIMUM_AGGREGATE',
      schools: [{ source_organization_id: 'A', row_count: 40 }],
    });
    expect(view.consistency.complete_exact_cohort).toBe(false);
  });

  it('US-37.4: a cursor minted before a school was removed is refused (scope change -> re-run)', async () => {
    registerReportProjection({
      name: 'fee-balances',
      capability: 'report.view.fee-balances',
      requiredAuthority: null,
      readSource: (_p, q) =>
        Promise.resolve(
          Array.from({ length: q.take }, (_, i) => ({
            id: `r${i}`,
            tenant_id: 't',
            organization_id: 'A',
            detail: {},
          })),
        ),
    });
    const service = new ReportProjectionService(prismaWithVersion({ version: '1', rule_version: 'r1' }));
    const first = await service.view({ ...caller, organizationIds: ['A', 'B'] }, 'fee-balances', { limit: 1 });
    const err = await service
      .view(caller, 'fee-balances', { limit: 1, cursor: first.meta.nextCursor! })
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.PAGE_CURSOR_INVALID);
  });
});
