import { Test, TestingModule } from '@nestjs/testing';
import { SecurityDevicesController } from './security-devices.controller';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';

describe('SecurityDevicesController', () => {
  let controller: SecurityDevicesController;

  const securityService = { fetchTrustedDevices: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityDevicesController],
      providers: [{ provide: SecurityService, useValue: securityService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SecurityDevicesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns trusted devices for the user', async () => {
    const devices = [{ id: 'd-1', name: 'iPhone 15' }];
    securityService.fetchTrustedDevices.mockResolvedValue(devices);
    const result = await controller.getTrustedDevices('user-1');
    expect(result).toEqual(devices);
    expect(securityService.fetchTrustedDevices).toHaveBeenCalledWith('user-1');
  });

  it('returns an empty array when there are no trusted devices', async () => {
    securityService.fetchTrustedDevices.mockResolvedValue([]);
    const result = await controller.getTrustedDevices('user-1');
    expect(result).toEqual([]);
  });
});
