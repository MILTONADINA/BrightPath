import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { GradeLevelsService } from './grade-levels.service';
import { LIVE_CASCADE_CHILDREN } from './live-cascade-children.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const GLOBAL = '11111111-1111-4111-8111-111111111111';
const OWN = '33333333-3333-4333-8333-333333333333';
const SCHOOL = 'school-a';
const CREATE_INPUT = {
  tenant_id: TENANT,
  name: 'New',
  code: 'G1',
  level: 1,
  education_level: 'primary',
} satisfies Prisma.grade_levelsUncheckedCreateInput;
type Query = { where: Row };
type Write = Query & { data: Row };

function fixture() {
  const rows: Row[] = [
    { id: GLOBAL, tenant_id: TENANT, organization_id: null, name: 'Global' },
    { id: OWN, tenant_id: TENANT, organization_id: SCHOOL, name: 'Own' },
    {
      id: 'sibling',
      tenant_id: TENANT,
      organization_id: 'school-b',
      name: 'Sibling',
    },
    {
      id: 'foreign',
      tenant_id: 'other-tenant',
      organization_id: null,
      name: 'Foreign',
    },
  ];
  const roles: Row[] = [
    {
      user_id: 'school-admin',
      tenant_id: TENANT,
      role: 'admin',
      organization_id: SCHOOL,
    },
    {
      user_id: 'tenant-admin',
      tenant_id: TENANT,
      role: 'admin',
      organization_id: null,
    },
    {
      user_id: 'mixed',
      tenant_id: TENANT,
      role: 'admin',
      organization_id: SCHOOL,
    },
    {
      user_id: 'mixed',
      tenant_id: TENANT,
      role: 'student',
      organization_id: null,
    },
  ];
  const fake = {
    user_roles: {
      findMany: jest.fn(async ({ where }: Query) =>
        roles.filter((row) => matches(row, where)),
      ),
    },
    profiles: { findUnique: jest.fn(async () => ({ tenant_id: TENANT })) },
    organizations: {
      findFirst: jest.fn(
        async ({ where }: Query) =>
          [
            { id: SCHOOL, tenant_id: TENANT },
            { id: 'school-b', tenant_id: TENANT },
          ].find((row) => matches(row, where)) ?? null,
      ),
    },
    grade_levels: {
      findFirst: jest.fn(async ({ where }: Query) => {
        const row = rows.find((row) => matches(row, where));
        return row ? { ...row } : null;
      }),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: 'created', ...data };
        rows.push(row);
        return { ...row };
      }),
      updateMany: jest.fn(async ({ where, data }: Write) => {
        const targets = rows.filter((row) => matches(row, where));
        for (const row of targets) {
          for (const [key, value] of Object.entries(data)) {
            if (value === undefined) continue;
            row[key] =
              value !== null && typeof value === 'object' && 'set' in value
                ? value.set
                : value;
          }
        }
        return { count: targets.length };
      }),
      deleteMany: jest.fn(async ({ where }: Query) => {
        const targets = rows.filter((row) => matches(row, where));
        targets.forEach((row) => rows.splice(rows.indexOf(row), 1));
        return { count: targets.length };
      }),
    },
    fee_structures: { count: jest.fn(async () => 0) },
    audit_logs: { create: jest.fn(async () => ({ id: 'audit' })) },
    $executeRaw: jest.fn(async () => 1),
    $queryRaw: jest.fn(async (query: { strings: readonly string[] }) =>
      query.strings.join(' ').includes('FOR UPDATE')
        ? [{ id: GLOBAL }]
        : LIVE_CASCADE_CHILDREN.grade_levels.map((child) => ({
            child_table: child.table,
            fk_column: child.fkColumn,
            total: 0n,
            in_tenant: child.hasTenantId ? 0n : null,
          })),
    ),
    $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
      work(fake),
    ),
  };
  return { rows, fake };
}

