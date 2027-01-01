import { ForbiddenException as F62Forbidden } from '@nestjs/common';
import * as F62 from './organization-institutions-spec-fixture';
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
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['s1'],
  };
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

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

  it('refuses a rename before changing any other field', async () => {
    await expect(
      service.updateSchoolBasic(
        't1',
        's1',
        { name: 'New', motto: 'M' },
        schoolScope,
      ),
    ).rejects.toMatchObject({ code: 'PLATFORM.OPERATION.RETIRED' });
    expect(prisma.organizations.update).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('writes scalar columns separately from the atomic settings merge', async () => {
    await service.updateSchoolBasic(
      't1',
      's1',
      { city: 'New', motto: 'M' },
      schoolScope,
    );
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.organizations.update).toHaveBeenCalledTimes(1);
    const data = prisma.organizations.update.mock.calls[0][0].data;
    expect(data.city).toBe('New');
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
    await service.updateSchoolBasic('t1', 's1', { city: 'N' }, schoolScope);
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
});

// ── Feature 62 D3 anchor (features/feature-62-institution-model.md) ──────────
// A university is created by the feature-62 institutions service as exactly
// one organizations row of type `school` plus one same-tenant schools
// profile. This write service then only edits that same leaf row by tenant +
// id: it never creates an organizations or schools row, and its authority is
// bound to the literal leaf id, so a group-root scope cannot edit the leaf.
// Written, not run.
it('BP-BLUEPRINT-0496-001 BP-BLUEPRINT-0496-AC-001: A university is still one school leaf', async () => {
  const s = F62.buildServices(
    F62.OWNER_TENANT_WIDE,
    F62.activationSource([
      ...F62.ALL_SETUP_OPERATIONS,
      'institution_model.tier.university',
    ]),
  );
  const created = await s.institutions.create(
    F62.actor,
    F62.createDto({ institution_type: 'UNIVERSITY' }),
    'f62-0496-create',
  );
  expect(created.organization_type).toBe('school');
  const leaves = s.tables.organizations.filter((o) => o.type !== 'group');
  expect(leaves).toHaveLength(1);
  expect(leaves[0]).toMatchObject({
    id: created.organization_id,
    type: 'school',
    tenant_id: F62.TENANT,
  });
  expect(
    s.tables.schools.filter(
      (r) => r.organization_id === created.organization_id,
    ),
  ).toHaveLength(1);
  expect(s.tables.institution_taxonomy_versions[0]).toMatchObject({
    organization_id: created.organization_id,
    institution_type: 'UNIVERSITY',
  });

  for (const organization_type of [
    'university',
    'campus',
    'faculty',
    'group',
  ]) {
    await expect(
      s.institutions.create(
        F62.actor,
        F62.createDto({
          intent_id: '88000000-0000-4000-8000-000000000001',
          organization_type,
        }),
        `f62-0496-${organization_type}`,
      ),
    ).rejects.toMatchObject({
      status: 422,
      code: 'INSTITUTION.LEAF_TYPE.INVALID',
    });
  }
  expect(s.tables.organizations.filter((o) => o.type !== 'group')).toHaveLength(
    1,
  );
  expect(s.tables.schools).toHaveLength(1);

  const leafId = created.organization_id;
  const prisma = {
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: leafId }),
      update: jest.fn().mockResolvedValue({}),
      create: jest.fn(),
    },
    schools: { create: jest.fn() },
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  const metrics = {
    getSchoolBasic: jest.fn().mockResolvedValue({ id: leafId }),
  };
  const writer = new OrganizationSchoolWriteService(
    prisma as unknown as PrismaService,
    metrics as unknown as OrganizationMetricsService,
  );

  await expect(
    writer.updateSchoolBasic(
      F62.TENANT,
      leafId,
      { city: 'Example University' },
      { tenantWide: false, organizationIds: [F62.GROUP_ROOT] },
    ),
  ).rejects.toBeInstanceOf(F62Forbidden);
  expect(prisma.organizations.update).not.toHaveBeenCalled();

  await writer.updateSchoolBasic(
    F62.TENANT,
    leafId,
    { city: 'Example University' },
    { tenantWide: false, organizationIds: [leafId] },
  );
  expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
    where: { id: leafId, tenant_id: F62.TENANT },
    select: { id: true },
  });
  expect(prisma.organizations.update).toHaveBeenCalledWith({
    where: { id: leafId, tenant_id: F62.TENANT },
    data: expect.objectContaining({ city: 'Example University' }),
  });
  expect(prisma.organizations.create).not.toHaveBeenCalled();
  expect(prisma.schools.create).not.toHaveBeenCalled();
});
