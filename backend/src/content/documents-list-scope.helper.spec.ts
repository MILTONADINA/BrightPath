import { createHash } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { DocumentsManagerService } from './documents-manager.service';
import { FilesStorageService } from '../files/files-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { PgliteProcess } from '../../test/support/pglite-process';

/**
 * Two-school proof of the collection read scope (ADR-006, INV-TENANCY-002).
 * The predicate is SQL, so it runs on a real in-process PostgreSQL (pglite)
 * seeded with the fixtures below; nothing here evaluates it in JavaScript.
 */
const u = (name: string) => {
  const h = createHash('md5').update(name).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const SCHOOL_A = u('org-a');
const SCHOOL_B = u('org-b');
const T = u('t1');
const T2 = u('t2');
const CALLER = u('caller');
const NEVER = u('never-an-id');

interface Doc {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  file_name: string;
  file_url: string;
  file_size: bigint;
  file_type: string;
  category: string;
  uploaded_by: string;
  access_level: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  is_archived: boolean;
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

let clock = 0;
const doc = (name: string, over: Partial<Doc> = {}): Doc => ({
  id: u(name),
  tenant_id: T,
  title: name,
  description: null,
  file_name: `${name}.pdf`,
  file_url: `u/${name}`,
  file_size: BigInt(1),
  file_type: 'application/pdf',
  category: 'administrative',
  uploaded_by: u('someone-else'),
  access_level: 'staff',
  related_entity_type: null,
  related_entity_id: null,
  is_archived: false,
  deleted_at: null,
  created_at: new Date(Date.UTC(2026, 0, 1) + clock++ * 1000),
  updated_at: new Date('2026-01-01T00:00:00Z'),
  ...over,
});
const filed = (
  name: string,
  type: string,
  entity: string,
  o: Partial<Doc> = {},
) =>
  doc(name, { related_entity_type: type, related_entity_id: u(entity), ...o });

const DOCS: Doc[] = [
  doc('d-none'),
  filed('d-mine', 'student', 'stu-b', { uploaded_by: CALLER }),
  filed('d-course', 'course', 'c1'),
  filed('d-course-dangling', 'course', 'c-gone'),
  filed('d-cls-noschool', 'class', 'cls-none'),
  filed('d-stu-a', 'student', 'stu-a'),
  filed('d-stu-b', 'student', 'stu-b'),
  filed('d-cls-a', 'class', 'cls-a'),
  filed('d-cls-b', 'class', 'cls-b'),
  filed('d-sub-a', 'subject', 'sub-a'),
  filed('d-sub-b', 'subject', 'sub-b'),
  filed('d-asg-a', 'assignment', 'asg-a'),
  filed('d-asg-b', 'assignment', 'asg-b'),
  // no class: the subject's department school decides
  filed('d-asg-subj-a', 'assignment', 'asg-subj-a'),
  filed('d-asg-subj-b', 'assignment', 'asg-subj-b'),
  filed('d-asg-orphan', 'assignment', 'asg-orphan'),
  // class in school B wins over a school-A subject
  filed('d-asg-mixed', 'assignment', 'asg-mixed'),
  filed('d-unresolved', 'subject', 'sub-none'),
  filed('d-bad-label', 'invoice', 'x'),
  // half-labelled legacy row: unresolved, not "no related record"
  doc('d-half-label', { related_entity_type: 'student' }),
  // related records that exist, but not as a live record of this tenant
  filed('d-stu-foreign-tenant', 'student', 'stu-t2'),
  filed('d-stu-deleted', 'student', 'stu-del'),
  // same school, but the document itself is out of the collection
  doc('d-other-tenant', { tenant_id: T2 }),
  doc('d-deleted', { deleted_at: new Date('2026-02-01T00:00:00Z') }),
  doc('d-archived', { is_archived: true }),
  doc('d-searchable', { title: 'Annual Handbook', description: 'for staff' }),
  doc('d-wild', { title: '100% sure_thing' }),
  doc('d-restricted', { access_level: 'owner_only' }),
  filed('d-restricted-mine', 'class', 'cls-a', {
    access_level: 'owner_only',
    uploaded_by: CALLER,
  }),
];

const SCHEMA = `
CREATE TABLE documents (id uuid PRIMARY KEY, tenant_id uuid, category text,
  title text, description text, file_name text, uploaded_by uuid,
  access_level text, related_entity_type text, related_entity_id uuid,
  is_archived boolean, deleted_at timestamptz, created_at timestamptz);
CREATE TABLE courses (id uuid PRIMARY KEY, tenant_id uuid);
CREATE TABLE students (id uuid PRIMARY KEY, tenant_id uuid,
  organization_id uuid, deleted_at timestamptz);
CREATE TABLE classes (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid);
CREATE TABLE departments (id uuid PRIMARY KEY, organization_id uuid);
CREATE TABLE subjects (id uuid PRIMARY KEY, tenant_id uuid, department_id uuid);
CREATE TABLE lms_assignments (id uuid PRIMARY KEY, tenant_id uuid,
  class_id uuid, subject_id uuid);`;

async function seed(db: PgliteProcess, extraStudents = 0) {
  await db.exec(SCHEMA);
  const q = (text: string, values: unknown[]) => db.query(text, values);
  for (const d of DOCS) {
    await q(
      'INSERT INTO documents VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
      [
        d.id,
        d.tenant_id,
        d.category,
        d.title,
        d.description,
        d.file_name,
        d.uploaded_by,
        d.access_level,
        d.related_entity_type,
        d.related_entity_id,
        d.is_archived,
        d.deleted_at,
        d.created_at,
      ],
    );
  }
  await q('INSERT INTO courses VALUES ($1,$2),($3,$4)', [
    u('c1'),
    T,
    u('c-t2'),
    T2,
  ]);
  await q(
    'INSERT INTO students VALUES ($1,$2,$3,NULL),($4,$2,$5,NULL),($6,$7,$3,NULL),($8,$2,$3,now())',
    [
      u('stu-a'),
      T,
      SCHOOL_A,
      u('stu-b'),
      SCHOOL_B,
      u('stu-t2'),
      T2,
      u('stu-del'),
    ],
  );
  await q('INSERT INTO classes VALUES ($1,$2,$3),($4,$2,$5),($6,$2,NULL)', [
    u('cls-a'),
    T,
    SCHOOL_A,
    u('cls-b'),
    SCHOOL_B,
    u('cls-none'),
  ]);
  await q('INSERT INTO departments VALUES ($1,$2),($3,$4)', [
    u('dept-a'),
    SCHOOL_A,
    u('dept-b'),
    SCHOOL_B,
  ]);
  await q('INSERT INTO subjects VALUES ($1,$2,$3),($4,$2,$5)', [
    u('sub-a'),
    T,
    u('dept-a'),
    u('sub-b'),
    u('dept-b'),
  ]);
  await q(
    `INSERT INTO lms_assignments VALUES ($1,$2,$3,NULL),($4,$2,$5,NULL),
      ($6,$2,NULL,$7),($8,$2,NULL,$9),($10,$2,NULL,NULL),($11,$2,$5,$7)`,
    [
      u('asg-a'),
      T,
      u('cls-a'),
      u('asg-b'),
      u('cls-b'),
      u('asg-subj-a'),
      u('sub-a'),
      u('asg-subj-b'),
      u('sub-b'),
      u('asg-orphan'),
      u('asg-mixed'),
    ],
  );
  if (extraStudents > 0) {
    await q(
      `INSERT INTO students SELECT gen_random_uuid(), $1::uuid, $2::uuid, NULL
       FROM generate_series(1, $3::int)`,
      [T, SCHOOL_A, extraStudents],
    );
  }
}

type RoleRow = { role: string; organization_id: string | null };

function fakePrisma(db: PgliteProcess, roleRows: RoleRow[]) {
  const live = (tenant: string) =>
    DOCS.filter(
      (d) => d.tenant_id === tenant && d.deleted_at === null && !d.is_archived,
    );
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    // The real statement, executed on PostgreSQL with its bound values.
    $queryRaw: jest.fn(async (statement: Prisma.Sql) => {
      const res = await db.query(statement.text, statement.values);
      return res.rows;
    }),
    documents: {
      // Rows come back in an order the caller did not ask for, so the helper
      // must restore the SQL page order itself.
      findMany: jest.fn(
        ({
          where,
          skip,
          take,
        }: {
          where: { tenant_id: string; id?: { in: string[] } };
          skip?: number;
          take?: number;
        }) => {
          const ids = where.id?.in;
          const rows = live(where.tenant_id).filter(
            (d) => !ids || ids.includes(d.id),
          );
          const from = skip ?? 0;
          return Promise.resolve(
            take === undefined ? rows : rows.slice(from, from + take),
          );
        },
      ),
      count: jest.fn(({ where }: { where: { tenant_id: string } }) =>
        Promise.resolve(live(where.tenant_id).length),
      ),
    },
  };
}

async function list(
  db: PgliteProcess,
  roleRows: RoleRow[],
  query = {},
  roles: AppRole[] = [APP_ROLES.ADMIN],
) {
  const prisma = fakePrisma(db, roleRows);
  const module = await Test.createTestingModule({
    providers: [
      DocumentsManagerService,
      { provide: PrismaService, useValue: prisma },
      { provide: FilesStorageService, useValue: {} },
    ],
  }).compile();
  const result = await module
    .get(DocumentsManagerService)
    .list(CALLER, roles, query);
  return { prisma, result, ids: result.items.map((i) => i.id) };
}

const names = (ids: string[]) => {
  const byId = new Map(
    DOCS.map((d) => [d.id, d.file_name.replace('.pdf', '')]),
  );
  return ids.map((id) => byId.get(id) ?? id);
};
const REG_A: RoleRow[] = [{ role: 'registrar', organization_id: SCHOOL_A }];
const REG_B: RoleRow[] = [{ role: 'registrar', organization_id: SCHOOL_B }];

describe('listVisibleDocuments school scope (ADR-006, INV-TENANCY-002)', () => {
  let db: PgliteProcess;
  beforeAll(async () => {
    db = new PgliteProcess();
    await seed(db);
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  const SCHOOL_A_VISIBLE = [
    'd-asg-a',
    'd-asg-subj-a',
    'd-cls-a',
    'd-course',
    'd-mine',
    'd-none',
    'd-restricted',
    'd-restricted-mine',
    'd-searchable',
    'd-stu-a',
    'd-sub-a',
    'd-wild',
  ];

  it('a school-A role never lists school-B documents, and the total agrees', async () => {
    const { ids, result } = await list(db, REG_A);
    expect(names(ids).sort()).toEqual(SCHOOL_A_VISIBLE);
    expect(result.pageInfo.total).toBe(ids.length);
  });

  it.each([
    'd-stu-b',
    'd-cls-b',
    'd-sub-b',
    'd-asg-b',
    'd-asg-subj-b',
    'd-asg-orphan',
    'd-asg-mixed',
    'd-unresolved',
    'd-bad-label',
    'd-half-label',
    'd-stu-foreign-tenant',
    'd-stu-deleted',
    'd-course-dangling',
    'd-cls-noschool',
  ])('a school-A role cannot list %s', async (name) => {
    const { ids } = await list(db, REG_A);
    expect(names(ids)).not.toContain(name);
  });

  it('a caller with roles in both schools sees both, and nothing else', async () => {
    const { ids } = await list(db, [...REG_A, ...REG_B]);
    const seen = names(ids);
    expect(seen).toEqual(expect.arrayContaining(['d-stu-a', 'd-stu-b']));
    expect(seen).toEqual(expect.arrayContaining(['d-asg-mixed', 'd-asg-b']));
    expect(seen).not.toContain('d-asg-orphan');
    expect(seen).not.toContain('d-cls-noschool');
  });

  it('paginates the scoped set: totals count only visible rows', async () => {
    const first = await list(db, REG_A, { limit: 3, page: 1 });
    expect(first.result.items).toHaveLength(3);
    expect(first.result.pageInfo).toMatchObject({
      total: SCHOOL_A_VISIBLE.length,
      hasMore: true,
    });
    const last = await list(db, REG_A, { limit: 4, page: 3 });
    expect(last.result.items).toHaveLength(SCHOOL_A_VISIBLE.length - 8);
    expect(last.result.pageInfo.hasMore).toBe(false);
    const page1 = await list(db, REG_A, { limit: 4, page: 1 });
    const page2 = await list(db, REG_A, { limit: 4, page: 2 });
    expect(new Set([...page1.ids, ...page2.ids, ...last.ids]).size).toBe(
      SCHOOL_A_VISIBLE.length,
    );
  });

  it('returns each page in newest-first order', async () => {
    const { ids } = await list(db, REG_A);
    const order = ids.map((id) => DOCS.findIndex((d) => d.id === id));
    expect(order).toEqual([...order].sort((a, b) => b - a));
  });

  it('a tenant-wide caller still sees every live document in the tenant', async () => {
    const { result, prisma, ids } = await list(db, [
      { role: 'admin', organization_id: null },
    ]);
    const outOfCollection = ['d-other-tenant', 'd-deleted', 'd-archived'];
    expect(result.pageInfo.total).toBe(DOCS.length - outOfCollection.length);
    for (const name of outOfCollection) {
      expect(names(ids)).not.toContain(name);
    }
    expect(names(ids)).toEqual(
      expect.arrayContaining(['d-stu-b', 'd-restricted']),
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('never lists another tenant, deleted or archived documents to a school-scoped caller', async () => {
    const { ids } = await list(db, REG_A);
    for (const name of ['d-other-tenant', 'd-deleted', 'd-archived']) {
      expect(names(ids)).not.toContain(name);
    }
  });

  it('a school-B role sees school-B documents only', async () => {
    const seen = names((await list(db, REG_B)).ids);
    expect(seen).toContain('d-stu-b');
    expect(seen).toContain('d-asg-subj-b');
    expect(seen).not.toContain('d-stu-a');
    expect(seen).not.toContain('d-cls-a');
    expect(seen).not.toContain('d-asg-subj-a');
  });

  it('a row that does not authorize document reads donates no school, and no catalogue', async () => {
    const seen = names(
      (await list(db, [{ role: 'student', organization_id: SCHOOL_A }])).ids,
    );
    expect(seen).not.toContain('d-stu-a');
    expect(seen).not.toContain('d-course');
    expect(seen).toContain('d-none');
    expect(seen).toContain('d-mine');
  });

  it('applies the scope to the by-entity filter', async () => {
    const { ids } = await list(db, REG_A, {
      relatedEntityType: 'student',
      relatedEntityId: u('stu-b'),
    });
    expect(names(ids)).toEqual(['d-mine']);
  });

  it('applies the scope to the document-type filter and the count', async () => {
    const hit = await list(db, REG_A, { documentType: 'administrative' });
    expect(hit.result.pageInfo.total).toBe(SCHOOL_A_VISIBLE.length);
    const miss = await list(db, REG_A, { documentType: 'medical' });
    expect(miss.result.pageInfo.total).toBe(0);
  });

  it('applies the scope to search: a school-B match is not returned, a school-A match is', async () => {
    const hit = await list(db, REG_A, { search: 'HANDBOOK' });
    expect(names(hit.ids)).toEqual(['d-searchable']);
    const miss = await list(db, REG_A, { search: 'd-stu-b' });
    expect(miss.ids).toEqual([]);
    expect(miss.result.pageInfo.total).toBe(0);
  });

  it('treats search wildcards literally', async () => {
    expect(names((await list(db, REG_A, { search: '100%' })).ids)).toEqual([
      'd-wild',
    ]);
    expect((await list(db, REG_A, { search: '%' })).ids).toHaveLength(1);
    expect((await list(db, REG_A, { search: '_' })).ids).toHaveLength(1);
  });

  it('hides a restricted document from a non-confidential reader, except their own', async () => {
    const teacher = await list(db, REG_A, {}, [APP_ROLES.TEACHER]);
    expect(names(teacher.ids)).toContain('d-restricted-mine');
    expect(names(teacher.ids)).not.toContain('d-restricted');
    const admin = await list(db, [
      { role: 'admin', organization_id: SCHOOL_A },
    ]);
    expect(names(admin.ids)).toContain('d-restricted');
  });

  it('answers with no document for an unknown related id', async () => {
    const { ids } = await list(db, REG_A, {
      relatedEntityType: 'student',
      relatedEntityId: NEVER,
    });
    expect(ids).toEqual([]);
  });
});

describe('listVisibleDocuments has no scope-size cap', () => {
  it('still lists when a school holds more than 1,000 students', async () => {
    const big = new PgliteProcess();
    try {
      await seed(big, 1_500);
      const { ids, result } = await list(big, REG_A);
      expect(names(ids).sort()).toContain('d-stu-a');
      expect(result.pageInfo.total).toBe(ids.length);
    } finally {
      await big.close();
    }
  }, 60_000);
});
