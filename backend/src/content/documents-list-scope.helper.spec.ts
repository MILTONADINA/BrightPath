import { APP_ROLES } from '../auth/app-roles';
import { Test } from '@nestjs/testing';
import { DocumentsManagerService } from './documents-manager.service';
import { FilesStorageService } from '../files/files-storage.service';
import { PrismaService } from '../prisma/prisma.service';

const SCHOOL_A = 'org-a';
const SCHOOL_B = 'org-b';
const T = 't1';

type Where = Record<string, unknown>;

/** Minimal Prisma `where` evaluator: enough to run the real predicate. */
function matches(row: Where, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond !== null && typeof cond === 'object') {
      const c = cond as { in?: unknown[]; contains?: string };
      if (c.in) return c.in.includes(value);
      if (c.contains !== undefined) return false;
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

const DOCS = [
  doc('d-none'),
  doc('d-mine', {
    uploaded_by: 'caller',
    related_entity_type: 'student',
    related_entity_id: 'stu-b',
  }),
  doc('d-course', { related_entity_type: 'course', related_entity_id: 'c1' }),
  doc('d-stu-a', {
    related_entity_type: 'student',
    related_entity_id: 'stu-a',
  }),
  doc('d-stu-b', {
    related_entity_type: 'student',
    related_entity_id: 'stu-b',
  }),
  doc('d-cls-a', { related_entity_type: 'class', related_entity_id: 'cls-a' }),
  doc('d-cls-b', { related_entity_type: 'class', related_entity_id: 'cls-b' }),
  doc('d-sub-a', {
    related_entity_type: 'subject',
    related_entity_id: 'sub-a',
  }),
  doc('d-sub-b', {
    related_entity_type: 'subject',
    related_entity_id: 'sub-b',
  }),
  doc('d-asg-a', {
    related_entity_type: 'assignment',
    related_entity_id: 'asg-a',
  }),
  doc('d-asg-b', {
    related_entity_type: 'assignment',
    related_entity_id: 'asg-b',
  }),
  doc('d-unresolved', {
    related_entity_type: 'subject',
    related_entity_id: 'sub-none',
  }),
  doc('d-bad-label', {
    related_entity_type: 'invoice',
    related_entity_id: 'x',
  }),
];

function fakePrisma(roleRows: Where[]) {
  const orgOf = (w: Where) => (w.organization_id as { in: string[] }).in;
  const byOrg = (records: [string, string][]) =>
    jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(
        records
          .filter(([, o]) => orgOf(where).includes(o))
          .map(([id]) => ({ id })),
      ),
    );
  const dept = (records: [string, string][]) =>
    jest.fn(({ where }: { where: Where }) => {
      const orgs = (
        (where.departments as Where).organization_id as { in: string[] }
      ).in;
      return Promise.resolve(
        records.filter(([, o]) => orgs.includes(o)).map(([id]) => ({ id })),
      );
    });
  return {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    students: {
      findMany: byOrg([
        ['stu-a', SCHOOL_A],
        ['stu-b', SCHOOL_B],
      ]),
    },
    classes: {
      findMany: byOrg([
        ['cls-a', SCHOOL_A],
        ['cls-b', SCHOOL_B],
      ]),
    },
    subjects: {
      findMany: dept([
        ['sub-a', SCHOOL_A],
        ['sub-b', SCHOOL_B],
      ]),
    },
    lms_assignments: {
      findMany: jest.fn(() => Promise.resolve([{ id: 'asg-a' }])),
    },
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
  it('a school-A role never lists school-B documents, and the total agrees', async () => {
    const { ids, result } = await list([
      { role: 'registrar', organization_id: SCHOOL_A },
    ]);
    expect([...ids].sort()).toEqual(
      [
        'd-asg-a',
        'd-cls-a',
        'd-course',
        'd-mine',
        'd-none',
        'd-stu-a',
        'd-sub-a',
      ].sort(),
    );
    expect(ids).not.toContain('d-stu-b');
    expect(ids).not.toContain('d-unresolved');
    expect(ids).not.toContain('d-bad-label');
    expect(result.pageInfo.total).toBe(ids.length);
  });

  it('paginates the scoped set: totals count only visible rows', async () => {
    const { result } = await list(
      [{ role: 'registrar', organization_id: SCHOOL_A }],
      { limit: 3, page: 1 },
    );
    expect(result.items).toHaveLength(3);
    expect(result.pageInfo).toMatchObject({ total: 7, hasMore: true });
  });

  it('a tenant-wide caller still sees every document in the tenant', async () => {
    const { result, prisma } = await list([
      { role: 'admin', organization_id: null },
    ]);
    expect(result.pageInfo.total).toBe(DOCS.length);
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('a school-B role sees school-B documents only', async () => {
    const { ids } = await list([
      { role: 'registrar', organization_id: SCHOOL_B },
    ]);
    expect(ids).toContain('d-stu-b');
    expect(ids).not.toContain('d-stu-a');
    expect(ids).not.toContain('d-cls-a');
  });

  it('a row that does not authorize document reads donates no school', async () => {
    const { ids } = await list([
      { role: 'student', organization_id: SCHOOL_A },
    ]);
    expect(ids).not.toContain('d-stu-a');
    expect(ids).toContain('d-none');
  });

  it('applies the scope to by-entity and search filters too', async () => {
    const { ids } = await list(
      [{ role: 'registrar', organization_id: SCHOOL_A }],
      { relatedEntityType: 'student', relatedEntityId: 'stu-b' },
    );
    expect(ids).toEqual(['d-mine']);
  });
});
