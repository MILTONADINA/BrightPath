/**
 * US-57.1 acceptance (features/feature-57-api-sync.md, BP-OFFLINE-PRELOAD-AC-001,
 * BP-BLUEPRINT-0308, BP-BLUEPRINT-0310, BP-BLUEPRINT-0673): server half of
 * "Preload one named, authorized dataset". Revoked or narrowed scope, a partial
 * page, a cursor gap, an expired lease and full capacity label the dataset
 * UNAVAILABLE or STALE with the reason; an incomplete journey descriptor blocks
 * preload; a profile/tenant/school switch never returns another principal's
 * partition; a restart or a client clock cannot prolong a lease.
 */
import { ConfigService } from '@nestjs/config';
import { APP_ROLES } from '../auth/app-roles';
import { STAFF_PRELOAD_JOURNEY_DESCRIPTOR } from '../offline/offline-journey-descriptor';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { SyncLeaseTokenService } from './sync-lease-token.service';
import { SyncAuthorizationLeaseService } from './sync-authorization-lease.service';
import { SyncDatasetPreloadService } from './sync-dataset-preload.service';
import {
  type SyncLeaseRow,
  leaseState,
  renewedExpiry,
} from './sync-authorization-lease.policy';
import { SyncLeaseRenewDto } from './dto/sync-lease-renew.dto';
import { SyncDatasetPreloadQueryDto } from './dto/sync-dataset-preload.dto';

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

