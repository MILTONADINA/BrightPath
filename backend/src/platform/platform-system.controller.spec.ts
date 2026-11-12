import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import { PlatformService } from './platform.service';
import { PlatformSystemController } from './platform-system.controller';

type PublishedRoute = { method: RequestMethod; path: string };

function publishedRoutes(controller: object): PublishedRoute[] {
  const prototype = controller as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    if (name === 'constructor') return [];
    const handler = prototype[name];
    if (typeof handler !== 'function') return [];
    const path = Reflect.getMetadata(PATH_METADATA, handler) as
      string | undefined;
    const method = Reflect.getMetadata(METHOD_METADATA, handler) as
      RequestMethod | undefined;
    return path === undefined || method === undefined ? [] : [{ method, path }];
  });
}

describe('PlatformSystemController', () => {
  let controller: PlatformSystemController;
  let platform: Record<string, jest.Mock>;

  beforeEach(async () => {
    platform = {
      getApiKeys: jest.fn(),
      getSystemHealth: jest.fn(),
      getLiveActivityFeed: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformSystemController],
      providers: [{ provide: PlatformService, useValue: platform }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Feature 78 FR-013: the disclosure guard is proved in
      // security-audit-fr-013.spec.ts; this spec proves delegation only.
      .overrideGuard(AuditDisclosureGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(PlatformSystemController);
  });

  afterEach(() => jest.clearAllMocks());

  it('publishes only supported system operations (INV-CONTRACT-027)', () => {
    expect(publishedRoutes(PlatformSystemController.prototype)).toEqual([
      { method: RequestMethod.GET, path: 'api-keys' },
      { method: RequestMethod.GET, path: 'system/health' },
      { method: RequestMethod.GET, path: 'system/activity' },
    ]);
  });

  it('serves the read-only legacy API-key inventory', async () => {
    platform.getApiKeys.mockResolvedValue([
      { id: 'legacy-1', authenticates_requests: false },
    ]);

    await expect(controller.getApiKeys()).resolves.toEqual([
      { id: 'legacy-1', authenticates_requests: false },
    ]);
    expect(platform.getApiKeys).toHaveBeenCalledTimes(1);
  });

  it('delegates supported system diagnostics', async () => {
    platform.getSystemHealth.mockReturnValue({ status: 'ok' });
    platform.getLiveActivityFeed.mockResolvedValue([]);

    expect(controller.getSystemHealth()).toEqual({ status: 'ok' });
    await controller.getLiveActivityFeed(20);
    expect(platform.getLiveActivityFeed).toHaveBeenCalledWith(20);
  });

  it('defaults the activity limit to 50', async () => {
    await controller.getLiveActivityFeed();
    expect(platform.getLiveActivityFeed).toHaveBeenCalledWith(50);
  });
});
