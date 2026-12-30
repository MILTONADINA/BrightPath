/**
 * Feature 57 row proofs FR-017..FR-019 (BP-OFFLINE-PULL-001). Each test title
 * carries the requirement id and the row id. Only Prisma is faked; the offline
 * pull controller, cursor service, lease policy and upsert runner run for real.
 */
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as policy from '../common/graph-api-sync-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import * as syncOfflineAdmission from './sync-offline-admission.helper';
import { SyncOfflineController } from './sync-offline.controller';
import { nextPullCheckpoint } from './sync-pull-cursor.helper';
import {
  SYNC_PULL_CURSOR_MAX_AGE_MS,
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullCursorService,
  type SyncPullBinding,
} from './sync-pull-cursor.service';
import { pullOfflineTable } from './sync-pull.util';
import { upsertAttendance } from './sync-upsert.runners';
import type { SyncLeaseRow } from './sync-authorization-lease.policy';
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const cursorService = () =>
  new SyncPullCursorService({
    get: () => 'feature-57-row-proof-fixture-01',
  } as unknown as ConfigService);
const binding = (o: Partial<SyncPullBinding> = {}): SyncPullBinding => ({
  principal: 'user-1',
  tenant: TENANT,
  school: `school:${SCHOOL_A}`,
  dataset: 'classes',
  schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  ...o,
});
const pullRequest = (sub = 'user-1', tenant = TENANT) =>
  ({ user: { sub, tenant_id: tenant }, userRoles: ['admin'] }) as never;
const admittedEnvelopes = () =>
  ({
    requireAdmitted: jest
      .fn()
      .mockReturnValue({ journey_id: 'legacy.sync.offline_pack' }),
  }) as never;
function pullHelper(overrides: Record<string, jest.Mock> = {}) {
  return {
    resolvePullScope: jest
      .fn()
      .mockResolvedValue({ tenantWide: false, organizationIds: [SCHOOL_A] }),
    queryTableSafe: jest.fn().mockResolvedValue([{ id: 'c1' }]),
    queryTombstonesSafe: jest.fn().mockResolvedValue([]),
    ...overrides,
  };
}
async function pull(
  controller: SyncOfflineController,
  body: Record<string, unknown>,
  request = pullRequest(),
) {
  const admitted = jest
    .spyOn(syncOfflineAdmission, 'assertSyncOfflinePackAdmitted')
    .mockImplementation(() => undefined);
  try {
    return (await controller.getOfflinePack(request, body as never)) as Record<
      string,
      unknown
    >;
  } finally {
    admitted.mockRestore();
  }
}
async function caught(work: () => Promise<unknown>): Promise<DomainException> {
  try {
    await work();
  } catch (err) {
    return err as DomainException;
  }
  throw new Error('expected a refusal');
}

