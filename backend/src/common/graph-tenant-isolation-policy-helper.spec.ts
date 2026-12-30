import {
  PAGE_LIMIT_MAX,
  SUPPORT_ELEVATION_ENABLED,
  TENANT_ISOLATION_CAPABILITIES,
  assertSnapshotStable,
  clampPageLimit,
  currencyParityMismatches,
  decodeBoundCursor,
  evaluatePageIntegrity,
  labelReport,
  operatorRouteVerdict,
  pageClaimsCompleteCohort,
  projectNetwork,
  reportViewCapability,
  tenantIsolationCapabilityGranted,
  tenantIsolationSupportElevationVerdict,
  toBoundPage,
  totalsByCurrency,
  type CursorBinding,
  type ProjectionSourceRow,
  type ReportRunFacts,
} from './graph-tenant-isolation-policy-helper';

const NOW = Date.parse('2026-11-12T08:00:00.000Z');
const LATER = NOW + 15 * 60 * 1000;

const attempt = {
  actorId: 'op-1',
  actorTenantId: null,
  targetTenantId: 'tenant-b',
  targetOrganizationId: 'school-b1',
  purpose: 'INC-42 data repair',
};
const completeElevation = {
  operator_id: 'op-1',
  purpose: 'INC-42 data repair',
  target_tenant_id: 'tenant-b',
  target_scope_kind: 'SCHOOL' as const,
  target_organization_id: 'school-b1',
  expires_at: new Date(LATER),
  approved_by: 'owner-1',
};

const live: CursorBinding = {
  principalId: 'u-1',
  tenantId: 'tenant-a',
  queryDigest: 'q-1',
  consistency: 'LIVE_KEYSET',
};

const runFacts = (over: Partial<ReportRunFacts> = {}): ReportRunFacts => ({
  consistency: 'SNAPSHOT',
  rowCount: 3,
  cappedAt: null,
  sourceChanged: false,
  scopeChanged: false,
  timedOut: false,
  estimated: false,
  asOf: new Date(NOW),
  ...over,
});

const row = (
  id: string,
  org: string,
  currency: string,
  amount: string,
  tenant = 'tenant-a',
): ProjectionSourceRow => ({
  id,
  tenant_id: tenant,
  organization_id: org,
  currency,
  amount,
  detail: { learner: id },
});

