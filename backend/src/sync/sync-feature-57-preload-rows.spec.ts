/**
 * Feature 57 row proofs FR-001..FR-005 (BP-OFFLINE-PRELOAD-001,
 * BP-OFFLINE-DOCUMENT-CUSTODY-001). Each test title carries the requirement id
 * and the row id; each drives the real preload service, lease service, cursor
 * service, retained-report service or policy rules with only Prisma faked.
 */
import { ConfigService } from '@nestjs/config';
import { APP_ROLES } from '../auth/app-roles';
import { STAFF_PRELOAD_JOURNEY_DESCRIPTOR } from '../offline/offline-journey-descriptor';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { SyncLeaseTokenService } from './sync-lease-token.service';
import { SyncAuthorizationLeaseService } from './sync-authorization-lease.service';
import { SyncDatasetPreloadService } from './sync-dataset-preload.service';
import { SyncRetainedReportService } from './sync-retained-report.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import * as policy from '../common/graph-api-sync-policy-helper';
import {
  type SyncLeaseRow,
  leasePartitionKey,
  leaseState,
  renewedExpiry,
} from './sync-authorization-lease.policy';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const T0 = new Date('2026-11-12T08:00:00.000Z');
const DATASET = 'staff_offline_preload';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'AND') return (v as Row[]).every((w) => matches(row, w));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const op = v as { gt?: unknown };
      if ('gt' in op) {
        const a = row[k] instanceof Date ? (row[k] as Date).getTime() : row[k];
        const b = op.gt instanceof Date ? op.gt.getTime() : op.gt;
        return (a as number | string) > (b as number | string);
      }
      return true; // relation filters are trusted to the predicate assertions
    }
    return row[k] === v || (v === null && row[k] == null);
  });
}

function fakePrisma() {
  const state = {
    roles: [
      { role: APP_ROLES.PRINCIPAL, organization_id: SCHOOL },
      { role: APP_ROLES.TEACHER, organization_id: SCHOOL },
    ] as Array<{ role: string; organization_id: string | null }>,
    students: [] as Row[],
    studentCount: null as number | null,
    leases: [] as Row[],
    audits: [] as Row[],
  };
  const collection = (rows: () => Row[], count?: () => number | null) => ({
    findMany: jest.fn(async (args: { where: Row; take: number }) =>
      rows()
        .filter((r) => matches(r, args.where))
        .sort((x, y) => String(x.id).localeCompare(String(y.id)))
        .slice(0, args.take),
    ),
    aggregate: jest.fn(async () => ({
      _count: { _all: count?.() ?? rows().length },
      _max: {
        updated_at:
          rows()
            .map((r) => r.updated_at as Date)
            .sort((x, y) => y.getTime() - x.getTime())[0] ?? null,
      },
    })),
  });
  const prisma: Record<string, unknown> = {
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.tenant_id === TENANT &&
        (where.id === SCHOOL || where.id === OTHER_SCHOOL)
          ? { id: where.id }
          : null,
      ),
    },
    user_roles: { findMany: jest.fn(async () => state.roles) },
    students: collection(
      () => state.students,
      () => state.studentCount,
    ),
    classes: collection(() => []),
    subjects: collection(() => []),
    attendance_entries: collection(() => []),
    attendance_entry_corrections: collection(() => []),
    messages: collection(() => []),
    sync_authorization_leases: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          [...state.leases]
            .filter((l) => matches(l, where))
            .sort(
              (x, y) =>
                (y.issued_at as Date).getTime() -
                (x.issued_at as Date).getTime(),
            )[0] ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: `lease-${state.leases.length + 1}`,
          revoked_at: null,
          revocation_reason: null,
          expiry_recorded_at: null,
          ...data,
        };
        state.leases.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hit = state.leases.filter((l) => matches(l, where));
          hit.forEach((l) => Object.assign(l, data));
          return { count: hit.length };
        },
      ),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        state.audits.push(data);
        return data;
      }),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return { prisma, state };
}

function build(leaseHours: number | null = null, secret = 'test-secret') {
  const { prisma, state } = fakePrisma();
  const config = { get: jest.fn(() => secret) } as unknown as ConfigService;
  const cursors = new SyncPullCursorService(config);
  const leases = new SyncAuthorizationLeaseService(
    prisma as never,
    new SyncLeaseTokenService(config),
    { leaseHours },
  );
  const service = new SyncDatasetPreloadService(
    prisma as never,
    cursors,
    leases,
  );
  return { service, leases, prisma, state };
}

const student = (id: string, updated = T0) => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  deleted_at: null,
  updated_at: updated,
});

const req = (
  over: Partial<Parameters<SyncDatasetPreloadService['preload']>[0]> = {},
) => ({
  datasetId: DATASET,
  principalId: A,
  tenantId: TENANT,
  schoolId: SCHOOL,
  ...over,
});

