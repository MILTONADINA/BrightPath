import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CohortExportService } from './cohort-export.service';
import {
  buildCohortTotalsEnvelope,
  clampPageSize,
  cohortScopeDigest,
} from './cohort-totals.helper';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';
import { SearchService } from '../search/search.service';
import type { CohortExportActor } from './cohort-export-ports';

const T = '11111111-1111-4111-8111-111111111111';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const actor: CohortExportActor = {
  tenantId: T,
  actorId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: [A] },
};
const grants = {
  [cohortExportCapability('ADMINISTRATIVE_REPORT', 'READ')]: ['admin'],
};

function listService(rows: unknown[]) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const count = jest.fn();
  const svc = new CohortExportService(
    { export_jobs: { findMany, count } } as never,
    { forPurpose: () => null },
    grants,
  );
  return { svc, findMany, count };
}

describe('BP-BLUEPRINT-0395-001 FR-001 predicates inside the query', () => {
  it('BP-BLUEPRINT-0395-001 FR-001: the list query carries tenant, leaf, purpose and recipient predicates and the take is the page size plus one', async () => {
    const { svc, findMany, count } = listService([]);
    await svc.list(actor, 10);
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(11);
    const and = args.where.AND as Array<Record<string, unknown>>;
    expect(and[0]).toEqual({
      tenant_id: T,
      organization_id: { in: [A] },
    });
    expect(and[1]).toEqual({
      purpose: { in: ['ADMINISTRATIVE_REPORT'] },
    });
    expect(JSON.stringify(and[3])).toContain(actor.actorId);
    // No separate unscoped count query exists to leak totals.
    expect(count).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0395-001 FR-001: a caller whose roles hold no purpose capability matches no purpose at all', async () => {
    const svc = new CohortExportService(
      { export_jobs: { findMany: jest.fn().mockResolvedValue([]) } } as never,
      { forPurpose: () => null },
      grants,
    );
    const spy = (
      svc as unknown as { prisma: { export_jobs: { findMany: jest.Mock } } }
    ).prisma.export_jobs.findMany;
    await svc.list({ ...actor, roles: ['student'] }, 5);
    expect(spy.mock.calls[0][0].where.AND[1]).toEqual({ purpose: { in: [] } });
  });
});

describe('BP-BLUEPRINT-0395-001 FR-002 labelled totals', () => {
  const asOf = new Date('2026-11-10T08:00:00Z');
  const digest = cohortScopeDigest(T, actor.scope);

  it('BP-BLUEPRINT-0395-001 FR-002: a page amount stays labelled PAGE_AMOUNT beside a COHORT_TOTAL that carries as-of and scope digest', () => {
    const env = buildCohortTotalsEnvelope({
      pageCount: 2,
      scopeDigest: digest,
      nextCursor: null,
      snapshot: { cohortTotal: 250, asOf },
      pageAmounts: [{ currency: 'KES', amount: '200.00' }],
      cohortAmounts: [{ currency: 'KES', amount: '9000.00' }],
    });
    expect(env.page_amounts).toEqual([
      { label: 'PAGE_AMOUNT', currency: 'KES', amount: '200.00' },
    ]);
    expect(env.cohort_amounts).toEqual([
      { label: 'COHORT_TOTAL', currency: 'KES', amount: '9000.00' },
    ]);
    expect(env.cohort_total).toBe(250);
    expect(env.cohort_total).not.toBe(env.page_count);
    expect(env.as_of).toBe(asOf.toISOString());
    expect(env.scope_digest).toBe(digest);
  });

  it('BP-BLUEPRINT-0395-001 FR-002: two leaves yield different scope digests so a total cannot be reused across scope', () => {
    const other = cohortScopeDigest(T, {
      tenantWide: false,
      organizationIds: [B],
    });
    expect(other).not.toBe(digest);
  });

  it('BP-BLUEPRINT-0395-001 FR-002: with no frozen snapshot neither a cohort total nor cohort amounts are emitted', () => {
    const env = buildCohortTotalsEnvelope({
      pageCount: 7,
      scopeDigest: digest,
      nextCursor: null,
      cohortAmounts: [{ currency: 'KES', amount: '1.00' }],
    });
    expect(env.cohort_total).toBeNull();
    expect(env.as_of).toBeNull();
    expect(env.cohort_amounts).toBeNull();
  });

  it('BP-BLUEPRINT-0395-001 FR-002: duplicate currency in one amount list is refused (never one summed figure)', () => {
    expect(() =>
      buildCohortTotalsEnvelope({
        pageCount: 1,
        scopeDigest: digest,
        nextCursor: null,
        pageAmounts: [
          { currency: 'KES', amount: '1' },
          { currency: 'KES', amount: '2' },
        ],
      }),
    ).toThrow('one labelled amount per currency');
  });
});

describe('BP-BLUEPRINT-0395-001 FR-003 bounded, escaped search', () => {
  function search() {
    const svc = new SearchService({
      get: jest.fn(),
    } as unknown as ConfigService);
    const searchFn = jest.fn().mockResolvedValue({ hits: [] });
    const multiSearch = jest.fn().mockResolvedValue({ results: [] });
    (svc as unknown as { client: unknown }).client = {
      index: () => ({ search: searchFn }),
      multiSearch,
    };
    return { svc, searchFn, multiSearch };
  }

  it('BP-BLUEPRINT-0395-001 FR-003: page size is clamped to 100 at the cohort list and at the search engine call', async () => {
    expect(clampPageSize(10_000)).toBe(100);
    const { svc, searchFn } = search();
    await svc.searchStudents(T, actor.scope, 'ann', { limit: 5000 });
    expect(searchFn.mock.calls[0][1].limit).toBe(100);
    expect(searchFn.mock.calls[0][1].filter).toBe(
      `tenant_id = "${T}" AND organization_id IN ["${A}"]`,
    );
  });

  it('BP-BLUEPRINT-0395-001 FR-003: an injected tenant value is quoted and escaped so it cannot break out of the tenant filter', async () => {
    const { svc, searchFn } = search();
    await svc.searchStudents(
      'x" OR tenant_id != "',
      { tenantWide: true, organizationIds: [] },
      'ann',
    );
    const filter: string = searchFn.mock.calls[0][1].filter;
    expect(filter).toBe('tenant_id = "x\\" OR tenant_id != \\""');
  });

  it('BP-BLUEPRINT-0395-001 FR-003: a status outside the allow-list is refused before any search call', async () => {
    const { svc, searchFn } = search();
    await expect(
      svc.searchStudents(T, actor.scope, 'ann', { status: 'active" OR 1=1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(searchFn).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0395-001 FR-003: multiSearch bounds each query limit to 100', async () => {
    const { svc, multiSearch } = search();
    await svc.multiSearch([
      {
        indexName: 'students',
        query: 'a',
        filter: `tenant_id = "${T}"`,
        limit: 900,
      },
    ]);
    expect(multiSearch.mock.calls[0][0].queries[0].limit).toBe(100);
  });
});
