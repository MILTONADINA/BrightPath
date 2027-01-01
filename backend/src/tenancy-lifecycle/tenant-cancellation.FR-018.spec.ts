/**
 * Feature 36 FR-018 (BP-TENANT-CANCEL-001, BP-TENANT-CANCEL-AC-001,
 * BP-BLUEPRINT-0092-R02-AC-001, BP-BLUEPRINT-0093-R01-AC-001): cancellation is
 * distinct from deletion; periods come only from the approved policy row;
 * replay returns the same cancellation; a failed or unconfigured billing stop
 * keeps an explicit pending state; forbidden edges are refused; nothing is
 * deleted and tenants.status is never flipped.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { TENANT_CANCELLABLE_STATUSES } from '../entitlements/subscription-cancel.helper';
import { TenantCancellationService } from './tenant-cancellation.service';
import {
  UnconfiguredTenantBillingStop,
  type TenantBillingStopPort,
} from './tenant-cancellation.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SUB = '33333333-3333-4333-8333-333333333333';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-11-12T12:00:00Z');
const DAY = 86_400_000;
const allow = () => Promise.resolve();

function makeDb(opts: { status?: string; policy?: boolean } = {}) {
  const cancellations: any[] = [];
  const events: any[] = [];
  const audits: any[] = [];
  const forbidden = jest.fn();
  const policy = {
    id: 'p1',
    tenant_id: TENANT,
    version: 1,
    notice_period_days: 30,
    appeal_period_days: 14,
    reactivation_window_days: 60,
    retained_paths: ['export', 'billing_dispute', 'recovery'],
    state: 'approved',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
  };
  const tx: any = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: TENANT }]),
    tenants: { update: forbidden, updateMany: forbidden, delete: forbidden },
    tenant_subscription: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.id === SUB ? { status: opts.status ?? 'active' } : null,
        ),
      ),
      update: forbidden,
      updateMany: forbidden,
      delete: forbidden,
    },
    tenant_cancellation_policies: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          opts.policy === false || where.version !== 1 ? null : policy,
        ),
      ),
    },
    tenant_cancellations: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(
          cancellations.find(
            (c) => c.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
        ),
      ),
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          cancellations.find((c) =>
            where.id ? c.id === where.id : c.state === where.state,
          ) ?? null,
        ),
      ),
      create: jest.fn(({ data }) => {
        const row = {
          id: `c${cancellations.length + 1}`,
          billing_stop_ref: null,
          ...data,
        };
        cancellations.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }) => {
        const row = cancellations.find(
          (c) =>
            c.id === where.id &&
            c.billing_stop_state === where.billing_stop_state &&
            c.version === where.version,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, {
          billing_stop_state: data.billing_stop_state,
          billing_stop_ref: data.billing_stop_ref,
          billing_stop_attempts: row.billing_stop_attempts + 1,
          version: row.version + 1,
        });
        return Promise.resolve({ count: 1 });
      }),
      delete: forbidden,
      deleteMany: forbidden,
    },
    tenant_cancellation_events: {
      create: jest.fn(({ data }) => {
        events.push(data);
        return Promise.resolve(data);
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
      deleteMany: forbidden,
    },
  };
  const prisma: any = { $transaction: (fn: (t: any) => unknown) => fn(tx) };
  return { prisma, cancellations, events, audits, forbidden };
}

const dto = (over: Record<string, unknown> = {}) => ({
  subscription_id: SUB,
  policy_version: 1,
  requested_effective_at: '2026-11-13T00:00:00Z',
  reason: 'Controlled release ended',
  intent_id: 'cancel-1',
  ...over,
});

describe('FR-018 tenant cancellation', () => {
  it('BP-TENANT-CANCEL-001 FR-018: records notice, appeal, effective time, retained paths and reactivation from the policy; no deletion', async () => {
    const db = makeDb();
    const row = await new TenantCancellationService(
      db.prisma,
      new UnconfiguredTenantBillingStop(),
    ).cancel(TENANT, ACTOR, dto(), allow, NOW);
    expect(row.notice_ends_at.getTime()).toBe(NOW.getTime() + 30 * DAY);
    expect(row.appeal_ends_at.getTime()).toBe(NOW.getTime() + 14 * DAY);
    expect(row.effective_at.getTime()).toBe(NOW.getTime() + 30 * DAY);
    expect(row.reactivation_eligible_until.getTime()).toBe(
      row.effective_at.getTime() + 60 * DAY,
    );
    expect(row.retained_paths).toEqual([
      'export',
      'billing_dispute',
      'recovery',
    ]);
    expect(db.forbidden).not.toHaveBeenCalled();
  });

  it('BP-TENANT-CANCEL-001 FR-018: refuses when no approved policy row exists (O-36-1, deny by default)', async () => {
    const db = makeDb({ policy: false });
    await expect(
      new TenantCancellationService(
        db.prisma,
        new UnconfiguredTenantBillingStop(),
      ).cancel(TENANT, ACTOR, dto(), allow, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_CANCELLATION_POLICY_UNAVAILABLE,
    });
    expect(db.cancellations).toHaveLength(0);
  });

  it.each(['suspended', 'expired', 'cancelled'])(
    'BP-TENANT-CANCEL-001 FR-018: refuses the forbidden edge from %s (never laundered)',
    async (status) => {
      expect(TENANT_CANCELLABLE_STATUSES).not.toContain(status);
      const db = makeDb({ status });
      await expect(
        new TenantCancellationService(
          db.prisma,
          new UnconfiguredTenantBillingStop(),
        ).cancel(TENANT, ACTOR, dto(), allow, NOW),
      ).rejects.toMatchObject({
        code: ErrorCode.TENANT_CANCELLATION_STATUS_REFUSED,
      });
    },
  );

  it('BP-TENANT-CANCEL-001 FR-018: an unconfigured stop stays explicit pending; replay returns the same cancellation and retries the stop', async () => {
    const db = makeDb();
    const port: TenantBillingStopPort = {
      stop: jest
        .fn()
        .mockResolvedValueOnce({ outcome: 'not_configured' })
        .mockResolvedValueOnce({ outcome: 'stopped', ref: 'stop-9' }),
    };
    const svc = new TenantCancellationService(db.prisma, port);
    const first = await svc.cancel(TENANT, ACTOR, dto(), allow, NOW);
    expect(first.billing_stop_state).toBe('pending');
    const again = await svc.cancel(TENANT, ACTOR, dto(), allow, NOW);
    expect(again.id).toBe(first.id);
    expect(again.billing_stop_state).toBe('stopped');
    expect((port.stop as jest.Mock).mock.calls[0][0].effectId).toBe(
      (port.stop as jest.Mock).mock.calls[1][0].effectId,
    );
    expect(db.cancellations).toHaveLength(1);
  });

  it('BP-TENANT-CANCEL-001 FR-018: a throwing adapter leaves pending; an indeterminate stop is never re-sent', async () => {
    const db = makeDb();
    const port: TenantBillingStopPort = {
      stop: jest
        .fn()
        .mockRejectedValueOnce(new Error('down'))
        .mockResolvedValueOnce({ outcome: 'indeterminate', ref: null }),
    };
    const svc = new TenantCancellationService(db.prisma, port);
    expect(
      (await svc.cancel(TENANT, ACTOR, dto(), allow, NOW)).billing_stop_state,
    ).toBe('pending');
    expect(
      (await svc.cancel(TENANT, ACTOR, dto(), allow, NOW)).billing_stop_state,
    ).toBe('indeterminate');
    await svc.cancel(TENANT, ACTOR, dto(), allow, NOW);
    expect(port.stop).toHaveBeenCalledTimes(2);
  });

  it('BP-TENANT-CANCEL-001 FR-018: a second open cancellation is refused; a reused intent with another request is refused', async () => {
    const db = makeDb();
    const svc = new TenantCancellationService(
      db.prisma,
      new UnconfiguredTenantBillingStop(),
    );
    await svc.cancel(TENANT, ACTOR, dto(), allow, NOW);
    await expect(
      svc.cancel(TENANT, ACTOR, dto({ intent_id: 'cancel-2' }), allow, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_CANCELLATION_CONFLICT });
    await expect(
      svc.cancel(
        TENANT,
        ACTOR,
        dto({ reason: 'Something else entirely' }),
        allow,
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_INTENT_CONFLICT });
  });

  it('BP-TENANT-CANCEL-001 FR-018: writes append-only facts and audit rows and never deletes or clears audit', async () => {
    const db = makeDb();
    await new TenantCancellationService(
      db.prisma,
      new UnconfiguredTenantBillingStop(),
    ).cancel(TENANT, ACTOR, dto(), allow, NOW);
    expect(db.events.map((e) => e.fact)).toEqual([
      'requested',
      'billing_stop_pending',
    ]);
    expect(db.audits.map((a) => a.action)).toEqual([
      'TENANT_CANCEL',
      'TENANT_CANCEL_BILLING_STOP',
    ]);
    expect(db.forbidden).not.toHaveBeenCalled();
  });
});
