import { ConfigService } from '@nestjs/config';
import { EventFeedCursorService } from '../../events/event-feed-cursor.service';
import {
  EMPTY_PUSH_DELIVERY_STATE,
  applyPushDeliveryEvent,
  describePushDelivery,
  type PushDeliveryEvent,
} from './push-delivery-state.helper';
import {
  bindingMayWake,
  buildWakeHint,
  isMinimumContent,
  minimumWakeData,
  type DeviceBinding,
  type WakeEventClass,
} from './push-wake-hint.helper';

/**
 * US-26.5: events are caught up from a durable scoped cursor; push is only a
 * wake hint (composes the event-feed cursor codec, FR-027/028 and FR-029).
 */

// INV-VERIFY-081 (hermetic env): ConfigService prefers process.env, so the
// ambient key is cleared and the test key is passed explicitly.
const config = () =>
  new ConfigService({ SUPABASE_JWT_SECRET: 'us-26-5-test-only-key' });
const now = Date.parse('2026-11-12T10:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
const savedSecret = process.env.SUPABASE_JWT_SECRET;
beforeEach(() => {
  delete process.env.SUPABASE_JWT_SECRET;
});
afterEach(() => {
  if (savedSecret === undefined) delete process.env.SUPABASE_JWT_SECRET;
  else process.env.SUPABASE_JWT_SECRET = savedSecret;
});

describe('US-26.5 durable scoped cursor (BP-EVENT-FEED-READ-AC-001, 0061-R01, 0409-R01/R02)', () => {
  it('a cursor issued on instance A survives a restart and is accepted on instance B', () => {
    const instanceA = new EventFeedCursorService(config());
    const token = instanceA.encode('tenant-a', 'user-1', 41n, now);
    const restartedB = new EventFeedCursorService(config());
    expect(
      restartedB.decode(token, 'tenant-a', 'user-1', now + 60_000),
    ).toEqual({
      cursor: 41n,
      issuedAtMs: now,
    });
  });

  it.each<[string, string, string]>([
    ['another tenant', 'tenant-b', 'user-1'],
    ['another principal in the same tenant', 'tenant-a', 'user-2'],
  ])(
    'a cursor swapped to %s is denied without disclosing anything',
    (_l, tenant, user) => {
      const svc = new EventFeedCursorService(config());
      const token = svc.encode('tenant-a', 'user-1', 7n, now);
      expect(svc.decode(token, tenant, user, now)).toBeNull();
    },
  );

  it('a tampered cursor is denied', () => {
    const svc = new EventFeedCursorService(config());
    const bytes = Buffer.from(
      svc.encode('tenant-a', 'user-1', 7n, now),
      'base64url',
    );
    bytes[bytes.length - 1] ^= 0x01;
    expect(
      svc.decode(bytes.toString('base64url'), 'tenant-a', 'user-1', now),
    ).toBeNull();
  });

  it('a cursor beyond retention or from the future resolves to an explicit resync, not data', () => {
    const svc = new EventFeedCursorService(config());
    const old = svc.encode('tenant-a', 'user-1', 7n, now - 8 * DAY);
    const future = svc.encode('tenant-a', 'user-1', 7n, now + DAY);
    // null is mapped by EventsService to resync_required: true + fresh anchor.
    expect(svc.decode(old, 'tenant-a', 'user-1', now)).toBeNull();
    expect(svc.decode(future, 'tenant-a', 'user-1', now)).toBeNull();
  });

  it('the opaque cursor carries no readable tenant, principal or position', () => {
    const svc = new EventFeedCursorService(config());
    const raw = Buffer.from(
      svc.encode('tenant-sensitive', 'user-sensitive', 1234n, now),
      'base64url',
    ).toString('latin1');
    expect(raw).not.toContain('tenant-sensitive');
    expect(raw).not.toContain('user-sensitive');
    expect(raw).not.toContain('1234');
  });
});

describe('US-26.5 push is a minimum-content wake hint (BP-PUSH-WAKE-AC-001, 0293-R01)', () => {
  const enabled = new Set<WakeEventClass>(['attendance']);

  it('sends nothing for a class the profile does not enable (O-26-2: none by default)', () => {
    expect(buildWakeHint('attendance', 'hint-1', new Set())).toBeNull();
    expect(buildWakeHint('not-a-class', 'hint-1', enabled)).toBeNull();
  });

  it('a wake payload carries no learner or message content, so it cannot be rendered as truth', () => {
    const hint = buildWakeHint('attendance', 'hint-1', enabled);
    expect(hint).toEqual({
      kind: 'wake',
      category: 'attendance',
      notificationId: 'hint-1',
    });
    expect(isMinimumContent(hint as unknown as Record<string, unknown>)).toBe(
      true,
    );
    expect(
      isMinimumContent({
        ...minimumWakeData('grade', 'h'),
        title: 'Grade posted for Amina',
      }),
    ).toBe(false);
    expect(
      isMinimumContent({
        ...minimumWakeData('grade', 'h'),
        tenantId: 'tenant-a',
      }),
    ).toBe(false);
  });

  const bound: DeviceBinding = {
    principalId: 'p1',
    tenantId: 'tenant-a',
    environment: 'staging',
    unbound: false,
  };

  it.each<
    [
      string,
      Partial<{ principalId: string; tenantId: string; environment: string }>,
      Partial<DeviceBinding>,
    ]
  >([
    ['wrong principal', { principalId: 'p2' }, {}],
    ['token reused from another tenant', { tenantId: 'tenant-b' }, {}],
    [
      'token reused from another environment',
      { environment: 'production' },
      {},
    ],
    ['logged out / provider invalid-token feedback', {}, { unbound: true }],
  ])('a %s receives no wake event', (_l, target, bindingOver) => {
    expect(
      bindingMayWake(
        { ...bound, ...bindingOver },
        {
          principalId: 'p1',
          tenantId: 'tenant-a',
          environment: 'staging',
          ...target,
        },
      ),
    ).toBe(false);
  });

  it('the exact registered binding may wake', () => {
    expect(
      bindingMayWake(bound, {
        principalId: 'p1',
        tenantId: 'tenant-a',
        environment: 'staging',
      }),
    ).toBe(true);
  });
});

describe('US-26.5 duplicate, reordered and missing push never skip catch-up (0287-R03)', () => {
  const t = (m: number) => new Date(now + m * 60_000);
  const replay = (events: PushDeliveryEvent[]) =>
    describePushDelivery(
      events.reduce(applyPushDeliveryEvent, EMPTY_PUSH_DELIVERY_STATE),
    );

  it('provider accepted, woke and authenticated read are three distinct states', () => {
    expect(replay([{ kind: 'PROVIDER_ACCEPTED', at: t(0) }]).label).toBe(
      'PROVIDER_ACCEPTED',
    );
    expect(
      replay([
        { kind: 'PROVIDER_ACCEPTED', at: t(0) },
        { kind: 'DEVICE_WOKE', at: t(1) },
      ]).label,
    ).toBe('WOKE');
    expect(
      replay([
        { kind: 'PROVIDER_ACCEPTED', at: t(0) },
        { kind: 'DEVICE_WOKE', at: t(1) },
        { kind: 'AUTHENTICATED_READ', at: t(2), principalEligible: true },
      ]).label,
    ).toBe('READ');
  });

  it('duplicate and reordered callbacks converge and invent no acknowledgement', () => {
    const inOrder = replay([
      { kind: 'PROVIDER_ACCEPTED', at: t(0) },
      { kind: 'DEVICE_WOKE', at: t(1) },
    ]);
    const shuffled = replay([
      { kind: 'DEVICE_WOKE', at: t(1) },
      { kind: 'DEVICE_WOKE', at: t(1) },
      { kind: 'PROVIDER_ACCEPTED', at: t(0) },
      { kind: 'PROVIDER_ACCEPTED', at: t(3) },
    ]);
    expect(shuffled).toEqual(inOrder);
    expect(shuffled.read).toBe(false);
  });

  it('a missing push or provider outage does not lose truth: catch-up alone can mark read', () => {
    const noPush = replay([
      { kind: 'AUTHENTICATED_READ', at: t(5), principalEligible: true },
    ]);
    expect(noPush).toMatchObject({
      providerAccepted: false,
      woke: false,
      read: true,
    });
  });

  it('a read by a revoked or wrong principal is never counted as read', () => {
    const revoked = replay([
      { kind: 'PROVIDER_ACCEPTED', at: t(0) },
      { kind: 'DEVICE_WOKE', at: t(1) },
      { kind: 'AUTHENTICATED_READ', at: t(2), principalEligible: false },
    ]);
    expect(revoked.read).toBe(false);
    expect(revoked.label).toBe('WOKE');
  });
});
