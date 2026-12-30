/**
 * Feature 27 (BPA-OFFLINE-BOUNDARIES) D5 backend acceptance cases. One case per
 * Test Coverage Map D5 JEST-CASE row (MARKETING, NATIVE, PORTAL); the PWA D5
 * row is a Playwright case owned by the portal group. Each case drives the
 * real backend boundary (policy helpers, boundary manifest, sync controllers)
 * against the compiled FIRST_SCHOOL_PORTAL_V1 profile, with only the Prisma /
 * domain services stubbed so any business read or write would be observed.
 */
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
  mayMarketingCache,
  mayPortalPersist,
  marketingWorkerAllowed,
  portalReplayAllowed,
} from './graph-offline-boundaries-policy.helper';
import {
  nativeMayQueue,
  nativeOfflineOperationIds,
  nativeOperationState,
} from './graph-offline-boundaries-journeys.helper';
import { OfflineBoundariesHelper } from '../offline/offline-boundaries.helper';
import { SyncController } from '../sync/sync.controller';
import { SyncRecordController } from '../sync/sync-record.controller';
import { SyncOfflineController } from '../sync/sync-offline.controller';
import { ALLOWED_SYNC_TABLES } from '../sync/sync-helper.service';
import { syncReplayAdmitted } from '../sync/sync-offline-admission.helper';

const V1 = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY;
const DISABLED = {
  status: 404,
  response: { code: 'RELEASE.OPERATION.DISABLED' },
};
const NOW = new Date('2026-11-12T00:00:00.000Z');

function stubs() {
  const prisma = { surface_offline_boundary: { findMany: jest.fn() } };
  const upsert = { upsert: jest.fn() };
  const helper = {
    queryTableSafe: jest.fn(),
    queryTombstonesSafe: jest.fn(),
    softDeleteSafe: jest.fn(),
  };
  const deleteAuthz = { assertCanDelete: jest.fn() };
  return { prisma, upsert, helper, deleteAuthz };
}

const staff = {
  user: { sub: 'user-1', tenant_id: 'tenant-1' },
  userRoles: ['teacher'],
} as never;