describe('US-57.1 Preload one named, authorized dataset (server half)', () => {
  describe('Scenario: unavailable and stale datasets are labelled, never complete', () => {
    it('labels the dataset UNAVAILABLE with LEASE_UNAVAILABLE while the lease duration is undecided', async () => {
      const { service, state } = build();
      state.students = [student('s1')];
      const page = await service.preload(req(), T0);
      expect(page.dataset.status).toBe('UNAVAILABLE');
      expect(page.dataset.reasons).toEqual(
        expect.arrayContaining(['LEASE_UNAVAILABLE', 'EXPIRY_POLICY_UNSET']),
      );
      expect(page.dataset.completeness).not.toBe('COMPLETE');
      expect(page.dataset.lease).toMatchObject({
        lease_id: null,
        state: 'UNAVAILABLE',
        token: null,
      });
      expect(state.leases).toHaveLength(0);
      expect(page.dataset.revocation_policy).toBe(
        STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy,
      );
      expect(page.dataset.capacity?.max_rows.students).toBe(1000);
      expect(page.dataset.capacity?.max_bytes).toBeNull();
      expect(typeof page.dataset.source_version).toBe('string');
    });

    it('marks a partial page PARTIAL_PAGE and never COMPLETE until the last page', async () => {
      const { service, state } = build();
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      expect(first.collections.students).toHaveLength(1);
      expect(first.dataset.reasons).toContain('PARTIAL_PAGE');
      expect(first.dataset.status).not.toBe('AVAILABLE');
      expect(first.dataset.completeness).toBe('PARTIAL');
      expect(first.dataset.page_count).toBe(2);
      expect(first.next_cursor).toEqual(expect.any(String));

      const second = await service.preload(
        req({ cursor: first.next_cursor! }),
        later(0.1),
      );
      expect(second.collections.students.map((s) => s.id)).toEqual(['s2']);
      expect(second.dataset.reasons).not.toContain('PARTIAL_PAGE');
      expect(second.next_cursor).toBeNull();
    });

    it('labels a cursor gap STALE when source rows changed between pages', async () => {
      const { service, state } = build();
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      state.students[0].updated_at = later(0.05);
      const gap = await service.preload(
        req({ cursor: first.next_cursor! }),
        later(0.1),
      );
      expect(gap.dataset.status).toBe('STALE');
      expect(gap.dataset.reasons).toContain('CURSOR_GAP');
      expect(gap.collections.students).toEqual([]);
      expect(gap.next_cursor).toBeNull();
    });

    it('refuses full capacity with 422 SYNC.PRELOAD.CAPACITY and an UNAVAILABLE descriptor', async () => {
      const { service, state } = build();
      state.studentCount = 1001;
      await expect(service.preload(req(), T0)).rejects.toMatchObject({
        status: 422,
        response: {
          code: 'SYNC.PRELOAD.CAPACITY',
          details: {
            dataset: expect.objectContaining({
              status: 'UNAVAILABLE',
              reasons: expect.arrayContaining(['CAPACITY_CAP_REACHED']),
              truncated_collections: ['students'],
            }),
          },
        },
      });
    });

    it('answers 403 SYNC.PRELOAD.SCOPE_REVOKED with a STALE descriptor when the school role is removed', async () => {
      const { service, state } = build();
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      state.roles = [];
      await expect(
        service.preload(req({ cursor: first.next_cursor! }), later(0.1)),
      ).rejects.toMatchObject({
        status: 403,
        response: {
          code: 'SYNC.PRELOAD.SCOPE_REVOKED',
          details: {
            dataset: expect.objectContaining({
              status: 'STALE',
              reasons: expect.arrayContaining(['SCOPE_REVOKED']),
            }),
          },
        },
      });
    });

    it('answers 409 SYNC.PRELOAD.SCOPE_NARROWED when a leased role is lost between pages', async () => {
      const { service, state } = build();
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      state.roles = [{ role: APP_ROLES.TEACHER, organization_id: SCHOOL }];
      await expect(
        service.preload(req({ cursor: first.next_cursor! }), later(0.1)),
      ).rejects.toMatchObject({
        status: 409,
        response: { code: 'SYNC.PRELOAD.SCOPE_NARROWED' },
      });
    });

    it('answers 410 SYNC.LEASE.EXPIRED on the next observation past the server expiry, audited once', async () => {
      const { service, state } = build(1);
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      expect(first.dataset.lease?.state).toBe('ACTIVE');
      expect(first.dataset.lease?.token).toEqual(expect.any(String));
      expect(state.audits.map((a) => a.action)).toEqual(['sync.lease.issued']);

      await expect(
        service.preload(req({ cursor: first.next_cursor! }), later(2)),
      ).rejects.toMatchObject({
        status: 410,
        response: {
          code: 'SYNC.LEASE.EXPIRED',
          details: {
            dataset: expect.objectContaining({
              status: 'STALE',
              reasons: expect.arrayContaining(['LEASE_EXPIRED']),
            }),
          },
        },
      });
      expect(state.audits.map((a) => a.action)).toEqual([
        'sync.lease.issued',
        'sync.lease.expired',
      ]);
      expect(state.leases[0].expiry_recorded_at).toEqual(later(2));
    });
  });

  describe('Scenario: an incomplete descriptor blocks preload', () => {
    it('refuses before any domain read when the journey descriptor lacks a revocation policy', async () => {
      const { service, prisma } = build();
      const original = STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy;
      STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy = null;
      try {
        await expect(service.preload(req(), T0)).rejects.toMatchObject({
          response: {
            code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
            missing: ['revocation_policy'],
          },
        });
      } finally {
        STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy = original;
      }
      expect(
        (prisma.organizations as { findFirst: jest.Mock }).findFirst,
      ).not.toHaveBeenCalled();
    });

    it('answers 404 for a dataset outside the closed list before any read', async () => {
      const { service, prisma } = build();
      await expect(
        service.preload(req({ datasetId: 'grades_bundle' }), T0),
      ).rejects.toMatchObject({ status: 404 });
      expect(
        (prisma.user_roles as { findMany: jest.Mock }).findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('Scenario: profile switches never reveal a prior principal', () => {
    it("refuses principal B a cursor minted for principal A's partition", async () => {
      const { service, state } = build();
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      await expect(
        service.preload(
          req({ principalId: B, cursor: first.next_cursor! }),
          later(0.1),
        ),
      ).rejects.toMatchObject({
        response: { code: 'SYNC.CURSOR.RESYNC_REQUIRED' },
      });
    });

    it('refuses a cursor carried across a school switch', async () => {
      const { service, state } = build();
      state.students = [student('s1'), student('s2')];
      const first = await service.preload(req({ limit: 1 }), T0);
      state.roles.push({
        role: APP_ROLES.TEACHER,
        organization_id: OTHER_SCHOOL,
      });
      await expect(
        service.preload(
          req({ schoolId: OTHER_SCHOOL, cursor: first.next_cursor! }),
          later(0.1),
        ),
      ).rejects.toMatchObject({
        response: { code: 'SYNC.CURSOR.RESYNC_REQUIRED' },
      });
    });

    it('predicates every lease query on tenant, school, principal and dataset', async () => {
      const { service, prisma } = build(1);
      await service.preload(req(), T0);
      const leases = prisma.sync_authorization_leases as {
        findFirst: jest.Mock;
        create: jest.Mock;
      };
      for (const [args] of leases.findFirst.mock.calls) {
        expect(args.where).toMatchObject({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          principal_id: A,
          dataset_id: DATASET,
        });
      }
      expect(leases.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: A,
      });
    });

    it('answers the same 404 for a school outside the tenant', async () => {
      const { service } = build();
      await expect(
        service.preload(
          req({ schoolId: '44444444-4444-4444-8444-444444444444' }),
          T0,
        ),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('Scenario: revocation or lease expiry locks; a restart or stale clock cannot prolong', () => {
    const lease = (over: Partial<SyncLeaseRow> = {}): SyncLeaseRow => ({
      id: 'l1',
      issued_at: T0,
      expires_at: later(1),
      revoked_at: null,
      revocation_reason: null,
      expiry_recorded_at: null,
      relationship_version: 'principal',
      ...over,
    });

    it('never shortens a lease on renewal and never renews a revoked or expired one', () => {
      expect(renewedExpiry(lease(), later(0.5), 1)).toEqual(later(1.5));
      // A stale (earlier) clock can only keep the current expiry, never move it.
      expect(renewedExpiry(lease({ expires_at: later(5) }), T0, 1)).toEqual(
        later(5),
      );
      expect(
        renewedExpiry(
          lease({ revoked_at: T0, revocation_reason: 'SCOPE_REVOKED' }),
          T0,
          1,
        ),
      ).toBeNull();
      expect(renewedExpiry(lease(), later(1), 1)).toBeNull();
    });

    it('keeps a recorded expiry terminal even when the clock is set back', () => {
      expect(leaseState(lease({ expiry_recorded_at: later(2) }), T0)).toBe(
        'EXPIRED',
      );
    });

    it('accepts no client clock in the preload query or the renewal body', () => {
      expect(Object.keys(new SyncLeaseRenewDto())).not.toContain('expires_at');
      const query = Object.assign(new SyncDatasetPreloadQueryDto(), {
        school_id: SCHOOL,
      });
      // The only query fields are the school leaf and the bounded keyset page
      // (cursor, limit); no field carries a client clock.
      expect(Object.keys(query).sort()).toEqual([
        'cursor',
        'limit',
        'school_id',
      ]);
    });

    it('renews an active lease monotonically and audits the renewal', async () => {
      const { service, state } = build(1);
      const first = await service.preload(req(), T0);
      const renewed = await service.renewLease(
        first.dataset.lease!.lease_id!,
        A,
        TENANT,
        SCHOOL,
        later(0.5),
      );
      expect(renewed.expires_at).toEqual(later(1.5));
      expect(state.audits.at(-1)).toMatchObject({
        action: 'sync.lease.issued',
        changes: expect.objectContaining({ kind: 'RENEWAL' }),
      });
    });

    it('answers 403 SYNC.LEASE.REVOKED when renewing a revoked lease, audited as sync.lease.revoked', async () => {
      const { service, state } = build(1);
      const first = await service.preload(req(), T0);
      state.roles = [];
      await expect(
        service.renewLease(
          first.dataset.lease!.lease_id!,
          A,
          TENANT,
          SCHOOL,
          later(0.5),
        ),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'SYNC.LEASE.REVOKED' },
      });
      expect(state.leases[0]).toMatchObject({
        revocation_reason: 'SCOPE_REVOKED',
      });
      expect(state.audits.map((a) => a.action)).toContain('sync.lease.revoked');
      await expect(
        service.renewLease(
          first.dataset.lease!.lease_id!,
          A,
          TENANT,
          SCHOOL,
          later(0.6),
        ),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('answers 410 when renewing after the server expiry, whatever the device restart did', async () => {
      const { service } = build(1);
      const first = await service.preload(req(), T0);
      await expect(
        service.renewLease(
          first.dataset.lease!.lease_id!,
          A,
          TENANT,
          SCHOOL,
          later(3),
        ),
      ).rejects.toMatchObject({
        status: 410,
        response: { code: 'SYNC.LEASE.EXPIRED' },
      });
    });

    it("answers 404 when principal B renews principal A's lease", async () => {
      const { service } = build(1);
      const first = await service.preload(req(), T0);
      await expect(
        service.renewLease(
          first.dataset.lease!.lease_id!,
          B,
          TENANT,
          SCHOOL,
          later(0.5),
        ),
      ).rejects.toMatchObject({ status: 404 });
    });

    it('issues no lease and labels LEASE_UNAVAILABLE without a signing key', async () => {
      const { service, state } = build(1, '');
      const page = await service.preload(req(), T0);
      expect(page.dataset.reasons).toContain('LEASE_UNAVAILABLE');
      expect(state.leases).toHaveLength(0);
    });
  });
});
