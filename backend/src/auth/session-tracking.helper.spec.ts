import { Logger } from '@nestjs/common';
import {
  isSessionRevoked,
  recordSuccessfulLogin,
  recordUserSession,
  revokeAllUserSessions,
  sessionIdFromPayload,
} from './session-tracking.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * public.user_sessions had 14 read/update sites across 6 files and NOT ONE
 * insert anywhere in the repo. So the "active devices" screen was permanently
 * empty, and every sign-out-everywhere / lockout / offboarding revocation
 * updated 0 rows — a security control the UI presented as working.
 */
describe('session tracking', () => {
  const logger = new Logger('test');
  let prisma: {
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
    user_sessions: {
      upsert: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
      user_sessions: {
        upsert: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  const p = (over: Record<string, unknown> = {}) => ({
    session_id: 'sess-1',
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...over,
  });

  describe('sessionIdFromPayload', () => {
    it('reads Supabase’s required session_id claim', () => {
      expect(sessionIdFromPayload(p())).toBe('sess-1');
    });

    it('returns null for a missing or non-string claim', () => {
      expect(sessionIdFromPayload({})).toBeNull();
      expect(sessionIdFromPayload({ session_id: 42 })).toBeNull();
      expect(sessionIdFromPayload({ session_id: '' })).toBeNull();
    });
  });

  describe('recordUserSession', () => {
    it('CREATES the row nothing in the codebase ever created', async () => {
      await recordUserSession(prisma as unknown as PrismaService, logger, {
        userId: 'u-1',
        tenantId: 't-1',
        payload: p(),
        ip: '10.0.0.1',
        userAgent: 'Flutter/1.0',
      });

      expect(prisma.user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'u-1',
          tenant_id: 't-1',
          session_token: 'sess-1',
          ip_address: '10.0.0.1',
          user_agent: 'Flutter/1.0',
          is_active: true,
        }),
      });
      expect(prisma.user_sessions.upsert).not.toHaveBeenCalled();
    });

    it('derives expires_at from the token exp (column is NOT NULL)', async () => {
      const exp = Math.floor(Date.now() / 1000) + 1800;
      await recordUserSession(prisma as unknown as PrismaService, logger, {
        userId: 'u-1',
        tenantId: 't-1',
        payload: p({ exp }),
        ip: null,
        userAgent: null,
      });

      const data = prisma.user_sessions.create.mock.calls[0][0].data;
      expect(data.expires_at).toEqual(new Date(exp * 1000));
    });

    it('uses a bounded one-hour expiry when a verified payload omits exp', async () => {
      const earliestExpiry = Date.now() + 3_599_000;

      await recordUserSession(prisma as unknown as PrismaService, logger, {
        userId: 'session-exp-fallback-user',
        tenantId: 'session-exp-fallback-tenant',
        payload: { session_id: 'session-exp-fallback-id' },
        ip: null,
        userAgent: null,
      });

      const expiresAt =
        prisma.user_sessions.create.mock.calls[0][0].data.expires_at;
      expect(expiresAt).toBeInstanceOf(Date);
      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(earliestExpiry);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 3_601_000);
    });

    // Refresh rather than stack, or the device list fills with duplicates of
    // the same session on every sign-in.
    it('refreshes an existing row instead of creating a duplicate', async () => {
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 1 });
      await recordUserSession(prisma as unknown as PrismaService, logger, {
        userId: 'u-1',
        tenantId: 't-1',
        payload: p(),
        ip: null,
        userAgent: null,
      });

      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'u-1', session_token: 'sess-1' },
        }),
      );
      expect(prisma.user_sessions.create).not.toHaveBeenCalled();
    });

    it('never reactivates or recreates a revoked session tombstone', async () => {
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 1 });
      await recordUserSession(prisma as unknown as PrismaService, logger, {
        userId: 'u-1',
        tenantId: 't-1',
        payload: p(),
        ip: null,
        userAgent: null,
      });

      const data = prisma.user_sessions.updateMany.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('is_active');
      expect(data).not.toHaveProperty('ended_at');
    });

    it('does nothing when the token carries no session_id', async () => {
      await recordUserSession(prisma as unknown as PrismaService, logger, {
        userId: 'u-1',
        tenantId: 't-1',
        payload: {},
        ip: null,
        userAgent: null,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    // Best-effort: a telemetry write must never block a user from signing in.
    it('never throws when the write fails', async () => {
      prisma.$transaction.mockRejectedValue(new Error('db down'));
      await expect(
        recordUserSession(prisma as unknown as PrismaService, logger, {
          userId: 'u-1',
          tenantId: 't-1',
          payload: p(),
          ip: null,
          userAgent: null,
        }),
      ).resolves.toBeUndefined();
    });
  });

  describe('isSessionRevoked', () => {
    it('reports an explicitly deactivated session as revoked', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([
        { session_token: 'sess-1', is_active: false, ended_at: null },
      ]);
      await expect(
        isSessionRevoked(prisma as unknown as PrismaService, 'u-1', 'sess-1'),
      ).resolves.toBe(true);
    });

    it('reports an ended session as revoked', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([
        {
          session_token: 'sess-1',
          is_active: true,
          ended_at: new Date(),
        },
      ]);
      await expect(
        isSessionRevoked(prisma as unknown as PrismaService, 'u-1', 'sess-1'),
      ).resolves.toBe(true);
    });

    it('treats a live session as NOT revoked', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([
        { session_token: 'sess-1', is_active: true, ended_at: null },
      ]);
      await expect(
        isSessionRevoked(prisma as unknown as PrismaService, 'u-1', 'sess-1'),
      ).resolves.toBe(false);
    });

    it('treats any terminal duplicate as authoritative even when a live copy is returned first', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([
        {
          session_token: 'duplicate-session-tag',
          is_active: true,
          ended_at: null,
        },
        {
          session_token: 'duplicate-session-tag',
          is_active: false,
          ended_at: new Date('2026-08-17T09:00:00.000Z'),
        },
      ]);

      const revoked = await isSessionRevoked(
        prisma as unknown as PrismaService,
        'duplicate-user-tag',
        'duplicate-session-tag',
      );

      expect(prisma.user_sessions.findMany).toHaveBeenCalledTimes(1);
      expect(revoked).toBe(true);
    });

    // FAIL-OPEN on absence is deliberate and load-bearing: every session that
    // predates this tracking, and every client that never calls the login hook,
    // has no row. Treating "no row" as revoked would sign out the entire user
    // base on deploy.
    it('treats a MISSING row as no-opinion, not revoked', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([]);
      await expect(
        isSessionRevoked(prisma as unknown as PrismaService, 'u-1', 'sess-1'),
      ).resolves.toBe(false);
    });

    it('skips the lookup entirely without a session id', async () => {
      await expect(
        isSessionRevoked(prisma as unknown as PrismaService, 'u-1', null),
      ).resolves.toBe(false);
      expect(prisma.user_sessions.findMany).not.toHaveBeenCalled();
    });

    it('revokes an untracked token issued before a logout-all cutoff', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([
        {
          session_token: '__brightpath_revoke_all__',
          is_active: false,
          ended_at: new Date('2026-08-10T08:00:00.000Z'),
        },
      ]);

      await expect(
        isSessionRevoked(
          prisma as unknown as PrismaService,
          'u-1',
          'never-recorded',
          1_786_348_799,
          't-1',
        ),
      ).resolves.toBe(true);
    });

    it('does not revoke a fresh token issued after an older cutoff', async () => {
      prisma.user_sessions.findMany.mockResolvedValue([
        {
          session_token: '__brightpath_revoke_all__',
          is_active: false,
          ended_at: new Date('2026-08-10T08:00:00.000Z'),
        },
      ]);

      await expect(
        isSessionRevoked(
          prisma as unknown as PrismaService,
          'u-1',
          'new-session',
          1_786_348_801,
          't-1',
        ),
      ).resolves.toBe(false);
    });

    // Row 89c: a JWT iat has one-second resolution, the cutoff has
    // millisecond resolution. At every tie the cutoff wins (iat <= cutoff).
    describe('same-instant cutoff (stricter rule wins)', () => {
      const cutoffRow = (endedAt: string) => ({
        session_token: '__brightpath_revoke_all__:t-1',
        is_active: false,
        ended_at: new Date(endedAt),
      });
      const check = (iat: number) =>
        isSessionRevoked(
          prisma as unknown as PrismaService,
          'u-1',
          'never-recorded',
          iat,
          't-1',
        );
      const cutoffSeconds = Date.parse('2026-08-10T08:00:00.000Z') / 1000;

      it('revokes a token whose iat equals the cutoff to the millisecond', async () => {
        prisma.user_sessions.findMany.mockResolvedValue([
          cutoffRow('2026-08-10T08:00:00.000Z'),
        ]);
        await expect(check(cutoffSeconds)).resolves.toBe(true);
      });

      it('revokes a token minted in the cutoff second but after the cutoff millisecond', async () => {
        prisma.user_sessions.findMany.mockResolvedValue([
          cutoffRow('2026-08-10T08:00:00.700Z'),
        ]);
        await expect(check(cutoffSeconds)).resolves.toBe(true);
      });

      it('admits a token only from the next whole second after the cutoff', async () => {
        prisma.user_sessions.findMany.mockResolvedValue([
          cutoffRow('2026-08-10T08:00:00.999Z'),
        ]);
        await expect(check(cutoffSeconds + 1)).resolves.toBe(false);
      });
    });
  });

  describe('revokeAllUserSessions', () => {
    it('persists a cutoff even when no tracked session row exists', async () => {
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });

      const result = await revokeAllUserSessions(
        prisma as unknown as PrismaService,
        'u-1',
        {
          tenantId: 't-1',
          now: new Date('2026-08-10T08:00:00.000Z'),
          custodyActor: 'SERVER_POLICY',
        },
      );

      expect(result).toEqual({ count: 0 });
      expect(prisma.user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'u-1',
          tenant_id: 't-1',
          session_token: '__brightpath_revoke_all__:t-1',
          is_active: false,
          ended_at: new Date('2026-08-10T08:00:00.000Z'),
        }),
      });
      expect(prisma.user_sessions.upsert).not.toHaveBeenCalled();
      // ADR-012 F18: the custody row of each native-bound ended session is
      // written right after the update, then the cutoff key is locked.
      const custody = prisma.$executeRaw.mock.calls[0][0] as {
        sql: unknown;
        values: unknown[];
      };
      expect(String(custody.sql)).toContain(
        'INSERT INTO public.native_session_custody_events',
      );
      expect(custody.values).toContain('SERVER_POLICY');
      expect(
        String((prisma.$executeRaw.mock.calls[1][0] as { sql: unknown }).sql),
      ).toContain('pg_advisory_xact_lock');
    });
  });

  describe('recordSuccessfulLogin', () => {
    const security = {
      recordLoginAttempt: jest.fn().mockResolvedValue(undefined),
      logSecurityEvent: jest.fn().mockResolvedValue(undefined),
    };
    const servicePrototype: PrismaService = Object.create(
      PrismaService.prototype,
    );
    const call = (tenantId?: string) =>
      recordSuccessfulLogin(
        { prisma: Object.assign(servicePrototype, prisma), logger, security },
        {
          userId: 'u-1',
          tenantId,
          ip: '10.0.0.1',
          userAgent: 'UA',
          sessionId: 'sess-1',
        },
      );

    beforeEach(() => jest.clearAllMocks());

    it('records the tenant audit event when a tenant exists', async () => {
      await call('t-1');
      expect(security.logSecurityEvent).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 't-1', user_id: 'u-1' }),
      );
    });

    it('a tenant-less (global) actor still records login + session but never a tenant audit event', async () => {
      await call(undefined);
      expect(security.recordLoginAttempt).toHaveBeenCalledWith(
        'u-1',
        '10.0.0.1',
        true,
        undefined,
      );
      expect(prisma.user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: null,
          session_token: 'sess-1',
        }),
      });
      expect(security.logSecurityEvent).not.toHaveBeenCalled();
    });
  });
});
