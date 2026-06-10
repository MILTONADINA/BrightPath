import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrganizationSchoolController } from './organization-school.controller';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { OrganizationMetricsService } from './organization-metrics.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OrganizationSchool', () => {
  let controller: OrganizationSchoolController;
  let prisma: {
    organizations: { findFirst: jest.Mock; update: jest.Mock };
  };
  let metrics: { getSchoolBasic: jest.Mock };

  const user = (tenant_id: string | undefined) =>
    ({ sub: 'user-1', tenant_id }) as any;

  beforeEach(async () => {
    prisma = {
      organizations: { findFirst: jest.fn(), update: jest.fn() },
    };
    metrics = { getSchoolBasic: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationSchoolController],
      providers: [
        OrganizationSchoolWriteService,
        { provide: PrismaService, useValue: prisma },
        { provide: OrganizationMetricsService, useValue: metrics },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OrganizationSchoolController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('updates columns and merges branding into settings, scoped to tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: { existing: true },
    });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1', name: 'New' });

    const res = await controller.updateSchool(
      user('tenant-1') as any,
      'school-1',
      {
        name: 'New',
        logo_url: 'https://x/y.png',
      } as any,
    );

    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'school-1', tenant_id: 'tenant-1' },
      select: { id: true, settings: true },
    });
    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.where).toEqual({ id: 'school-1' });
    expect(updateArg.data.name).toBe('New');
    expect(updateArg.data.settings).toEqual({
      existing: true,
      logo_url: 'https://x/y.png',
    });
    expect(res).toEqual({ id: 'school-1', name: 'New' });
  });

  it('404s when the school belongs to another tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      controller.updateSchool(user('tenant-1') as any, 'school-x', {
        name: 'X',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.organizations.update).not.toHaveBeenCalled();
  });

  it('rejects when tenant context is missing', async () => {
    await expect(
      controller.updateSchool(user(undefined) as any, 'school-1', {
        name: 'X',
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
