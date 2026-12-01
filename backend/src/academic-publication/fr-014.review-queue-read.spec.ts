/**
 * FR-014 / FR-007 / FR-008: the review-queue read lists only versions routed
 * to reviewers, scopes every query by tenant AND school, derives
 * `actor_is_preparer` on the server and carries no rank field.
 */
import { Prisma } from '@prisma/client';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { findForbiddenGradeKeys } from './grade-version-view.helper';
import type { AcademicActor } from './academic-publication-actor.helper';
import { selectQueueIds } from './grade-review-queue-postgres.spec-helper';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';
import { ErrorCode } from '../common/errors/error-codes';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ASSESSMENT = '33333333-3333-4333-8333-333333333333';
const LEARNER_A = '44444444-4444-4444-8444-444444444444';
const LEARNER_B = '55555555-5555-4555-8555-555555555555';
const REVIEWER = '66666666-6666-4666-8666-666666666666';

// Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root, built at run time).
const savedRoot = process.env.ENCRYPTION_KEY;
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'synthetic-cursor-key-'.padEnd(32, 'x');
  resetPurposeKeysForTest();
});
afterAll(() => {
  if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = savedRoot;
  resetPurposeKeysForTest();
});

const actor: AcademicActor = {
  actorId: REVIEWER,
  tenantId: TENANT,
  organizationId: SCHOOL,
  roles: ['principal'],
  operation: 'academic-publication.grade.review-queue.read',
};

function version(id: string, learner: string, state: string) {
  return {
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    assessment_id: ASSESSMENT,
    learner_id: learner,
    version: 2,
    state,
    source: 'PORTAL',
    value: new Prisma.Decimal('17.5'),
    max_value: new Prisma.Decimal('20'),
    base_version: 1,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: '77777777-7777-4777-8777-777777777777',
    acted_at: new Date('2026-11-01T08:00:00Z'),
  };
}

