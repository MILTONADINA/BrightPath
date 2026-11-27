import {
  HttpException,
  NotFoundException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuditService } from '../audit/audit.service';
import type { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  LMS_OFFLINE_RATE_LIMITS,
  type LmsOfflineOperation,
} from '../common/graph-lms-offline-experience-policy-helper';
import { LmsOfflineClaimsController } from './lms-offline-claims.controller';
import { LmsOfflineContentController } from './lms-offline-content.controller';
import { LmsOfflineExperienceController } from './lms-offline-experience.controller';
import { LmsOfflineIdempotencyGuard } from './lms-offline-idempotency.guard';
import {
  LMS_OFFLINE_OPERATION_KEY,
  LmsOfflineProfileGuard,
} from './lms-offline-profile.guard';
import { LmsOfflineRateLimitGuard } from './lms-offline-rate-limit.guard';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '33333333-3333-4333-8333-333333333333';

function context(
  handler: (...args: never[]) => unknown,
  cls: abstract new (...args: never[]) => unknown,
  req: Record<string, unknown>,
  res: { header: jest.Mock } = { header: jest.fn() },
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext;
}

const user = { sub: ACTOR, tenant_id: TENANT };

const ROUTES: [
  abstract new (...args: never[]) => unknown,
  string,
  LmsOfflineOperation,
][] = [
  [
    LmsOfflineExperienceController,
    'authorize',
    'lms.offline.preload.authorize',
  ],
  [LmsOfflineExperienceController, 'renew', 'lms.offline.lease.renew'],
  [LmsOfflineExperienceController, 'revoke', 'lms.offline.lease.revoke'],
  [LmsOfflineContentController, 'offlinePackage', 'lms.offline.quiz.package'],
  [
    LmsOfflineContentController,
    'representations',
    'lms.media.representations.read',
  ],
  [LmsOfflineContentController, 'print', 'lms.material.print'],
  [LmsOfflineClaimsController, 'claims', 'release.lms.claims.read'],
];

describe('BPB-LMS-OFFLINE-EXPERIENCE rows FR-011 and FR-012 (route boundary)', () => {
  it('FR-011: in FIRST_SCHOOL_PORTAL_V1 every route answers 404 RELEASE.OPERATION.DISABLED before any domain read', () => {
    const reflector = new Reflector();
    const audit = { log: jest.fn() };
    const guard = new LmsOfflineProfileGuard(
      reflector,
      audit as unknown as AuditService,
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    );
    for (const [cls, method, operation] of ROUTES) {
      const handler = (
        cls.prototype as Record<string, (...args: never[]) => unknown>
      )[method];
      expect(Reflect.getMetadata(LMS_OFFLINE_OPERATION_KEY, handler)).toBe(
        operation,
      );
      let thrown: unknown;
      try {
        guard.canActivate(context(handler, cls, { user }));
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(NotFoundException);
      expect((thrown as NotFoundException).getResponse()).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    }
    expect(audit.log).toHaveBeenCalledTimes(ROUTES.length);
    expect(JSON.stringify(audit.log.mock.calls)).not.toMatch(
      /device|intent|resource_id/,
    );
  });

  it('FR-011: a test profile that admits one operation lets only that route through', () => {
    const guard = new LmsOfflineProfileGuard(
      new Reflector(),
      { log: jest.fn() } as unknown as AuditService,
      {
        ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
        enabledOperations: new Set<LmsOfflineOperation>([
          'lms.offline.lease.renew',
        ]),
      },
    );
    const proto = LmsOfflineExperienceController.prototype;
    expect(
      guard.canActivate(
        context(proto.renew, LmsOfflineExperienceController, { user }),
      ),
    ).toBe(true);
    expect(() =>
      guard.canActivate(
        context(proto.authorize, LmsOfflineExperienceController, { user }),
      ),
    ).toThrow(NotFoundException);
  });

  it('FR-011 (AC-004): effectful routes require the Idempotency-Key header', () => {
    const guard = new LmsOfflineIdempotencyGuard();
    const proto = LmsOfflineExperienceController.prototype;
    expect(() =>
      guard.canActivate(
        context(proto.authorize, LmsOfflineExperienceController, {
          headers: {},
        }),
      ),
    ).toThrow(DomainException);
    expect(
      guard.canActivate(
        context(proto.authorize, LmsOfflineExperienceController, {
          headers: { 'idempotency-key': 'k1' },
        }),
      ),
    ).toBe(true);
  });

  it('FR-012: preload counts per principal AND per device on the shared storage; exhaustion is 429 with Retry-After', async () => {
    const increment = jest
      .fn()
      .mockResolvedValueOnce({
        totalHits: 1,
        timeToExpire: 3600,
        isBlocked: false,
        timeToBlockExpire: 0,
      })
      .mockResolvedValueOnce({
        totalHits: 1,
        timeToExpire: 3600,
        isBlocked: false,
        timeToBlockExpire: 0,
      })
      .mockResolvedValueOnce({
        totalHits: 11,
        timeToExpire: 1200,
        isBlocked: false,
        timeToBlockExpire: 0,
      });
    const guard = new LmsOfflineRateLimitGuard(new Reflector(), {
      increment,
    } as unknown as PostgresThrottlerStorage);
    const proto = LmsOfflineExperienceController.prototype;
    const req = { user, body: { device_id: 'device-1' } };
    await expect(
      guard.canActivate(
        context(proto.authorize, LmsOfflineExperienceController, req),
      ),
    ).resolves.toBe(true);
    expect(increment).toHaveBeenNthCalledWith(
      1,
      `lms-offline:preload:principal:${TENANT}:${ACTOR}`,
      LMS_OFFLINE_RATE_LIMITS.preload.ttlMs,
      LMS_OFFLINE_RATE_LIMITS.preload.limit,
      0,
      'lms-offline',
    );
    expect(increment).toHaveBeenNthCalledWith(
      2,
      `lms-offline:preload:device:${TENANT}:device-1`,
      LMS_OFFLINE_RATE_LIMITS.preload.ttlMs,
      LMS_OFFLINE_RATE_LIMITS.preload.limit,
      0,
      'lms-offline',
    );
    const res = { header: jest.fn() };
    await expect(
      guard.canActivate(
        context(
          proto.authorize,
          LmsOfflineExperienceController,
          { user, body: {} },
          res,
        ),
      ),
    ).rejects.toBeInstanceOf(HttpException);
    expect(res.header).toHaveBeenCalledWith('Retry-After', '1200');
    expect(LMS_OFFLINE_RATE_LIMITS).toEqual({
      preload: { limit: 10, ttlMs: 3_600_000 },
      renew: { limit: 30, ttlMs: 3_600_000 },
    });
  });
});
