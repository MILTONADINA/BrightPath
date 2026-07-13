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

  it('merges Academic/System/Communication preferences into settings JSON (no data loss)', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: {
        preferences: { academic_year: '2024/2025', enable_sms: true },
      },
    });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.updateSchool(user('tenant-1') as any, 'school-1', {
      name: 'New',
      preferences: {
        academic_year: '2030/2031',
        terms_per_year: 4,
        allow_online_payments: false,
        enable_whatsapp: true,
      },
    } as any);

    const updateArg = prisma.organizations.update.mock.calls[0][0];
    // Existing keys survive (enable_sms), touched keys update, new keys added.
    expect(updateArg.data.settings.preferences).toEqual({
      academic_year: '2030/2031',
      terms_per_year: 4,
      allow_online_payments: false,
      enable_whatsapp: true,
      enable_sms: true,
    });
    expect(updateArg.data.name).toBe('New');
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

  it('suspends a school: maps active->is_active, scoped to tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: { existing: true },
    });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1', name: 'S' });

    const res = await controller.suspendSchool(
      user('tenant-1') as any,
      'school-1',
      {
        active: false,
        metadata: { suspension_reason: 'unpaid' },
      } as any,
    );

    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data.is_active).toBe(false);
    expect(updateArg.data.settings).toEqual({
      existing: true,
      suspension: { suspension_reason: 'unpaid' },
    });
    expect(res).toEqual({ id: 'school-1', name: 'S' });
  });

  it('suspend 404s when the school belongs to another tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      controller.suspendSchool(user('tenant-1') as any, 'school-x', {
        active: true,
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('suspend rejects when tenant context is missing', async () => {
    await expect(
      controller.suspendSchool(user(undefined) as any, 'school-1', {
        active: true,
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // =========================================================================
  // Branch coverage — OrganizationSchoolWriteService (exercised via controller)
  // =========================================================================

  it('initialises the settings blob when the org has none and only motto is set', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: null,
    });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.updateSchool(user('tenant-1') as any, 'school-1', {
      motto: 'Excellence',
    } as any);

    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data.settings).toEqual({ motto: 'Excellence' });
    expect(updateArg.data).not.toHaveProperty('name');
  });

  it('skips the db update when the patch yields no changes', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: { existing: true },
    });
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    const res = await controller.updateSchool(
      user('tenant-1') as any,
      'school-1',
      {} as any,
    );

    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(res).toEqual({ id: 'school-1' });
  });

  it('suspend updates only the timestamp when active and metadata are both omitted', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: { existing: true },
    });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.suspendSchool(
      user('tenant-1') as any,
      'school-1',
      {} as any,
    );

    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data).not.toHaveProperty('is_active');
    expect(updateArg.data).not.toHaveProperty('settings');
    expect(updateArg.data.updated_at).toBeInstanceOf(Date);
  });

  it('suspend initialises the settings blob when the org has none', async () => {
    prisma.organizations.findFirst.mockResolvedValue({
      id: 'school-1',
      settings: null,
    });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.suspendSchool(user('tenant-1') as any, 'school-1', {
      metadata: { reason: 'unpaid' },
    } as any);

    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data.settings).toEqual({
      suspension: { reason: 'unpaid' },
    });
  });
});
