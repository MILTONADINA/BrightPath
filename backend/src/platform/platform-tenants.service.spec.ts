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
});