const later = (hours: number) => new Date(T0.getTime() + hours * 3_600_000);

describe('feature 57 preload and custody rows', () => {
  it('BP-OFFLINE-PRELOAD-001 FR-001: a named dataset returns the full descriptor with an issued lease expiry and bounded page', async () => {
    const { service, state } = build(2);
    state.students = [student('s1'), student('s2')];
    const page = await service.preload(req({ limit: 1 }), T0);
    const d = page.dataset;
    expect(d.dataset_id).toBe(DATASET);
    expect(d.schema_version).toEqual(expect.any(Number));
    expect(d.source_version).toEqual(expect.any(String));
    expect(d.observed_at).toEqual(T0);
    expect(d.completeness).toBe('PARTIAL');
    expect(d.page_count).toBe(2);
    expect(d.expires_at).toEqual(later(2));
    expect(d.capacity?.max_rows.students).toBeGreaterThan(0);
    expect(d.revocation_policy).toBe(
      STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy,
    );
    expect(page.collections.students).toHaveLength(1);
    // The partial page is never complete or current.
    expect(d.reasons).toContain('PARTIAL_PAGE');
    expect(policy.labelPreloadDataset(d)).toMatchObject({ complete: false });
    expect(policy.labelPreloadDataset(d).label).not.toBe('CURRENT');
  });

  it('BP-OFFLINE-PRELOAD-001 FR-001: first-run without a descriptor, scope loss, cursor gap, expiry and capacity pressure never read as current', async () => {
    expect(policy.labelPreloadDataset(null)).toEqual({
      label: 'UNAVAILABLE',
      complete: false,
      reasons: [],
    });
    const gapSvc = build(2);
    gapSvc.state.students = [student('s1'), student('s2')];
    const first = await gapSvc.service.preload(req({ limit: 1 }), T0);
    gapSvc.state.students[0].updated_at = later(0.05);
    const gap = await gapSvc.service.preload(
      req({ cursor: first.next_cursor! }),
      later(0.1),
    );
    expect(gap.dataset.status).toBe('STALE');
    expect(policy.labelPreloadDataset(gap.dataset).label).toBe('STALE');

    const revoked = build(2);
    revoked.state.students = [student('s1'), student('s2')];
    const p1 = await revoked.service.preload(req({ limit: 1 }), T0);
    revoked.state.roles = [];
    const err = await revoked.service
      .preload(req({ cursor: p1.next_cursor! }), later(0.1))
      .catch((e) => e);
    expect(err.getStatus()).toBe(403);
    expect(err.getResponse().details.dataset.status).toBe('STALE');

    const expired = build(1);
    expired.state.students = [student('s1'), student('s2')];
    const e1 = await expired.service.preload(req({ limit: 1 }), T0);
    const expErr = await expired.service
      .preload(req({ cursor: e1.next_cursor! }), later(2))
      .catch((e) => e);
    expect(expErr.getStatus()).toBe(410);
    expect(expErr.getResponse().details.dataset.reasons).toContain(
      'LEASE_EXPIRED',
    );

    const full = build(2);
    full.state.studentCount = 1_000_000;
    const capErr = await full.service.preload(req(), T0).catch((e) => e);
    expect(capErr.getStatus()).toBe(422);
    expect(capErr.getResponse().details.dataset.status).toBe('UNAVAILABLE');
  });

  it('BP-OFFLINE-PRELOAD-001 FR-001: a dataset outside the profile list is refused before any read', async () => {
    const { service, prisma } = build(2);
    await expect(
      service.preload(req({ datasetId: 'payments_bundle' }), T0),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      (prisma.students as { findMany: jest.Mock }).findMany,
    ).not.toHaveBeenCalled();
  });

  it('BP-OFFLINE-PRELOAD-001 FR-002: each missing descriptor field blocks preload before any read, and a complete descriptor shows freshness and the device-loss boundary', async () => {
    for (const field of [
      'schema_version',
      'queue_bound',
      'revocation_policy',
      'reset_behaviour',
    ] as const) {
      const { service, prisma } = build(2);
      const d = STAFF_PRELOAD_JOURNEY_DESCRIPTOR as unknown as Record<
        string,
        unknown
      >;
      const original = d[field];
      d[field] = null;
      try {
        await expect(service.preload(req(), T0)).rejects.toMatchObject({
          response: { code: 'OFFLINE.JOURNEY_NOT_ADMITTED', missing: [field] },
        });
        expect(
          policy.evaluateDescriptorActivation(STAFF_PRELOAD_JOURNEY_DESCRIPTOR),
        ).toEqual({
          activated: false,
          missing: [field],
        });
      } finally {
        d[field] = original;
      }
      expect(
        (prisma.organizations as { findFirst: jest.Mock }).findFirst,
      ).not.toHaveBeenCalled();
    }
    const { service, state } = build(2);
    state.students = [student('s1')];
    const page = await service.preload(req(), T0);
    // The profile max age is an undecided owner value, so freshness is honestly UNAVAILABLE.
    expect(page.dataset.reasons).toContain('EXPIRY_POLICY_UNSET');
    const verdict = policy.evaluateDescriptorActivation(
      STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
      page.dataset,
    );
    expect(verdict).toMatchObject({
      activated: true,
      freshness: { observedAt: T0, expiresAt: later(2), status: 'UNAVAILABLE' },
      deviceLossBoundary: {
        basis: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
        recoversLostBytes: false,
      },
    });
  });

  it('BP-OFFLINE-PRELOAD-001 FR-003: revocation or expiry locks on the next observation and a client clock or restart cannot prolong the lease', async () => {
    const { service, state } = build(1);
    state.students = [student('s1'), student('s2')];
    const first = await service.preload(req({ limit: 1 }), T0);
    const leaseId = first.dataset.lease!.lease_id!;
    // Renewal accepts no client instant: the server clock decides, a stale clock cannot shorten or extend.
    const renewed = await service.renewLease(
      leaseId,
      A,
      TENANT,
      SCHOOL,
      later(0.5),
    );
    expect(renewed.expires_at).toEqual(later(1.5));
    const stale = await service.renewLease(leaseId, A, TENANT, SCHOOL, T0);
    expect(stale.expires_at).toEqual(later(1.5));
    // Past the server expiry the next observation locks (410) whatever a restart did.
    await expect(
      service.renewLease(leaseId, A, TENANT, SCHOOL, later(3)),
    ).rejects.toMatchObject({ status: 410 });
    // Monotonic: a restart (null elapsed) locks rather than reopens.
    const row = state.leases[0] as unknown as SyncLeaseRow;
    expect(
      policy.evaluateCachedAccess({
        lease: row,
        observation: { serverNow: T0, monotonicElapsedMs: null },
        revocationObserved: false,
      }),
    ).toEqual({
      access: 'LOCKED',
      reason: 'REOBSERVE_REQUIRED',
    });
    expect(
      policy.evaluateCachedAccess({
        lease: row,
        observation: { serverNow: T0, monotonicElapsedMs: 0 },
        revocationObserved: true,
      }),
    ).toEqual({
      access: 'LOCKED',
      reason: 'RELATIONSHIP_REVOKED',
    });
    // A recorded expiry stays terminal even if the clock is set back.
    expect(leaseState({ ...row, expiry_recorded_at: later(3) }, T0)).toBe(
      'EXPIRED',
    );
    expect(renewedExpiry({ ...row, revoked_at: T0 }, T0, 1)).toBeNull();
  });

  it('BP-OFFLINE-PRELOAD-001 FR-003: a known relationship revocation locks the cached content on the next authenticated observation', async () => {
    const { service, state } = build(2);
    state.students = [student('s1'), student('s2')];
    const first = await service.preload(req({ limit: 1 }), T0);
    state.roles = [];
    await expect(
      service.preload(req({ cursor: first.next_cursor! }), later(0.1)),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'SYNC.PRELOAD.SCOPE_REVOKED' },
    });
    expect(state.leases[0]).toMatchObject({
      revocation_reason: 'SCOPE_REVOKED',
    });
    await expect(
      service.renewLease(
        first.dataset.lease!.lease_id!,
        A,
        TENANT,
        SCHOOL,
        later(0.2),
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('BP-OFFLINE-PRELOAD-001 FR-003: a tenant, school or principal switch never reveals the prior partition', async () => {
    const { service, state, prisma } = build(2);
    state.students = [student('s1'), student('s2')];
    state.roles.push({
      role: APP_ROLES.TEACHER,
      organization_id: OTHER_SCHOOL,
    });
    const first = await service.preload(req({ limit: 1 }), T0);
    await expect(
      service.preload(
        req({ principalId: B, cursor: first.next_cursor! }),
        later(0.1),
      ),
    ).rejects.toMatchObject({
      response: { code: 'SYNC.CURSOR.RESYNC_REQUIRED' },
    });
    await expect(
      service.preload(
        req({ schoolId: OTHER_SCHOOL, cursor: first.next_cursor! }),
        later(0.1),
      ),
    ).rejects.toMatchObject({
      response: { code: 'SYNC.CURSOR.RESYNC_REQUIRED' },
    });
    const base = {
      principalId: A,
      tenantId: TENANT,
      schoolId: SCHOOL,
      datasetId: DATASET,
    };
    for (const other of [
      { principalId: B },
      { schoolId: OTHER_SCHOOL },
      { tenantId: 'other' },
    ]) {
      expect(
        policy.evaluatePartitionAccess(base, { ...base, ...other }),
      ).toEqual({ reveal: false, action: 'LOCK' });
      expect(leasePartitionKey(base)).not.toBe(
        leasePartitionKey({ ...base, ...other }),
      );
    }
    for (const [args] of (
      prisma.sync_authorization_leases as { findFirst: jest.Mock }
    ).findFirst.mock.calls) {
      expect(args.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: A,
        dataset_id: DATASET,
      });
    }
  });

  it('BP-OFFLINE-PRELOAD-001 FR-004: PWA cache policy fails a signed private URL, a queued generic mutation and an authenticated response', () => {
    const signed = policy.evaluateServiceWorkerPolicy([
      {
        url: 'https://files.example/r.pdf?X-Amz-Signature=abc',
        method: 'GET',
        authenticated: false,
        kind: 'response',
      },
    ]);
    expect(signed.pass).toBe(false);
    expect(signed.violations[0].rule).toBe('SIGNED_PRIVATE_URL');
    const queued = policy.evaluateServiceWorkerPolicy([
      {
        url: '/api/sync/operations',
        method: 'POST',
        authenticated: false,
        kind: 'mutation_queue',
      },
    ]);
    expect(queued.violations.map((v) => v.rule)).toContain('GENERIC_MUTATION');
    const authed = policy.evaluateServiceWorkerPolicy([
      {
        url: '/api/students',
        method: 'GET',
        authenticated: true,
        kind: 'response',
      },
    ]);
    expect(authed.violations[0].rule).toBe('AUTHENTICATED_RESPONSE');
    expect(
      policy.evaluateServiceWorkerPolicy([
        {
          url: '/shell.js',
          method: 'GET',
          authenticated: false,
          kind: 'public_shell',
        },
      ]).pass,
    ).toBe(true);
  });

  it('BP-OFFLINE-PRELOAD-001 FR-004: logout and every tenant, school, profile or principal switch lock or purge approved projections', () => {
    for (const event of [
      'logout',
      'tenant_switch',
      'school_switch',
      'profile_switch',
      'principal_switch',
    ] as const) {
      expect(policy.onSessionBoundary(event)).toEqual({
        projections: 'LOCK_OR_PURGE',
        event,
      });
    }
  });

  it('BP-OFFLINE-DOCUMENT-CUSTODY-001 FR-005: a retained report shows its as-of identity, never renews authority, and locks at expiry or revocation', async () => {
    const row = (over: Record<string, unknown> = {}) => ({
      id: 'r1',
      report_kind: 'term_report',
      as_of_identity: 'term-1/v3',
      as_of_observed_at: later(-2),
      expires_at: later(4),
      revoked_at: null,
      ...over,
    });
    const find = jest.fn();
    const svc = (r: Record<string, unknown> | null) => {
      find.mockImplementation(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.principal_id === A ? r : null,
      );
      return new SyncRetainedReportService(
        withOperationDefaults({ sync_retained_reports: { findFirst: find } }, [
          { role: 'admin', organization_id: null },
        ]),
      );
    };
    const view = await svc(row()).read('r1', TENANT, A, T0);
    expect(view).toMatchObject({
      asOfIdentity: 'term-1/v3',
      readAuthority: 'NOT_RENEWED',
      currentDataImplied: false,
    });
    expect(find.mock.calls[0][0].where).toMatchObject({
      id: 'r1',
      tenant_id: TENANT,
      principal_id: A,
    });
    await expect(
      svc(row({ expires_at: T0 })).read('r1', TENANT, A, T0),
    ).rejects.toMatchObject({ status: 410 });
    await expect(
      svc(row({ revoked_at: later(-1) })).read('r1', TENANT, A, T0),
    ).rejects.toMatchObject({ status: 403 });
    await expect(svc(row()).read('r1', TENANT, B, T0)).rejects.toMatchObject({
      status: 404,
    });
    const facts = {
      reportIdentity: 'term-1/v3',
      asOf: later(-2),
      observation: { serverNow: T0, monotonicElapsedMs: 0 },
    };
    expect(
      policy.evaluateRetainedReport({
        ...facts,
        expiresAt: later(4),
        revokedAt: null,
      }),
    ).toMatchObject({
      access: 'OPEN',
      renewsReadAuthority: false,
      impliesCurrent: false,
    });
    expect(
      policy.evaluateRetainedReport({
        ...facts,
        expiresAt: later(1),
        revokedAt: later(-1),
      }).access,
    ).toBe('PURGE');
    expect(
      policy.evaluateRetainedReport({
        ...facts,
        expiresAt: null,
        revokedAt: null,
      }).access,
    ).toBe('LOCKED');
  });
});
