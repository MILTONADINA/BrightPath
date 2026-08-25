import { Test, TestingModule } from '@nestjs/testing';
import { PlatformTenantPrincipalService } from './platform-tenant-principal.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformTenantPrincipalService', () => {
  let service: PlatformTenantPrincipalService;
  let prisma: {
    user_roles: { findMany: jest.Mock };
    profiles: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      user_roles: { findMany: jest.fn() },
      profiles: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantPrincipalService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformTenantPrincipalService);
  });

  it('resolves the tenant principal to { id, full_name }', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ user_id: 'u-1' }]);
    prisma.profiles.findFirst.mockResolvedValue({
      id: 'u-1',
      full_name: 'Jane Head',
    });
    const res = await service.getTenantPrincipalUser('t-1');
    expect(res).toEqual({ id: 'u-1', full_name: 'Jane Head' });
    expect(prisma.user_roles.findMany.mock.calls[0][0]).toEqual({
      distinct: ['user_id'],
      orderBy: { user_id: 'asc' },
      select: { user_id: true },
      take: 2,
      where: {
        tenant_id: 't-1',
        organization_id: null,
        role: { in: ['principal', 'tvet_principal'] },
      },
    });
  });

  it('returns null when the tenant has no principal role', async () => {
    prisma.user_roles.findMany.mockResolvedValue([]);
    expect(await service.getTenantPrincipalUser('t-1')).toBeNull();
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('returns null when the principal role points at no profile', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ user_id: 'u-x' }]);
    prisma.profiles.findFirst.mockResolvedValue(null);
    expect(await service.getTenantPrincipalUser('t-1')).toBeNull();
  });

  it('defaults full_name to empty string when null', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ user_id: 'u-2' }]);
    prisma.profiles.findFirst.mockResolvedValue({
      id: 'u-2',
      full_name: null,
    });
    const res = await service.getTenantPrincipalUser('t-1');
    expect(res).toEqual({ id: 'u-2', full_name: '' });
  });

  it('returns unavailable instead of choosing between school principals', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { user_id: 'school-A-principal' },
      { user_id: 'school-B-principal' },
    ]);
    expect(await service.getTenantPrincipalUser('t-1')).toBeNull();
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });
});
