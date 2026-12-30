/**
 * SEC-104 / INV-SEC-124: drive a protected-page boot fan-out through the real
 * AppThrottlerGuard, real BFF intake and both real storage implementations.
 * Actual controller/handler identities and decorator metadata are used; domain
 * handlers are not invoked. No running stack, HTTP server or provider is used.
 */
import { HttpException, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ThrottlerStorageService } from '@nestjs/throttler';
import childProcess from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../../auth/bff-request-intake.guard';
import { BffWebSessionController } from '../../auth/bff-web-session.controller';
import { OrganizationDetailController } from '../../organization/organization-detail.controller';
import { OrganizationReferenceController } from '../../organization/organization-reference.controller';
import { UsersPreferencesController } from '../../users/users-preferences.controller';
import { EntitlementsController } from '../../entitlements/entitlements.controller';
import { EntitlementsSubscriptionController } from '../../entitlements/entitlements-subscription.controller';
import { HodController } from '../../hod/hod.controller';
import { PostgresThrottlerStorage } from '../../cache/postgres-throttler.storage';
import { AppThrottlerGuard } from './app-throttler.guard';
import { throttlerTiers } from './throttler-tiers.helper';
import { sec104Postgres } from './sec104-postgres.spec-helper';

interface Route {
  controller: Type<unknown>;
  handler: (...args: never[]) => unknown;
  path: string;
}
const CONFIG: Route = {
  controller: OrganizationDetailController,
  handler: OrganizationDetailController.prototype.getDetailedConfig,
  path: '/organization/config/detailed',
};
const LOCALES: Route = {
  controller: OrganizationReferenceController,
  handler: OrganizationReferenceController.prototype.getLocales,
  path: '/organization/locales',
};
// DirectionProvider and useTenantConfig independently read detailed config.
// useLocale contributes two queries; useEntitlements contributes two more;
// BFF bootstrap and useCapabilities contribute status and HOD capabilities.
// This deliberately compresses even the sequential bootstrap phases into one
// Promise.all, without inflating any configured tier or deduplicating config.
const PAGE_LOAD: Route[] = [
  CONFIG,
  CONFIG,
  LOCALES,
  {
    controller: UsersPreferencesController,
    handler: UsersPreferencesController.prototype.getLocalePreference,
    path: '/users/staff-1/locale-preference',
  },
  {
    controller: BffWebSessionController,
    handler: BffWebSessionController.prototype.status,
    path: '/auth/web-session/status',
  },
  {
    controller: EntitlementsSubscriptionController,
    handler: EntitlementsSubscriptionController.prototype.getTenantSubscription,
    path: '/entitlements/subscription',
  },
  {
    controller: EntitlementsController,
    handler: EntitlementsController.prototype.getEntitlementsForTenant,
    path: '/entitlements/tenant/school-1',
  },
  {
    controller: HodController,
    handler: HodController.prototype.capabilities,
    path: '/hod/capabilities',
  },
];
const ORIGIN = 'https://portal.brightpath.example';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 7),
    encryptionKey: Buffer.alloc(32, 9),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
const handle = crypto.createHandle().handle;
const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');

function bucket(route: Route, principal: string, tier = 'short') {
  return hash(
    `${route.controller.name}-${route.handler.name}-${tier}-${principal}`,
  );
}

async function hit(
  guard: AppThrottlerGuard,
  route: Route,
  principal: string | null = 'staff-1',
  ip = '198.51.100.20',
) {
  const headers: Record<string, string> = principal
    ? {
        cookie: `${BFF_COOKIE}=${handle}`,
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty',
      }
    : {};
  const request = {
    method: 'GET',
    path: route.path,
    ip,
    headers,
    rawHeaders: Object.entries(headers).flat(),
  };
  const responseHeaders: Record<string, unknown> = {};
  const response = {
    set: () => undefined,
    header: (name: string, value: unknown) => {
      responseHeaders[name] = value;
    },
  };
  const context = new ExecutionContextHost(
    [request, response],
    route.controller,
    route.handler,
  );
  if (principal) {
    await new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockResolvedValue({
        sub: principal,
        userId: principal,
      }),
    }).canActivate(context);
  }
  try {
    expect(await guard.canActivate(context)).toBe(true);
    return { status: 200, headers: responseHeaders, path: route.path };
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return {
      status: error.getStatus(),
      headers: responseHeaders,
      path: route.path,
    };
  }
}

describe('SEC-104 PostgreSQL fixture mount scope (INV-VERIFY-097)', () => {
  it('starts the SQL worker inside the backend-only canonical mount', async () => {
    const spawn = jest.spyOn(childProcess, 'spawn');
    const postgres = sec104Postgres();
    try {
      await postgres.query('SELECT 1');
      expect(spawn.mock.calls[0][2]?.cwd).toBe(resolve(__dirname, '../../..'));
    } finally {
      await postgres.close();
      spawn.mockRestore();
    }
  });
});

