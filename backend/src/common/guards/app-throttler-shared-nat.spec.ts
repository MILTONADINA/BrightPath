// G3.5 / SECURITY_SPEC 1.2 — shared-NAT-safe generic throttling for the
// portal (BFF cookie) channel and normalized anonymous addresses.
import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../../auth/bff-request-intake.guard';
import { AppThrottlerGuard } from './app-throttler.guard';
import {
  throttlerTiers,
  THROTTLER_TIER_DEFAULTS,
} from './throttler-tiers.helper';

const ORIGIN = 'https://portal.brightpath.example';
const NAT_IP = '198.51.100.20';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 7),
    encryptionKey: Buffer.alloc(32, 9),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);

type Record_ = {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
};

/** One shared counter per key: stands in for the durable Postgres store. */
class CountingStorage implements ThrottlerStorage {
  readonly hits = new Map<string, number>();
  failing = false;
  increment(key: string, ttl: number, limit: number): Promise<Record_> {
    if (this.failing) return Promise.reject(new ServiceUnavailableException());
    const totalHits = (this.hits.get(key) ?? 0) + 1;
    this.hits.set(key, totalHits);
    const isBlocked = totalHits > limit;
    const seconds = Math.ceil(ttl / 1000);
    return Promise.resolve({
      totalHits,
      timeToExpire: seconds,
      isBlocked,
      timeToBlockExpire: isBlocked ? seconds : 0,
    });
  }
}

class PortalController {
  read(): string {
    return 'ok';
  }
}

function setup(): { guard: AppThrottlerGuard; storage: CountingStorage } {
  const storage = new CountingStorage();
  const guard = new AppThrottlerGuard(
    { throttlers: throttlerTiers({}) },
    storage,
    new Reflector(),
  );
  guard.onModuleInit();
  return { guard, storage };
}

function contextFor(req: object): ExecutionContextHost {
  const res = { set: jest.fn(), header: jest.fn() };
  return new ExecutionContextHost(
    [req, res],
    PortalController,
    PortalController.prototype.read,
  );
}

function cookieRequest(handle: string, ip = NAT_IP): Record<string, unknown> {
  const headers: Record<string, string> = {
    cookie: `${BFF_COOKIE}=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
  };
  return {
    method: 'GET',
    ip,
    headers,
    rawHeaders: Object.entries(headers).flat(),
  };
}

/** Real BFF intake: the principal is validated for THIS request object. */
async function portalRequest(
  staff: string,
  ip = NAT_IP,
): Promise<Record<string, unknown>> {
  const handle = crypto.createHandle().handle;
  const intake = new BffRequestIntakeGuard(policy, {
    authenticate: jest.fn().mockResolvedValue({ sub: staff, userId: staff }),
  });
  const req = cookieRequest(handle, ip);
  await intake.canActivate(contextFor(req));
  return req;
}

async function admitted(
  guard: AppThrottlerGuard,
  req: object,
): Promise<boolean> {
  try {
    return await guard.canActivate(contextFor(req));
  } catch (error) {
    if (error instanceof ThrottlerException) return false;
    throw error;
  }
}

const SHORT = THROTTLER_TIER_DEFAULTS.short;

describe('G3.5 AppThrottlerGuard shared-NAT safety (SECURITY_SPEC 1.2)', () => {
  it('G3.5 fifteen portal staff behind one school NAT are metered per principal, not per address', async () => {
    const { guard } = setup();
    const outcomes: boolean[] = [];
    for (let s = 0; s < 15; s += 1) {
      for (let i = 0; i < SHORT; i += 1) {
        outcomes.push(await admitted(guard, await portalRequest(`staff-${s}`)));
      }
    }
    expect(outcomes).toHaveLength(15 * SHORT);
    expect(outcomes.every(Boolean)).toBe(true);
  });

  it('G3.5 one portal principal is still bounded by the short tier from any address', async () => {
    const { guard } = setup();
    const outcomes: boolean[] = [];
    for (let i = 0; i <= SHORT; i += 1) {
      outcomes.push(
        await admitted(
          guard,
          await portalRequest('staff-a', `198.51.100.${30 + i}`),
        ),
      );
    }
    expect(outcomes.slice(0, SHORT).every(Boolean)).toBe(true);
    expect(outcomes[SHORT]).toBe(false);
  });

  it('G3.5 an impersonation session is metered on its real actor, not each impersonated target', async () => {
    const { guard } = setup();
    const outcomes: boolean[] = [];
    for (let i = 0; i <= SHORT; i += 1) {
      const intake = new BffRequestIntakeGuard(policy, {
        authenticate: jest
          .fn()
          .mockResolvedValue({ sub: `target-${i}`, actorSub: 'support-1' }),
      });
      const req = cookieRequest(crypto.createHandle().handle);
      await intake.canActivate(contextFor(req));
      outcomes.push(await admitted(guard, req));
    }
    expect(outcomes.slice(0, SHORT).every(Boolean)).toBe(true);
    expect(outcomes[SHORT]).toBe(false);
  });

  it('G3.5 a request.user not validated by BFF intake on this request is metered per address', async () => {
    const { guard } = setup();
    const outcomes: boolean[] = [];
    for (let i = 0; i <= SHORT; i += 1) {
      const forged = {
        ...cookieRequest(crypto.createHandle().handle),
        user: { sub: `forged-${i}` },
      };
      outcomes.push(await admitted(guard, forged));
    }
    expect(outcomes[SHORT]).toBe(false);
  });

  it('G3.5 anonymous IPv6 callers rotating host bits inside one /64 share one bound', async () => {
    const { guard } = setup();
    const outcomes: boolean[] = [];
    for (let i = 0; i <= SHORT; i += 1) {
      outcomes.push(
        await admitted(guard, {
          method: 'POST',
          ip: `2001:db8:0:1::${i + 1}`,
          headers: {},
        }),
      );
    }
    expect(outcomes.slice(0, SHORT).every(Boolean)).toBe(true);
    expect(outcomes[SHORT]).toBe(false);
  });

  it('G3.5 an IPv4-mapped IPv6 address shares the IPv4 bound', async () => {
    const { guard } = setup();
    const outcomes: boolean[] = [];
    for (let i = 0; i <= SHORT; i += 1) {
      const ip = i % 2 === 0 ? NAT_IP : `::ffff:${NAT_IP}`;
      outcomes.push(await admitted(guard, { method: 'POST', ip, headers: {} }));
    }
    expect(outcomes[SHORT]).toBe(false);
  });

  it('G3.5 a throttle-store failure refuses the request instead of admitting it', async () => {
    const { guard, storage } = setup();
    storage.failing = true;
    await expect(
      guard.canActivate(contextFor(await portalRequest('staff-a'))),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
