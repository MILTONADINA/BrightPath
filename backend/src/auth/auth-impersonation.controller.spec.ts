import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';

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
