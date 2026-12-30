import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { throttlerTiers } from '../common/guards/throttler-tiers.helper';
import { TIMETABLE_MUTATION_THROTTLE } from './timetable-version-api.decorator';
import { TimetableVersionExceptionController } from './timetable-version-exception.controller';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';

/*
 * FR-019 (BP-TIMETABLE-PUBLISH-001, BP-TIMETABLE-WITHDRAW-001),
 * features/feature-89-tertiary-timetable.md. The real AppThrottlerGuard runs
 * the real publish, withdraw and exception handlers with a principal that the
 * real BFF intake validated. It shows the medium tier is what the
 * shared storage is charged with, keyed on the verified principal (not the
 * address). The row is per verified principal (delegated decision
 * 2026-12-11, not owner-signed): one counter per principal covers every tenant
 * that principal acts in, so it is at least as strict as a counter per
 * principal and tenant. The same principal acting in a second tenant (tenant
 * header, resolved tenant and authenticated tenant all differ) must therefore
 * share the counter.
 */

const ORIGIN = 'https://portal.brightpath.example';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 7),
    encryptionKey: Buffer.alloc(32, 9),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);

type Charge = { key: string; limit: number; throttler: string };

/** Records every charge; stands in for the shared Postgres storage. */
class RecordingStorage implements ThrottlerStorage {
  readonly charges: Charge[] = [];
  increment(
    key: string,
    ttl: number,
    limit: number,
    _block: number,
    throttler: string,
  ) {
    this.charges.push({ key, limit, throttler });
    return Promise.resolve({
      totalHits: 1,
      timeToExpire: Math.ceil(ttl / 1000),
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  }
}

const HANDLERS = [
  [
    TimetableVersionPublishController,
    TimetableVersionPublishController.prototype.publish,
  ],
  [
    TimetableVersionWithdrawController,
    TimetableVersionWithdrawController.prototype.withdraw,
  ],
  [
    TimetableVersionExceptionController,
    TimetableVersionExceptionController.prototype.record,
  ],
] as const;

function contextFor(
  req: object,
  controller: (typeof HANDLERS)[number][0],
  handler: (typeof HANDLERS)[number][1],
): ExecutionContextHost {
  const res = { set: jest.fn(), header: jest.fn() };
  return new ExecutionContextHost(
    [req, res],
    controller as never,
    handler as never,
  );
}

async function staffRequest(
  staff: string,
  ip: string,
  tenant: string,
): Promise<object> {
  const handle = crypto.createHandle().handle;
  const headers: Record<string, string> = {
    cookie: `${BFF_COOKIE}=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
    'x-tenant-id': tenant,
  };
  const req = {
    method: 'POST',
    ip,
    tenantId: tenant,
    query: { tenant_id: tenant },
    headers,
    rawHeaders: Object.entries(headers).flat(),
  };
  const intake = new BffRequestIntakeGuard(policy, {
    authenticate: jest
      .fn()
      .mockResolvedValue({ sub: staff, userId: staff, tenantId: tenant }),
  });
  await intake.canActivate(contextFor(req, HANDLERS[0][0], HANDLERS[0][1]));
  return req;
}

describe('BP-TIMETABLE-PUBLISH-001 BP-TIMETABLE-WITHDRAW-001 FR-019: metering per verified principal through the real guard', () => {
  it('BP-TIMETABLE-PUBLISH-001 BP-TIMETABLE-WITHDRAW-001 FR-019: publish, withdraw and exception recording charge the shared storage on the medium tier, keyed per verified principal, so one counter spans all tenants of that principal and is not split by address or tenant', async () => {
    for (const [controller, handler] of HANDLERS) {
      const storage = new RecordingStorage();
      const guard = new AppThrottlerGuard(
        { throttlers: throttlerTiers({}) },
        storage,
        new Reflector(),
      );
      guard.onModuleInit();

      const run = async (staff: string, ip: string, tenant = 'tenant-1') => {
        const before = storage.charges.length;
        await guard.canActivate(
          contextFor(
            await staffRequest(staff, ip, tenant),
            controller,
            handler,
          ),
        );
        return storage.charges
          .slice(before)
          .find((c) => c.throttler === 'medium');
      };
      const aFirst = await run('staff-a', '198.51.100.20');
      const aOtherAddress = await run('staff-a', '198.51.100.99');
      const aSecondTenant = await run('staff-a', '198.51.100.20', 'tenant-2');
      const bSameAddress = await run('staff-b', '198.51.100.20');

      expect(aFirst?.limit).toBe(TIMETABLE_MUTATION_THROTTLE.medium.limit);
      expect(aOtherAddress?.key).toBe(aFirst?.key);
      expect(aSecondTenant?.key).toBe(aFirst?.key);
      expect(bSameAddress?.key).not.toBe(aFirst?.key);
    }
  });
});
