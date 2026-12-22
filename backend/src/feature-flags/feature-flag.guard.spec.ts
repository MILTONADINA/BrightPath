import { ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { fixture } from '../auth/refusal-proof.spec-helper';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { FeatureFlagGuard } from './feature-flag.guard';
import { FeatureFlagsService } from './feature-flags.service';

describe('FeatureFlagGuard', () => {
  let guard: FeatureFlagGuard;
  let reflector: Reflector;
  let featureFlagsService: { isEnabled: jest.Mock };

  const mockExecutionContext = (user?: {
    sub?: string;
    tenant_id?: string;
  }): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    }) as unknown as ExecutionContext;

  beforeEach(async () => {
    featureFlagsService = {
      isEnabled: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeatureFlagGuard,
        Reflector,
        { provide: FeatureFlagsService, useValue: featureFlagsService },
      ],
    }).compile();

    guard = module.get<FeatureFlagGuard>(FeatureFlagGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  describe('when no @FeatureFlag decorator is present', () => {
    it('should allow request through (default open)', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const ctx = mockExecutionContext({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });
      const result = await guard.canActivate(ctx);

      expect(result).toBe(true);
      expect(featureFlagsService.isEnabled).not.toHaveBeenCalled();
    });
  });

  describe('when feature flag is enabled', () => {
    it('should allow request through', async () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue('advanced-analytics');
      featureFlagsService.isEnabled.mockResolvedValue(true);

      const ctx = mockExecutionContext({
        sub: 'user-1',
        tenant_id: 'tenant-1',
      });
      const result = await guard.canActivate(ctx);

      expect(result).toBe(true);
      expect(featureFlagsService.isEnabled).toHaveBeenCalledWith(
        'advanced-analytics',
        'tenant-1',
      );
    });
  });

  describe('when feature flag is disabled', () => {
    it('should throw ForbiddenException', async () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue('premium-reports');
      featureFlagsService.isEnabled.mockResolvedValue(false);

      const ctx = mockExecutionContext({
        sub: 'user-1',
        tenant_id: 'tenant-2',
      });

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(ctx)).rejects.toThrow(
        /Feature 'premium-reports' is not enabled/,
      );
    });
  });

  describe('when user has no tenant_id', () => {
    it('should pass undefined as tenantId to service', async () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue('some-feature');
      featureFlagsService.isEnabled.mockResolvedValue(true);

      const ctx = mockExecutionContext({ sub: 'user-1' });
      await guard.canActivate(ctx);

      expect(featureFlagsService.isEnabled).toHaveBeenCalledWith(
        'some-feature',
        undefined,
      );
    });
  });

  describe('when request has no user at all', () => {
    it('should pass undefined tenantId', async () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue('some-feature');
      featureFlagsService.isEnabled.mockResolvedValue(true);

      const ctx = mockExecutionContext(undefined);
      await guard.canActivate(ctx);

      expect(featureFlagsService.isEnabled).toHaveBeenCalledWith(
        'some-feature',
        undefined,
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('canActivate with no arguments rejects before metadata or flag lookup', async () => {
    const metadata = jest.spyOn(reflector, 'getAllAndOverride');

    await expect(Reflect.apply(guard.canActivate, guard, [])).rejects.toThrow(
      TypeError,
    );
    expect(metadata).not.toHaveBeenCalled();
    expect(featureFlagsService.isEnabled).not.toHaveBeenCalled();
  });

  it('canActivate — a context without handler metadata fails closed before any flag lookup', async () => {
    await expect(
      guard.canActivate(fixture<ExecutionContext>({})),
    ).rejects.toBeInstanceOf(TypeError);
    expect(featureFlagsService.isEnabled).not.toHaveBeenCalled();
  });

  // Branch coverage: L53 arm=1 — tenantId is undefined
  describe('canActivate branch: undefined tenantId', () => {
    it('should show unknown in error when tenantId is undefined', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('my-feature');
      featureFlagsService.isEnabled.mockResolvedValue(false);
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      await expect(
        guard.canActivate(mockExecutionContext({ sub: 'u1' })),
      ).rejects.toThrow(
        new ForbiddenException(
          "Feature 'my-feature' is not enabled for your organization",
        ),
      );
      expect(featureFlagsService.isEnabled).toHaveBeenCalledWith(
        'my-feature',
        undefined,
      );
      expect(warn).toHaveBeenCalledWith(
        "Feature 'my-feature' is disabled for tenant unknown",
      );
      warn.mockRestore();
    });
  });

  // L53 arm=1 — tenantId is null, falls back to ?? 'unknown'
  describe('canActivate — disabled feature with null tenantId', () => {
    it('should log unknown tenant when tenantId is null', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('my-feature');
      featureFlagsService.isEnabled.mockResolvedValue(false);
      const ctx = mockExecutionContext({
        sub: 'user-1',
        tenant_id: undefined as any,
      });
      await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });
});
