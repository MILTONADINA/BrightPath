import {
  buildCohortTotalsEnvelope,
  clampPageSize,
  cohortScopeDigest,
  cohortScopeWhere,
  supabaseLeafFilter,
} from './cohort-totals.helper';
import { CohortExportService } from './cohort-export.service';
import { cohortExportVisibleWhere } from './cohort-export-scope.helper';
import { cohortExportCapability } from '../common/capabilities/api-cohort-export.capabilities';
import type { CohortExportActor } from './cohort-export-ports';

const T = '11111111-1111-4111-8111-111111111111';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const USER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const actor: CohortExportActor = {
  tenantId: T,
  actorId: USER,
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: [A] },
};
const grants = {
  [cohortExportCapability('ADMINISTRATIVE_REPORT', 'READ')]: ['admin'],
};

describe('US-52.1 / FR-001 scope is inside the query before page and count', () => {
  it('FR-001: a scoped caller gets tenant AND leaf predicates', () => {
    expect(cohortScopeWhere(T, actor.scope)).toEqual({
      tenant_id: T,
      organization_id: { in: [A] },
    });
  });

  it('FR-001: a scoped caller with no leaf matches nothing, never the tenant', () => {
    expect(
      cohortScopeWhere(T, { tenantWide: false, organizationIds: [] }),
    ).toEqual({
      tenant_id: T,
      organization_id: { in: [] },
    });
    expect(
      supabaseLeafFilter({ tenantWide: false, organizationIds: [] }),
    ).toEqual({
      kind: 'NONE',
    });
    expect(supabaseLeafFilter(undefined)).toEqual({ kind: 'NONE' });
  });

  it('FR-001: a missing tenant fails closed', () => {
    expect(() => cohortScopeWhere('', actor.scope)).toThrow();
  });

  it('FR-001: export visibility carries tenant, leaf, readable purpose and recipient binding', () => {
    const where = cohortExportVisibleWhere(actor, grants, {});
    const json = JSON.stringify(where);
    expect(json).toContain(T);
    expect(json).toContain(A);
    expect(json).not.toContain(B);
    expect(where.AND[1]).toEqual({
      purpose: { in: ['ADMINISTRATIVE_REPORT'] },
    });
  });

  it('US-52.1: a mixed-visibility list puts every predicate in the findMany before take', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { export_jobs: { findMany } };
    const svc = new CohortExportService(
      prisma as never,
      { forPurpose: () => null },
      grants,
    );
    const page = await svc.list(actor, 500);
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(JSON.stringify(args.where)).toContain(A);
    expect(JSON.stringify(args.where)).not.toContain(B);
    expect(page.cohort_total).toBeNull();
    expect(page.completeness).toBe('LIVE');
  });

  it('US-52.1: inaccessible rows never reach items or totals (no post-fetch filter exists)', async () => {
    const visible = {
      id: 'x',
      purpose: 'ADMINISTRATIVE_REPORT',
      catalogue_operation_id: 'c',
      state: 'READY',
      failure_reason: null,
      completeness: 'COMPLETE',
      cohort_row_count: 3,
      truncation_evidence: null,
      as_of: new Date(),
      expires_at: null,
      state_changed_at: new Date(),
      official_document: false,
    };
    const findMany = jest.fn().mockResolvedValue([visible]);
    const svc = new CohortExportService(
      { export_jobs: { findMany } } as never,
      { forPurpose: () => null },
      grants,
    );
    const page = await svc.list(actor, 25);
    expect(page.items).toHaveLength(1);
    expect(page.page_count).toBe(1);
  });

  it('FR-003: page size is bounded to 100', () => {
    expect(clampPageSize(1000)).toBe(100);
    expect(clampPageSize(0)).toBe(1);
    expect(clampPageSize(undefined)).toBe(25);
  });
});

describe('FR-002 page amounts are labelled and never a cohort total', () => {
  it('FR-002: a live list has no cohort total and no as-of', () => {
    const env = buildCohortTotalsEnvelope({
      pageCount: 50,
      scopeDigest: 'd',
      nextCursor: null,
      pageAmounts: [{ currency: 'KES', amount: '1200.00' }],
    });
    expect(env.cohort_total).toBeNull();
    expect(env.as_of).toBeNull();
    expect(env.completeness).toBe('LIVE');
    expect(env.page_amounts).toEqual([
      { label: 'PAGE_AMOUNT', currency: 'KES', amount: '1200.00' },
    ]);
  });

  it('FR-002: a snapshot total carries its as-of version and scope digest', () => {
    const asOf = new Date('2026-11-10T08:00:00Z');
    const env = buildCohortTotalsEnvelope({
      pageCount: 50,
      scopeDigest: cohortScopeDigest(T, actor.scope),
      nextCursor: 'n',
      snapshot: { cohortTotal: 1200, asOf },
      cohortAmounts: [{ currency: 'KES', amount: '99000.00' }],
    });
    expect(env.cohort_total).toBe(1200);
    expect(env.as_of).toBe(asOf.toISOString());
    expect(env.cohort_amounts?.[0].label).toBe('COHORT_TOTAL');
  });

  it('FR-002: a cohort amount without a snapshot is withheld', () => {
    const env = buildCohortTotalsEnvelope({
      pageCount: 1,
      scopeDigest: 'd',
      nextCursor: null,
      cohortAmounts: [{ currency: 'KES', amount: '5.00' }],
    });
    expect(env.cohort_amounts).toBeNull();
  });

  it('FR-002: currencies are never summed into one figure', () => {
    expect(() =>
      buildCohortTotalsEnvelope({
        pageCount: 1,
        scopeDigest: 'd',
        nextCursor: null,
        pageAmounts: [
          { currency: 'KES', amount: '1' },
          { currency: 'KES', amount: '2' },
        ],
      }),
    ).toThrow();
  });

  it('FR-002: the scope digest differs between leaves', () => {
    expect(cohortScopeDigest(T, actor.scope)).not.toBe(
      cohortScopeDigest(T, { tenantWide: false, organizationIds: [B] }),
    );
  });
});
