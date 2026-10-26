import { APP_ROLES } from '../auth/app-roles';
import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentsManagerService } from './documents-manager.service';
import { FilesStorageService } from '../files/files-storage.service';
import { PrismaService } from '../prisma/prisma.service';

const SCHOOL_A = 'org-a';
const SCHOOL_B = 'org-b';
const T = 't1';

type Where = Record<string, unknown>;

/**
 * Minimal Prisma `where` evaluator: enough to run the real predicates. It
 * understands AND/OR, `in`, `contains` (case-insensitive when asked) and
 * nested relation filters, and treats any operator it does not know as a
 * failure so a new predicate cannot be silently ignored.
 */
const UNSUPPORTED = new Set([
  'not',
  'notIn',
  'gt',
  'gte',
  'lt',
  'lte',
  'equals',
  'startsWith',
  'endsWith',
  'some',
  'every',
  'none',
  'is',
  'isNot',
]);

function matches(row: Where, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond !== null && typeof cond === 'object') {
      const c = cond as Where;
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('contains' in c) {
        const fold = (v: unknown) =>
          c.mode === 'insensitive' ? String(v).toLowerCase() : String(v);
        return value !== null && fold(value).includes(fold(c.contains));
      }
      const unsupported = Object.keys(c).filter((k) => UNSUPPORTED.has(k));
      if (unsupported.length > 0) {
        throw new Error(`fake evaluator: unsupported operator ${unsupported}`);
      }
      if (value === null) return false;
      return matches(value as Where, c);
    }
    return value === cond;
  });
}

