import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  RequestMethod,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { SKIP_SUBSCRIPTION_KEY } from '../common/decorators/skip-subscription.decorator';
import { UsersController } from './users.controller';
import { UsersAdminController } from './users-admin.controller';
import type { PrismaService } from '../prisma/prisma.service';
import type { CacheService } from '../cache/cache.service';

describe('lapsed tenant: identity reads vs business reads', () => {
  const prisma = {
    tenant_subscription: {
      findUnique: jest.fn().mockResolvedValue({
        status: 'expired',
        current_period_end: new Date(Date.now() - 90 * 86400000),
      }),
    },
    profiles: { findUnique: jest.fn() },
  };
  const cache = {
    isAvailable: jest.fn().mockReturnValue(false),
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };
  const reflector = new Reflector();
  const guard = new SubscriptionGuard(
    reflector,
    prisma as unknown as PrismaService,
    cache as unknown as CacheService,
  );

  const contextFor = (
    controller: new (...args: never[]) => object,
    handler: (...args: never[]) => unknown,
  ): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          tenantId: 'lapsed-tenant',
          user: { sub: 'user-1', tenant_id: 'lapsed-tenant' },
          headers: {},
        }),
      }),
      getHandler: () => handler,
      getClass: () => controller,
    }) as unknown as ExecutionContext;

  it('GET /users/me/profile succeeds for a lapsed tenant', async () => {
    const ctx = contextFor(
      UsersController,
      UsersController.prototype.getMyProfile,
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
  });

  it('GET /users/me/password-status succeeds for a lapsed tenant', async () => {
    const ctx = contextFor(
      UsersController,
      UsersController.prototype.getPasswordStatus,
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('a business endpoint (GET /users directory) is still denied with 402', async () => {
    const ctx = contextFor(
      UsersAdminController,
      UsersAdminController.prototype.findAll,
    );
    const denial = await guard.canActivate(ctx).catch((e: unknown) => e);
    expect(denial).toBeInstanceOf(HttpException);
    expect((denial as HttpException).getStatus()).toBe(
      HttpStatus.PAYMENT_REQUIRED,
    );
  });

  it('own-record writes on UsersController are NOT skipped', async () => {
    const ctx = contextFor(
      UsersController,
      UsersController.prototype.updateMyProfile,
    );
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(HttpException);
  });

  it('only the two shell identity GETs on UsersController carry the skip', () => {
    const proto = UsersController.prototype as unknown as Record<
      string,
      (...args: never[]) => unknown
    >;
    const skipped = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .filter((name) => Reflect.getMetadata(SKIP_SUBSCRIPTION_KEY, proto[name]))
      .map((name) => {
        const verb = Reflect.getMetadata(
          METHOD_METADATA,
          proto[name],
        ) as number;
        const path = Reflect.getMetadata(PATH_METADATA, proto[name]) as string;
        return `${RequestMethod[verb]} ${path}`;
      })
      .sort();
    expect(skipped).toEqual(['GET me/password-status', 'GET me/profile']);
  });
});