describe('SEC-025 / INV-TENANCY-002: academic NULL-school mutation authority', () => {
  let f: ReturnType<typeof fixture>;
  let service: GradeLevelsService;

  beforeEach(async () => {
    f = fixture();
    const module = await Test.createTestingModule({
      providers: [
        GradeLevelsService,
        { provide: PrismaService, useValue: f.fake },
      ],
    }).compile();
    service = module.get(GradeLevelsService);
  });

  it.each<Prisma.grade_levelsUncheckedUpdateInput>([
    { name: 'Taken' },
    { organization_id: SCHOOL },
    { organization_id: { set: SCHOOL } },
    { organization_id: null },
    { organization_id: { set: null } },
  ])(
    'school authority cannot mutate or claim a NULL-school row (%j)',
    async (data) => {
      const before = structuredClone(f.rows);
      await expect(
        service.update(GLOBAL, TENANT, data, 'school-admin'),
      ).rejects.toEqual(new NotFoundException('Grade level not found'));
      expect(f.rows).toEqual(before);
      expect(f.fake.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it.each([GLOBAL, 'sibling', 'foreign', 'missing'])(
    'uniform rename refusal for NULL, sibling, foreign and missing targets (%s)',
    async (id) => {
      const before = structuredClone(f.rows);
      await expect(
        service.update(id, TENANT, { name: 'Taken' }, 'school-admin'),
      ).rejects.toEqual(new NotFoundException('Grade level not found'));
      expect(f.rows).toEqual(before);
    },
  );

  it.each([GLOBAL, 'sibling', 'foreign', 'missing'])(
    'uniform delete refusal for NULL, sibling, foreign and missing targets (%s)',
    async (id) => {
      const before = structuredClone(f.rows);
      await expect(service.remove(id, TENANT, 'school-admin')).rejects.toEqual(
        new NotFoundException('Grade level not found'),
      );
      expect(f.rows).toEqual(before);
      expect(f.fake.grade_levels.deleteMany).not.toHaveBeenCalled();
    },
  );

  it('unrelated tenant-wide student authority cannot donate mutation scope', async () => {
    await expect(
      service.update(GLOBAL, TENANT, { name: 'Taken' }, 'mixed'),
    ).rejects.toEqual(new NotFoundException('Grade level not found'));
    expect(f.rows[0].name).toBe('Global');
  });

  it.each<Prisma.grade_levelsUncheckedUpdateInput>([
    { organization_id: null },
    { organization_id: { set: null } },
  ])(
    'school authority cannot promote its own row to tenant-wide (%j)',
    async (data) => {
      await expect(
        service.update(OWN, TENANT, data, 'school-admin'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.rows[1].organization_id).toBe(SCHOOL);
      expect(f.fake.grade_levels.updateMany).not.toHaveBeenCalled();
    },
  );

  it.each([null, undefined])(
    'school authority cannot create tenant-wide content (%s)',
    async (organization_id) => {
      await expect(
        service.create('school-admin', { ...CREATE_INPUT, organization_id }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(f.fake.grade_levels.create).not.toHaveBeenCalled();
    },
  );

  it('tenant-wide authority can rename, reparent and delete NULL-school content', async () => {
    await expect(
      service.update(GLOBAL, TENANT, { name: 'Renamed' }, 'tenant-admin'),
    ).resolves.toMatchObject({ name: 'Renamed', organization_id: null });
    await expect(
      service.update(
        GLOBAL,
        TENANT,
        { organization_id: SCHOOL },
        'tenant-admin',
      ),
    ).resolves.toMatchObject({ organization_id: SCHOOL });
    await expect(
      service.update(GLOBAL, TENANT, { organization_id: null }, 'tenant-admin'),
    ).resolves.toMatchObject({ organization_id: null });
    await expect(
      service.remove(GLOBAL, TENANT, 'tenant-admin'),
    ).resolves.toEqual({ count: 1 });
    expect(f.rows.some((row) => row.id === GLOBAL)).toBe(false);
  });

  it('tenant-wide create and own-school create/update remain allowed', async () => {
    await expect(
      service.create('tenant-admin', { ...CREATE_INPUT, name: 'Tenant grade' }),
    ).resolves.toMatchObject({ tenant_id: TENANT, name: 'Tenant grade' });
    await expect(
      service.create('school-admin', {
        ...CREATE_INPUT,
        name: 'School grade',
        organization_id: SCHOOL,
      }),
    ).resolves.toMatchObject({ organization_id: SCHOOL });
    await expect(
      service.update(OWN, TENANT, { name: 'Renamed' }, 'school-admin'),
    ).resolves.toMatchObject({ name: 'Renamed', organization_id: SCHOOL });
    await expect(service.remove(OWN, TENANT, 'school-admin')).resolves.toEqual({
      count: 1,
    });
  });

  it('read visibility of tenant-wide content is not mutation authority', async () => {
    await expect(
      service.findOne(GLOBAL, TENANT, 'school-admin'),
    ).resolves.toMatchObject({ id: GLOBAL, organization_id: null });
  });

  it('delete re-checks mutation scope after taking the parent lock', async () => {
    const own = f.rows.find((row) => row.id === OWN);
    if (!own) throw new Error('Missing school fixture');
    f.fake.$queryRaw.mockImplementationOnce(async () => {
      own.organization_id = null;
      return [{ id: OWN }];
    });
    await expect(service.remove(OWN, TENANT, 'school-admin')).rejects.toEqual(
      new NotFoundException('Grade level not found'),
    );
    expect(f.fake.grade_levels.deleteMany).not.toHaveBeenCalled();
    expect(f.rows).toContain(own);
  });
});