describe('feature 27 acceptance (D5, backend lanes)', () => {
  it('acceptance: BP-MARKETING-OFFLINE-BOUNDARY-AC-001: A marketing service worker may retain approved content-addressed public assets but cannot cache', async () => {
    const { prisma } = stubs();
    // Given the marketing surface under the compiled profile (no approved
    // manifest in V1, O-27-2): no worker ships and the manifest retains nothing.
    expect(marketingWorkerAllowed(V1)).toBe(false);
    const manifest = await new OfflineBoundariesHelper(
      prisma as never,
    ).manifest('marketing', NOW);
    expect(manifest).toMatchObject({
      surface: 'marketing',
      retains_nothing: true,
      journeys: [],
    });
    expect(prisma.surface_offline_boundary.findMany).not.toHaveBeenCalled();

    // With an approved manifest of content-addressed public assets...
    const asset = '/_next/static/chunks/main-9f2c4e1ab7d3.js';
    const approved: OfflineBoundaryProfile = {
      ...V1,
      marketingAssetManifest: [asset],
    };
    const publicAsset = {
      method: 'GET',
      path: asset,
      requestHeaders: {},
      status: 200,
      responseHeaders: {
        'cache-control': 'public, max-age=31536000, immutable',
      },
    };
    // ...the approved asset may be retained...
    expect(mayMarketingCache(publicAsset, approved)).toEqual({ allowed: true });
    // ...but an authenticated or tenant-bearing response reached through an
    // incidental URL (redirect, deep link, mis-routed path) never is.
    const incidental = [
      { ...publicAsset, path: '/portal/dashboard', mode: 'navigate' },
      { ...publicAsset, requestHeaders: { Authorization: 'Bearer x' } },
      { ...publicAsset, requestHeaders: { cookie: 'bp_session=1' } },
      { ...publicAsset, responseHeaders: { 'Set-Cookie': 'bp_session=1' } },
      { ...publicAsset, responseHeaders: { 'x-tenant-id': 'tenant-1' } },
      // The backend sends this on every authenticated API response (app-setup.ts).
      {
        ...publicAsset,
        responseHeaders: {
          'Cache-Control':
            'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      },
      { ...publicAsset, path: '/api/v1/students' },
      { ...publicAsset, path: '/_next/static/chunks/main.js' },
    ];
    for (const candidate of incidental) {
      expect(mayMarketingCache(candidate, approved).allowed).toBe(false);
    }
  });

  it('acceptance: BP-NATIVE-OFFLINE-BOUNDARY-AC-001: Flutter installation cannot enable every offline route', async () => {
    const { prisma, upsert, helper, deleteAuthz } = stubs();
    const record = new SyncRecordController(
      helper as never,
      upsert as never,
      deleteAuthz as never,
    );
    const pack = new SyncOfflineController(helper as never);

    // An installed app on FIRST_SCHOOL_PORTAL_V1 reaches no offline route:
    // every allowlisted record type and the offline pack are disabled before
    // any read or write.
    for (const table of ALLOWED_SYNC_TABLES) {
      await expect(
        record.syncRecordCreate(staff, { table }, { id: 'r1' } as never),
      ).rejects.toMatchObject(DISABLED);
    }
    await expect(
      pack.getOfflinePack(staff, { tables: ['students', 'classes'] } as never),
    ).rejects.toMatchObject(DISABLED);
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(helper.queryTableSafe).not.toHaveBeenCalled();
    const manifest = await new OfflineBoundariesHelper(
      prisma as never,
    ).manifest('native', NOW);
    expect(manifest.journeys).toEqual([]);
    expect(prisma.surface_offline_boundary.findMany).not.toHaveBeenCalled();

    // A profile whose exact evidence proves attendance capture/commit offline
    // and separately admits payment settlement (online, provider effect).
    const proven: OfflineBoundaryProfile = {
      ...V1,
      nativeOperations: [
        {
          catalogueOperationId: 'attendance.capture.commit',
          offline: true,
          effectfulProvider: false,
        },
        {
          catalogueOperationId: 'payment.settlement.initiate',
          offline: false,
          effectfulProvider: true,
        },
      ],
    };
    // Attendance works offline and queues an allowlisted operation record.
    expect(
      nativeOperationState('attendance.capture.commit', false, proven),
    ).toBe('ready');
    expect(syncReplayAdmitted('attendance_records', proven)).toBe(true);
    // Installing the app enables no other offline route.
    expect(
      ALLOWED_SYNC_TABLES.filter((t) => syncReplayAdmitted(t, proven)),
    ).toEqual(['attendance_records']);
    expect(nativeOfflineOperationIds(proven)).toEqual([
      'attendance.capture.commit',
    ]);
    // The admitted settlement requires connectivity and is never queued.
    expect(
      nativeOperationState('payment.settlement.initiate', false, proven),
    ).toBe('needs_connection');
    expect(nativeMayQueue('payment.settlement.initiate', proven)).toEqual({
      allowed: false,
      reason: 'provider_effect_never_queued',
    });
    // An unadmitted settlement is unavailable online and offline.
    expect(nativeOperationState('payment.settlement.initiate', true, V1)).toBe(
      'absent',
    );
    expect(nativeOperationState('payment.settlement.initiate', false, V1)).toBe(
      'absent',
    );
  });

  it('acceptance: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data', async () => {
    const { prisma, upsert } = stubs();
    const scope = {
      principalId: 'user-1',
      tenantId: 'tenant-1',
      organizationId: 'school-1',
      workflowId: 'attendance.mark',
    };
    // A workflow without custody approval persists no business data.
    expect(mayPortalPersist(scope, 'attendance.draft', V1)).toEqual({
      allowed: false,
      reason: 'no_custody_approval',
    });
    // A second workflow with one approved draft class may hold only that class,
    // only when bound to one principal, tenant and school.
    const approved: OfflineBoundaryProfile = {
      ...V1,
      portalCustodyApprovals: [
        {
          workflowId: 'report.comment',
          dataClass: 'report.comment.draft',
          kind: 'retained_draft',
          maxAgeHours: 24,
        },
      ],
    };
    const draftScope = { ...scope, workflowId: 'report.comment' };
    expect(
      mayPortalPersist(draftScope, 'report.comment.draft', approved),
    ).toEqual({
      allowed: true,
    });
    expect(
      mayPortalPersist(draftScope, 'grades.export', approved).allowed,
    ).toBe(false);
    expect(
      mayPortalPersist(
        { ...draftScope, organizationId: '' },
        'report.comment.draft',
        approved,
      ).allowed,
    ).toBe(false);
    // After reconnect no general mutation is replayed: the portal keeps no
    // queue, and the legacy generic replay route refuses every record type
    // (including the old queue's arbitrary targets) before any write.
    expect(portalReplayAllowed()).toBe(false);
    // Stage-3 feature 57 merge: POST /sync/:table reads no table, body or
    // service; whatever record type is requested it answers DISABLED.
    const legacy = new SyncController();
    for (const table of [...ALLOWED_SYNC_TABLES, 'messages', 'invoices']) {
      let refused: unknown;
      try {
        legacy.refuseTableEnvelope();
      } catch (e) {
        refused = e;
      }
      expect({ table, refused }).toMatchObject({ table, refused: DISABLED });
    }
    expect(upsert.upsert).not.toHaveBeenCalled();
    const manifest = await new OfflineBoundariesHelper(
      prisma as never,
    ).manifest('portal', NOW);
    expect(manifest.retains_nothing).toBe(true);
    expect(prisma.surface_offline_boundary.findMany).not.toHaveBeenCalled();
  });
});
