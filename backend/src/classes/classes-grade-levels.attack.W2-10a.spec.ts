import { Test } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesService } from './classes.service';

const TENANT = 'tenant-a';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const FOREIGN_SCHOOL = 'school-foreign';
const roles: Row[] = [
  {
    user_id: 'admin-a',
    tenant_id: TENANT,
    role: 'admin',
    organization_id: SCHOOL_A,
  },
  {
    user_id: 'principal-a',
    tenant_id: TENANT,
    role: 'principal',
    organization_id: SCHOOL_A,
  },
  {
    user_id: 'tenant-admin',
    tenant_id: TENANT,
    role: 'admin',
    organization_id: null,
  },
  {
    user_id: 'teacher-a',
    tenant_id: TENANT,
    role: 'teacher',
    organization_id: SCHOOL_A,
  },
  {
    user_id: 'mixed',
    tenant_id: TENANT,
    role: 'admin',
    organization_id: SCHOOL_A,
  },
  {
    user_id: 'mixed',
    tenant_id: TENANT,
    role: 'student',
    organization_id: SCHOOL_B,
  },
  {
    user_id: 'mixed',
    tenant_id: TENANT,
    role: 'student',
    organization_id: null,
  },
];
const organizations: Row[] = [
  { id: SCHOOL_A, tenant_id: TENANT },
  { id: SCHOOL_B, tenant_id: TENANT },
  { id: FOREIGN_SCHOOL, tenant_id: 'tenant-foreign' },
];
type Query = { where: Row };
type Write = Query & { data: Row };

// Evaluate the production WHERE, including the write's compare-and-set. No
// authorization helper is mocked, and reads return snapshots, not live objects.
function fixture() {
  const grades: Row[] = [
    { id: 'grade-a', tenant_id: TENANT, organization_id: SCHOOL_A, name: 'A' },
    { id: 'grade-b', tenant_id: TENANT, organization_id: SCHOOL_B, name: 'B' },
    {
      id: 'grade-global',
      tenant_id: TENANT,
      organization_id: null,
      name: 'Global',
    },
    {
      id: 'grade-foreign',
      tenant_id: 'tenant-foreign',
      organization_id: FOREIGN_SCHOOL,
      name: 'Foreign',
    },
  ];
  const fees: Row[] = [];
  let beforeWrite = () => {};
  const apply = (row: Row, data: Row) => {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      row[key] =
        value !== null && typeof value === 'object' && 'set' in value
          ? value.set
          : value;
    }
  };
  const fake = {
    user_roles: {
      findMany: jest.fn(async ({ where }: Query) =>
        roles.filter((row) => matches(row, where)),
      ),
    },
    organizations: {
      findFirst: jest.fn(
        async ({ where }: Query) =>
          organizations.find((row) => matches(row, where)) ?? null,
      ),
    },
    grade_levels: {
      findFirst: jest.fn(async ({ where }: Query) => {
        const row = grades.find((grade) => matches(grade, where));
        return row ? { ...row } : null;
      }),
      update: jest.fn(async ({ where, data }: Write) => {
        beforeWrite();
        const row = grades.find((grade) => matches(grade, where));
        if (!row) throw new Error('No matching grade');
        apply(row, data);
        return { ...row };
      }),
      updateMany: jest.fn(async ({ where, data }: Write) => {
        beforeWrite();
        const rows = grades.filter((grade) => matches(grade, where));
        rows.forEach((row) => apply(row, data));
        return { count: rows.length };
      }),
    },
    fee_structures: {
      count: jest.fn(
        async ({ where }: Query) =>
          fees.filter((row) => matches(row, where)).length,
      ),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => ({
        id: 'audit',
        ...data,
      })),
    },
    $executeRaw: jest.fn(async () => 1),
    $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
      work(fake),
    ),
  };
  return {
    fake,
    grades,
    fees,
    beforeWrite: (action: () => void) => {
      beforeWrite = action;
    },
  };
}

