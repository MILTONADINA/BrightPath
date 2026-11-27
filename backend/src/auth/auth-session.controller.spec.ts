import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthSessionController } from './auth-session.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityService } from '../security/security.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY, UserRole } from './roles.decorator';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { ALLOW_WITHOUT_MFA_KEY } from './allow-without-mfa.decorator';
import { serverAuthorityClaims } from './native-signal-authority.helper';

describe('AuthSessionController', () => {
  let controller: AuthSessionController;

  const sessionStore = {
    $executeRaw: jest.fn(),
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: 'session-row' }),
    },
  };
  const prisma = {
    ...sessionStore,
    $transaction: jest.fn((write: (tx: typeof sessionStore) => Promise<void>) =>
      write(sessionStore),
    ),
    profiles: { findUnique: jest.fn() },
    tenant_settings: { upsert: jest.fn() },
  };
  const security = {
    recordLoginAttempt: jest.fn(),
    logSecurityEvent: jest.fn(),
  };

  // user_id/tenant_id come from the JWT; ip is req.ip, which Express derives
  // under `trust proxy` = 1 from the proxy-appended (rightmost) hop. The
  // leftmost X-Forwarded-For value is client-typed and must never be recorded.
  const req = {
    organizationScope: { tenantWide: true, organizationIds: [] },
    user: { sub: 'u-1', tenant_id: 't-1' },
    headers: { 'x-forwarded-for': '198.51.100.66, 203.0.113.7' },
    ip: '203.0.113.7',
    socket: { remoteAddress: '10.0.0.9' },
  } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthSessionController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: SecurityService, useValue: security },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthSessionController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('recordLogin', () => {
    it('INV-SEC-051: never records the client-typed leftmost X-Forwarded-For or X-Real-IP', async () => {
      security.recordLoginAttempt.mockResolvedValue(undefined);
      security.logSecurityEvent.mockResolvedValue({ id: 'e-1' });
      const spoofed = {
        organizationScope: { tenantWide: true, organizationIds: [] },
        user: { sub: 'u-1', tenant_id: 't-1' },
        headers: {
          'x-forwarded-for': '198.51.100.66, 203.0.113.7',
          'x-real-ip': '198.51.100.77',
        },
        ip: '203.0.113.7',
        socket: { remoteAddress: '10.0.0.9' },
      } as never;
      await controller.recordLogin(spoofed);
      const recorded = security.recordLoginAttempt.mock.calls[0][1];
      expect(recorded).toBe('203.0.113.7');
      expect(recorded).not.toBe('198.51.100.66');
      expect(recorded).not.toBe('198.51.100.77');
    });

    it('falls back to the socket peer when Express derived no req.ip', async () => {
      security.recordLoginAttempt.mockResolvedValue(undefined);
      security.logSecurityEvent.mockResolvedValue({ id: 'e-1' });
      const direct = {
        organizationScope: { tenantWide: true, organizationIds: [] },
        user: { sub: 'u-1', tenant_id: 't-1' },
        headers: { 'x-forwarded-for': '198.51.100.66' },
        socket: { remoteAddress: '10.0.0.9' },
      } as never;
      await controller.recordLogin(direct);
      expect(security.recordLoginAttempt.mock.calls[0][1]).toBe('10.0.0.9');
    });

    it('records a successful login_attempts row + a login_success audit event from the JWT', async () => {
      security.recordLoginAttempt.mockResolvedValue(undefined);
      security.logSecurityEvent.mockResolvedValue({ id: 'e-1' });

      await controller.recordLogin(req);

      // login_attempts row (anchors the lockout window) — success=true, ip from
      // req.ip (the trusted hop), user from the JWT sub (never the body).
      expect(security.recordLoginAttempt).toHaveBeenCalledWith(
        'u-1',
        '203.0.113.7',
        true,
        // 4th arg: the JWT tenant. Without it the row lands with tenant_id NULL
        // and is invisible to the security console (both readers match exactly).
        't-1',
      );
      // SG-2 'auth' critical-action audit row, tenant/user from the JWT.
      expect(security.logSecurityEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 't-1',
          user_id: 'u-1',
          event_type: 'login_success',
          ip_address: '203.0.113.7',
        }),
      );
    });

    it.each([undefined, null])(
      'records a platform administrator login with tenant %p without inventing a tenant',
      async (tenantId) => {
        const globalReq: Parameters<AuthSessionController['recordLogin']>[0] =
          structuredClone(req);
        globalReq.user = {
          sub: 'platform-1',
          tenant_id: tenantId,
          sessionId: 'global-session',
        };
        security.recordLoginAttempt.mockResolvedValue(undefined);
        security.logSecurityEvent.mockResolvedValue({ id: 'global-event' });

        await expect(
          controller.recordLogin(globalReq),
        ).resolves.toBeUndefined();

        expect(security.recordLoginAttempt).toHaveBeenCalledWith(
          'platform-1',
          '203.0.113.7',
          true,
          undefined,
        );
        expect(sessionStore.user_sessions.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            user_id: 'platform-1',
            tenant_id: null,
            session_token: 'global-session',
          }),
        });
        expect(security.logSecurityEvent).not.toHaveBeenCalled();
      },
    );

    it.each([undefined, ''])(
      'refuses actor %p before recording a login',
      async (sub) => {
        const actorlessReq: Parameters<
          AuthSessionController['recordLogin']
        >[0] = structuredClone(req);
        Reflect.set(actorlessReq.user, 'sub', sub);

        await expect(
          controller.recordLogin(actorlessReq),
        ).rejects.toBeInstanceOf(UnauthorizedException);
        expect(security.recordLoginAttempt).not.toHaveBeenCalled();
        expect(security.logSecurityEvent).not.toHaveBeenCalled();
        expect(prisma.$executeRaw).not.toHaveBeenCalled();
      },
    );

    it('swallows an audit-event failure so logging never blocks the login', async () => {
      security.recordLoginAttempt.mockResolvedValue(undefined);
      security.logSecurityEvent.mockRejectedValue(new Error('db down'));

      await expect(controller.recordLogin(req)).resolves.toBeUndefined();
      expect(security.recordLoginAttempt).toHaveBeenCalledTimes(1);
    });

    it('falls back to the socket address when no forwarded header is present', async () => {
      security.recordLoginAttempt.mockResolvedValue(undefined);
      security.logSecurityEvent.mockResolvedValue({ id: 'e-2' });

      const noHeaderReq = {
        user: { sub: 'u-2', tenant_id: 't-2' },
        headers: {},
        socket: { remoteAddress: '10.0.0.9' },
      } as never;
      await controller.recordLogin(noHeaderReq);

      expect(security.recordLoginAttempt).toHaveBeenCalledWith(
        'u-2',
        '10.0.0.9',
        true,
        't-2',
      );
    });
  });

  describe('updateSessionSettings', () => {
    it('refuses a request without an actor (401) before any read', async () => {
      await expect(
        controller.updateSessionSettings(
          { user: { tenant_id: 't-1' } } as never,
          { sessionTimeoutMinutes: 30 } as never,
        ),
      ).rejects.toThrow(UnauthorizedException);
      expect(prisma.tenant_settings.upsert).not.toHaveBeenCalled();
    });

    it('rejects a school-scoped administrator before the tenant-wide write', async () => {
      await expect(
        controller.updateSessionSettings(
          {
            ...req,
            organizationScope: {
              tenantWide: false,
              organizationIds: ['school-a'],
            },
          } as never,
          { sessionTimeoutMinutes: 30 } as never,
        ),
      ).rejects.toThrow('Tenant-wide authority is required');
      expect(prisma.tenant_settings.upsert).not.toHaveBeenCalled();
    });

    it('upserts settings against the REAL tenant_settings columns after confirming tenant ownership', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      prisma.tenant_settings.upsert.mockResolvedValue({ id: 'ts-1' });

      const result = await controller.updateSessionSettings(req, {
        sessionTimeoutMinutes: 30,
      } as never);

      // Regression for the always-500 bug: the write must hit the model upsert
      // (setting_category + settings jsonb, unique (tenant_id, setting_category)),
      // NOT the legacy raw INSERT into non-existent key/value columns.
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      expect(prisma.tenant_settings.upsert).toHaveBeenCalledWith({
        where: {
          tenant_id_setting_category: {
            tenant_id: 't-1',
            setting_category: 'session_settings',
          },
        },
        create: {
          tenant_id: 't-1',
          setting_category: 'session_settings',
          settings: { sessionTimeoutMinutes: 30 },
        },
        update: {
          settings: { sessionTimeoutMinutes: 30 },
          updated_at: expect.any(Date),
        },
      });
      expect(result).toEqual({
        success: true,
        settings: { sessionTimeoutMinutes: 30 },
      });
    });

    it('rejects a tenant mismatch', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'other' });

      await expect(
        controller.updateSessionSettings(req, {} as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // HIGH RBAC fix: the TENANT-WIDE session-policy write must be admin-gated
  // (was un-gated → any STUDENT/PARENT could change the tenant's session
  // policy). Mirrors R114/R121 role-metadata assertions.
  describe('@Roles metadata', () => {
    it('updateSessionSettings is role-gated to ADMIN/PRINCIPAL/OWNER (no @SkipRoles)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AuthSessionController.prototype.updateSessionSettings,
      );
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.OWNER,
      ]);
      const skip = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        AuthSessionController.prototype.updateSessionSettings,
      );
      expect(skip).toBeUndefined();
      // STUDENT/PARENT must NOT be able to write the tenant session policy.
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).not.toContain(UserRole.PARENT);
    });

    it('recordLogin keeps @SkipRoles so every authenticated role can self-record', () => {
      const skip = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        AuthSessionController.prototype.recordLogin,
      );
      expect(skip).toBe(true);
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AuthSessionController.prototype.recordLogin,
      );
      expect(roles).toBeUndefined();
      expect(
        Reflect.getMetadata(
          ALLOW_WITHOUT_MFA_KEY,
          AuthSessionController.prototype.recordLogin,
        ),
      ).toBe(true);
    });
  });
  /**
   * Feature 82 D4 anchor (FR-012..FR-014, US-82.6) on the session surface: the
   * login hook every native and web client calls after sign-in records exactly
   * one successful login from the server-derived identity. A local-presence
   * result, device-risk flag or store/channel claim on the token creates no
   * MFA, elevation, role, extra telemetry or availability on this surface.
   */
  describe('BPB-SECURITY-PRINCIPAL-THREAT surface', () => {
    it('BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority', async () => {
      security.recordLoginAttempt.mockResolvedValue(undefined);
      security.logSecurityEvent.mockResolvedValue({ id: 'e-1' });
      const claims = serverAuthorityClaims({
        amr: [
          { method: 'password', timestamp: 1_786_729_200 },
          { method: 'biometric', timestamp: 1_786_729_201 },
        ],
        app_metadata: {
          provider: 'email',
          device_risk: 'rooted',
          store: 'sideload',
          roles: ['platform_admin'],
        },
        user_metadata: {
          local_presence: 'SUCCESS',
          certificate_chain_valid: false,
        },
      });
      expect(claims.localPresence).toMatchObject({
        serverAuthority: false,
        serverMfa: false,
        serverElevation: false,
        telemetryPermission: false,
      });
      expect(claims.nativeSignals).toMatchObject({
        serverAuthority: false,
        telemetryPermission: false,
        availability: false,
        replayLocalDataAsAuthority: false,
      });

      const nativeReq = {
        organizationScope: { tenantWide: true, organizationIds: [] },
        user: {
          sub: 'u-1',
          tenant_id: 't-1',
          amr: claims.amr,
          appMetadata: claims.appMetadata,
          userMetadata: claims.userMetadata,
        },
        headers: {
          'x-device-risk': 'rooted',
          'x-app-store': 'sideload',
          'x-local-presence': 'SUCCESS',
        },
        ip: '203.0.113.7',
        socket: { remoteAddress: '10.0.0.9' },
      } as never;
      await controller.recordLogin(nativeReq);

      // Exactly one success row from the JWT identity; nothing else recorded.
      expect(security.recordLoginAttempt).toHaveBeenCalledTimes(1);
      expect(security.recordLoginAttempt).toHaveBeenCalledWith(
        'u-1',
        '203.0.113.7',
        true,
        't-1',
      );
      const recorded = JSON.stringify([
        security.logSecurityEvent.mock.calls,
        prisma.user_sessions.create.mock.calls,
        sessionStore.$executeRaw.mock.calls,
      ]);
      for (const leaked of [
        'biometric',
        'platform_admin',
        'device_risk',
        'sideload',
        'local_presence',
        'mfa_verified',
        'elevat',
      ]) {
        expect(recorded).not.toContain(leaked);
      }
      // The surface never exempts itself from roles beyond self-recording and
      // never marks the session MFA-complete.
      expect(prisma.tenant_settings.upsert).not.toHaveBeenCalled();
    });
  });
});

