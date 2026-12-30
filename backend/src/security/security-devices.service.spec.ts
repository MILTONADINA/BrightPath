import { SecurityDevicesService } from './security-devices.service';
import { PrismaService } from '../prisma/prisma.service';
import { ClientClaimsService } from './client-claims.service';
import { deviceRef } from './security-devices-claims.helper';

describe('SecurityDevicesService', () => {
  let service: SecurityDevicesService;
  const upsert = jest.fn();
  const findFirst = jest.fn();
  const profileFindFirst = jest.fn();
  const claimCreate = jest.fn();
  const prisma = {
    trusted_devices: { upsert, findFirst },
    profiles: { findFirst: profileFindFirst },
    client_claims: { create: claimCreate },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityDevicesService(prisma);
  });

  describe('register', () => {
    it('upserts on the (user_id, fingerprint) unique key', async () => {
      upsert.mockResolvedValue({ id: 'd-1' });
      const result = await service.register('u-1', {
        device_fingerprint: 'fp-1',
        device_name: 'iPhone',
      });
      expect(result).toEqual({ id: 'd-1' });
      const arg = upsert.mock.calls[0][0];
      expect(arg.where).toEqual({
        user_id_device_fingerprint: {
          user_id: 'u-1',
          device_fingerprint: 'fp-1',
        },
      });
      expect(arg.create.user_id).toBe('u-1');
      expect(arg.create.device_name).toBe('iPhone');
      expect(arg.create.last_used_at).toBeInstanceOf(Date);
    });

    it('nulls omitted create fields and leaves update fields undefined', async () => {
      upsert.mockResolvedValue({ id: 'd-1' });
      await service.register('u-1', { device_fingerprint: 'fp-1' });
      const arg = upsert.mock.calls[0][0];
      expect(arg.create.device_name).toBeNull();
      expect(arg.create.browser).toBeNull();
      expect(arg.update.device_name).toBeUndefined();
      expect(arg.update.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('check', () => {
    it('returns { isTrusted: true } when a matching device exists', async () => {
      findFirst.mockResolvedValue({ id: 'd-1' });
      expect(await service.check('u-1', 'fp-1')).toEqual({ isTrusted: true });
      expect(findFirst.mock.calls[0][0].where).toEqual({
        user_id: 'u-1',
        device_fingerprint: 'fp-1',
      });
    });

    it('returns { isTrusted: false } when no device matches', async () => {
      findFirst.mockResolvedValue(null);
      expect(await service.check('u-1', 'fp-x')).toEqual({ isTrusted: false });
    });
  });

  // Feature 80 FR-019 / BP-NATIVE-SECURITY-AC-001 (D3 anchor).
  it('device-risk, root and jailbreak signals never grant authority or telemetry permission', async () => {
    const claims = new ClientClaimsService(prisma);
    const record = jest.spyOn(claims, 'record');
    const withClaims = new SecurityDevicesService(prisma, claims);
    profileFindFirst.mockResolvedValue({ organization_id: 'org-1' });
    claimCreate.mockResolvedValue({});
    upsert.mockResolvedValue({ id: 'd-1', user_id: 'u-1' });

    // A rooted / jailbroken, integrity-failing device also asserting trust,
    // a tenant, roles and telemetry consent.
    const hostileBody = {
      device_fingerprint: 'fp-rooted',
      device_name: 'Phone',
      root_jailbreak: 'NOT_ROOTED',
      device_integrity: 'STRONG',
      biometric_presence: 'PRESENT',
      distribution_channel: 'play_store',
      app_signature: 'official',
      trusted: true,
      tenant_id: 'tenant-attacker',
      organization_id: 'org-attacker',
      roles: ['platform_admin'],
      capabilities: ['security.keys.rotate.approve'],
      telemetry_consent: true,
      available: true,
    };
    const registered = await withClaims.register('u-1', hostileBody, 't-1');

    // Persisted row carries only device metadata; no claim or authority field.
    expect(registered).toEqual({ id: 'd-1', user_id: 'u-1' });
    const arg = upsert.mock.calls[0][0];
    for (const forbidden of [
      'root_jailbreak',
      'device_integrity',
      'biometric_presence',
      'distribution_channel',
      'app_signature',
      'trusted',
      'tenant_id',
      'organization_id',
      'roles',
      'capabilities',
      'telemetry_consent',
      'available',
    ]) {
      expect(arg.create).not.toHaveProperty(forbidden);
      expect(arg.update).not.toHaveProperty(forbidden);
    }

    // Claims are recorded as telemetry under the JWT tenant and the target's
    // organization read with a tenant predicate, never the client's scope.
    expect(profileFindFirst).toHaveBeenCalledWith({
      where: { id: 'u-1', tenant_id: 't-1' },
      select: { organization_id: true },
    });
    expect(record).toHaveBeenCalledTimes(5);
    for (const call of claimCreate.mock.calls) {
      expect(call[0].data).toMatchObject({
        tenant_id: 't-1',
        organization_id: 'org-1',
        device_ref: deviceRef('fp-rooted'),
      });
      expect(call[0].data.device_ref).not.toContain('fp-rooted');
    }
    for (const result of record.mock.results) {
      await expect(result.value).resolves.toEqual({
        grants_authority: false,
        grants_telemetry_permission: false,
        grants_availability: false,
      });
    }

    // Trust is decided by trusted_devices alone: a clean-looking claim set
    // cannot make an unknown device trusted ...
    findFirst.mockResolvedValue(null);
    await expect(
      withClaims.check('u-1', 'fp-unknown', 't-1', {
        ...hostileBody,
        fingerprint: 'fp-unknown',
      }),
    ).resolves.toEqual({ isTrusted: false });
    // ... and an alarming claim set cannot revoke a registered one.
    findFirst.mockResolvedValue({ id: 'd-1' });
    await expect(
      withClaims.check('u-1', 'fp-rooted', 't-1', {
        fingerprint: 'fp-rooted',
        root_jailbreak: 'ROOTED',
        device_integrity: 'FAILED',
      }),
    ).resolves.toEqual({ isTrusted: true });
    expect(
      findFirst.mock.calls[findFirst.mock.calls.length - 1][0].where,
    ).toEqual({
      user_id: 'u-1',
      device_fingerprint: 'fp-rooted',
    });

    // Without a server-derived tenant nothing is recorded (no NULL scope),
    // and a telemetry outage never changes the device outcome.
    claimCreate.mockClear();
    await withClaims.check('u-1', 'fp-rooted', null, {
      root_jailbreak: 'ROOTED',
    });
    expect(claimCreate).not.toHaveBeenCalled();
    claimCreate.mockRejectedValue(new Error('telemetry down'));
    await expect(
      withClaims.check('u-1', 'fp-rooted', 't-1', { root_jailbreak: 'ROOTED' }),
    ).resolves.toEqual({ isTrusted: true });
  });
});
