import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOnpremController } from './security-onprem.controller';
import { SecurityOnpremService } from './security-onprem.service';
import { SecurityApiKeysService } from './security-apikeys.service';
import { SecuritySettingsService } from './security-settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SecurityOnpremController', () => {
  let controller: SecurityOnpremController;

  const onprem = {
    getStats: jest.fn(),
    listVisitors: jest.fn(),
    listCurrentVisitors: jest.fn(),
    listGatePasses: jest.fn(),
    listIncidents: jest.fn(),
  };
  const apiKeys = {
    listKeys: jest.fn(),
    createKey: jest.fn(),
    revokeKey: jest.fn(),
  };
  const settings = {
    getSettings: jest.fn(),
    getCurrentSession: jest.fn(),
    getSessionSettings: jest.fn(),
    getSessionDetails: jest.fn(),
  };

  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityOnpremController],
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
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getStats delegates with caller sub', async () => {
    onprem.getStats.mockResolvedValue({ onSite: 1 });
    expect(await controller.getStats(req)).toEqual({ onSite: 1 });
    expect(onprem.getStats).toHaveBeenCalledWith('u-1');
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
    expect(onprem.listGatePasses).toHaveBeenCalledWith('u-1', 'pending');
  });

  it('getIncidents passes provided limit', async () => {
    onprem.listIncidents.mockResolvedValue([]);
    await controller.getIncidents(req, { limit: 5 });
    expect(onprem.listIncidents).toHaveBeenCalledWith('u-1', 5);
  });

  it('getIncidents defaults limit to 30', async () => {
    onprem.listIncidents.mockResolvedValue([]);
    await controller.getIncidents(req, {});
    expect(onprem.listIncidents).toHaveBeenCalledWith('u-1', 30);
  });

  it('getApiKeys delegates', async () => {
    apiKeys.listKeys.mockResolvedValue([]);
    await controller.getApiKeys(req);
    expect(apiKeys.listKeys).toHaveBeenCalledWith('u-1');
  });

  it('createApiKey forwards the body', async () => {
    apiKeys.createKey.mockResolvedValue({ key: {}, secret: 's' });
    await controller.createApiKey(req, {
      name: 'CI',
      permissions: ['read'],
      rate_limit: 100,
      expires_at: '2027-01-01',
    });
    expect(apiKeys.createKey).toHaveBeenCalledWith('u-1', {
      name: 'CI',
      permissions: ['read'],
      rate_limit: 100,
      expires_at: '2027-01-01',
    });
  });

  it('revokeApiKey delegates with id', async () => {
    apiKeys.revokeKey.mockResolvedValue({ success: true });
    await controller.revokeApiKey(req, 'k-1');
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
    );
  });

  it('getSessionDetails defaults tenant to empty string when missing', async () => {
    settings.getSessionDetails.mockResolvedValue([]);
    await controller.getSessionDetails({ user: {} } as any, 'target-user');
    expect(settings.getSessionDetails).toHaveBeenCalledWith('target-user', '');
  });

  it('defaults sub to empty string when missing on the request', async () => {
    onprem.getStats.mockResolvedValue({});
    await controller.getStats({ user: {} } as any);
    expect(onprem.getStats).toHaveBeenCalledWith('');
  });
});