// ------------------------------------------------- BPA-SESSION-CUSTODY D4
import { readFileSync as read34 } from 'node:fs';
import { join as join34 } from 'node:path';
import {
  classifyCredentialPresentation as classify34,
  evaluateCredentialAuthority as authority34,
} from '../common/session-custody/credential-authority.helper';

describe('BPA-SESSION-CUSTODY D4 auth session routes', () => {
  it('BPA-SESSION-CUSTODY D4 BP-BLUEPRINT-0153-AC-001: auth session routes accept exactly one credential channel and keep no second credential store, whatever custody is proposed', () => {
    const src = read34(join34(__dirname, 'auth-session.controller.ts'), 'utf8');
    // The routes neither read a second credential channel nor write one.
    expect(src).not.toMatch(/headers\[?\.?['"]?authorization/i);
    expect(src).not.toMatch(
      /localStorage|sessionStorage|SharedPreferences|res\.cookie\(|setHeader\(\s*['"]set-cookie/i,
    );
    expect(src).not.toMatch(
      /access_token|refresh_token|accessToken|refreshToken/,
    );
    // Every route is guarded by the one session guard at the class level.
    expect(src).toMatch(/@UseGuards\(\s*SupabaseGuard/);
    expect(
      classify34({ hasSessionCookie: true, hasAuthorizationHeader: true }),
    ).toBe('ambiguous');
    expect(
      authority34([
        {
          surface: 'portal',
          kind: 'bff_server_session',
          location: 'bff_sessions',
          holdsProviderCredential: true,
        },
        {
          surface: 'portal',
          kind: 'log',
          location: 'session audit',
          holdsProviderCredential: false,
        },
      ]),
    ).toMatchObject({ ok: true, authorityCount: { portal: 1, native: 0 } });
  });
});