describe('W2-10a: classes grade-level PATCH authorization and fee integrity', () => {
  let f: ReturnType<typeof fixture>;
  let service: ClassesService;

  beforeEach(async () => {
    f = fixture();
    const module = await Test.createTestingModule({
      providers: [
        ClassesService,
        ClassesGradeLevelsService,
        { provide: PrismaService, useValue: f.fake },
      ],
    }).compile();
    service = module.get(ClassesService);
  });

  const noWrite = (f: ReturnType<typeof fixture>) => {
    expect(f.fake.grade_levels.update).not.toHaveBeenCalled();
    expect(f.fake.grade_levels.updateMany).not.toHaveBeenCalled();
  };

  it.each(['admin-a', 'principal-a'])(
    'W2-10a: %s cannot take school-B grade by requesting school A',
    async (actor) => {
      const before = structuredClone(f.grades);
      await expect(
        service.updateGradeLevel(
          'grade-b',
          TENANT,
          { organization_id: SCHOOL_A },
          actor,
        ),
      ).rejects.toEqual(new NotFoundException('Grade level not found'));
      noWrite(f);
      expect(f.grades).toEqual(before);
    },
  );

  it('W2-10a: school-A admin cannot rename school-B grade without organization_id', async () => {
    await expect(
      service.updateGradeLevel('grade-b', TENANT, { name: 'Taken' }, 'admin-a'),
    ).rejects.toEqual(new NotFoundException('Grade level not found'));
    noWrite(f);
    expect(f.grades[1].name).toBe('B');
  });

  it.each<Prisma.grade_levelsUncheckedUpdateInput>([
    { name: 'Taken' },
    { organization_id: SCHOOL_A },
    { organization_id: { set: SCHOOL_A } },
  ])(
    'W2-10a: school-A admin cannot edit or claim a NULL-school grade (%j)',
    async (data) => {
      await expect(
        service.updateGradeLevel('grade-global', TENANT, data, 'admin-a'),
      ).rejects.toEqual(new NotFoundException('Grade level not found'));
      noWrite(f);
      expect(f.grades[2].organization_id).toBeNull();
      expect(f.grades[2].name).toBe('Global');
    },
  );

  it.each(['grade-foreign', 'missing'])(
    'W2-10a: %s is indistinguishable from a missing grade',
    async (id) => {
      await expect(
        service.updateGradeLevel(
          id,
          TENANT,
          { organization_id: SCHOOL_A },
          'tenant-admin',
        ),
      ).rejects.toEqual(new NotFoundException('Grade level not found'));
      noWrite(f);
    },
  );

  it.each(['grade-b', 'grade-global'])(
    'W2-10a: unrelated role rows cannot donate authority over %s',
    async (id) => {
      await expect(
        service.updateGradeLevel(
          id,
          TENANT,
          { organization_id: SCHOOL_A },
          'mixed',
        ),
      ).rejects.toEqual(new NotFoundException('Grade level not found'));
      noWrite(f);
    },
  );

  it('W2-10a: a teacher read capability cannot authorize a grade update', async () => {
    await expect(
      service.updateGradeLevel(
        'grade-a',
        TENANT,
        { name: 'Taken' },
        'teacher-a',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    noWrite(f);
  });

  it.each(['admin-a', 'principal-a'])(
    'W2-10a: %s can still rename its own grade',
    async (actor) => {
      await expect(
        service.updateGradeLevel('grade-a', TENANT, { name: 'Renamed' }, actor),
      ).resolves.toMatchObject({
        id: 'grade-a',
        organization_id: SCHOOL_A,
        name: 'Renamed',
      });
      expect(f.grades[0].name).toBe('Renamed');
    },
  );

  it('W2-10a: tenant-wide admin can edit a NULL-school grade', async () => {
    await expect(
      service.updateGradeLevel(
        'grade-global',
        TENANT,
        { name: 'Updated global' },
        'tenant-admin',
      ),
    ).resolves.toMatchObject({ organization_id: null, name: 'Updated global' });
  });

  it.each<Prisma.grade_levelsUncheckedUpdateInput>([
    { organization_id: SCHOOL_B },
    { organization_id: { set: SCHOOL_B } },
    { organization_id: null },
    { organization_id: { set: null } },
  ])(
    'W2-10a: school admin cannot move its grade outside its authority (%j)',
    async (data) => {
      await expect(
        service.updateGradeLevel('grade-a', TENANT, data, 'admin-a'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      noWrite(f);
      expect(f.grades[0].organization_id).toBe(SCHOOL_A);
    },
  );

  it('W2-10a: even tenant-wide authority cannot assign a foreign-tenant school', async () => {
    await expect(
      service.updateGradeLevel(
        'grade-a',
        TENANT,
        { organization_id: FOREIGN_SCHOOL },
        'tenant-admin',
      ),
    ).rejects.toEqual(new NotFoundException('Organization not found'));
    noWrite(f);
  });

  it.each<Prisma.grade_levelsUncheckedUpdateInput>([
    { organization_id: SCHOOL_B },
    { organization_id: { set: SCHOOL_B } },
    { organization_id: null },
  ])(
    'W2-10a: live fees prevent and audit otherwise-authorized reparenting (%j)',
    async (data) => {
      f.fees.push({
        tenant_id: TENANT,
        grade_level_id: 'grade-a',
        deleted_at: null,
      });
      await expect(
        service.updateGradeLevel('grade-a', TENANT, data, 'tenant-admin'),
      ).rejects.toEqual(
        new ConflictException(
          'A grade level referenced by fee structures cannot move schools',
        ),
      );
      noWrite(f);
      expect(f.grades[0].organization_id).toBe(SCHOOL_A);
      expect(f.fake.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          user_id: 'tenant-admin',
          action: 'grade_level.reparent_denied',
          status: 'denied',
          changes: expect.objectContaining({ fee_structure_dependants: 1 }),
        }),
      });
    },
  );

  it('W2-10a: deleted, other-grade and foreign-tenant fees do not block an authorized move', async () => {
    f.fees.push(
      { tenant_id: TENANT, grade_level_id: 'grade-a', deleted_at: new Date() },
      { tenant_id: TENANT, grade_level_id: 'grade-b', deleted_at: null },
      {
        tenant_id: 'tenant-foreign',
        grade_level_id: 'grade-a',
        deleted_at: null,
      },
    );
    await expect(
      service.updateGradeLevel(
        'grade-a',
        TENANT,
        { organization_id: SCHOOL_B },
        'tenant-admin',
      ),
    ).resolves.toMatchObject({ organization_id: SCHOOL_B });
    expect(f.fake.audit_logs.create).not.toHaveBeenCalled();
  });

  it('W2-10a: live fees permit renames and same-school updates', async () => {
    f.fees.push({
      tenant_id: TENANT,
      grade_level_id: 'grade-a',
      deleted_at: null,
    });
    await expect(
      service.updateGradeLevel(
        'grade-a',
        TENANT,
        { name: 'Renamed', organization_id: SCHOOL_A },
        'admin-a',
      ),
    ).resolves.toMatchObject({ organization_id: SCHOOL_A, name: 'Renamed' });
    expect(f.fake.fee_structures.count).not.toHaveBeenCalled();
  });

  it('W2-10a: source school is resolved only after acquiring the shared fee catalog lock', async () => {
    f.fake.$executeRaw.mockImplementationOnce(async () => {
      expect(f.fake.grade_levels.findFirst).not.toHaveBeenCalled();
      f.grades[0].organization_id = SCHOOL_B;
      return 1;
    });
    await expect(
      service.updateGradeLevel(
        'grade-a',
        TENANT,
        { organization_id: SCHOOL_A },
        'admin-a',
      ),
    ).rejects.toEqual(new NotFoundException('Grade level not found'));
    expect(f.fake.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        strings: expect.arrayContaining([
          expect.stringContaining('pg_advisory_xact_lock'),
        ]),
        values: ['fee-structure-catalog:["tenant-a"]'],
      }),
    );
    noWrite(f);
  });

  it('W2-10a: a concurrent school change cannot turn a name-only patch into an unauthorized write', async () => {
    f.beforeWrite(() => {
      f.grades[0].organization_id = SCHOOL_B;
    });
    await expect(
      service.updateGradeLevel('grade-a', TENANT, { name: 'Taken' }, 'admin-a'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.grades[0]).toMatchObject({ organization_id: SCHOOL_B, name: 'A' });
  });
});
