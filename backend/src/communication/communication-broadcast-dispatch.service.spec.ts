import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { BROADCAST_EXCLUDED_STATUSES } from './communication-broadcast-dispatch.util';

const T = 'tenant-1';
const O = 'organization-1';
const CAPABILITIES = ['admin', 'principal'] as const;

describe('CommunicationBroadcastDispatchService', () => {
  let service: CommunicationBroadcastDispatchService;
  let prisma: {
    profiles: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    organizations: { findFirst: jest.Mock; findMany: jest.Mock };
    broadcast_logs: { create: jest.Mock; findFirst: jest.Mock };
    // INV-CONC-001: the log claim now runs inside an interactive transaction
    // that takes an advisory lock on the natural key first.
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let notifications: { createBulkNotifications: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(
              args.where.user_id ? [{ role: 'admin', organization_id: O }] : [],
            ),
          ),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: O }),
        // A same-row regression that lets the unrelated student@foreign row
        // donate scope becomes ambiguous here and must fail this suite.
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: O }, { id: 'organization-foreign' }]),
      },
      broadcast_logs: {
        create: jest.fn().mockResolvedValue({ id: 'b-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    notifications = {
      createBulkNotifications: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationBroadcastDispatchService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: notifications },
      ],
    }).compile();
    service = module.get(CommunicationBroadcastDispatchService);
  });

  afterEach(() => jest.clearAllMocks());

  it('fails closed without a tenant (no log, no dispatch)', async () => {
    const res = await service.dispatch({
      tenant_id: '',
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hi',
      recipient_type: 'all',
    });
    expect(res).toEqual({ id: null, status: 'failed', recipientCount: 0 });
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
    expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
  });

  it('type=all dispatches to every tenant profile + logs (tenant-scoped)', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([
      { id: 'u-1' },
      { id: 'u-2' },
    ]);
    const res = await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hello',
      recipient_type: 'all',
    });
    expect(prisma.profiles.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: O,
      status: { notIn: BROADCAST_EXCLUDED_STATUSES },
      archived_at: null,
    });
    // forwards the JWT tenant to the (re-validating) notification service
    const [items, tenantArg] =
      notifications.createBulkNotifications.mock.calls[0];
    expect(tenantArg).toBe(T);
    expect(items).toHaveLength(2);
    // R44: every announcement item carries category:'announcement' so a
    // recipient who set announcement_notifications=false is honored downstream
    // (applyPreferences keys the opt-out off the category).
    for (const item of items) {
      expect(item.category).toBe('announcement');
    }
    expect(prisma.broadcast_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: O,
      recipient_count: 2,
      // queued, not confirmed delivered — see the persist-before-deliver test
      sent_count: 0,
      initiated_by: 's-1',
    });
    expect(res).toEqual({ id: 'b-1', status: 'queued', recipientCount: 2 });
  });

  it('records recipient_count but NOT sent_count before delivery is confirmed (R7-18)', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([
      { id: 'u-1' },
      { id: 'u-2' },
      { id: 'u-3' },
    ]);
    const res = await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hello',
      recipient_type: 'all',
    });
    const { data } = prisma.broadcast_logs.create.mock.calls[0][0];
    // audience is recorded...
    expect(data.recipient_count).toBe(3);
    // ...but delivery is fan-out-and-forget, so we must not claim a send count
    // (createBulkNotifications returns void and swallows per-recipient failures)
    expect(data.sent_count).toBe(0);
    expect(data.sent_at).toBeNull();
    // and the caller is told it is queued, not sent
    expect(res.status).toBe('queued');
    expect(res.recipientCount).toBe(3);
  });

  it('type=role resolves user ids from tenant-scoped user_roles, then filters out inactive profiles', async () => {
    prisma.user_roles.findMany.mockImplementation((args) =>
      Promise.resolve(
        args.where.user_id
          ? [{ role: 'admin', organization_id: O }]
          : [
              { id: 'r-1', user_id: 'u-1' },
              { id: 'r-2', user_id: 'u-1' },
              { id: 'r-3', user_id: 'u-3' },
            ],
      ),
    );
    // R69: only u-1 is active; u-3 is suspended/archived → excluded.
    prisma.profiles.findMany.mockResolvedValueOnce([{ id: 'u-1' }]);
    await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hi',
      recipient_type: 'role',
      filter_ids: ['teacher'],
    });
    expect(prisma.user_roles.findMany.mock.calls[1][0].where).toEqual({
      tenant_id: T,
      OR: [{ organization_id: O }, { organization_id: null }],
      role: { in: ['teacher'] },
    });
    // R69: the role branch applies the SAME status/archived filter as 'all'.
    expect(prisma.profiles.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['u-1', 'u-3'] },
      tenant_id: T,
      organization_id: O,
      status: { notIn: BROADCAST_EXCLUDED_STATUSES },
      archived_at: null,
    });
    expect(
      prisma.broadcast_logs.create.mock.calls[0][0].data.recipient_count,
    ).toBe(1);
  });

  // ── Locking tests: the audience must be resolved in FULL (cursor-paged),
  // never capped at a page size, or recipients past the cap are both
  // undercounted AND silently never delivered the broadcast. ────────────────
  it('type=all resolves an OVER-CAP audience in full via cursor paging (no take cap on the audience)', async () => {
    // First page is a FULL page (=== page size) → the walk must continue;
    // second page is short → the walk stops. Total audience = 1000 + 3.
    const page1 = Array.from({ length: 1000 }, (_, i) => ({ id: `u-${i}` }));
    const page2 = [{ id: 'u-a' }, { id: 'u-b' }, { id: 'u-c' }];
    prisma.profiles.findMany
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);

    await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hello everyone',
      recipient_type: 'all',
    });

    // Paged: exactly two findMany calls, each capped by an explicit `take`.
    expect(prisma.profiles.findMany).toHaveBeenCalledTimes(2);
    for (const call of prisma.profiles.findMany.mock.calls) {
      expect(typeof call[0].take).toBe('number');
      expect(call[0].take).toBeLessThanOrEqual(1000);
      expect(call[0].where).toMatchObject({
        tenant_id: T,
        organization_id: O,
        status: { notIn: BROADCAST_EXCLUDED_STATUSES },
        archived_at: null,
      });
    }
    // R76: keyset — page 1 has no id predicate; page 2 seeks id > last of page 1.
    expect(prisma.profiles.findMany.mock.calls[0][0].where.id).toBeUndefined();
    expect(prisma.profiles.findMany.mock.calls[1][0].where.id).toEqual({
      gt: 'u-999',
    });

    // recipient_count equals the TRUE audience size (1003), not a capped page.
    expect(
      prisma.broadcast_logs.create.mock.calls[0][0].data.recipient_count,
    ).toBe(1003);

    // …and every one of the 1003 recipients is actually delivered to (batched,
    // never dropped): sum of all batch sizes across the send calls.
    const delivered = notifications.createBulkNotifications.mock.calls.reduce(
      (n, call) => n + call[0].length,
      0,
    );
    expect(delivered).toBe(1003);
  });

  it('type=role paged resolution de-dups across pages and never caps the audience', async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      id: `r-${i}`,
      user_id: `u-${i}`,
    }));
    // second page repeats u-0 (dup) and adds one new user → distinct = 1001
    const page2 = [
      { id: 'r-x', user_id: 'u-0' },
      { id: 'r-y', user_id: 'u-new' },
    ];
    let audiencePage = 0;
    prisma.user_roles.findMany.mockImplementation((args) => {
      if (args.where.user_id) {
        return Promise.resolve([{ role: 'admin', organization_id: O }]);
      }
      return Promise.resolve(audiencePage++ === 0 ? page1 : page2);
    });
    // R69: all 1001 distinct users are active → the status filter keeps them all.
    prisma.profiles.findMany.mockResolvedValueOnce([
      ...Array.from({ length: 1000 }, (_, i) => ({ id: `u-${i}` })),
      { id: 'u-new' },
    ]);

    await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'staff notice',
      recipient_type: 'role',
      filter_ids: ['teacher'],
    });

    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(3);
    for (const call of prisma.user_roles.findMany.mock.calls.slice(1)) {
      expect(typeof call[0].take).toBe('number');
      expect(call[0].take).toBeLessThanOrEqual(1000);
    }
    expect(prisma.user_roles.findMany.mock.calls[2][0].where.id).toEqual({
      gt: 'r-999',
    });
    // 1000 from page1 + 1 new from page2, u-0 de-duplicated
    expect(
      prisma.broadcast_logs.create.mock.calls[0][0].data.recipient_count,
    ).toBe(1001);
  });

  it('idempotency: a recent matching log short-circuits (no 2nd fan-out or log)', async () => {
    prisma.broadcast_logs.findFirst.mockResolvedValueOnce({
      id: 'b-existing',
      recipient_count: 7,
    });
    const res = await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hello',
      recipient_type: 'all',
    });
    // dedup keyed on tenant + type + content + initiator within a 60s window
    expect(
      prisma.broadcast_logs.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: O,
      broadcast_type: 'all',
      content: 'hello',
      initiated_by: 's-1',
    });
    expect(
      prisma.broadcast_logs.findFirst.mock.calls[0][0].where.created_at.gte,
    ).toBeInstanceOf(Date);
    // returns the existing log; no 2nd dispatch or log row
    expect(res).toEqual({
      id: 'b-existing',
      status: 'queued',
      recipientCount: 7,
    });
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
  });

  it('explicit ids path counts and dispatches only active tenant profiles', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([{ id: 'u-local' }]);
    const res = await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hi',
      recipient_type: 'individual',
      filter_ids: ['u-local', 'u-foreign', 'u-local'],
    });
    expect(prisma.profiles.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['u-local', 'u-foreign'] },
        tenant_id: T,
        organization_id: O,
        status: { notIn: BROADCAST_EXCLUDED_STATUSES },
        archived_at: null,
      },
      select: { id: true },
      take: 2,
    });
    expect(notifications.createBulkNotifications.mock.calls[0][0]).toHaveLength(
      1,
    );
    expect(
      prisma.broadcast_logs.create.mock.calls[0][0].data.recipient_count,
    ).toBe(1);
    expect(res.recipientCount).toBe(1);
    expect(res.status).toBe('queued');
  });

  // ── Defect 1: the 60s dedup must key on the AUDIENCE, not just type +
  // content. all_parents and all_staff both arrive as type 'role' with the
  // same text, differing only by filter_ids — the staff broadcast must NOT be
  // suppressed as a duplicate of the parent one. ────────────────────────────
  it('does NOT dedup two different audiences (role:parent then role:teacher) with identical text', async () => {
    // No prior log matches either audience fingerprint.
    prisma.broadcast_logs.findFirst.mockResolvedValue(null);
    prisma.broadcast_logs.create
      .mockResolvedValueOnce({ id: 'b-parents' })
      .mockResolvedValueOnce({ id: 'b-staff' });
    let audienceCall = 0;
    prisma.user_roles.findMany.mockImplementation((args) => {
      if (args.where.user_id) {
        return Promise.resolve([{ role: 'admin', organization_id: O }]);
      }
      return Promise.resolve(
        audienceCall++ === 0
          ? [{ id: 'r-1', user_id: 'u-parent' }]
          : [{ id: 'r-2', user_id: 'u-staff' }],
      );
    });
    // R69: both resolved users are active.
    prisma.profiles.findMany
      .mockResolvedValueOnce([{ id: 'u-parent' }])
      .mockResolvedValueOnce([{ id: 'u-staff' }]);

    const parents = await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'School closes early today.',
      recipient_type: 'role',
      filter_ids: ['parent'],
    });
    const staff = await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'School closes early today.',
      recipient_type: 'role',
      filter_ids: ['teacher'],
    });

    // Distinct audience fingerprints are persisted on `subject`…
    expect(prisma.broadcast_logs.create.mock.calls[0][0].data.subject).toBe(
      'role:parent',
    );
    expect(prisma.broadcast_logs.create.mock.calls[1][0].data.subject).toBe(
      'role:teacher',
    );
    // …and the dedup lookup includes that fingerprint, so staff is NOT matched
    // against the parent broadcast. (Each dispatch looks up twice now: the
    // cheap pre-check and the re-check inside the advisory-locked claim, so
    // assert on the LAST lookup — the staff claim.)
    expect(
      prisma.broadcast_logs.findFirst.mock.calls.at(-1)?.[0].where.subject,
    ).toBe('role:teacher');
    // BOTH broadcasts dispatch — the second is never suppressed.
    expect(prisma.broadcast_logs.create).toHaveBeenCalledTimes(2);
    expect(notifications.createBulkNotifications).toHaveBeenCalledTimes(2);
    expect(staff.id).toBe('b-staff');
    expect(parents.id).toBe('b-parents');
  });

  // ── Defect 2: a suspended/deactivated profile must be excluded from the
  // 'all' audience so a disabled account is never notified. ──────────────────
  it("excludes non-active profiles from the 'all' audience via a status filter", async () => {
    await service.dispatch({
      tenant_id: T,
      capability_roles: CAPABILITIES,
      sender_id: 's-1',
      message: 'hello everyone',
      recipient_type: 'all',
    });
    const where = prisma.profiles.findMany.mock.calls[0][0].where;
    expect(where.status).toEqual({ notIn: BROADCAST_EXCLUDED_STATUSES });
    expect(where.archived_at).toBeNull();
    // sanity: the excluded set covers suspended + deactivated accounts.
    expect(BROADCAST_EXCLUDED_STATUSES).toEqual(
      expect.arrayContaining(['suspended', 'deactivated']),
    );
  });

  it('derives one school from the same ADMIN/PRINCIPAL role row and binds the complete dispatch', async () => {
    prisma.user_roles.findMany.mockImplementation(async (args) => {
      if (args.where.user_id === 's-1') {
        return [
          { role: 'admin', organization_id: O },
          { role: 'student', organization_id: 'organization-foreign' },
        ];
      }
      return [];
    });
    prisma.profiles.findMany.mockResolvedValueOnce([{ id: 'u-local' }]);

    await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      capability_roles: CAPABILITIES,
      message: 'School-only notice',
      recipient_type: 'all',
    });

    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: O, tenant_id: T },
      select: { id: true },
    });
    expect(prisma.profiles.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: T,
      organization_id: O,
    });
    expect(prisma.broadcast_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: O,
    });
  });

  it('fails closed when neither a derived nor trusted organization is present', async () => {
    const result = await service.dispatch({
      tenant_id: T,
      sender_id: 's-1',
      capability_roles: [],
      message: 'Must not escape',
      recipient_type: 'all',
    });

    expect(result).toEqual({ id: null, status: 'failed', recipientCount: 0 });
    expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
    expect(notifications.createBulkNotifications).not.toHaveBeenCalled();
  });
});
