import { Test, TestingModule } from '@nestjs/testing';
import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ImpersonationService } from './impersonation.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from './live-operator.spec-helper';
import {
  AuthHookSecretGuard,
  AUTH_HOOK_SECRET_ENV,
} from './auth-hook-secret.guard';

describe('ImpersonationService', () => {
  let service: ImpersonationService;
  let mockPrisma: Record<string, jest.Mock> & {
    profiles: { findFirst: jest.Mock };
    organizations: { findFirst: jest.Mock };
  };
  const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

  const createMockPrisma = () =>
    (() => {
      const mock: Record<string, unknown> = {
        $queryRaw: jest.fn(),
        $executeRaw: jest.fn(),
        profiles: {
          findFirst: jest.fn(),
        },
        organizations: {
          findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
        },
      };
      // The end + audit pair runs in one interactive transaction on the same client.
      mock.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(mock));
      return mock;
    })() as any;

  beforeEach(async () => {
    mockPrisma = createMockPrisma();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImpersonationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(ImpersonationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============ startImpersonation ============

  describe('startImpersonation', () => {
    it('should throw ForbiddenException when target is from different tenant', async () => {
      // The tenant-scoped lookup intentionally makes a foreign target look
      // exactly like a missing one.
      mockPrisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when target profile not found', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block role escalation (target has equal authority)', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-a',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'admin' }]);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should block role escalation (target has higher authority)', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-a',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'platform_admin' }]);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should succeed when impersonating lower-authority user', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-a',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin', organization_id: null }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-123' }]);

      const result = await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'debugging',
      });

      expect((result as any).session).toBeDefined();
      expect((result as any).session.id).toBe('session-123');
      expect((result as any).token).toBe('impersonation_session-123');
      expect((result as any).session.expires_at).toBeInstanceOf(Date);
    });

    it('lets a tenant-global platform administrator derive the target tenant server-side', async () => {
      // INV-AUTHZ-350: a live platform operator, not the role label alone.
      Object.assign(mockPrisma, liveOperatorGrantReads('platform-1'));
      Object.assign(mockPrisma.profiles, tenantlessProfileReads());
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-a',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([
          { role: 'platform_admin', organization_id: null },
        ])
        .mockResolvedValueOnce([
          { role: 'principal', organization_id: 'school-a' },
        ])
        .mockResolvedValueOnce([{ id: 'platform-session' }]);

      const result = await service.startImpersonation(
        'platform-1',
        '',
        { targetUserId: 'target-1', reason: 'support' },
        true,
      );

      expect(result.session.target_tenant_id).toBe('tenant-1');
      expect(mockPrisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'target-1', tenant_id: { not: null } },
        select: {
          tenant_id: true,
          organization_id: true,
          school_id: true,
          status: true,
        },
      });
    });

    // SECURITY (R43): the caller's + target's authority level must be computed
    // ONLY from role rows in the acting tenant (or platform-global, tenant_id
    // NULL) — never from roles held in some OTHER tenant. An unscoped query let a
    // caller who is a low-privilege member here but an admin elsewhere escalate.
    it('scopes both authority-level role queries to the acting tenant (or platform-global)', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-a',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-xyz' }]);

      await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'debugging',
      });

      const sqlOf = (call: unknown[]) => (call[0] as string[]).join('?');
      const roleCalls = mockPrisma.$queryRaw.mock.calls.filter((c) =>
        sqlOf(c).includes('FROM user_roles'),
      );
      // exactly the impersonator query + the target query, both tenant-scoped.
      expect(roleCalls).toHaveLength(2);
      for (const c of roleCalls) {
        const sql = sqlOf(c);
        expect(sql).toContain('tenant_id');
        expect(sql).toContain('IS NULL'); // platform-global roles still count
        expect(c).toContain('tenant-1'); // acting tenant bound as a param
      }
    });

    it('fails closed when the acting tenant is missing', async () => {
      await expect(
        service.startImpersonation('user-1', '', {
          targetUserId: 'target-1',
          reason: 'test',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('should throw 500 on unexpected failure', async () => {
      mockPrisma.profiles.findFirst.mockRejectedValue(new Error('DB error'));

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'debugging',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when a non-Error is thrown (raw value path)', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-a',
      });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin' }])
        .mockRejectedValue('raw string error');

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'test',
        }),
      ).rejects.toThrow('Failed to start impersonation');
    });

    it('denies admin@school-A impersonating a target in school B', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-b',
        school_id: 'school-b',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([
          { role: 'admin', organization_id: 'school-a' },
          { role: 'teacher', organization_id: 'school-b' },
        ])
        .mockResolvedValueOnce([
          { role: 'teacher', organization_id: 'school-b' },
        ]);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'support',
        }),
      ).rejects.toThrow('Target user is not available for impersonation');
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(2);
    });

    it('allows an admin role row scoped to the target school', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-b',
        school_id: 'school-b',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin', organization_id: 'school-b' }])
        .mockResolvedValueOnce([
          { role: 'teacher', organization_id: 'school-b' },
        ])
        .mockResolvedValueOnce([{ id: 'session-school-b' }]);

      const result = await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'support',
      });
      expect(result.session.id).toBe('session-school-b');
    });

    it('does not borrow owner authority from school A for an admin row in B', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-b',
        school_id: 'school-b',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([
          { role: 'owner', organization_id: 'school-a' },
          { role: 'admin', organization_id: 'school-b' },
        ])
        .mockResolvedValueOnce([
          { role: 'principal', organization_id: 'school-b' },
        ]);

      await expect(
        service.startImpersonation('user-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'support',
        }),
      ).rejects.toThrow(
        'Cannot impersonate a user with equal or higher authority',
      );
    });

    it('preserves a tenant-wide owner row for a resolvable target school', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-b',
        school_id: 'school-b',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'owner', organization_id: null }])
        .mockResolvedValueOnce([{ role: 'admin', organization_id: 'school-b' }])
        .mockResolvedValueOnce([{ id: 'session-owner' }]);

      const result = await service.startImpersonation('owner-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'support',
      });
      expect(result.session.id).toBe('session-owner');
    });

    it('uses the legacy school binding when canonical scope is absent', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: null,
        school_id: 'school-b',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ role: 'admin', organization_id: 'school-b' }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-legacy' }]);

      const result = await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'support',
      });
      expect(result.session.id).toBe('session-legacy');
    });

    it('denies a target profile with no school scope', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: null,
        school_id: null,
      });

      await expect(
        service.startImpersonation('owner-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'support',
        }),
      ).rejects.toThrow('Target user is not available for impersonation');
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('denies conflicting canonical and legacy target schools', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
        school_id: 'school-b',
      });

      await expect(
        service.startImpersonation('owner-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'support',
        }),
      ).rejects.toThrow('Target user is not available for impersonation');
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('denies a target whose claimed school is absent from the tenant', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        tenant_id: 'tenant-1',
        organization_id: 'school-x',
        school_id: 'school-x',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.startImpersonation('owner-1', 'tenant-1', {
          targetUserId: 'target-1',
          reason: 'support',
        }),
      ).rejects.toThrow('Target user is not available for impersonation');
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('tenant-scopes target lookup so foreign and missing ids are indistinguishable', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.startImpersonation('owner-1', 'tenant-1', {
          targetUserId: 'foreign-or-missing',
          reason: 'support',
        }),
      ).rejects.toThrow('Target user is not available for impersonation');
      expect(mockPrisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-or-missing', tenant_id: 'tenant-1' },
        select: {
          tenant_id: true,
          organization_id: true,
          school_id: true,
          status: true,
        },
      });
    });
  });

  // ============ endImpersonation ============

  describe('endImpersonation', () => {
    it('should throw 404 when session does not belong to admin/tenant (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await expect(
        service.endImpersonation(
          'session-1',
          'admin-1',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toThrow(NotFoundException);
      // ownership-scoped SELECT must run; no UPDATE attempted
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('FR-011 should throw 403 SUPPORT_ELEVATION_EXPIRED when session already expired', async () => {
      const pastDate = new Date(Date.now() - 1000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: pastDate, ended_at: null },
      ]);

      await expect(
        service.endImpersonation(
          'session-1',
          'admin-1',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
    });

    it('should throw 400 when session already ended (F-035)', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: new Date() },
      ]);

      await expect(
        service.endImpersonation(
          'session-1',
          'admin-1',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('FR-011 refuses a session with a null expires_at as expired (no non-expiring elevation)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: null, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await expect(
        service.endImpersonation(
          'session-1',
          'admin-1',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should end session successfully', async () => {
      const futureDate = new Date(Date.now() + 60000);
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: futureDate, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await service.endImpersonation(
        'session-1',
        'admin-1',
        'tenant-1',
        TENANT_WIDE,
      );

      expect(result.success).toBe(true);
    });

    it('lets a tenant-global platform administrator force-end a tenant session', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        {
          tenant_id: 'tenant-1',
          admin_id: 'admin-1',
          target_user_id: 'target-1',
          expires_at: new Date(Date.now() + 60_000),
          ended_at: null,
          organization_id: 'school-a',
          school_id: 'school-a',
        },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await expect(
        service.endImpersonation(
          'session-1',
          'platform-1',
          '',
          undefined,
          true,
        ),
      ).resolves.toEqual({ success: true });

      const readSql = String(mockPrisma.$queryRaw.mock.calls[0][0]);
      expect(readSql).not.toContain('il.tenant_id =');
      const auditSql = mockPrisma.$executeRaw.mock.calls[1][0] as {
        values: unknown[];
      };
      expect(auditSql.values).toEqual(
        expect.arrayContaining(['platform-1', 'impersonation.force_ended']),
      );
    });

    it('should throw 500 on DB error (F-035)', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        service.endImpersonation(
          'session-1',
          'admin-1',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when a non-Error is thrown (F-035)', async () => {
      mockPrisma.$queryRaw.mockRejectedValue('raw string error');

      await expect(
        service.endImpersonation(
          'session-1',
          'admin-1',
          'tenant-1',
          TENANT_WIDE,
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ============ logImpersonationAction ============

  describe('logImpersonationAction', () => {
    it('should throw ForbiddenException when session not found / not owned', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
      // ownership-scoped SELECT must run; no audit INSERT attempted
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when session already ended', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: new Date() },
      ]);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('FR-011 should throw 403 SUPPORT_ELEVATION_EXPIRED when session expired', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() - 1000), ended_at: null },
      ]);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
    });

    it('should log action successfully for active session', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      const result = await service.logImpersonationAction(
        'session-1',
        'admin-1',
        'tenant-1',
        {
          action: 'view.profile',
          details: 'Viewed student profile',
        },
      );

      expect(result.success).toBe(true);
      // Root-cause guard: INSERT must target real audit_logs columns
      // (resource_type/status NOT NULL, changes JSONB — never a `details` column)
      // and record the ADMIN as user_id, with the session in resource_id.
      const [strings, ...values] = mockPrisma.$executeRaw.mock.calls[0];
      const sql = (strings as string[]).join('?');
      expect(sql).toContain('INSERT INTO audit_logs');
      expect(sql).toContain('resource_type');
      expect(sql).toContain('resource_id');
      expect(sql).toContain('changes');
      expect(sql).toContain('status');
      expect(sql).not.toContain('details');
      // First interpolated value is user_id -> must be the admin, not the session.
      expect(values[0]).toBe('admin-1');
      expect(values).toContain('session-1');
    });

    it('FR-011 refuses an action on a session with a null expires_at (closed hole)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: null, ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockResolvedValue(1);

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
          details: 'test',
        }),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('should throw 500 on DB error during logging (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 60000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view.profile',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should throw 500 when a non-Error is thrown (F-035)', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([
        { expires_at: new Date(Date.now() + 3600000), ended_at: null },
      ]);
      mockPrisma.$executeRaw.mockRejectedValue('raw string error');

      await expect(
        service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
          action: 'view',
          details: 'test',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});

