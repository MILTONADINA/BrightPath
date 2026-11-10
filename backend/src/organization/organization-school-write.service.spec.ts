import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { OrganizationMetricsService } from './organization-metrics.service';
import { PrismaService } from '../prisma/prisma.service';
import { renameSchoolVersioned } from './organization-school-name.helper';

jest.mock('./organization-school-name.helper', () => ({
  renameSchoolVersioned: jest.fn().mockResolvedValue({
    schoolId: 'sch1',
    version: 4,
    replayed: false,
  }),
}));

describe('OrganizationSchoolWriteService', () => {
  let service: OrganizationSchoolWriteService;
  let prisma: {
    organizations: { findFirst: jest.Mock; update: jest.Mock };
    $executeRaw: jest.Mock;
  };
  let metrics: { getSchoolBasic: jest.Mock };
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['s1'],
  };
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  beforeEach(async () => {
    jest.clearAllMocks();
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
    const res = await service.updateSchoolBasic(
      't1',
      's1',
      { motto: 'x' },
      schoolScope,
    );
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
    await service.updateSchoolBasic(
      't1',
      's1',
      { motto: 'Excellence' },
      schoolScope,
    );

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
    await service.updateSchoolBasic(
      't1',
      's1',
      {
        preferences: { theme: 'dark' },
      },
      schoolScope,
    );
    const sql = prisma.$executeRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    expect(sql.sql).toContain('jsonb_set');
    expect(sql.values).toContain('preferences');
    expect(sql.values).toContain(JSON.stringify({ theme: 'dark' }));
  });

  it('writes scalar columns separately from the atomic settings merge', async () => {
    await service.updateSchoolBasic(
      't1',
      's1',
      { type: 'Primary', motto: 'M' },
      schoolScope,
    );
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.organizations.update).toHaveBeenCalledTimes(1);
    const data = prisma.organizations.update.mock.calls[0][0].data;
    expect(data.type).toBe('Primary');
    expect(data.name).toBeUndefined();
    expect(data.settings).toBeUndefined();
  });

  // setSchoolActive: suspension must merge, not overwrite branding.
  it('merges ONLY the suspension sub-key atomically on suspend', async () => {
    await service.setSchoolActive(
      't1',
      's1',
      false,
      { reason: 'x' },
      tenantWideScope,
    );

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

  it('denies school B when the route-authorizing role is scoped to A', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ id: 's2' });

    await expect(
      service.updateSchoolBasic('t1', 's2', { name: 'B' }, schoolScope),
    ).rejects.toThrow('not scoped to that school');
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('fails closed when no route-authorizing organization scope is supplied', async () => {
    await expect(
      service.setSchoolActive('t1', 's1', true, undefined, undefined),
    ).rejects.toThrow('School authorization scope is required');
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('reads the saved school back through the same route-authorizing scope', async () => {
    await service.updateSchoolBasic(
      't1',
      's1',
      { name: 'N', base_version: 1, intent_id: 'rename-intent-0001' },
      schoolScope,
    );
    expect(metrics.getSchoolBasic).toHaveBeenCalledWith(
      't1',
      's1',
      schoolScope,
    );
    await service.setSchoolActive('t1', 's1', true, undefined, tenantWideScope);
    expect(metrics.getSchoolBasic).toHaveBeenLastCalledWith(
      't1',
      's1',
      tenantWideScope,
    );
  });

  describe('FR-016 school rename appends a version (BP-SCHOOL-RENAME-001)', () => {
    const renameBody = {
      name: 'Renamed School',
      base_version: 3,
      intent_id: 'rename-intent-0001',
    };

    it('FR-016 refuses a rename without base_version and writes nothing', async () => {
      await expect(
        service.updateSchoolBasic(
          't1',
          's1',
          { name: 'No Version', intent_id: 'rename-intent-0001' },
          schoolScope,
        ),
      ).rejects.toMatchObject({ code: 'SCHOOL.NAME.BASE_VERSION_REQUIRED' });
      expect(renameSchoolVersioned).not.toHaveBeenCalled();
      expect(prisma.organizations.update).not.toHaveBeenCalled();
    });

    it('FR-016 refuses a rename without intent_id and writes nothing', async () => {
      await expect(
        service.updateSchoolBasic(
          't1',
          's1',
          { name: 'No Intent', base_version: 3 },
          schoolScope,
        ),
      ).rejects.toMatchObject({ code: 'SCHOOL.NAME.BASE_VERSION_REQUIRED' });
      expect(renameSchoolVersioned).not.toHaveBeenCalled();
    });

    it('FR-016 appends through the versioned helper and never renames in place', async () => {
      await service.updateSchoolBasic('t1', 's1', renameBody, schoolScope);
      expect(renameSchoolVersioned).toHaveBeenCalledWith(prisma, {
        tenantId: 't1',
        organizationId: 's1',
        baseVersion: 3,
        displayName: 'Renamed School',
        intentId: 'rename-intent-0001',
        actorId: null,
      });
      expect(prisma.organizations.update).not.toHaveBeenCalled();
    });

    it('FR-016 returns null (404) for a leaf with no school profile in the tenant', async () => {
      (renameSchoolVersioned as jest.Mock).mockResolvedValueOnce(null);
      const res = await service.updateSchoolBasic(
        't1',
        's1',
        renameBody,
        schoolScope,
      );
      expect(res).toBeNull();
      expect(metrics.getSchoolBasic).not.toHaveBeenCalled();
    });

    it('FR-016 a stale base_version surfaces the helper conflict without a write', async () => {
      (renameSchoolVersioned as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error('conflict'), {
          code: 'SCHOOL.NAME.VERSION_CONFLICT',
        }),
      );
      await expect(
        service.updateSchoolBasic('t1', 's1', renameBody, schoolScope),
      ).rejects.toThrow('conflict');
      expect(prisma.organizations.update).not.toHaveBeenCalled();
    });
  });
});