function makeDb(
  rows = [
    version('v-a', LEARNER_A, 'SUBMITTED'),
    version('v-b', LEARNER_B, 'MODERATED'),
    {
      ...version('draft-b', LEARNER_B, 'DRAFT'),
      version: 1,
      acted_by: REVIEWER,
    },
  ],
) {
  return {
    $queryRaw: jest
      .fn()
      .mockImplementation((query: Prisma.Sql) =>
        Promise.resolve(selectQueueIds(rows, query)),
      ),
    assessment_definitions: { findFirst: jest.fn().mockResolvedValue(null) },
    assessments: {
      findFirst: jest.fn().mockResolvedValue({
        id: ASSESSMENT,
        class_section_id: '88888888-8888-4888-8888-888888888888',
        subject_id: '99999999-9999-4999-8999-999999999999',
        max_marks_exact: new Prisma.Decimal('20'),
      }),
    },
    academic_publication_policies: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'p1', version: 3, moderation_required: true }),
    },
    grade_current_projections: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    grade_versions: {
      findMany: jest.fn().mockImplementation(
        (query: {
          where: {
            id?: { in: string[] };
            tenant_id?: string;
            organization_id?: string;
            assessment_id?: string;
            acted_by?: string;
            state?: { not?: string; in?: string[] };
            learner_id?: { gt?: string; in?: string[] };
          };
          take: number;
          distinct?: string[];
        }) => {
          const { where } = query;
          const filtered = rows
            .filter(
              (row) =>
                (!where.id || where.id.in.includes(row.id)) &&
                (!where.tenant_id || row.tenant_id === where.tenant_id) &&
                (!where.organization_id ||
                  row.organization_id === where.organization_id) &&
                (!where.assessment_id ||
                  row.assessment_id === where.assessment_id) &&
                (!where.acted_by || row.acted_by === where.acted_by) &&
                (!where.state?.not || row.state !== where.state.not) &&
                (!where.state?.in || where.state.in.includes(row.state)) &&
                (!where.learner_id?.gt ||
                  row.learner_id > where.learner_id.gt) &&
                (!where.learner_id?.in ||
                  where.learner_id.in.includes(row.learner_id)),
            )
            .sort(
              (a, b) =>
                a.learner_id.localeCompare(b.learner_id) ||
                b.version - a.version,
            );
          const seen = new Set<string>();
          return Promise.resolve(
            filtered
              .filter((row) => {
                if (!query.distinct?.includes('learner_id')) return true;
                if (seen.has(row.learner_id)) return false;
                seen.add(row.learner_id);
                return true;
              })
              .slice(0, query.take),
          );
        },
      ),
    },
    grade_reviews: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('FR-014 review-queue read', () => {
  it('FR-014 scopes by tenant and school, never lists drafts, and derives the preparer flag', async () => {
    const db = makeDb();
    const service = new GradeReviewQueueService(db as never);
    const page = await service.list(actor, { assessment_id: ASSESSMENT });

    const versionQuery = db.grade_versions.findMany.mock.calls[0][0];
    expect(versionQuery.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      assessment_id: ASSESSMENT,
    });
    const selection = db.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(selection.text).toContain("state <> 'DRAFT'");
    expect(versionQuery).toMatchObject({
      where: { id: { in: ['v-a', 'v-b'] } },
      orderBy: { learner_id: 'asc' },
      take: 26,
    });
    expect(db.grade_current_projections.findMany).not.toHaveBeenCalled();
    for (const call of db.grade_versions.findMany.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(page.policy).toEqual({
      id: 'p1',
      version: 3,
      moderation_required: true,
    });
    expect(page.items.map((i) => i.actor_is_preparer)).toEqual([false, true]);
    expect(page.items.map((i) => i.reviews)).toEqual([[], []]);
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(db.grade_reviews.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grade_versions: {
        is: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          assessment_id: ASSESSMENT,
          learner_id: { in: [LEARNER_A, LEARNER_B] },
        },
      },
    });
    expect(findForbiddenGradeKeys(page)).toEqual([]);
  });

  it('FR-014 returns a null policy instead of a stage when none is signed', async () => {
    const db = makeDb();
    db.academic_publication_policies.findFirst.mockResolvedValue(null);
    const service = new GradeReviewQueueService(db as never);
    const page = await service.list(actor, { assessment_id: ASSESSMENT });
    expect(page.policy).toBeNull();
  });

  it('FR-014 bounds the page at the requested limit and returns a keyset cursor', async () => {
    const db = makeDb();
    const service = new GradeReviewQueueService(db as never);
    const page = await service.list(actor, {
      assessment_id: ASSESSMENT,
      limit: 1,
    });
    expect(db.grade_versions.findMany.mock.calls[0][0].take).toBe(2);
    expect(page.items.map((item) => item.version.id)).toEqual(['v-a']);
    expect(page.next_cursor).toMatch(LIST_CURSOR_PATTERN);
    const next = await service.list(actor, {
      assessment_id: ASSESSMENT,
      limit: 1,
      cursor: page.next_cursor ?? undefined,
    });
    const selection = db.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(selection.text).toMatch(/AND learner_id > \$4::uuid/);
    expect(selection.values[3]).toBe(LEARNER_A);
    expect(next.items.map((item) => item.version.id)).toEqual(['v-b']);
    expect(next.next_cursor).toBeNull();
  });

  it('FR-014 SUBMITTED version appears without a published projection', async () => {
    const db = makeDb([version('submitted', LEARNER_A, 'SUBMITTED')]);
    const page = await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((item) => item.version.id)).toEqual(['submitted']);
  });

  it('FR-014 DRAFT never appears, including a newer draft over a submission', async () => {
    const db = makeDb([
      version('draft-only', LEARNER_A, 'DRAFT'),
      version('submitted', LEARNER_B, 'SUBMITTED'),
      { ...version('new-draft', LEARNER_B, 'DRAFT'), version: 3 },
    ]);
    const page = await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((item) => item.version.id)).toEqual(['submitted']);
  });

  it('FR-014 published learner with a newer SUBMITTED correction appears with the correction', async () => {
    const db = makeDb([
      version('published', LEARNER_A, 'PUBLISHED'),
      {
        ...version('correction', LEARNER_A, 'SUBMITTED'),
        version: 3,
        correction_of_version_id: 'published',
      },
    ]);
    const page = await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((item) => item.version.id)).toEqual(['correction']);
    expect(page.items[0].version.correction_of_version_id).toBe('published');
  });

  it('FR-014 excludes another school, tenant and assessment even with newer versions', async () => {
    const db = makeDb([
      version('scoped', LEARNER_A, 'SUBMITTED'),
      {
        ...version('other-school', LEARNER_A, 'SUBMITTED'),
        organization_id: REVIEWER,
        version: 9,
      },
      {
        ...version('other-tenant', LEARNER_B, 'SUBMITTED'),
        tenant_id: REVIEWER,
      },
      {
        ...version('other-assessment', LEARNER_B, 'SUBMITTED'),
        assessment_id: REVIEWER,
      },
    ]);
    const page = await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((item) => item.version.id)).toEqual(['scoped']);
    for (const [query] of db.grade_versions.findMany.mock.calls) {
      expect(query.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        assessment_id: ASSESSMENT,
      });
    }
  });

  it('FR-014 does not resurrect an old submission after publication or withdrawal', async () => {
    const db = makeDb([
      version('old-a', LEARNER_A, 'SUBMITTED'),
      { ...version('published', LEARNER_A, 'PUBLISHED'), version: 3 },
      version('old-b', LEARNER_B, 'APPROVED'),
      { ...version('withdrawn', LEARNER_B, 'WITHDRAWN'), version: 3 },
    ]);
    const page = await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items).toEqual([]);
    expect(page.next_cursor).toBeNull();
  });

  it('FR-014 scans past non-queue learners to fill a sparse page', async () => {
    const db = makeDb([
      version('published-a', LEARNER_A, 'PUBLISHED'),
      version('published-b', LEARNER_B, 'PUBLISHED'),
      version('submitted', REVIEWER, 'RETURNED'),
    ]);
    const page = await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
      limit: 1,
    });
    expect(page.items.map((item) => item.version.id)).toEqual(['submitted']);
    expect(page.next_cursor).toBeNull();
    expect(db.grade_versions.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      assessment_id: ASSESSMENT,
      id: { in: ['submitted'] },
    });
  });

  it('FR-014 refuses a pre-G4.2 bare learner id as a cursor', async () => {
    const db = makeDb();
    await expect(
      new GradeReviewQueueService(db as never).list(actor, {
        assessment_id: ASSESSMENT,
        cursor: LEARNER_A,
        limit: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PAGE_CURSOR_INVALID });
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('FR-014 caps pages at 100 learners', async () => {
    const db = makeDb();
    await new GradeReviewQueueService(db as never).list(actor, {
      assessment_id: ASSESSMENT,
      limit: 101,
    });
    expect(db.grade_versions.findMany.mock.calls[0][0].take).toBe(101);
  });

  it('FR-014 bounds a parameterised, tenant/school/assessment-scoped SQL selection after latest-version filtering', async () => {
    const db = makeDb();
    const service = new GradeReviewQueueService(db as never);
    const first = await service.list(actor, {
      assessment_id: ASSESSMENT,
      limit: 1,
    });
    db.$queryRaw.mockClear();
    db.grade_versions.findMany.mockClear();
    await service.list(actor, {
      assessment_id: ASSESSMENT,
      cursor: first.next_cursor ?? undefined,
      limit: 1,
    });
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    const query = db.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    const sql = query.text.replace(/\s+/g, ' ').trim();
    expect(sql).toContain('SELECT DISTINCT ON (learner_id)');
    expect(sql).toContain('FROM public.grade_versions');
    expect(sql).toContain('WHERE tenant_id = $1::uuid');
    expect(sql).toContain('AND organization_id = $2::uuid');
    expect(sql).toContain('AND assessment_id = $3::uuid');
    expect(sql).toContain('AND learner_id > $4::uuid');
    expect(sql).toContain("AND state <> 'DRAFT'");
    expect(sql).toContain(
      'ORDER BY learner_id, version DESC ) AS latest WHERE state IN',
    );
    expect(sql).toMatch(/ORDER BY learner_id LIMIT \$10$/);
    expect(query.values).toEqual([
      TENANT,
      SCHOOL,
      ASSESSMENT,
      LEARNER_A,
      'SUBMITTED',
      'RETURNED',
      'MODERATED',
      'APPROVED',
      'REJECTED',
      2,
    ]);
    expect(db.grade_versions.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        assessment_id: ASSESSMENT,
        id: { in: ['v-b'] },
      },
      take: 2,
    });
  });
});
