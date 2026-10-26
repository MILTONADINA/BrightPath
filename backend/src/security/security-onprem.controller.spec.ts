import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOnpremController } from './security-onprem.controller';
import { SecurityApiKeysController } from './security-api-keys.controller';
import { SecurityOnpremService } from './security-onprem.service';
import { SecurityApiKeysService } from './security-apikeys.service';
import { SecuritySettingsService } from './security-settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  ForbiddenException,
  RequestMethod,
  UnauthorizedException,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';

describe('SecurityOnpremController', () => {
  let controller: SecurityOnpremController;
  let apiController: SecurityApiKeysController;

  const onprem = {
    getStats: jest.fn(),
    listVisitors: jest.fn(),
    listCurrentVisitors: jest.fn(),
    listGatePasses: jest.fn(),
    listIncidents: jest.fn(),
  };
  const apiKeys = {
    listKeys: jest.fn(),
    revokeKey: jest.fn(),
  };
  const settings = {
    getSettings: jest.fn(),
    getCurrentSession: jest.fn(),
    getSessionSettings: jest.fn(),
    getSessionDetails: jest.fn(),
  };

  const req = {
    user: { sub: 'u-1', tenant_id: 't-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityOnpremController, SecurityApiKeysController],
      providers: [
        { provide: SecurityOnpremService, useValue: onprem },
        { provide: SecurityApiKeysService, useValue: apiKeys },
        { provide: SecuritySettingsService, useValue: settings },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SecurityOnpremController);
    apiController = module.get(SecurityApiKeysController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getStats delegates with caller sub', async () => {
    onprem.getStats.mockResolvedValue({ onSite: 1 });
    expect(await controller.getStats(req)).toEqual({ onSite: 1 });
    expect(onprem.getStats).toHaveBeenCalledWith('u-1', req.organizationScope);
  });

  it('getVisitors passes search and provided limit', async () => {
    onprem.listVisitors.mockResolvedValue([]);
    await controller.getVisitors(req, { search: 'Jane', limit: 10 });
    expect(onprem.listVisitors).toHaveBeenCalledWith('u-1', 'Jane', 10);
  });

  it('getVisitors defaults limit to 50', async () => {
    onprem.listVisitors.mockResolvedValue([]);
    await controller.getVisitors(req, {});
    expect(onprem.listVisitors).toHaveBeenCalledWith('u-1', undefined, 50);
  });

  it('getCurrentVisitors delegates', async () => {
    onprem.listCurrentVisitors.mockResolvedValue([]);
    await controller.getCurrentVisitors(req);
    expect(onprem.listCurrentVisitors).toHaveBeenCalledWith('u-1');
  });

  it('getGatePasses passes status', async () => {
    onprem.listGatePasses.mockResolvedValue([]);
    await controller.getGatePasses(req, { status: 'pending' });
    expect(onprem.listGatePasses).toHaveBeenCalledWith(
      'u-1',
      'pending',
      req.organizationScope,
    );
  });

  it('getIncidents passes provided limit', async () => {
    onprem.listIncidents.mockResolvedValue([]);
    await controller.getIncidents(req, { limit: 5 });
    expect(onprem.listIncidents).toHaveBeenCalledWith(
      'u-1',
      5,
      req.organizationScope,
    );
  });

  it('getIncidents defaults limit to 30', async () => {
    onprem.listIncidents.mockResolvedValue([]);
    await controller.getIncidents(req, {});
    expect(onprem.listIncidents).toHaveBeenCalledWith(
      'u-1',
      30,
      req.organizationScope,
    );
  });

  it('getApiKeys delegates', async () => {
    apiKeys.listKeys.mockResolvedValue([]);
    await apiController.list(req, {});
    expect(apiKeys.listKeys).toHaveBeenCalledWith('u-1', undefined, 50);
  });

  it('denies tenant-global API keys to a school-scoped leadership row', async () => {
    expect(() =>
      apiController.list(
        {
          ...req,
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        },
        {},
      ),
    ).toThrow(ForbiddenException);
    expect(apiKeys.listKeys).not.toHaveBeenCalled();
  });

  it('publishes only legacy inventory and revocation (INV-CONTRACT-027)', () => {
    const routes = Object.getOwnPropertyNames(
      SecurityApiKeysController.prototype,
    ).flatMap((name) => {
      if (name === 'constructor') return [];
      const handler =
        SecurityApiKeysController.prototype[
          name as keyof SecurityApiKeysController
        ];
      if (typeof handler !== 'function') return [];
      const path = Reflect.getMetadata(PATH_METADATA, handler) as
        string | undefined;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as
        RequestMethod | undefined;
      return path === undefined || method === undefined
        ? []
        : [{ method, path }];
    });

    expect(routes).toEqual([
      { method: RequestMethod.GET, path: '/' },
      { method: RequestMethod.DELETE, path: ':id' },
    ]);
  });

  it('revokeApiKey delegates with id', async () => {
    apiKeys.revokeKey.mockResolvedValue({ success: true });
    await apiController.revoke(req, 'k-1');
    expect(apiKeys.revokeKey).toHaveBeenCalledWith('u-1', 'k-1');
  });

  it('getSettings delegates', async () => {
    settings.getSettings.mockResolvedValue({ require_mfa: false });
    await controller.getSettings(req);
    expect(settings.getSettings).toHaveBeenCalledWith('u-1');
  });

  it('getCurrentSession delegates', async () => {
    settings.getCurrentSession.mockResolvedValue(null);
    await controller.getCurrentSession(req);
    // 2nd arg = the caller's Supabase session_id, so "this device" resolves to
    // the caller's OWN session rather than their most-recently-active one.
    expect(settings.getCurrentSession).toHaveBeenCalledWith('u-1', null);
  });

  it('getSessionSettings delegates with caller sub', async () => {
    settings.getSessionSettings.mockResolvedValue({
      max_concurrent_sessions: 5,
    });
    expect(await controller.getSessionSettings(req)).toEqual({
      max_concurrent_sessions: 5,
    });
    expect(settings.getSessionSettings).toHaveBeenCalledWith('u-1');
  });

  it('getSessionDetails delegates with userId and caller tenant', async () => {
    settings.getSessionDetails.mockResolvedValue([{ id: 's-1' }]);
    expect(await controller.getSessionDetails(req, 'target-user')).toEqual([
      { id: 's-1' },
    ]);
    expect(settings.getSessionDetails).toHaveBeenCalledWith(
      'target-user',
      't-1',
      undefined,
      req.organizationScope,
    );
  });

  it('getSessionDetails refuses with a 403 when tenant is missing', async () => {
    settings.getSessionDetails.mockResolvedValue([]);
    await expect(
      Promise.resolve().then(() =>
        controller.getSessionDetails(
          requestFixture({ user: {} }),
          'target-user',
        ),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(settings.getSessionDetails).not.toHaveBeenCalled();
  });

  it('refuses with a 401 when sub is missing on the request', async () => {
    onprem.getStats.mockResolvedValue({});
    await expect(
      Promise.resolve().then(() =>
        controller.getStats(requestFixture({ user: {} })),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(onprem.getStats).not.toHaveBeenCalled();
  });
});
