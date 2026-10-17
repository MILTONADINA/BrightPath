import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { OrganizationSchoolController } from './organization-school.controller';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { OrganizationMetricsService } from './organization-metrics.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('OrganizationSchool', () => {
  let controller: OrganizationSchoolController;
  let prisma: {
    organizations: { findFirst: jest.Mock; update: jest.Mock };
    $executeRaw: jest.Mock;
  };
  let metrics: { getSchoolBasic: jest.Mock };

  const user = (tenant_id: string | undefined) =>
    ({ sub: 'user-1', tenant_id }) as any;
  const request = (
    organizationIds: string[] = ['school-1'],
    tenantWide = false,
  ) => ({ organizationScope: { tenantWide, organizationIds } }) as any;

  // The settings merge is now issued atomically in Postgres via
  // `prisma.$executeRaw(Prisma.sql`...`)`. The single arg is a `Prisma.Sql`
  // whose `.sql` getter is the parametrized statement (raw identifiers like
  // `"organizations"` / `"settings"` are interpolated inline, bound params are
  // `?` placeholders) and whose `.values` array holds the bound params
  // (JSON-stringified patch, id, tenantId). We inspect that call to prove the
  // merge was issued — the merged RESULT no longer round-trips through JS.
  const mergeCall = () => prisma.$executeRaw.mock.calls[0][0];
  const mergeSqlText = (): string => {
    const s: any = mergeCall();
    return typeof s?.sql === 'string' ? s.sql : (s?.strings ?? []).join(' ');
  };
  const mergeValues = (): unknown[] => (mergeCall() as any).values;
  const mergeValuesJson = () => JSON.stringify(mergeValues());

  beforeEach(async () => {
    prisma = {
      organizations: { findFirst: jest.fn(), update: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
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

  it.each(['updateSchool', 'suspendSchool'] as const)(
    '%s preserves scoped ORG_ADMIN school-settings access',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationSchoolController.prototype[method],
      );
      expect(roles).toContain(UserRole.ORG_ADMIN);
    },
  );

  it('updates columns and merges branding into settings, scoped to tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1', name: 'New' });

    const res = await controller.updateSchool(
      user('tenant-1') as any,
      'school-1',
      {
        name: 'New',
        logo_url: 'https://x/y.png',
      } as any,
      request(),
    );

    // Existence check is tenant-scoped and no longer selects `settings` (the
    // merge reads the current value in Postgres, not in JS).
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'school-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });

    // Scalar columns still go through prisma.organizations.update; `settings`
    // is NOT written there.
    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.where).toEqual({
      id: 'school-1',
      tenant_id: 'tenant-1',
    });
    expect(updateArg.data.name).toBe('New');
    expect(updateArg.data).not.toHaveProperty('settings');

    // The branding merge is issued atomically, targeting organizations.settings
    // for this id + tenant, carrying the logo_url patch.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mergeSqlText()).toContain('"organizations"');
    expect(mergeSqlText()).toContain('"settings"');
    expect(mergeValuesJson()).toContain('logo_url');
    expect(mergeValuesJson()).toContain('https://x/y.png');
    expect(mergeValues()).toContain('school-1');
    expect(mergeValues()).toContain('tenant-1');

    expect(res).toEqual({ id: 'school-1', name: 'New' });
  });

  it('merges Academic/System/Communication preferences into settings JSON (deep merge issued in Postgres)', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.updateSchool(
      user('tenant-1') as any,
      'school-1',
      {
        name: 'New',
        preferences: {
          academic_year: '2030/2031',
          terms_per_year: 4,
          allow_online_payments: false,
          enable_whatsapp: true,
        },
      } as any,
      request(),
    );

    // `preferences` is a deep (nested) merge — untouched nested keys (e.g.
    // enable_sms) survive via jsonb_set inside Postgres, so the merged object is
    // no longer observable in a unit test. Assert the atomic statement carrying
    // the preferences patch was issued for this id + tenant.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mergeSqlText()).toContain('jsonb_set'); // deep-merge path
    expect(mergeValues()).toContain('preferences');
    expect(mergeValuesJson()).toContain('2030/2031');
    expect(mergeValuesJson()).toContain('enable_whatsapp');
    expect(mergeValues()).toContain('school-1');
    expect(mergeValues()).toContain('tenant-1');

    // The scalar column still goes through prisma.organizations.update.
    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data.name).toBe('New');
    expect(updateArg.data).not.toHaveProperty('settings');
  });

  it('404s when the school belongs to another tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      controller.updateSchool(
        user('tenant-1') as any,
        'school-x',
        { name: 'X' } as any,
        request(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'school-x', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    // Neither the column write nor the settings merge fire on a tenant miss.
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('rejects when tenant context is missing', async () => {
    await expect(
      controller.updateSchool(
        user(undefined) as any,
        'school-1',
        { name: 'X' } as any,
        request(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('denies update of school B on a route-authorizing role from school A', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });

    await expect(
      controller.updateSchool(
        user('tenant-1') as any,
        'school-b',
        { name: 'B' } as any,
        request(['school-a']),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(metrics.getSchoolBasic).not.toHaveBeenCalled();
  });

  it('fails closed when the RolesGuard scope is absent', async () => {
    await expect(
      controller.updateSchool(
        user('tenant-1') as any,
        'school-1',
        { name: 'X' } as any,
        {} as any,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('suspends a school: maps active->is_active, scoped to tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1', name: 'S' });

    const res = await controller.suspendSchool(
      user('tenant-1') as any,
      'school-1',
      {
        active: false,
        metadata: { suspension_reason: 'unpaid' },
      } as any,
      request([], true),
    );

    // is_active scalar goes via update; `settings` is NOT written there.
    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.where).toEqual({
      id: 'school-1',
      tenant_id: 'tenant-1',
    });
    expect(updateArg.data.is_active).toBe(false);
    expect(updateArg.data).not.toHaveProperty('settings');

    // Suspension audit metadata is merged atomically into
    // organizations.settings for this id + tenant.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mergeSqlText()).toContain('"settings"');
    expect(mergeValuesJson()).toContain('suspension');
    expect(mergeValuesJson()).toContain('unpaid');
    expect(mergeValues()).toContain('school-1');
    expect(mergeValues()).toContain('tenant-1');

    expect(res).toEqual({ id: 'school-1', name: 'S' });
  });

  it('suspend 404s when the school belongs to another tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      controller.suspendSchool(
        user('tenant-1') as any,
        'school-x',
        {
          active: true,
        } as any,
        request(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('denies activation of school B on a route-authorizing role from school A', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });

    await expect(
      controller.suspendSchool(
        user('tenant-1') as any,
        'school-b',
        { active: true } as any,
        request(['school-a']),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('suspend rejects when tenant context is missing', async () => {
    await expect(
      controller.suspendSchool(
        user(undefined) as any,
        'school-1',
        {
          active: true,
        } as any,
        request(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  // =========================================================================
  // Branch coverage — OrganizationSchoolWriteService (exercised via controller)
  // =========================================================================

  it('issues the settings merge (COALESCE-initialised) when only motto is set', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.updateSchool(
      user('tenant-1') as any,
      'school-1',
      { motto: 'Excellence' } as any,
      request(),
    );

    // No scalar column changed, so the columns UPDATE is skipped entirely.
    expect(prisma.organizations.update).not.toHaveBeenCalled();

    // The motto merge is still issued; a null blob is seeded inside Postgres by
    // COALESCE(settings,'{}') in the helper (no JS read-modify-write).
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mergeSqlText()).toContain('COALESCE');
    expect(mergeSqlText()).toContain('"settings"');
    expect(mergeValuesJson()).toContain('motto');
    expect(mergeValuesJson()).toContain('Excellence');
    expect(mergeValues()).toContain('school-1');
    expect(mergeValues()).toContain('tenant-1');
  });

  it('skips both the column update and the settings merge when the patch yields no changes', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    const res = await controller.updateSchool(
      user('tenant-1') as any,
      'school-1',
      {} as any,
      request(),
    );

    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(res).toEqual({ id: 'school-1' });
  });

  it('suspend updates only the timestamp when active and metadata are both omitted', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.suspendSchool(
      user('tenant-1') as any,
      'school-1',
      {} as any,
      request(),
    );

    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data).not.toHaveProperty('is_active');
    expect(updateArg.data).not.toHaveProperty('settings');
    expect(updateArg.data.updated_at).toBeInstanceOf(Date);
    // No metadata -> no suspension merge.
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('suspend issues the settings merge (COALESCE-initialised) when the org has none', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 'school-1' });
    prisma.organizations.update.mockResolvedValue({});
    metrics.getSchoolBasic.mockResolvedValue({ id: 'school-1' });

    await controller.suspendSchool(
      user('tenant-1') as any,
      'school-1',
      { metadata: { reason: 'unpaid' } } as any,
      request(),
    );

    // `active` omitted -> update carries only the timestamp, never `settings`.
    const updateArg = prisma.organizations.update.mock.calls[0][0];
    expect(updateArg.data).not.toHaveProperty('is_active');
    expect(updateArg.data).not.toHaveProperty('settings');
    expect(updateArg.data.updated_at).toBeInstanceOf(Date);

    // The suspension merge is issued; COALESCE seeds the null blob in Postgres.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mergeSqlText()).toContain('COALESCE');
    expect(mergeSqlText()).toContain('"settings"');
    expect(mergeValuesJson()).toContain('suspension');
    expect(mergeValuesJson()).toContain('unpaid');
    expect(mergeValues()).toContain('school-1');
    expect(mergeValues()).toContain('tenant-1');
  });
});