/**
 * Feature 82 D3 anchor (BP-BLUEPRINT-0421-AC-001): the support elevation and
 * the provider callback each fail their OWN contract; neither inherits a
 * public or platform wildcard.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT domain', () => {
  it('BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract', async () => {
    const prisma: Record<string, jest.Mock> = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
    };
    const service = new ImpersonationService(
      prisma as unknown as PrismaService,
    );
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        started_at: new Date(Date.now() - 61 * 60_000),
        expires_at: new Date(Date.now() - 60_000),
        ended_at: null,
      },
    ]);
    await expect(
      service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
        action: 'view.profile',
      }),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();

    const previous = process.env[AUTH_HOOK_SECRET_ENV];
    process.env[AUTH_HOOK_SECRET_ENV] = 'feature-82-test-secret';
    try {
      const unauthenticated = {
        switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
      } as unknown as ExecutionContext;
      expect(() =>
        new AuthHookSecretGuard().canActivate(unauthenticated),
      ).toThrow(UnauthorizedException);
    } finally {
      if (previous === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
      else process.env[AUTH_HOOK_SECRET_ENV] = previous;
    }
  });

  it('FR-011 start writes a mandatory server-clocked expiry within the 60-minute ceiling and raises the start alert', async () => {
    const prisma: Record<string, unknown> = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ role: 'admin', organization_id: null }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-82' }]),
      $executeRaw: jest.fn(),
      profiles: {
        findFirst: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
          school_id: 'school-a',
        }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
      },
    };
    const service = new ImpersonationService(
      prisma as unknown as PrismaService,
    );
    const logger = (service as unknown as { logger: { warn: () => void } })
      .logger;
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const previous = process.env.SUPPORT_ELEVATION_MAX_MINUTES;
    process.env.SUPPORT_ELEVATION_MAX_MINUTES = '240';
    try {
      const result = (await service.startImpersonation('user-1', 'tenant-1', {
        targetUserId: 'target-1',
        reason: 'debugging',
      })) as { session: { started_at: Date; expires_at: Date } };
      expect(
        result.session.expires_at.getTime() -
          result.session.started_at.getTime(),
      ).toBe(60 * 60_000);
      const insert = (prisma.$queryRaw as jest.Mock).mock.calls[2];
      expect(insert).toContain(result.session.started_at);
      expect(insert).toContain(result.session.expires_at);
      const alert = warn.mock.calls
        .map((call) => String(call[0]))
        .find((line) => line.includes('support_elevation.started'));
      expect(JSON.parse(alert as string)).toEqual({
        event: 'support_elevation.started',
        alert: true,
        session: 'session-82',
        expires_at: result.session.expires_at.toISOString(),
      });
    } finally {
      if (previous === undefined)
        delete process.env.SUPPORT_ELEVATION_MAX_MINUTES;
      else process.env.SUPPORT_ELEVATION_MAX_MINUTES = previous;
      warn.mockRestore();
    }
  });
});
