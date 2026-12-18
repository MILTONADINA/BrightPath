import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MiscErrorLogsService } from './misc-error-logs.service';
import { MiscIpWhitelistService } from './misc-ip-whitelist.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MiscErrorLogsService', () => {
  let service: MiscErrorLogsService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    security_error_logs: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscErrorLogsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscErrorLogsService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.security_error_logs.updateMany.mockResolvedValue({ count: 1 });
  });

  it('throws Forbidden when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.list('u1')).rejects.toThrow(ForbiddenException);
  });

  it('list scopes to the tenant and clamps the limit', async () => {
    prisma.security_error_logs.findMany.mockResolvedValue([]);

    await service.list('u1', 0); // below floor -> 1
    expect(prisma.security_error_logs.findMany.mock.calls[0][0].take).toBe(1);

    await service.list('u1', 9000); // above ceiling -> 500
    expect(prisma.security_error_logs.findMany.mock.calls[1][0].take).toBe(500);

    await service.list('u1'); // default -> 100
    expect(prisma.security_error_logs.findMany.mock.calls[2][0].take).toBe(100);
    expect(prisma.security_error_logs.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { tenant_id: 't1' } }),
    );
  });

  it('creates an error log stamped with caller as user_id', async () => {
    prisma.security_error_logs.create.mockResolvedValue({ id: 'e1' });
    await service.create('u1', {
      error_type: 'js',
      severity: 'high',
      message: 'boom',
    });
    expect(prisma.security_error_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tenant_id: 't1', user_id: 'u1' }),
    });
  });

  it('resolve 404s when not in tenant', async () => {
    prisma.security_error_logs.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.resolve('u1', 'e1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('resolve stamps resolved=true and resolver', async () => {
    prisma.security_error_logs.findFirst.mockResolvedValueOnce({ id: 'e1' });
    await service.resolve('u1', 'e1');
    expect(prisma.security_error_logs.updateMany).toHaveBeenCalledWith({
      where: { id: 'e1', tenant_id: 't1', resolved: false },
      data: expect.objectContaining({ resolved: true, resolved_by: 'u1' }),
    });
    expect(prisma.security_error_logs.findFirst).toHaveBeenCalledWith({
      where: { id: 'e1', tenant_id: 't1' },
    });
  });

  it('rejects a school-scoped principal resolving a tenant-wide incident', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'principal', organization_id: 'school-a' },
    ]);

    await expect(service.resolve('u1', 'e1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.security_error_logs.updateMany).not.toHaveBeenCalled();
  });

  it('preserves resolution for an explicit tenant-wide principal row', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'principal', organization_id: null },
    ]);
    prisma.security_error_logs.findFirst.mockResolvedValueOnce({ id: 'e1' });

    await expect(service.resolve('u1', 'e1')).resolves.toEqual({ id: 'e1' });
    expect(prisma.security_error_logs.updateMany).toHaveBeenCalled();
  });
});

describe('MiscIpWhitelistService', () => {
  let service: MiscIpWhitelistService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    ip_whitelist: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscIpWhitelistService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscIpWhitelistService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  it('list filters by tenant and active', async () => {
    prisma.ip_whitelist.findMany.mockResolvedValue([]);
    await service.list('u1');
    expect(prisma.ip_whitelist.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', is_active: true },
      }),
    );
  });

  it('create stamps the tenant and defaults description/active/expiry', async () => {
    prisma.ip_whitelist.create.mockResolvedValue({ id: 'i1' });

    await service.create('u1', { ip_address: '1.2.3.4' } as never);

    const data = prisma.ip_whitelist.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe('t1');
    expect(data.description).toBeNull();
    expect(data.is_active).toBe(true);
    expect(data.expires_at).toBeNull();
  });

  it('create parses an explicit expiry and active flag', async () => {
    prisma.ip_whitelist.create.mockResolvedValue({ id: 'i2' });

    await service.create('u1', {
      ip_address: '5.6.7.8',
      description: 'office',
      is_active: false,
      expires_at: '2026-12-31T00:00:00.000Z',
    } as never);

    const data = prisma.ip_whitelist.create.mock.calls[0][0].data;
    expect(data.description).toBe('office');
    expect(data.is_active).toBe(false);
    expect(data.expires_at).toBeInstanceOf(Date);
  });

  it('create is idempotent: re-activates/refreshes an existing (tenant, ip) row in place', async () => {
    prisma.ip_whitelist.findFirst.mockResolvedValueOnce({ id: 'existing-ip' });
    prisma.ip_whitelist.update.mockResolvedValue({ id: 'existing-ip' });

    const res = await service.create('u1', {
      ip_address: '1.2.3.4',
      description: 'refreshed',
      expires_at: '2027-01-01T00:00:00.000Z',
    } as never);

    expect(res).toEqual({ id: 'existing-ip' });
    expect(prisma.ip_whitelist.create).not.toHaveBeenCalled();
    expect(prisma.ip_whitelist.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', ip_address: '1.2.3.4' },
      select: { id: true },
    });
    const update = prisma.ip_whitelist.update.mock.calls[0][0];
    expect(update.where).toEqual({ id: 'existing-ip', tenant_id: 't1' });
    expect(update.data.is_active).toBe(true);
    expect(update.data.description).toBe('refreshed');
    expect(update.data.expires_at).toBeInstanceOf(Date);
    expect(update.data.updated_at).toBeInstanceOf(Date);
  });

  it('remove soft-deletes via is_active=false for an in-tenant row', async () => {
    prisma.ip_whitelist.findFirst.mockResolvedValueOnce({ id: 'i1' });
    prisma.ip_whitelist.update.mockResolvedValue({ id: 'i1' });

    const res = await service.remove('u1', 'i1');

    expect(res).toEqual({ success: true });
    expect(prisma.ip_whitelist.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'i1', tenant_id: 't1' },
        data: expect.objectContaining({ is_active: false }),
      }),
    );
  });

  it('remove 404s when not in tenant', async () => {
    prisma.ip_whitelist.findFirst.mockResolvedValueOnce(null);
    await expect(service.remove('u1', 'i1')).rejects.toThrow(NotFoundException);
  });

  // F0956: the answer now carries enforced_on_requests, because nothing gates
  // an incoming request on this list — see IP_WHITELIST_ENFORCEMENT.
  it('check returns isWhitelisted true on a match', async () => {
    prisma.ip_whitelist.findFirst.mockResolvedValueOnce({ id: 'i1' });
    const res = await service.check('u1', '1.2.3.4');
    expect(res).toEqual({ isWhitelisted: true, enforced_on_requests: false });
  });

  it('check returns false on no match', async () => {
    prisma.ip_whitelist.findFirst.mockResolvedValueOnce(null);
    const res = await service.check('u1', '9.9.9.9');
    expect(res).toEqual({ isWhitelisted: false, enforced_on_requests: false });
  });
});
