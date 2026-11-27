import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SecurityDevicesController } from './security-devices.controller';
import { SecurityService } from './security.service';
import { SecurityDevicesService } from './security-devices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { ClientClaimsService } from './client-claims.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  SecurityKeysTrustedDeviceCheckDto,
  SecurityKeysTrustedDeviceRegisterDto,
} from './security-devices-claims.helper';

describe('SecurityDevicesController', () => {
  let controller: SecurityDevicesController;

  const securityService = { fetchTrustedDevices: jest.fn() };
  const devices = {
    register: jest.fn().mockResolvedValue({ id: 'd-1' }),
    check: jest.fn().mockResolvedValue({ isTrusted: true }),
  };
  // No prisma provided -> assertMfaSelfOrAdmin short-circuits (early return).
  const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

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
    expect(devices.register).toHaveBeenCalledWith('user-1', dto, 'tenant-1');
  });

  it('checkTrustedDevice delegates with the fingerprint', async () => {
    const r = await controller.checkTrustedDevice(
      'user-1',
      { fingerprint: 'fp-1' },
      req,
    );
    expect(r).toEqual({ isTrusted: true });
    expect(devices.check).toHaveBeenCalledWith('user-1', 'fp-1', 'tenant-1', {
      fingerprint: 'fp-1',
    });
  });

  // Feature 80 FR-019 / BP-NATIVE-SECURITY-AC-001 (D4 anchor).
  it('ignores client trust, presence and distribution claims as server authority', async () => {
    const prisma = {
      trusted_devices: {
        upsert: jest.fn().mockResolvedValue({ id: 'd-9', user_id: 'user-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
      },
      client_claims: { create: jest.fn().mockResolvedValue({}) },
    };
    const real: TestingModule = await Test.createTestingModule({
      controllers: [SecurityDevicesController],
      providers: [
        { provide: SecurityService, useValue: securityService },
        { provide: PrismaService, useValue: prisma },
        SecurityDevicesService,
        ClientClaimsService,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const ctl = real.get(SecurityDevicesController);
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    // HTTP boundary: a client field naming authority is refused outright.
    for (const authority of [
      { trusted: true },
      { tenant_id: 'tenant-x' },
      { roles: ['admin'] },
      { telemetry_consent: true },
      { available: true },
    ]) {
      await expect(
        pipe.transform(
          { fingerprint: 'fp-1', ...authority },
          { type: 'body', metatype: SecurityKeysTrustedDeviceCheckDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // Presence, integrity and distribution claims are accepted as telemetry ...
    const checkBody = await pipe.transform(
      {
        fingerprint: 'fp-unknown',
        biometric_presence: 'PRESENT',
        device_integrity: 'STRONG',
        distribution_channel: 'app_store',
      },
      { type: 'body', metatype: SecurityKeysTrustedDeviceCheckDto },
    );
    // ... yet an unregistered device stays untrusted whatever it asserts.
    await expect(
      ctl.checkTrustedDevice('user-1', checkBody, req),
    ).resolves.toEqual({ isTrusted: false });
    expect(prisma.trusted_devices.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'user-1', device_fingerprint: 'fp-unknown' },
      select: { id: true },
    });

    // Registration persists device metadata only; claims become telemetry rows
    // under the JWT tenant and the server-read organization.
    const registerBody = await pipe.transform(
      {
        device_fingerprint: 'fp-2',
        device_name: 'Tablet',
        root_jailbreak: 'NOT_ROOTED',
        app_signature: 'official',
      },
      { type: 'body', metatype: SecurityKeysTrustedDeviceRegisterDto },
    );
    await expect(
      ctl.addTrustedDevice('user-1', registerBody, req),
    ).resolves.toEqual({ id: 'd-9', user_id: 'user-1' });
    const upsert = prisma.trusted_devices.upsert.mock.calls[0][0];
    expect(Object.keys(upsert.create).sort()).toEqual([
      'browser',
      'device_fingerprint',
      'device_name',
      'device_type',
      'ip_address',
      'last_used_at',
      'os',
      'user_id',
    ]);
    const kinds = prisma.client_claims.create.mock.calls.map(
      (c: any[]) => c[0].data,
    );
    expect(kinds.map((d: any) => d.claim_kind).sort()).toEqual([
      'APP_SIGNATURE',
      'BIOMETRIC_PRESENCE',
      'DEVICE_INTEGRITY',
      'DISTRIBUTION_CHANNEL',
      'ROOT_JAILBREAK',
    ]);
    for (const d of kinds)
      expect(d).toMatchObject({
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
      });
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'user-1', tenant_id: 'tenant-1' },
      select: { organization_id: true },
    });
  });
});