describe('BPA-TENANT-ISOLATION D2', () => {
  it('BP-AUDIT-SEARCH-AC-001: audit search reveals no unauthorized event or sensitive payload', () => {
    // Operator keeps the control-plane audit search, is denied school content
    // and anything outside the closed classification.
    expect(
      operatorRouteVerdict('AuditSearchSnapshotController', 'search'),
    ).toEqual({ operator: 'KEPT', class: 'CONTROL_PLANE' });
    expect(
      operatorRouteVerdict('AnalyticsController', 'getDashboardStats'),
    ).toEqual({ operator: 'DENIED', class: 'SCHOOL_CONTENT' });
    expect(operatorRouteVerdict('StudentsController', 'findAll')).toEqual({
      operator: 'DENIED',
      class: 'UNCLASSIFIED',
    });
    // A cursor minted for one principal never opens another principal's page.
    const page = toBoundPage([{ id: 'e1' }, { id: 'e2' }], 1, live, LATER);
    expect(() =>
      decodeBoundCursor(
        page.meta.nextCursor ?? undefined,
        { ...live, principalId: 'u-2' },
        NOW,
      ),
    ).toThrow();
  });

  it('BP-BLUEPRINT-0079-R01-AC-001: support actor without purpose, scope and unexpired elevation cannot read across tenants', () => {
    expect(tenantIsolationSupportElevationVerdict(attempt, null, NOW)).toEqual({
      allowed: false,
      reason: 'ROW_DISABLED',
    });
    expect(
      tenantIsolationSupportElevationVerdict(
        { ...attempt, purpose: null },
        completeElevation,
        NOW,
      ).allowed,
    ).toBe(false);
  });

  it('BP-SUPPORT-EXCEPTIONAL-ACCESS-AC-001: no cross-tenant read without purpose, scope and unexpired elevation', () => {
    // FR-014: the row is disabled, so even a complete, approved, unexpired
    // elevation is denied and the composed verdict cannot be told otherwise.
    expect(SUPPORT_ELEVATION_ENABLED).toBe(false);
    expect(
      tenantIsolationSupportElevationVerdict(attempt, completeElevation, NOW),
    ).toEqual({ allowed: false, reason: 'ROW_DISABLED' });
    expect(tenantIsolationSupportElevationVerdict.length).toBe(3);
    expect(
      tenantIsolationCapabilityGranted(
        TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE,
        [TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE],
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0432-R01-AC-001: tampered retained event detected; read and export deny without leakage', () => {
    const tampered = evaluatePageIntegrity(
      { status: 'VERIFIED', mutatedIds: ['e2'] },
      ['e1', 'e2'],
    );
    expect(tampered).toEqual({ allowed: false, reason: 'TAMPERED' });
    expect(JSON.stringify(tampered)).not.toContain('e2');
    // A mutation outside the requested range does not deny this page, and an
    // unverified producer never claims VERIFIED.
    expect(
      evaluatePageIntegrity({ status: 'UNVERIFIED', mutatedIds: ['x9'] }, [
        'e1',
      ]),
    ).toEqual({ allowed: true, status: 'UNVERIFIED' });
  });

  it('BP-BLUEPRINT-0076-AC-001: labels and client guards cannot authorize a service-role query', () => {
    const view = reportViewCapability('attendance_summary');
    // No grant list means no capability, whatever role the caller carries.
    expect(tenantIsolationCapabilityGranted(view, [])).toBe(false);
    expect(
      tenantIsolationCapabilityGranted(view, ['platform_admin', 'admin', '*']),
    ).toBe(false);
    expect(
      tenantIsolationCapabilityGranted('report.view.*', ['report.view.*']),
    ).toBe(false);
    expect(tenantIsolationCapabilityGranted(view, ['report.view.*'])).toBe(
      false,
    );
    expect(
      tenantIsolationCapabilityGranted('unknown.capability', [
        'unknown.capability',
      ]),
    ).toBe(false);
    expect(tenantIsolationCapabilityGranted(view, [view])).toBe(true);
  });

  it('BP-BLUEPRINT-0394-AC-001: LIVE_KEYSET need not freeze history; SNAPSHOT returns exact cohort or typed restart', () => {
    const livePage = toBoundPage([{ id: 'a' }, { id: 'b' }], 1, live, LATER);
    expect(livePage.meta.complete_cohort).toBe(false);
    expect(pageClaimsCompleteCohort(livePage.meta)).toBe(false);
    // A forged complete flag on a live page still does not claim completeness.
    expect(
      pageClaimsCompleteCohort({ ...livePage.meta, complete_cohort: true }),
    ).toBe(false);
    const snapshot = toBoundPage(
      [{ id: 'a' }],
      25,
      { ...live, consistency: 'SNAPSHOT', snapshotId: 's-1' },
      LATER,
      { total: 1, as_of: new Date(NOW).toISOString(), snapshot_id: 's-1' },
    );
    expect(pageClaimsCompleteCohort(snapshot.meta)).toBe(true);
    expect(() =>
      assertSnapshotStable(
        { expires_at: new Date(LATER), cohort_count: 1 },
        2,
        NOW,
      ),
    ).toThrow();
  });

  it('BP-BLUEPRINT-0082-R01-AC-001: bounded stable scoped cursors; no unauthorized totals; live vs snapshot distinguished', () => {
    expect(clampPageLimit(5000)).toBe(PAGE_LIMIT_MAX);
    const page = toBoundPage([{ id: 'a' }, { id: 'b' }], 1, live, LATER);
    expect(page.meta.cohort).toBeUndefined();
    expect(
      decodeBoundCursor(page.meta.nextCursor ?? undefined, live, NOW),
    ).toBe('b');
    expect(() =>
      decodeBoundCursor(
        page.meta.nextCursor ?? undefined,
        { ...live, tenantId: 'tenant-b' },
        NOW,
      ),
    ).toThrow();
  });

  it('BP-BLUEPRINT-0274-R04-AC-001: filtered paginated view and export agree by currency', () => {
    const view = totalsByCurrency([
      { currency: 'KES', amount: '100.10' },
      { currency: 'UGX', amount: '5000' },
    ]);
    expect(view.map((t) => t.currency)).toEqual(['KES', 'UGX']);
    expect(currencyParityMismatches(view, view)).toEqual([]);
    const exported = totalsByCurrency([{ currency: 'KES', amount: '100.10' }]);
    expect(currencyParityMismatches(view, exported)).toEqual(['UGX']);
  });

  it('BP-REPORT-VIEW-AC-001: report states are labeled and never masquerade as a complete exact cohort', () => {
    expect(labelReport(runFacts()).complete_exact_cohort).toBe(true);
    for (const over of [
      { consistency: 'LIVE_KEYSET' as const },
      { cappedAt: 500 },
      { sourceChanged: true },
      { scopeChanged: true },
      { timedOut: true },
      { estimated: true },
    ]) {
      expect(labelReport(runFacts(over)).complete_exact_cohort).toBe(false);
    }
    expect(
      labelReport(runFacts({ rowCount: 0, consistency: 'LIVE_KEYSET' })).labels,
    ).toContain('EMPTY');
  });

  it('BP-BLUEPRINT-0088-R01-AC-001: tenant-wide report principal gets only the minimum approved aggregate', () => {
    const projection = projectNetwork(
      [row('r1', 'school-a', 'KES', '10')],
      {
        tenantId: 'tenant-a',
        authorizedOrganizationIds: ['school-a'],
        resourceAuthorities: [],
      },
      'FINANCE',
    );
    expect(projection.shape).toBe('MINIMUM_AGGREGATE');
    expect(JSON.stringify(projection)).not.toContain('learner');
  });

  it('BP-BLUEPRINT-0501-FRESH013-AC-001: two-school network projection with attribution; removing B removes B everywhere', () => {
    const rows = [
      row('r1', 'school-a', 'KES', '10'),
      row('r2', 'school-b', 'UGX', '20'),
      row('r3', 'school-x', 'KES', '99', 'tenant-z'),
    ];
    const both = projectNetwork(
      rows,
      {
        tenantId: 'tenant-a',
        authorizedOrganizationIds: ['school-a', 'school-b'],
        resourceAuthorities: ['FINANCE'],
      },
      'FINANCE',
    );
    if (both.shape !== 'NETWORK') throw new Error('expected NETWORK');
    expect(both.rows.map((r) => r.source_organization_id)).toEqual([
      'school-a',
      'school-b',
    ]);
    expect(both.totals.map((t) => t.currency)).toEqual(['KES', 'UGX']);
    const onlyA = projectNetwork(
      rows,
      {
        tenantId: 'tenant-a',
        authorizedOrganizationIds: ['school-a'],
        resourceAuthorities: ['FINANCE'],
      },
      'FINANCE',
    );
    expect(JSON.stringify(onlyA)).not.toContain('school-b');
    expect(JSON.stringify(onlyA)).not.toContain('UGX');
  });
});
