import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { PlatformTenantsService } from './platform-tenants.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformTenantsService create/delete', () => {
  let service: PlatformTenantsService;
  let prisma: {
    tenants: {
      findUnique: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      user_roles: { findFirst: jest.fn() },
      profiles: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformTenantsService);
  });

  it('derives a slug from the name and creates with sane defaults', async () => {
    prisma.tenants.findUnique.mockResolvedValue(null);
    prisma.tenants.create.mockImplementation(({ data }) => ({
      id: 't-1',
      ...data,
    }));

    const res = await service.createTenant({
      name: 'Bright Academy!!',
      country_code: 'ke',
    });

    const arg = prisma.tenants.create.mock.calls[0][0].data;
    expect(arg.slug).toBe('bright-academy');
    expect(arg.country_code).toBe('KE');
    expect(arg.currency).toBe('KES');
    expect(arg.type).toBe('k12');
    expect(res.id).toBe('t-1');
  });

  it('suffixes the slug when the base slug is taken', async () => {
    prisma.tenants.findUnique
      .mockResolvedValueOnce({ id: 'existing' })
      .mockResolvedValueOnce(null);
    prisma.tenants.create.mockImplementation(({ data }) => data);

    const res = await service.createTenant({
      name: 'Acme',
      country_code: 'KE',
    });
    expect(res.slug).toBe('acme-1');
  });

  it('throws when no unique slug can be derived', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ id: 'always-taken' });
    await expect(
      service.createTenant({ name: 'Dup', country_code: 'KE' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('deletes a tenant by id', async () => {
    prisma.tenants.delete.mockResolvedValue({ id: 'd-1' });
    const res = await service.deleteTenant('d-1');
    expect(prisma.tenants.delete).toHaveBeenCalledWith({
      where: { id: 'd-1' },
    });
    expect(res).toEqual({ success: true, id: 'd-1' });
  });

  describe('getTenantPrincipalUser', () => {
    it('resolves the tenant principal to { id, full_name }', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ user_id: 'u-1' });
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'u-1',
        full_name: 'Jane Head',
      });
      const res = await service.getTenantPrincipalUser('t-1');
      expect(res).toEqual({ id: 'u-1', full_name: 'Jane Head' });
      expect(prisma.user_roles.findFirst.mock.calls[0][0].where).toMatchObject({
        tenant_id: 't-1',
        role: { contains: 'principal' },
      });
    });

    it('returns null when the tenant has no principal role', async () => {
      prisma.user_roles.findFirst.mockResolvedValue(null);
      expect(await service.getTenantPrincipalUser('t-1')).toBeNull();
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when the principal role points at no profile', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ user_id: 'u-x' });
      prisma.profiles.findFirst.mockResolvedValue(null);
      expect(await service.getTenantPrincipalUser('t-1')).toBeNull();
    });

    it('defaults full_name to empty string when null', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ user_id: 'u-2' });
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'u-2',
        full_name: null,
      });
      const res = await service.getTenantPrincipalUser('t-1');
      expect(res).toEqual({ id: 'u-2', full_name: '' });
    });
  });
});