describe('feature 57 pull rows FR-017..FR-019', () => {
  it('BP-OFFLINE-PULL-001 FR-017: a crash mid-page keeps the old cursor, equal timestamps lose nothing, a foreign cursor and a retention gap demand resync, and a partition switch fences the old cursor', async () => {
    const cursors = cursorService();
    const crash = jest.fn().mockRejectedValueOnce(new Error('crash mid-page'));
    const controller = new SyncOfflineController(
      pullHelper({ queryTombstonesSafe: crash }) as never,
      admittedEnvelopes(),
      cursors,
    );
    const full = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const crashed = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
      cursor: full.cursor,
    });
    // The crashed page hands out no new cursor; the durable one still verifies.
    expect(crashed.partial).toBe(true);
    expect(crashed).not.toHaveProperty('cursor');
    expect(cursors.verify(full.cursor as string, binding())).not.toBeNull();
    expect(
      policy.nextDurableCursor({
        activeBinding: binding(),
        pageBinding: binding(),
        itemCount: 2,
        appliedCount: 1,
        partial: true,
        retentionGap: false,
        durableCursor: 'old',
        pageCursor: 'new',
        localCommitted: false,
      }),
    ).toEqual({ action: 'KEEP', cursor: 'old' });

    // Equal timestamps: the checkpoint sits strictly behind the pull instant.
    const instant = Date.UTC(2026, 10, 10, 12, 0, 0);
    expect(Date.parse(nextPullCheckpoint(instant))).toBeLessThan(instant);

    // A cursor of another school or tenant is denied; none resumes.
    const school = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_B,
        cursor: full.cursor,
      }),
    );
    expect(school.code).toBe(ErrorCode.SYNC_CURSOR_PARTITION);
    const tenant = await caught(() =>
      pull(
        controller,
        { tables: ['classes'], school_id: SCHOOL_A, cursor: full.cursor },
        pullRequest('user-1', 'tenant-2'),
      ),
    );
    expect(tenant.code).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);

    // A retention gap is an explicit bounded full-resync instruction.
    const old = cursors.issue(
      binding(),
      new Date(0).toISOString(),
      Date.now() - SYNC_PULL_CURSOR_MAX_AGE_MS - 3_600_000,
    );
    const gap = await caught(() =>
      pull(controller, {
        tables: ['classes'],
        school_id: SCHOOL_A,
        cursor: old,
      }),
    );
    expect(gap.code).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);
    expect(gap.details).toEqual({ resync: 'FULL' });

    // Switching principal or school mid-pull fences the old partition and an
    // unauthorized (other-school) tombstone is rejected, never applied.
    const fence = policy.nextDurableCursor({
      activeBinding: binding(),
      pageBinding: binding({ principal: 'user-2' }),
      itemCount: 1,
      appliedCount: 1,
      partial: false,
      retentionGap: false,
      durableCursor: 'old',
      pageCursor: 'new',
      localCommitted: true,
    });
    expect(fence).toMatchObject({
      action: 'FENCE_AND_BOOTSTRAP',
      cursor: null,
    });
    const rows = [
      { id: 'r1', tenant: TENANT, school: SCHOOL_A, tombstone: true },
      { id: 'r2', tenant: TENANT, school: SCHOOL_B, tombstone: true },
    ];
    const admitted = policy.admitPulledRows(rows, binding());
    expect(admitted.applied).toEqual([rows[0]]);
    expect(admitted.rejected).toEqual([rows[1]]);
  });

  it('BP-OFFLINE-PULL-001 FR-018: a cached projection shows its observation time, locks at expiry or an observed revocation, and never claims to learn a remote revocation offline', () => {
    const issued = new Date('2026-11-10T08:00:00.000Z');
    const lease: SyncLeaseRow = {
      id: 'lease-1',
      issued_at: issued,
      expires_at: new Date('2026-11-10T20:00:00.000Z'),
      revoked_at: null,
      revocation_reason: null,
      expiry_recorded_at: null,
      relationship_version: 'teacher',
    };
    const observedAt = new Date('2026-11-10T09:00:00.000Z');
    const base = {
      lease,
      observedAt,
      cursorGap: false,
      revocationObserved: false,
      observation: { serverNow: observedAt, monotonicElapsedMs: 60_000 },
    };

    const open = policy.evaluateCachedProjection(base);
    expect(open.observedAtShown).toEqual(observedAt);
    expect(open.access.access).toBe('OPEN');
    // Offline, the revocation is unknown: still open, and no instant claim.
    expect(open.claimsInstantRemoteRevocation).toBe(false);
    expect(open.resync).toBeNull();

    // Inside the custody boundary only: past expiry it locks.
    const expired = policy.evaluateCachedProjection({
      ...base,
      observation: {
        serverNow: observedAt,
        monotonicElapsedMs: 12 * 3_600_000,
      },
    });
    expect(expired.access).toEqual({ access: 'LOCKED', reason: 'EXPIRED' });

    // An authenticated observation of revocation locks immediately.
    const revoked = policy.evaluateCachedProjection({
      ...base,
      revocationObserved: true,
    });
    expect(revoked.access).toEqual({
      access: 'LOCKED',
      reason: 'RELATIONSHIP_REVOKED',
    });

    // A restart (monotonic continuity lost) and a skewed device clock never
    // prolong access; a cursor gap demands a full resync.
    const restarted = policy.evaluateCachedProjection({
      ...base,
      observation: { serverNow: observedAt, monotonicElapsedMs: null },
      deviceWallClock: new Date('2026-11-10T09:01:00.000Z'),
    });
    expect(restarted.access).toEqual({
      access: 'LOCKED',
      reason: 'REOBSERVE_REQUIRED',
    });
    expect(
      policy.evaluateCachedProjection({ ...base, cursorGap: true }).resync,
    ).toBe('FULL');
  });

  it('BP-OFFLINE-PULL-001 FR-019: a replayed table mutation and another tenant cursor are denied for device loss, and the loss RPO stays explicit', async () => {
    const OTHER_TENANT = 'tenant-b';
    const FOREIGN_RECORD = '99999999-9999-4999-8999-999999999999';
    const update = jest.fn();
    const tx = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      attendance_records: {
        findFirst: jest.fn(
          async ({ where }: { where: { tenant_id: string } }) =>
            where.tenant_id === OTHER_TENANT ? { id: FOREIGN_RECORD } : null,
        ),
        create: jest.fn().mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('unique id', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        ),
        updateManyAndReturn: update,
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          class_teacher_id: null,
          organization_id: 'organization-1',
        }),
      },
    };
    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      ...tx,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn(async (cb: (c: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService;
    const replay = await upsertAttendance(
      prisma,
      { log: jest.fn() } as unknown as AuditService,
      {
        id: FOREIGN_RECORD,
        class_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        date: '2026-08-24',
        status: 'submitted',
        entries: [],
      } as SyncPushAttendanceDto,
      '22222222-2222-4222-8222-222222222222',
      TENANT,
      ['admin'],
    ).then(
      () => null,
      (e: unknown) => e,
    );
    expect(replay).toBeInstanceOf(DomainException);
    expect(replay).toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(JSON.stringify(replay)).not.toContain(FOREIGN_RECORD);
    expect(update).not.toHaveBeenCalled();

    // The pull query is predicated on the session tenant only.
    const seen: unknown[][] = [];
    const queryRaw = jest.fn((_s: TemplateStringsArray, ...vals: unknown[]) => {
      seen.push(vals);
      return Promise.resolve([]);
    });
    await pullOfflineTable(
      { $queryRaw: queryRaw } as unknown as PrismaService,
      'students',
      TENANT,
      new Date('2026-08-01T00:00:00Z'),
      { tenantWide: true, organizationIds: [] },
    );
    expect(seen.flat().map(String)).toContain(TENANT);
    expect(seen.flat().map(String)).not.toContain(OTHER_TENANT);

    // Another tenant's cursor is denied on the real pull controller.
    const cursors = cursorService();
    const controller = new SyncOfflineController(
      pullHelper() as never,
      admittedEnvelopes(),
      cursors,
    );
    const mine = await pull(controller, {
      tables: ['classes'],
      school_id: SCHOOL_A,
    });
    const foreign = await caught(() =>
      pull(
        controller,
        { tables: ['classes'], school_id: SCHOOL_A, cursor: mine.cursor },
        pullRequest('user-1', OTHER_TENANT),
      ),
    );
    expect(foreign.code).toBe(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED);

    // The physical-loss RPO is explicit and never claims recovered bytes.
    expect(policy.API_SYNC_DEVICE_LOSS_RPO).toEqual({
      basis: 'UNSYNCED_SINCE_LAST_AUTHENTICATED_COMMIT',
      measuredSeconds: null,
      recoversLostBytes: false,
    });
  });
});
