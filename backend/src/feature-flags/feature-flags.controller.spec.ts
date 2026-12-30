import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { FeatureFlagsController } from './feature-flags.controller';
import { FeatureFlagsService } from './feature-flags.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import { fixture } from '../auth/refusal-proof.spec-helper';

describe('FeatureFlagsController', () => {
  let controller: FeatureFlagsController;
  // G6.4: recording service so refusal tests can prove no override was written.
  const mockFlagsService = {
    getAllFlags: jest.fn(),
    setTenantOverride: jest.fn(),
    removeOverride: jest.fn(),
  };
  afterEach(() => jest.clearAllMocks());

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FeatureFlagsController],
      providers: [{ provide: FeatureFlagsService, useValue: mockFlagsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<FeatureFlagsController>(FeatureFlagsController);
  });

  describe('endpoints', () => {
    let ctrl: FeatureFlagsController;
    const mockService = {
      getAllFlags: jest
        .fn()
        .mockResolvedValue([{ key: 'flag1', enabled: true }]),
      createFlag: jest
        .fn()
        .mockResolvedValue({ key: 'new-flag', enabled: false }),
      setFlag: jest.fn().mockResolvedValue({ key: 'flag1', enabled: false }),
      setTenantOverride: jest.fn().mockResolvedValue({ success: true }),
      removeOverride: jest.fn().mockResolvedValue({ success: true }),
    };

    const req = { user: { tenant_id: 't1' } } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [FeatureFlagsController],
        providers: [{ provide: FeatureFlagsService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<FeatureFlagsController>(FeatureFlagsController);
      jest.clearAllMocks();
    });

    it('getAllFlags should pass tenantId from request', async () => {
      await ctrl.getAllFlags(req);
      expect(mockService.getAllFlags).toHaveBeenCalledWith('t1');
    });

    it('createFlag should delegate to service', async () => {
      const dto = {
        key: 'new-flag',
        enabled: false,
        description: 'test',
      } as any;
      await ctrl.createFlag(dto);
      expect(mockService.createFlag).toHaveBeenCalledWith(dto);
    });

    it('updateFlag should delegate with key and dto', async () => {
      await ctrl.updateFlag('flag1', { enabled: false } as any);
      expect(mockService.setFlag).toHaveBeenCalledWith('flag1', {
        enabled: false,
      });
    });

    // R7-06: a tenant-scoped ADMIN/OWNER (no PLATFORM_ADMIN role) must NOT be
    // able to point an override at a foreign tenant via the body tenant_id.
    it('setOverride should 403 when a non-platform admin targets a foreign tenant', async () => {
      await expect(
        ctrl.setOverride(
          'flag1',
          { tenant_id: 'victim-tenant', enabled: false } as any,
          req, // req.user.tenant_id = 't1', no userRoles -> not platform admin
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockService.setTenantOverride).not.toHaveBeenCalled();
    });

    it('setOverride should force own tenant for a non-platform admin even if body matches', async () => {
      await ctrl.setOverride(
        'flag1',
        { tenant_id: 't1', enabled: true } as any,
        req,
      );
      expect(mockService.setTenantOverride).toHaveBeenCalledWith(
        't1',
        'flag1',
        true,
      );
    });

    it('setOverride should let a PLATFORM_ADMIN target an arbitrary tenant', async () => {
      const platformReq = {
        user: { tenant_id: 't1' },
        userRoles: [UserRole.PLATFORM_ADMIN],
      } as any;
      await ctrl.setOverride(
        'flag1',
        { tenant_id: 'other', enabled: true } as any,
        platformReq,
      );
      expect(mockService.setTenantOverride).toHaveBeenCalledWith(
        'other',
        'flag1',
        true,
      );
    });

    it('setOverride should fall back to the PLATFORM_ADMIN own tenant when body omits tenant_id', async () => {
      const platformReq = {
        user: { tenant_id: 't1' },
        userRoles: [UserRole.PLATFORM_ADMIN],
      } as any;
      await ctrl.setOverride('flag1', { enabled: true } as any, platformReq);
      expect(mockService.setTenantOverride).toHaveBeenCalledWith(
        't1',
        'flag1',
        true,
      );
    });

    it('setOverride should fallback to request tenant_id', async () => {
      await ctrl.setOverride('flag1', { enabled: true } as any, req);
      expect(mockService.setTenantOverride).toHaveBeenCalledWith(
        't1',
        'flag1',
        true,
      );
    });

    it('setOverride should return error when no tenant_id available', async () => {
      const noTenantReq = { user: {} } as any;
      const result = await ctrl.setOverride(
        'flag1',
        { enabled: true } as any,
        noTenantReq,
      );
      expect(result).toEqual({ error: 'No tenant_id available' });
    });

    it('removeOverride should delegate with tenantId and key', async () => {
      await ctrl.removeOverride('flag1', req);
      expect(mockService.removeOverride).toHaveBeenCalledWith('t1', 'flag1');
    });

    it('removeOverride should return error when no tenant_id', async () => {
      const noTenantReq = { user: {} } as any;
      const result = await ctrl.removeOverride('flag1', noTenantReq);
      expect(result).toEqual({ error: 'No tenant_id available' });
    });

    it('removeOverride should return error when req.user is undefined (optional-chaining branch)', async () => {
      const result = await ctrl.removeOverride('flag1', {} as any);
      expect(result).toEqual({ error: 'No tenant_id available' });
      expect(mockService.removeOverride).not.toHaveBeenCalled();
    });

    it('setOverride should return error when req.user is undefined and dto has no tenant_id', async () => {
      const result = await ctrl.setOverride(
        'flag1',
        { enabled: true } as any,
        {} as any,
      );
      expect(result).toEqual({ error: 'No tenant_id available' });
      expect(mockService.setTenantOverride).not.toHaveBeenCalled();
    });

    it('setOverride should 403 on a body tenant_id when req.user is undefined (non-platform caller)', async () => {
      // No userRoles -> not platform admin; body tenant_id !== undefined caller
      // tenant -> cross-tenant attempt -> 403.
      await expect(
        ctrl.setOverride(
          'flag1',
          { tenant_id: 'from-body', enabled: false } as any,
          {} as any,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockService.setTenantOverride).not.toHaveBeenCalled();
    });

    it('setOverride should let a PLATFORM_ADMIN use dto.tenant_id even when req.user is absent', async () => {
      await ctrl.setOverride(
        'flag1',
        { tenant_id: 'from-body', enabled: false } as any,
        { userRoles: [UserRole.PLATFORM_ADMIN] } as any,
      );
      expect(mockService.setTenantOverride).toHaveBeenCalledWith(
        'from-body',
        'flag1',
        false,
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getAllFlags — user absent', async () => {
    mockFlagsService.getAllFlags.mockResolvedValue([]);
    await expect(controller.getAllFlags(fixture({}))).resolves.toEqual([]);
    // No caller tenant: the read resolves global flags with no tenant overlay.
    expect(mockFlagsService.getAllFlags).toHaveBeenCalledWith(undefined);
  });

  it('setOverride — user absent', async () => {
    await expect(
      controller.setOverride('param1', { enabled: true }, fixture({})),
    ).resolves.toEqual({ error: 'No tenant_id available' });
    expect(mockFlagsService.setTenantOverride).not.toHaveBeenCalled();
  });

  it('setOverride — falsy tenant/sub', async () => {
    await expect(
      controller.setOverride(
        'param1',
        { enabled: true },
        fixture({ user: { sub: '', tenant_id: '' } }),
      ),
    ).resolves.toEqual({ error: 'No tenant_id available' });
    expect(mockFlagsService.setTenantOverride).not.toHaveBeenCalled();
  });

  it('removeOverride — user absent', async () => {
    await expect(
      controller.removeOverride('param1', fixture({})),
    ).resolves.toEqual({ error: 'No tenant_id available' });
    expect(mockFlagsService.removeOverride).not.toHaveBeenCalled();
  });
});
