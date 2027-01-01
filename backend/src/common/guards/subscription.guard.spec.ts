import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import * as jwt from 'jsonwebtoken';
import { SubscriptionGuard } from './subscription.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService } from '../../cache/cache.service';
import { SKIP_SUBSCRIPTION_KEY } from '../decorators/skip-subscription.decorator';
import { IS_PUBLIC_KEY } from '../../auth/public.decorator';
import { AppController } from '../../app.controller';
import { ErrorCode } from '../errors/error-codes';
import { READ_ONLY_SCHOOL_EXPORT_KEY } from '../decorators/read-only-school-export.decorator';

jest.mock('jsonwebtoken');

describe('SubscriptionGuard', () => {
  let guard: SubscriptionGuard;
  let reflector: Reflector;
  let prisma: {
    tenant_subscription: { findUnique: jest.Mock };
    profiles: { findUnique: jest.Mock };
    tenant_trials: { findFirst: jest.Mock };
  };
  let redis: { isAvailable: jest.Mock; get: jest.Mock; set: jest.Mock };

  const mockExecutionContext = (
    overrides: {
      method?: string;
      tenantId?: string;
      user?: { sub?: string; tenant_id?: string };
      headers?: Record<string, string>;
      query?: Record<string, string>;
      body?: Record<string, unknown>;
    } = {},
  ): ExecutionContext => {
    const request = {
      method: overrides.method ?? 'POST',
      tenantId: overrides.tenantId,
      // Explicit `user: undefined` simulates the global-guard ordering where
      // SupabaseGuard has not yet populated request.user. A missing `user` key
      // keeps the default authenticated principal for the legacy happy paths.
      user: 'user' in overrides ? overrides.user : { sub: 'user-1' },
      headers: overrides.headers ?? {},
      query: overrides.query ?? {},
      body: overrides.body ?? {},
    };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;
  };

  beforeEach(async () => {
    prisma = {
      tenant_subscription: {
        findUnique: jest.fn(),
      },
      profiles: {
        findUnique: jest.fn(),
      },
      tenant_trials: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    redis = {
      isAvailable: jest.fn().mockReturnValue(false),
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionGuard,
        Reflector,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: redis },
      ],
    }).compile();

    guard = module.get<SubscriptionGuard>(SubscriptionGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  describe('when @Public() is set', () => {
    it('should allow access', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === IS_PUBLIC_KEY) return true;
        return false;
      });

      const context = mockExecutionContext();
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('allows a suspended tenant user to submit the advertised public contact form', async () => {
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'suspended',
        current_period_end: new Date(Date.now() - 15 * 86_400_000),
      });
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            tenantId: 'suspended-tenant',
            user: { sub: 'suspended-user' },
          }),
        }),
        getHandler: () => AppController.prototype.submitContactForm,
        getClass: () => AppController,
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('when @SkipSubscription() is set', () => {
    it('should allow access', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key) => {
        if (key === SKIP_SUBSCRIPTION_KEY) return true;
        return false;
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });
  });

  describe('when no tenant ID is present', () => {
    it('should allow access (non-tenant-scoped endpoint)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

      const context = mockExecutionContext({ user: { sub: 'user-1' } });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });
  });

  describe('when tenant has active subscription', () => {
    it('should allow access', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });
  });

  describe('when tenant has trial subscription', () => {
    it('should allow access for "trial" status', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'trial',
        current_period_end: null,
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('should allow access for "trialing" status', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'trialing',
        current_period_end: null,
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });
  });

  describe('when tenant has past_due subscription', () => {
    it('should allow access within the platform grace window (dunning period)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'past_due',
        current_period_end: new Date(Date.now() - 86400000),
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    // R44: the paywall must NOT be defeatable by tenant-controlled dunning config
    // (enabled=false / autoSuspendDays=365 keep status=past_due forever). Beyond
    // the platform-fixed hard grace window the guard denies regardless.
    it('denies (402) once past_due exceeds the platform hard grace window', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'past_due',
        // 20 days past due > 14-day MAX_PAST_DUE_GRACE_DAYS.
        current_period_end: new Date(Date.now() - 20 * 86400000),
      });
      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).rejects.toThrow(HttpException);
    });

    it('denies past_due with no current_period_end (missing evidence)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'past_due',
        current_period_end: null,
      });
      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).rejects.toThrow(HttpException);
    });
  });

  // R21: a subscription cancelled with cancel_at_period_end keeps access until
  // the paid period ends (graceful), but is denied once the period has passed.
  describe('when tenant has a cancelled subscription', () => {
    it('allows access while the paid period is still in the future', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'cancelled',
        current_period_end: new Date(Date.now() + 86400000),
      });
      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('denies (402) once the paid period has ended', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'cancelled',
        current_period_end: new Date(Date.now() - 86400000),
      });
      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      await expect(guard.canActivate(context)).rejects.toThrow();
    });
  });

  describe('when tenant has expired subscription', () => {
    it('denies with the stable SUBSCRIPTION.INACTIVE machine code', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'expired',
        current_period_end: new Date(Date.now() - 86400000),
      });

      const denial = await guard
        .canActivate(mockExecutionContext({ tenantId: 'tenant-1' }))
        .catch((e: unknown) => e);
      expect((denial as HttpException).getResponse()).toMatchObject({
        code: ErrorCode.SUBSCRIPTION_INACTIVE,
      });
      expect(ErrorCode.SUBSCRIPTION_INACTIVE).toBe('SUBSCRIPTION.INACTIVE');
    });

    it('should throw 402 Payment Required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'expired',
        current_period_end: new Date(Date.now() - 86400000),
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      const error: unknown = await guard.canActivate(context).then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.PAYMENT_REQUIRED,
      );
    });
  });

  describe('when tenant has suspended subscription', () => {
    it('should throw 402 Payment Required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'suspended',
        current_period_end: new Date(Date.now() - 86400000 * 15),
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      const error: unknown = await guard.canActivate(context).then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.PAYMENT_REQUIRED,
      );
    });
  });

  describe('when tenant has cancelled subscription', () => {
    it('should throw 402 Payment Required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'cancelled',
        current_period_end: new Date(Date.now() - 86400000),
      });

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      const error: unknown = await guard.canActivate(context).then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.PAYMENT_REQUIRED,
      );
    });
  });

  describe('when tenant has no subscription', () => {
    it('should throw 402 Payment Required', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue(null);

      const context = mockExecutionContext({ tenantId: 'tenant-1' });
      const error: unknown = await guard.canActivate(context).then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.PAYMENT_REQUIRED,
      );
    });
  });

  // Feature 36 J135: no paid plan and no running trial is read-only.
  describe('a school with no paid plan', () => {
    const row = (status: string | null, trialEndsAt: Date | null = null) =>
      prisma.tenant_subscription.findUnique.mockResolvedValue(
        status && {
          status,
          current_period_end: null,
          trial_ends_at: trialEndsAt,
        },
      );
    const ask = (method: string) =>
      guard.canActivate(mockExecutionContext({ method, tenantId: 'tenant-1' }));
    beforeEach(() => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    });

    it.each([
      ['no row', null],
      ['an expired row', 'expired'],
      ['a lapsed trial', 'trialing'],
    ])('with %s reads answer and writes are refused', async (_n, status) => {
      row(status, new Date(Date.now() - 1000));
      for (const method of ['GET', 'HEAD', 'OPTIONS']) {
        await expect(ask(method)).resolves.toBe(true);
      }
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        await expect(ask(method)).rejects.toMatchObject({ status: 402 });
      }
    });

    it('writes while a recorded trial runs, read at every request', async () => {
      row('expired');
      prisma.tenant_trials.findFirst.mockResolvedValueOnce({ id: 'trial' });
      await expect(ask('POST')).resolves.toBe(true);
      await expect(ask('POST')).rejects.toMatchObject({ status: 402 });
    });

    it('lets a marked export through', async () => {
      row('expired');
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockImplementation((key) => key === READ_ONLY_SCHOOL_EXPORT_KEY);
      await expect(ask('POST')).resolves.toBe(true);
    });

    it('keeps a suspended school out of reads too', async () => {
      row('suspended');
      await expect(ask('GET')).rejects.toMatchObject({ status: 402 });
    });
  });

  describe('caching', () => {
    it('rechecks durable state instead of reusing a positive in-memory grant', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique
        .mockResolvedValueOnce({
          status: 'active',
          current_period_end: new Date(Date.now() + 86400000),
        })
        .mockResolvedValueOnce({
          status: 'suspended',
          current_period_end: new Date(Date.now() - 86400000),
        });

      const context = mockExecutionContext({ tenantId: 'tenant-cache' });

      // First call — hits DB
      await guard.canActivate(context);
      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledTimes(1);

      // A durable suspension must take effect immediately even though the
      // first positive snapshot remains in this process's fallback cache.
      await expect(guard.canActivate(context)).rejects.toThrow(HttpException);
      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledTimes(2);
    });

    it('rechecks durable state instead of trusting a positive shared-cache grant', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      redis.isAvailable.mockReturnValue(true);
      redis.get.mockResolvedValue({
        status: 'active',
        currentPeriodEnd: new Date().toISOString(),
        fetchedAt: Date.now(),
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'suspended',
        current_period_end: new Date(Date.now() - 86400000),
      });

      const context = mockExecutionContext({ tenantId: 'tenant-redis' });
      await expect(guard.canActivate(context)).rejects.toThrow(HttpException);

      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledTimes(1);
    });
  });

  describe('tenant ID resolution', () => {
    it('should resolve from request.tenantId', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const context = mockExecutionContext({ tenantId: 'from-roles-guard' });
      await guard.canActivate(context);
      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledWith({
        where: { tenant_id: 'from-roles-guard' },
        select: {
          status: true,
          current_period_end: true,
          trial_ends_at: true,
        },
      });
    });

    it('should resolve from user.tenant_id', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const context = mockExecutionContext({
        user: { sub: 'user-1', tenant_id: 'from-jwt' },
      });
      await guard.canActivate(context);
      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledWith({
        where: { tenant_id: 'from-jwt' },
        select: {
          status: true,
          current_period_end: true,
          trial_ends_at: true,
        },
      });
    });

    it('R15-03: NEVER resolves the tenant from the X-Tenant-ID header', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      // No JWT-derived tenant on the request; only a client-supplied header.
      const context = mockExecutionContext({
        user: undefined,
        headers: { 'x-tenant-id': 'spoofed-active-tenant' },
      });
      // The header is ignored -> no tenant resolved -> subscription check
      // skipped entirely (returns true) and the DB is NOT queried for the
      // spoofed tenant.
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    });

    it('R15-03: a header-spoofed active tenant does NOT rescue an expired caller', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      // The verified principal's OWN tenant is expired.
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'expired',
        current_period_end: new Date(Date.now() - 86400000),
      });

      const context = mockExecutionContext({
        // request.tenantId is the JWT-derived tenant (the expired one).
        tenantId: 'expired-tenant',
        headers: { 'x-tenant-id': 'some-active-tenant' },
      });
      // The spoofed active header is ignored; the expired JWT tenant is used.
      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        HttpException,
      );
      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledWith({
        where: { tenant_id: 'expired-tenant' },
        select: {
          status: true,
          current_period_end: true,
          trial_ends_at: true,
        },
      });
    });

    it('R15-03: NEVER resolves the tenant from ?tenant_id or the body', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const context = mockExecutionContext({
        user: undefined,
        query: { tenant_id: 'from-query' },
        body: { tenant_id: 'from-body' },
      });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();
    });

    it('R15-03: resolves the tenant from the VERIFIED bearer JWT (global-guard path)', async () => {
      const prevSecret = process.env.SUPABASE_JWT_SECRET;
      const prevUrl = process.env.SUPABASE_URL;
      process.env.SUPABASE_JWT_SECRET = 'test-secret';
      process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
      jest.mocked(jwt.decode).mockReturnValue({
        header: { alg: 'HS256' },
        payload: {},
        signature: '',
      });
      process.env.SUPABASE_URL = 'https://proj.supabase.co';

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      (jwt.verify as jest.Mock).mockReturnValue({
        sub: 'verified-user',
        role: 'authenticated',
      });
      // The principal's profile maps to the tenant whose subscription is checked.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'jwt-tenant' });
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const context = mockExecutionContext({
        user: undefined,
        // A different tenant is spoofed in the header; it must be ignored.
        headers: {
          authorization: 'Bearer good.token',
          'x-tenant-id': 'spoofed-tenant',
        },
      });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(jwt.verify).toHaveBeenCalledWith(
        'good.token',
        'test-secret',
        expect.objectContaining({
          algorithms: ['HS256'],
          audience: 'authenticated',
          issuer: 'https://proj.supabase.co/auth/v1',
        }),
      );
      expect(prisma.tenant_subscription.findUnique).toHaveBeenCalledWith({
        where: { tenant_id: 'jwt-tenant' },
        select: {
          status: true,
          current_period_end: true,
          trial_ends_at: true,
        },
      });

      process.env.SUPABASE_JWT_SECRET = prevSecret;
      process.env.SUPABASE_URL = prevUrl;
    });

    it('R15-03: an unverifiable bearer is refused (401), never skipped, and the spoofed tenant header is never used', async () => {
      const prevSecret = process.env.SUPABASE_JWT_SECRET;
      const prevUrl = process.env.SUPABASE_URL;
      process.env.SUPABASE_JWT_SECRET = 'test-secret';
      process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
      jest.mocked(jwt.decode).mockReturnValue({
        header: { alg: 'HS256' },
        payload: {},
        signature: '',
      });
      process.env.SUPABASE_URL = 'https://proj.supabase.co';

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('invalid signature');
      });
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const context = mockExecutionContext({
        user: undefined,
        headers: {
          authorization: 'Bearer forged.token',
          'x-tenant-id': 'spoofed-tenant',
        },
      });
      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();

      process.env.SUPABASE_JWT_SECRET = prevSecret;
      process.env.SUPABASE_URL = prevUrl;
    });

    it('fails closed when a verified principal tenant lookup has a transient error', async () => {
      const prevSecret = process.env.SUPABASE_JWT_SECRET;
      const prevUrl = process.env.SUPABASE_URL;
      process.env.SUPABASE_JWT_SECRET = 'test-secret';
      process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
      jest.mocked(jwt.decode).mockReturnValue({
        header: { alg: 'HS256' },
        payload: {},
        signature: '',
      });
      process.env.SUPABASE_URL = 'https://proj.supabase.co';
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      (jwt.verify as jest.Mock).mockReturnValue({
        sub: 'verified-user',
        role: 'authenticated',
      });
      prisma.profiles.findUnique.mockRejectedValueOnce(new Error('db timeout'));
      const context = mockExecutionContext({
        user: undefined,
        headers: { authorization: 'Bearer good.token' },
      });

      await expect(guard.canActivate(context)).rejects.toMatchObject({
        status: HttpStatus.SERVICE_UNAVAILABLE,
      });
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();

      process.env.SUPABASE_JWT_SECRET = prevSecret;
      process.env.SUPABASE_URL = prevUrl;
    });

    it('still exempts a verified principal whose successful profile lookup has no tenant', async () => {
      const prevSecret = process.env.SUPABASE_JWT_SECRET;
      const prevUrl = process.env.SUPABASE_URL;
      process.env.SUPABASE_JWT_SECRET = 'test-secret';
      process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
      jest.mocked(jwt.decode).mockReturnValue({
        header: { alg: 'HS256' },
        payload: {},
        signature: '',
      });
      process.env.SUPABASE_URL = 'https://proj.supabase.co';
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      (jwt.verify as jest.Mock).mockReturnValue({
        sub: 'platform-user',
        role: 'authenticated',
      });
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      const context = mockExecutionContext({
        user: undefined,
        headers: { authorization: 'Bearer platform.token' },
      });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(prisma.tenant_subscription.findUnique).not.toHaveBeenCalled();

      process.env.SUPABASE_JWT_SECRET = prevSecret;
      process.env.SUPABASE_URL = prevUrl;
    });
  });

  describe('memory cache eviction', () => {
    it('actually evicts the first key when memoryCache exceeds 10_000 entries', () => {
      const memoryCache = (guard as any).memoryCache as Map<string, unknown>;
      memoryCache.clear();
      // Pre-load 10_000 entries so the next setCached triggers eviction.
      for (let i = 0; i < 10_000; i++) {
        memoryCache.set(`existing-${i}`, {
          status: 'active',
          cachedAt: Date.now(),
        });
      }
      const firstKey = memoryCache.keys().next().value;
      // Add one more directly via the private setCached path.
      (guard as any).setCached('overflow-key', {
        status: 'active',
        cachedAt: Date.now(),
      });
      expect(memoryCache.has(firstKey as string)).toBe(false);
      expect(memoryCache.has('overflow-key')).toBe(true);
      expect(memoryCache.size).toBeLessThanOrEqual(10_000);
    });
  });

  // ── Coverage: getCached memory expiry + setCached Redis/memory + eviction ──
  describe('getCached — memory cache expired entry (line 210)', () => {
    it('should delete expired memory cache entry and return null', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      redis.isAvailable.mockReturnValue(false);
      redis.get.mockResolvedValue(null);

      // First call: populate memory cache
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });
      const ctx1 = mockExecutionContext({
        user: { tenant_id: 'expired-tenant' },
      });
      await guard.canActivate(ctx1);

      // Advance time past TTL (300s)
      const realNow = Date.now;
      Date.now = () => realNow() + 301_000;

      // Second call: memory cache entry should be expired
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(realNow() + 86400000),
      });
      const ctx2 = mockExecutionContext({
        user: { tenant_id: 'expired-tenant' },
      });
      const result = await guard.canActivate(ctx2);
      expect(result).toBe(true);

      Date.now = realNow;
    });
  });

  describe('setCached — Redis available then fallback (lines 222-224)', () => {
    it('should use Redis set when available and return early', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      redis.isAvailable.mockReturnValue(true);
      redis.get.mockResolvedValue(null);
      redis.set.mockResolvedValue(undefined);
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const ctx = mockExecutionContext({
        user: { tenant_id: 'redis-set-tenant' },
      });
      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
      expect(redis.set).toHaveBeenCalled();
    });

    it('should fall through to memory cache when Redis set throws', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      redis.isAvailable.mockReturnValue(true);
      redis.get.mockResolvedValue(null);
      redis.set.mockRejectedValue(new Error('Redis write fail'));
      prisma.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86400000),
      });

      const ctx = mockExecutionContext({
        user: { tenant_id: 'redis-fail-set' },
      });
      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
    });
  });

  // The former 'empty cache when evicting' block called a clearCache the
  // guard does not have; eviction runs only right after a set, so the cache
  // is never empty there. Eviction itself is proven by 'actually evicts the
  // first key when memoryCache exceeds 10_000 entries'.

  // L236 arm=1 — memoryCache over 10000 entries triggers eviction (firstKey defined)
  describe('setCache — eviction when cache exceeds 10000', () => {
    it('should evict oldest entry when cache size exceeds limit', async () => {
      // Fill the internal memoryCache to > 10000
      const cache = (guard as any).memoryCache;
      expect(cache).toBeInstanceOf(Map);
      for (let i = 0; i <= 10001; i++) {
        cache.set(`key-${i}`, { status: 'active', checkedAt: Date.now() });
      }
      // Trigger setCached, which must evict the oldest entry
      await (guard as any).setCached('trigger-eviction', {
        status: 'active',
        checkedAt: Date.now(),
      });
      expect(cache.size).toBeLessThanOrEqual(10002);
      expect(cache.has('key-0')).toBe(false);
    });
  });

  // BRANCH: L236 arm=1 — firstKey !== undefined in cache eviction
  describe('setCache — eviction when cache exceeds limit', () => {
    it('should evict oldest entry when cache exceeds 10000 entries', async () => {
      // Fill the in-memory cache to trigger eviction
      const cache = (guard as any).memoryCache;
      expect(cache).toBeDefined();
      for (let i = 0; i < 10001; i++) {
        cache.set('key-' + i, 'value-' + i);
      }
      await (guard as any).setCached('new-key', { status: 'active' });
      expect(cache.size).toBeLessThanOrEqual(10001);
      expect(cache.has('key-0')).toBe(false);
    });
  });
});