const doc = (id: string, over: Where = {}) => ({
  id,
  tenant_id: T,
  title: id,
  description: null,
  file_name: `${id}.pdf`,
  file_url: `u/${id}`,
  file_size: BigInt(1),
  file_type: 'application/pdf',
  category: 'administrative',
  uploaded_by: 'someone-else',
  access_level: 'staff',
  related_entity_type: null,
  related_entity_id: null,
  is_archived: false,
  deleted_at: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

const filed = (id: string, type: string, entityId: string, over: Where = {}) =>
  doc(id, { related_entity_type: type, related_entity_id: entityId, ...over });

const DOCS = [
  doc('d-none'),
  filed('d-mine', 'student', 'stu-b', { uploaded_by: 'caller' }),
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
  // related records that exist, but not as a live record of this tenant
  filed('d-stu-foreign-tenant', 'student', 'stu-t2'),
  filed('d-stu-deleted', 'student', 'stu-del'),
  // same school, but the document itself is out of the collection
  doc('d-other-tenant', { tenant_id: 't2' }),
  doc('d-deleted', { deleted_at: new Date('2026-02-01T00:00:00Z') }),
  doc('d-archived', { is_archived: true }),
  doc('d-searchable', { title: 'Annual Handbook', description: 'for staff' }),
];

const STUDENTS = [
  { id: 'stu-a', tenant_id: T, deleted_at: null, organization_id: SCHOOL_A },
  { id: 'stu-b', tenant_id: T, deleted_at: null, organization_id: SCHOOL_B },
  {
    id: 'stu-t2',
    tenant_id: 't2',
    deleted_at: null,
    organization_id: SCHOOL_A,
  },
  {
    id: 'stu-del',
    tenant_id: T,
    deleted_at: new Date('2026-02-01T00:00:00Z'),
    organization_id: SCHOOL_A,
  },
];
const CLASSES = [
  { id: 'cls-a', tenant_id: T, organization_id: SCHOOL_A },
  { id: 'cls-b', tenant_id: T, organization_id: SCHOOL_B },
  { id: 'cls-none', tenant_id: T, organization_id: null },
];
const dept = (organization_id: string) => ({
  departments: { organization_id },
});
const COURSES = [
  { id: 'c1', tenant_id: T },
  { id: 'c-t2', tenant_id: 't2' },
];
const SUBJECTS = [
  { id: 'sub-a', tenant_id: T, ...dept(SCHOOL_A) },
  { id: 'sub-b', tenant_id: T, ...dept(SCHOOL_B) },
];
const ASSIGNMENTS = [
  asg('asg-a', { class_id: 'cls-a', classes: { organization_id: SCHOOL_A } }),
  asg('asg-b', { class_id: 'cls-b', classes: { organization_id: SCHOOL_B } }),
  asg('asg-subj-a', { subjects: dept(SCHOOL_A) }),
  asg('asg-subj-b', { subjects: dept(SCHOOL_B) }),
  asg('asg-orphan', {}),
  asg('asg-mixed', {
    class_id: 'cls-b',
    classes: { organization_id: SCHOOL_B },
    subjects: dept(SCHOOL_A),
  }),
];
function asg(id: string, over: Where) {
  return {
    id,
    tenant_id: T,
    class_id: null,
    classes: null,
    subjects: null,
    ...over,
  };
}

function fakePrisma(roleRows: Where[]) {
  const finder = (records: Where[]) =>
    jest.fn(({ where, take }: { where: Where; take?: number }) =>
      Promise.resolve(
        records
          .filter((r) => matches(r, where))
          .slice(0, take)
          .map((r) => ({ id: r.id })),
      ),
    );
  return {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    students: { findMany: finder(STUDENTS) },
    classes: { findMany: finder(CLASSES) },
    subjects: { findMany: finder(SUBJECTS) },
    courses: { findMany: finder(COURSES) },
    lms_assignments: { findMany: finder(ASSIGNMENTS) },
    documents: {
      findMany: jest.fn(
        ({ where, skip, take }: { where: Where; skip: number; take: number }) =>
          Promise.resolve(
            DOCS.filter((d) => matches(d, where)).slice(skip, skip + take),
          ),
      ),
      count: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(DOCS.filter((d) => matches(d, where)).length),
      ),
    },
  };
}

async function list(roleRows: Where[], query = {}) {
  const prisma = fakePrisma(roleRows);
  const module = await Test.createTestingModule({
    providers: [
      DocumentsManagerService,
      { provide: PrismaService, useValue: prisma },
      { provide: FilesStorageService, useValue: {} },
    ],
  }).compile();
  prisma.profiles.findUnique.mockResolvedValue({ tenant_id: T });
  const result = await module
    .get(DocumentsManagerService)
    .list('caller', [APP_ROLES.ADMIN], query);
  return { prisma, result, ids: result.items.map((i) => i.id) };
}

describe('listVisibleDocuments school scope (ADR-006, INV-TENANCY-002)', () => {
  const SCHOOL_A_VISIBLE = [
    'd-asg-a',
    'd-asg-subj-a',
    'd-cls-a',
    'd-course',
    'd-mine',
    'd-none',
    'd-searchable',
    'd-stu-a',
    'd-sub-a',
  ];

  it('a school-A role never lists school-B documents, and the total agrees', async () => {
    const { ids, result } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);
    expect([...ids].sort()).toEqual(SCHOOL_A_VISIBLE);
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
    'd-stu-foreign-tenant',
    'd-stu-deleted',
    'd-course-dangling',
    'd-cls-noschool',
  ])('a school-A role cannot list %s', async (id) => {
    const { ids } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);
    expect(ids).not.toContain(id);
  });

  it('resolves an assignment through its class, or through its subject department when it has no class', async () => {
    const { prisma } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);
    const { where } = prisma.lms_assignments.findMany.mock.calls[0][0];
    expect(where.tenant_id).toBe(T);
    await expect(
      prisma.lms_assignments.findMany.mock.results[0].value,
    ).resolves.toEqual([{ id: 'asg-a' }, { id: 'asg-subj-a' }]);
  });

  it('bounds every related-record lookup to the tenant (and live students)', async () => {
    const { prisma } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);
    for (const model of [
      'students',
      'classes',
      'subjects',
      'lms_assignments',
      'courses',
    ] as const) {
      expect(prisma[model].findMany.mock.calls[0][0].where.tenant_id).toBe(T);
    }
    expect(
      prisma.students.findMany.mock.calls[0][0].where.deleted_at,
    ).toBeNull();
  });

  it('a caller with roles in both schools sees both, and nothing else', async () => {
    const { ids } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
      { role: 'registrar', organization_id: SCHOOL_B },
    ]);
    expect(ids).toEqual(expect.arrayContaining(['d-stu-a', 'd-stu-b']));
    expect(ids).toEqual(expect.arrayContaining(['d-asg-mixed', 'd-asg-b']));
    expect(ids).not.toContain('d-asg-orphan');
    expect(ids).not.toContain('d-cls-noschool');
  });

  it('fails closed with a 503 when an in-scope id set exceeds the cap', async () => {
    const many = Array.from({ length: 1_001 }, (_, i) => ({
      id: `s${i}`,
      tenant_id: T,
      deleted_at: null,
      organization_id: SCHOOL_A,
    }));
    STUDENTS.push(...many);
    try {
      await expect(
        list([{ role: 'registrar', organization_id: SCHOOL_A }]),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    } finally {
      STUDENTS.splice(STUDENTS.length - many.length, many.length);
    }
  });

  it('the fake evaluator rejects an operator it does not model', () => {
    expect(() => matches({ a: 1 }, { a: { not: 2 } })).toThrow(/unsupported/);
  });

  it('paginates the scoped set: totals count only visible rows', async () => {
    const { result } = await list(
      [{ role: 'registrar', organization_id: SCHOOL_A }],
      { limit: 3, page: 1 },
    );
    expect(result.items).toHaveLength(3);
    expect(result.pageInfo).toMatchObject({
      total: SCHOOL_A_VISIBLE.length,
      hasMore: true,
    });
  });

  it('a tenant-wide caller still sees every live document in the tenant', async () => {
    const { result, prisma, ids } = await list([
      { role: 'admin', organization_id: null },
    ]);
    const outOfCollection = ['d-other-tenant', 'd-deleted', 'd-archived'];
    expect(result.pageInfo.total).toBe(DOCS.length - outOfCollection.length);
    for (const id of outOfCollection) expect(ids).not.toContain(id);
    expect(ids).toContain('d-stu-b');
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('never lists another tenant, deleted or archived documents to a school-scoped caller', async () => {
    const { ids } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);
    for (const id of ['d-other-tenant', 'd-deleted', 'd-archived']) {
      expect(ids).not.toContain(id);
    }
  });

  it('a school-B role sees school-B documents only', async () => {
    const { ids } = await list([
      { role: 'registrar', organization_id: SCHOOL_B },
    ]);
    expect(ids).toContain('d-stu-b');
    expect(ids).toContain('d-asg-subj-b');
    expect(ids).not.toContain('d-stu-a');
    expect(ids).not.toContain('d-cls-a');
    expect(ids).not.toContain('d-asg-subj-a');
  });

  it('a row that does not authorize document reads donates no school', async () => {
    const { ids } = await list([
      { role: 'student', organization_id: SCHOOL_A },
    ]);
    expect(ids).not.toContain('d-stu-a');
    expect(ids).toContain('d-none');
  });

  it('applies the scope to the by-entity filter', async () => {
    const { ids } = await list(
      [{ role: 'registrar', organization_id: SCHOOL_A }],
      { relatedEntityType: 'student', relatedEntityId: 'stu-b' },
    );
    expect(ids).toEqual(['d-mine']);
  });

  it('applies the scope to search: a school-B match is not returned, a school-A match is', async () => {
    const roles = [{ role: 'registrar', organization_id: SCHOOL_A }];
    const hit = await list(roles, { search: 'HANDBOOK' });
    expect(hit.ids).toEqual(['d-searchable']);
    const miss = await list(roles, { search: 'd-stu-b' });
    expect(miss.ids).toEqual([]);
    expect(miss.result.pageInfo.total).toBe(0);
  });
});
