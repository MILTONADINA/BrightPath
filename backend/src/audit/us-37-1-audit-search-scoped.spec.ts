import type {
  AuditSearchScope,
  AuditSearchService,
} from './audit-search.service';
import {
  AuditSearchSnapshotService,
  type BoundAuditSearchCaller,
} from './audit-search-snapshot.service';
import { UnverifiedAuditIntegritySource } from './audit-integrity-verdict.helper';
import { auditRow, inMemoryAuditPrisma } from './audit-search-fixture.helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

const schoolAdmin: BoundAuditSearchCaller = {
  principalId: 'admin-a',
  tenantId: 't-1',
  operator: false,
  organizationIds: ['org-a'],
};
const operator: BoundAuditSearchCaller = {
  principalId: 'op-1',
  tenantId: null,
  operator: true,
  organizationIds: [],
};

function serviceFor(
  rows: ReturnType<typeof auditRow>[],
  scope: AuditSearchScope,
) {
  const fake = inMemoryAuditPrisma(rows);
  const search = {
    resolveScope: () => Promise.resolve(scope),
  } as unknown as AuditSearchService;
  return {
    ...fake,
    service: new AuditSearchSnapshotService(
      fake.prisma,
      search,
      new UnverifiedAuditIntegritySource(),
    ),
  };
}

const rows = [
  ...Array.from({ length: 5 }, () =>
    auditRow({ tenant_id: 't-1', school_id: 'school-a' }),
  ),
  ...Array.from({ length: 3 }, () =>
    auditRow({ tenant_id: 't-1', school_id: 'school-b' }),
  ),
  ...Array.from({ length: 3 }, () =>
    auditRow({ tenant_id: 't-2', school_id: 'school-c' }),
  ),
  auditRow({
    tenant_id: 't-2',
    school_id: null,
    resource_type: 'Tenant',
    action: 'UPDATE',
  }),
  auditRow({
    tenant_id: 't-1',
    school_id: null,
    resource_type: 'SubscriptionPlan',
    action: 'DELETE',
  }),
];

describe('US-37.1 search and view only authorized audit facts', () => {
  const savedRoot = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'audit-scope-test-root-0123456789abcdef';
    resetPurposeKeysForTest();
  });
  afterAll(() => {
    if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = savedRoot;
    resetPurposeKeysForTest();
  });
  it('US-37.1: a school administrator traverses more than one page and sees only own tenant and school', async () => {
    const { service } = serviceFor(rows, {
      tenantId: 't-1',
      operator: false,
      schoolIds: ['school-a'],
    });
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await service.page(schoolAdmin, { limit: 2, cursor });
      for (const fact of page.data) {
        expect(fact).toMatchObject({ tenant_id: 't-1', school_id: 'school-a' });
        seen.push(fact.id);
      }
      cursor = page.meta.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });

  it('US-37.1: the operator sees only control-plane facts across tenants', async () => {
    const { service } = serviceFor(rows, {
      tenantId: null,
      operator: true,
      schoolIds: [],
    });
    const page = await service.page(operator, { limit: 100 });
    expect(page.data.map((f) => f.resource_type).sort()).toEqual([
      'SubscriptionPlan',
      'Tenant',
    ]);
  });

  it('US-37.1: redaction — no payload, IP or user agent reaches any caller', async () => {
    const { service } = serviceFor(rows, {
      tenantId: 't-1',
      operator: false,
      schoolIds: ['school-a'],
    });
    const page = await service.page(schoolAdmin, { limit: 100 });
    const text = JSON.stringify(page);
    expect(text).not.toContain('PAYLOAD-SENSITIVE');
    expect(text).not.toContain('10.0.0.9');
    expect(page.meta.integrity).toBe('UNVERIFIED');
  });

  it('US-37.1: a live page carries no total, so unauthorized events can never be counted in', async () => {
    const { service } = serviceFor(rows, {
      tenantId: 't-1',
      operator: false,
      schoolIds: ['school-a'],
    });
    const page = await service.page(schoolAdmin, { limit: 2 });
    expect(page.meta.consistency).toBe('LIVE_KEYSET');
    expect(page.meta.cohort).toBeUndefined();
    expect(page.meta.complete_cohort).toBe(false);
  });

  it('US-37.1: the search itself is audited with digest and count class only', async () => {
    const { service, written } = serviceFor(rows, {
      tenantId: 't-1',
      operator: false,
      schoolIds: ['school-a'],
    });
    await service.page(schoolAdmin, { limit: 2, action: 'UPDATE' });
    expect(written).toHaveLength(1);
    expect(written[0]).toMatchObject({
      tenant_id: 't-1',
      user_id: 'admin-a',
      action: 'audit.search',
    });
    expect(written[0].changes).toEqual({
      scope_class: 'SCHOOL',
      filter_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
      consistency: 'LIVE_KEYSET',
      result_count_class: '1-25',
    });
  });
});