describe.each(['nestjs-memory', 'production-postgres'] as const)(
  'SEC-104 page load on %s',
  (implementation) => {
    let postgres: ReturnType<typeof sec104Postgres>;
    let memory: ThrottlerStorageService;
    let guard: AppThrottlerGuard;
    let increments: jest.SpiedFunction<PostgresThrottlerStorage['increment']>;
    const saved = { ...process.env };

    beforeAll(() => {
      if (implementation === 'production-postgres') postgres = sec104Postgres();
    });
    beforeEach(async () => {
      delete process.env.THROTTLE_PRINCIPAL_AGGREGATE;
      if (postgres) await postgres.query('TRUNCATE public.rate_limit');
      memory = new ThrottlerStorageService();
      const storage = postgres
        ? new PostgresThrottlerStorage(postgres.prisma())
        : memory;
      increments = jest.spyOn(storage, 'increment'); // passthrough, never stubbed
      guard = new AppThrottlerGuard(
        { throttlers: throttlerTiers({}) },
        storage,
        new Reflector(),
      );
      await guard.onModuleInit();
      // All requests land in the same fixed short window, even on a slow host.
      jest.spyOn(Date, 'now').mockReturnValue(Date.now());
    });
    afterEach(() => {
      memory.onApplicationShutdown();
      process.env = { ...saved };
      jest.restoreAllMocks();
    });
    afterAll(async () => {
      if (postgres) await postgres.close();
    });

    it('admits one parallel protected-page load with one charge per request per tier', async () => {
      const results = await Promise.all(
        PAGE_LOAD.map((route) => hit(guard, route)),
      );
      expect(results.map((result) => result.status)).toEqual(
        PAGE_LOAD.map(() => 200),
      );
      for (const tier of throttlerTiers({})) {
        const calls = increments.mock.calls.filter(
          (call) => call[4] === tier.name,
        );
        expect(calls).toHaveLength(PAGE_LOAD.length);
        expect(new Set(calls.map((call) => call[0])).size).toBe(7);
        expect(
          calls.filter(
            (call) => call[0] === bucket(CONFIG, 'staff-1', tier.name),
          ),
        ).toHaveLength(2);
        expect(
          calls.every((call) => call[1] === tier.ttl && call[2] === tier.limit),
        ).toBe(true);
      }
      const aggregate = increments.mock.calls.filter(
        (call) => call[4] === 'principal-aggregate',
      );
      expect(aggregate).toHaveLength(PAGE_LOAD.length);
      expect(
        aggregate.every(
          (call) =>
            call[0] === hash('principal-aggregate-staff-1') && call[2] === 600,
        ),
      ).toBe(true);
      expect(increments.mock.calls).toHaveLength(PAGE_LOAD.length * 4);
      console.log(
        `SEC104 ${implementation}: one page admitted 8/8; short buckets=7; max short hits=2/5; aggregate hits=8/600; no duplicate charges`,
      );
    });

    it('three compressed page loads refuse only the sixth config read, not sibling routes or another principal', async () => {
      const results = await Promise.all(
        Array.from({ length: 3 }, () => PAGE_LOAD)
          .flat()
          .map((route) => hit(guard, route)),
      );
      const refused = results.filter((result) => result.status === 429);
      expect(refused).toHaveLength(1);
      expect(refused[0].path).toBe(CONFIG.path);
      expect(refused[0].headers['Retry-After-short']).toBeGreaterThanOrEqual(1);
      expect(refused[0].headers['Retry-After']).toBeGreaterThanOrEqual(1);
      expect(results.filter((result) => result.status === 200)).toHaveLength(
        23,
      );
      const sibling = await hit(guard, {
        controller: OrganizationDetailController,
        handler: OrganizationDetailController.prototype.getTranslations,
        path: '/organization/translations',
      });
      expect(sibling.status).toBe(200);
      const other = await Promise.all(
        PAGE_LOAD.map((route) => hit(guard, route, 'staff-2')),
      );
      expect(other.every((result) => result.status === 200)).toBe(true);
      console.log(
        `SEC104 ${implementation}: repeated loads admitted 23/24; refusal tier=short; key=${bucket(CONFIG, 'staff-1')}; other principal admitted 8/8`,
      );
    });

    it('does not partition a handler budget by URL parameters or source IP', async () => {
      const route = PAGE_LOAD[3];
      const results = await Promise.all(
        Array.from({ length: 6 }, (_, index) =>
          hit(
            guard,
            {
              ...route,
              path: `/users/target-${index}/locale-preference`,
            },
            'staff-1',
            `198.51.100.${index + 30}`,
          ),
        ),
      );
      expect(results.filter((result) => result.status === 200)).toHaveLength(5);
      expect(results.filter((result) => result.status === 429)).toHaveLength(1);
      const calls = increments.mock.calls.filter((call) => call[4] === 'short');
      expect(calls.map((call) => call[0])).toEqual(
        Array(6).fill(bucket(route, 'staff-1')),
      );
    });

    it('keeps the public locales short limit and the login tier exemptions intact', async () => {
      const results = await Promise.all(
        Array.from({ length: 6 }, () => hit(guard, LOCALES, null)),
      );
      expect(results.filter((result) => result.status === 200)).toHaveLength(5);
      expect(results.filter((result) => result.status === 429)).toHaveLength(1);
      const publicCalls = increments.mock.calls.filter(
        (call) => call[4] === 'short',
      );
      expect(
        publicCalls.every(
          (call) => call[0] === bucket(LOCALES, '198.51.100.20'),
        ),
      ).toBe(true);
      expect(
        increments.mock.calls.some((call) => call[4] === 'principal-aggregate'),
      ).toBe(false);
      const beforeLogin = increments.mock.calls.length;
      await hit(
        guard,
        {
          controller: BffWebSessionController,
          handler: BffWebSessionController.prototype.login,
          path: '/auth/web-session/login',
        },
        null,
      );
      expect(increments.mock.calls).toHaveLength(beforeLogin);
    });
  },
);
