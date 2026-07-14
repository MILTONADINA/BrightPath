import { Test, TestingModule } from '@nestjs/testing';
import { SecurityDevicesController } from './security-devices.controller';
import { SecurityService } from './security.service';
import { SecurityDevicesService } from './security-devices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';

describe('SecurityDevicesController', () => {
  let controller: SecurityDevicesController;

  const securityService = { fetchTrustedDevices: jest.fn() };
  const devices = {
    register: jest.fn().mockResolvedValue({ id: 'd-1' }),
    check: jest.fn().mockResolvedValue({ isTrusted: true }),
  };
  // No prisma provided -> assertMfaSelfOrAdmin short-circuits (early return).
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityDevicesController],
      providers: [
        { provide: SecurityService, useValue: securityService },
        { provide: SecurityDevicesService, useValue: devices },
      ],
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
    const list = [{ id: 'd-1', name: 'iPhone 15' }];
    securityService.fetchTrustedDevices.mockResolvedValue(list);
    const result = await controller.getTrustedDevices('user-1');
    expect(result).toEqual(list);
    expect(securityService.fetchTrustedDevices).toHaveBeenCalledWith('user-1');
  });

  it('returns an empty array when there are no trusted devices', async () => {
    securityService.fetchTrustedDevices.mockResolvedValue([]);
    const result = await controller.getTrustedDevices('user-1');
    expect(result).toEqual([]);
  });

  it('addTrustedDevice delegates to the devices service', async () => {
    const dto = { device_fingerprint: 'fp-1' };
    const r = await controller.addTrustedDevice('user-1', dto, req);
    expect(r).toEqual({ id: 'd-1' });
    expect(devices.register).toHaveBeenCalledWith('user-1', dto);
  });

  it('checkTrustedDevice delegates with the fingerprint', async () => {
    const r = await controller.checkTrustedDevice(
      'user-1',
      { fingerprint: 'fp-1' },
      req,
    );
    expect(r).toEqual({ isTrusted: true });
    expect(devices.check).toHaveBeenCalledWith('user-1', 'fp-1');
  });
});
