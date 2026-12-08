import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { validateSync } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RequireIdempotencyKeyGuard } from './security-principal-threat.helper';
import {
  ImpersonationLogsQueryDto,
  StartImpersonationDto,
} from './dto/auth.dto';
import { EndImpersonationDto } from './dto/impersonation-end.dto';

describe('AuthImpersonationController', () => {
  let controller: AuthImpersonationController;
  let impersonation: { [k: string]: jest.Mock };
  let audit: { fetchLogs: jest.Mock; fetchStats: jest.Mock };

  const req = {
    user: { sub: 'admin-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
    authorizedRoles: ['admin'],
  } as never;

  beforeEach(async () => {
    impersonation = {
      startImpersonation: jest.fn().mockResolvedValue({ token: 't' }),
      endImpersonation: jest.fn().mockResolvedValue({ success: true }),
      logImpersonationAction: jest.fn().mockResolvedValue({ success: true }),
    };
    audit = {
      fetchLogs: jest.fn().mockResolvedValue([]),
      fetchStats: jest.fn().mockResolvedValue({ total_sessions: 0 }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthImpersonationController],
      providers: [
        { provide: ImpersonationService, useValue: impersonation },
        { provide: ImpersonationAuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AuthImpersonationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getImpersonationLogs', () => {
    it('passes tenant-from-JWT and the query filters', async () => {
      await controller.getImpersonationLogs(req, { limit: 20 });
      expect(audit.fetchLogs).toHaveBeenCalledWith(
        'tenant-1',
        { limit: 20 },
        { tenantWide: true, organizationIds: [] },
      );
    });

    it('refuses with a 403 when the tenant is missing and does not call the service', async () => {
      await expect(
        controller.getImpersonationLogs(
          { user: { sub: 'admin-1' } } as never,
          {},
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(audit.fetchLogs).not.toHaveBeenCalled();
    });
  });

  describe('getImpersonationStats', () => {
    it('passes tenant-from-JWT and periodDays', async () => {
      await controller.getImpersonationStats(req, { periodDays: 7 });
      expect(audit.fetchStats).toHaveBeenCalledWith('tenant-1', 7, {
        tenantWide: true,
        organizationIds: [],
      });
    });

    it('passes undefined periodDays through', async () => {
      await controller.getImpersonationStats(req, {});
      expect(audit.fetchStats).toHaveBeenCalledWith('tenant-1', undefined, {
        tenantWide: true,
        organizationIds: [],
      });
    });
  });

  describe('write routes', () => {
    it('SEC-039 refuses the credential-returning native contract for a browser cookie request', async () => {
      await expect(
        controller.startImpersonation(
          {
            user: { sub: 'admin-1', tenant_id: 'tenant-1' },
            headers: { cookie: '__Host-bp_session=opaque-browser-handle' },
          },
          {
            targetUserId: 'target-1',
            reason: 'Ticket 39',
            intent_id: '10000000-0000-4000-8000-000000000039',
          },
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(impersonation.startImpersonation).not.toHaveBeenCalled();
    });

    it('startImpersonation forwards sub + tenant + dto', async () => {
      const dto = { targetUserId: 'target-1', reason: 'debug' };
      await controller.startImpersonation(req, dto);
      expect(impersonation.startImpersonation).toHaveBeenCalledWith(
        'admin-1',
        'tenant-1',
        dto,
        false,
      );
    });

    it('admits a global platform administrator and lets the service derive target tenant', async () => {
      const dto = { targetUserId: 'target-1', reason: 'support' };
      await controller.startImpersonation(
        {
          user: { sub: 'platform-1' },
          authorizedRoles: ['platform_admin'],
          organizationScope: { tenantWide: true, organizationIds: [] },
        } as never,
        dto,
      );
      expect(impersonation.startImpersonation).toHaveBeenCalledWith(
        'platform-1',
        undefined,
        dto,
        true,
      );
    });

    it('does not treat a tenant-scoped platform role as global authority', async () => {
      await controller.startImpersonation(
        {
          user: { sub: 'platform-1', tenant_id: 'tenant-1' },
          authorizedRoles: ['platform_admin'],
        } as never,
        { targetUserId: 'target-1', reason: 'support' },
      );

      expect(impersonation.startImpersonation).toHaveBeenCalledWith(
        'platform-1',
        'tenant-1',
        expect.any(Object),
        false,
      );
    });

    it('endImpersonation forwards sessionId + sub + tenant', async () => {
      await controller.endImpersonation(req, 'sess-1', {});
      expect(impersonation.endImpersonation).toHaveBeenCalledWith(
        'sess-1',
        'admin-1',
        'tenant-1',
        { tenantWide: true, organizationIds: [] },
        false,
      );
    });

    it('logImpersonationAction forwards sessionId + sub + tenant + dto', async () => {
      const dto = { action: 'viewed_grades' };
      await controller.logImpersonationAction(req, 'sess-1', dto);
      expect(impersonation.logImpersonationAction).toHaveBeenCalledWith(
        'sess-1',
        'admin-1',
        'tenant-1',
        dto,
      );
    });
  });

  describe('missing actor is refused', () => {
    it('startImpersonation without sub -> 401, service not called', async () => {
      const noSub = {
        user: { tenant_id: 'tenant-1' },
        authorizedRoles: ['admin'],
      } as never;
      await expect(
        controller.startImpersonation(noSub, {
          targetUserId: 't',
          reason: 'r',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(impersonation.startImpersonation).not.toHaveBeenCalled();
    });
  });
});

/**
 * FR-011 (BP-BLUEPRINT-0421-001): start and end of a support elevation are
 * sensitive mutations, so an Idempotency-Key is mandatory (the shared
 * IdempotencyInterceptor then replays duplicates and answers
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST); the logs list is bounded.
 */
describe('FR-011 support elevation mutations are idempotent and bounded', () => {
  const ctx = (headers: Record<string, unknown>) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ headers }) }),
    }) as never;

  it.each(['startImpersonation', 'endImpersonation'] as const)(
    '%s requires the Idempotency-Key guard',
    (method) => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        AuthImpersonationController.prototype[method],
      ) as unknown[];
      expect(guards).toContain(RequireIdempotencyKeyGuard);
    },
  );

  it('log-action and reads do not demand a key they never needed', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AuthImpersonationController.prototype.getImpersonationLogs,
    ) as unknown[];
    expect(guards).not.toContain(RequireIdempotencyKeyGuard);
  });

  it('refuses a missing, malformed or duplicated key with AUTH.IDEMPOTENCY_KEY.REQUIRED', () => {
    const guard = new RequireIdempotencyKeyGuard();
    for (const headers of [
      {},
      { 'idempotency-key': 'short' },
      { 'idempotency-key': 'has spaces in it' },
      { 'idempotency-key': ['k-00000001', 'k-00000002'] },
      { 'idempotency-key': 'x'.repeat(256) },
    ]) {
      expect(() => guard.canActivate(ctx(headers))).toThrow(
        expect.objectContaining({
          status: 400,
          response: expect.objectContaining({
            code: 'AUTH.IDEMPOTENCY_KEY.REQUIRED',
          }),
        }),
      );
    }
    expect(
      guard.canActivate(ctx({ 'idempotency-key': 'start-7f3a9c21' })),
    ).toBe(true);
    expect(
      guard.canActivate(
        ctx({ 'x-idempotency-key': ['end-7f3a', '9c21'].join('') }),
      ),
    ).toBe(true);
  });

  it('caps the impersonation logs page at 100', () => {
    const errors = (limit: unknown) =>
      validateSync(plainToInstance(ImpersonationLogsQueryDto, { limit }), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
    expect(errors(100)).toHaveLength(0);
    expect(errors(101).map((e) => e.property)).toEqual(['limit']);
    expect(errors(0).map((e) => e.property)).toEqual(['limit']);
  });

  it('end notes are bounded', () => {
    const errors = validateSync(
      plainToInstance(EndImpersonationDto, {
        notes: 'n'.repeat(2001),
        intent_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      }),
    );
    expect(errors.map((e) => e.property)).toEqual(['notes']);
  });

  it('FR-011 start and end bodies require a UUID v4 intent_id', () => {
    const endErrors = validateSync(plainToInstance(EndImpersonationDto, {}));
    expect(endErrors.map((e) => e.property)).toEqual(['intent_id']);
    const startErrors = validateSync(
      plainToInstance(StartImpersonationDto, {
        targetUserId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
        reason: 'support ticket',
        intent_id: 'not-a-uuid',
      }),
    );
    expect(startErrors.map((e) => e.property)).toEqual(['intent_id']);
  });
});
