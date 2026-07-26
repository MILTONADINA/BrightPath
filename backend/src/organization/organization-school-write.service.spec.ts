import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { OrganizationMetricsService } from './organization-metrics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationSchoolWriteService', () => {
  let service: OrganizationSchoolWriteService;
  let prisma: {
    organizations: { findFirst: jest.Mock; update: jest.Mock };
    $executeRaw: jest.Mock;
  };
  let metrics: { getSchoolBasic: jest.Mock };

  beforeEach(async () => {
    prisma = {
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 's1' }),
        update: jest.fn().mockResolvedValue({}),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    metrics = { getSchoolBasic: jest.fn().mockResolvedValue({ id: 's1' }) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationSchoolWriteService,
        { provide: PrismaService, useValue: prisma },
        { provide: OrganizationMetricsService, useValue: metrics },
      ],
    }).compile();
    service = module.get(OrganizationSchoolWriteService);
  });

  it('returns null (no write) for a school owned by another tenant', async () => {
    prisma.organizations.findFirst.mockResolvedValueOnce(null);
    const res = await service.updateSchoolBasic('t1', 's1', { motto: 'x' });
    expect(res).toBeNull();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.organizations.update).not.toHaveBeenCalled();
  });

  // Locking test: a concurrent branding edit (logo_url) must survive a motto
  // save. The fix merges ONLY the changed settings sub-keys atomically (jsonb
  // `||`) instead of writing the whole stale-read settings blob. This FAILS
  // against a whole-column read-modify-write, which would omit `||`/jsonb_set
  // and pass settings through organizations.update.
  it('merges ONLY the changed settings sub-keys atomically', async () => {
    await service.updateSchoolBasic('t1', 's1', { motto: 'Excellence' });

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = prisma.$executeRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    expect(sql.sql).toContain('||');
    expect(sql.sql).toContain('organizations');
    // Only motto is bound at the top level — logo_url (a concurrent writer's
    // key) is absent, so it cannot be clobbered.
    expect(sql.values).toContain(JSON.stringify({ motto: 'Excellence' }));
    expect(sql.values).toContain('s1');
    expect(sql.values).toContain('t1');
    // A settings-only patch must NOT trigger a scalar-column update.
    expect(prisma.organizations.update).not.toHaveBeenCalled();
  });

  it('deep-merges preferences (nested jsonb_set) so untouched nested keys survive', async () => {
    await service.updateSchoolBasic('t1', 's1', {
      preferences: { theme: 'dark' },
    });
    const sql = prisma.$executeRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    expect(sql.sql).toContain('jsonb_set');
    expect(sql.values).toContain('preferences');
    expect(sql.values).toContain(JSON.stringify({ theme: 'dark' }));
  });

  it('writes scalar columns separately from the atomic settings merge', async () => {
    await service.updateSchoolBasic('t1', 's1', { name: 'New', motto: 'M' });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.organizations.update).toHaveBeenCalledTimes(1);
    const data = prisma.organizations.update.mock.calls[0][0].data;
    expect(data.name).toBe('New');
    expect(data.settings).toBeUndefined();
  });

  // setSchoolActive: suspension must merge, not overwrite branding.
  it('merges ONLY the suspension sub-key atomically on suspend', async () => {
    await service.setSchoolActive('t1', 's1', false, { reason: 'x' });

    expect(prisma.organizations.update).toHaveBeenCalledTimes(1); // is_active
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = prisma.$executeRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    expect(sql.sql).toContain('||');
    expect(sql.values).toContain(
      JSON.stringify({ suspension: { reason: 'x' } }),
    );
    expect(sql.values).toContain('s1');
    expect(sql.values).toContain('t1');
  });
});
