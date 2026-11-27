import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PostgresThrottlerStorage } from '../../cache/postgres-throttler.storage';
import { PrismaService } from '../../prisma/prisma.service';
import { AppThrottlerGuard } from '../guards/app-throttler.guard';
import { AuthHookController } from '../../auth/auth-hook.controller';
import { AuthUsernameController } from '../../auth/auth-username.controller';
import { DocumentsUploadController } from '../../content/documents-upload.controller';

/**
 * FR-016: counter-storage failure fails CLOSED for authentication and upload
 * operations (and every other throttled route) and never resets a caller to
 * zero. The provisional tiers are recorded here; LB-34 measured shared-NAT
 * values replace them (owner evidence, not in this test).
 */
const PROVISIONAL_TIERS = [
  { name: 'short', ttl: 1000, limit: 5 },
  { name: 'medium', ttl: 10000, limit: 30 },
  { name: 'long', ttl: 60000, limit: 120 },
];

function failingPrisma(): PrismaService {
  const fail = jest
    .fn()
    .mockRejectedValue(new Error('connection refused: secret-host:5432'));
  return { $queryRaw: fail, $executeRaw: fail } as unknown as PrismaService;
}

type Handler = (...args: never[]) => unknown;

/** Context for a REAL controller handler, so its own throttle metadata is read. */
function httpContext(
  method: string,
  path: string,
  controller: abstract new (...args: never[]) => unknown = class Probe {},
  handler: Handler = function probe() {},
): ExecutionContext {
  const req = { method, path, url: path, ip: '203.0.113.7', headers: {} };
  const res = { header: jest.fn(), setHeader: jest.fn() };
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext;
}

async function guardWith(
  storage: PostgresThrottlerStorage,
): Promise<AppThrottlerGuard> {
  const guard = new AppThrottlerGuard(
    { throttlers: PROVISIONAL_TIERS },
    storage,
    new Reflector(),
  );
  await guard.onModuleInit();
  return guard;
}

describe('FR-016 shared throttler fails closed for auth and upload operations', () => {
  it('the storage throws a stable 503 instead of returning zero hits', async () => {
    const storage = new PostgresThrottlerStorage(failingPrisma());
    const attempt = storage.increment('k', 1000, 5, 0, 'short');
    await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
    const err = await attempt.catch((e: ServiceUnavailableException) => e);
    expect(
      JSON.stringify((err as ServiceUnavailableException).getResponse()),
    ).not.toContain('secret-host');
  });

  it.each([
    [
      'auth login-attempt hook',
      '/api/v1/auth/login-attempt',
      AuthHookController,
      AuthHookController.prototype.recordLoginAttempt,
    ],
    [
      'auth username lookup (per-route override)',
      '/api/v1/auth/username/lookup-email',
      AuthUsernameController,
      AuthUsernameController.prototype.lookupEmailByUsername,
    ],
    [
      'document upload',
      '/api/v1/documents/upload-file',
      DocumentsUploadController,
      DocumentsUploadController.prototype.uploadFile,
    ],
    [
      'document create upload',
      '/api/v1/documents',
      DocumentsUploadController,
      DocumentsUploadController.prototype.create,
    ],
  ])(
    'refuses %s with 503 when the counter store is unavailable',
    async (_name, path, controller, handler) => {
      const guard = await guardWith(
        new PostgresThrottlerStorage(failingPrisma()),
      );
      await expect(
        guard.canActivate(
          httpContext('POST', path, controller, handler as unknown as Handler),
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    },
  );

  it('still admits the unauthenticated health probe without touching the store', async () => {
    const guard = await guardWith(
      new PostgresThrottlerStorage(failingPrisma()),
    );
    await expect(
      guard.canActivate(httpContext('GET', '/api/v1/health')),
    ).resolves.toBe(true);
  });

  it('admits a request when the shared store answers under the limit (preservation)', async () => {
    const prisma = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ count: 1, blocked_until: null }]),
      $executeRaw: jest.fn().mockResolvedValue(0),
    } as unknown as PrismaService;
    const guard = await guardWith(new PostgresThrottlerStorage(prisma));
    await expect(
      guard.canActivate(
        httpContext(
          'POST',
          '/api/v1/auth/login-attempt',
          AuthHookController,
          AuthHookController.prototype.recordLoginAttempt as unknown as Handler,
        ),
      ),
    ).resolves.toBe(true);
  });
});
