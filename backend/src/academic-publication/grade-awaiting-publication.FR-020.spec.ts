/**
 * FR-020 (BP-GRADE-PUBLISH-001): a publisher reads the latest approved,
 * unpublished version of each learner for one assessment of their own school,
 * and nothing else of the history. The selection SQL runs in PostgreSQL.
 */
import { Prisma } from '@prisma/client';
import {
  ACADEMIC_PUBLICATION_LIST_A,
  academicPublicationListACapabilities,
} from '../auth/role-grants/role-grant-module-adapters';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  ASSESSMENT,
  FakeAcademicDb,
  PUBLISHER,
  SCHOOL,
  TEACHER,
  TENANT,
  actorFor,
  seedSchool,
} from './academic-publication.spec-helper';
import { readGradesAwaitingPublication } from './grade-awaiting-publication.helper';
import { selectQueueIds } from './grade-review-queue-postgres.spec-helper';

const AWAITING = OPS.GRADE_AWAITING_PUBLICATION_READ;
const OTHER_SCHOOL = '22222222-2222-4222-8222-222222222299';
const OTHER_TENANT = '11111111-1111-4111-8111-111111111199';

const learner = (n: number) =>
  `66666666-6666-4666-8666-${String(n).padStart(12, '0')}`;

function row(
  n: number,
  version: number,
  state: string,
  extra: Record<string, unknown> = {},
) {
  return {
    id: `aaaaaaaa-aaaa-4aaa-8a${String(version).padStart(2, '0')}-${String(n).padStart(12, '0')}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    assessment_id: ASSESSMENT,
    learner_id: learner(n),
    version,
    state,
    source: 'PORTAL',
    value: new Prisma.Decimal(40 + n),
    max_value: new Prisma.Decimal(100),
    base_version: null,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: 'reviewer note that the publisher does not read',
    acted_by: TEACHER,
    acted_at: new Date('2026-12-20T09:00:00Z'),
    ...extra,
  };
}

/** The seeded school, with the selection SQL executed by PostgreSQL. */
function school(rows: ReturnType<typeof row>[]) {
  const db = new FakeAcademicDb();
  seedSchool(db);
  db.tables.grade_versions = rows;
  const queryRaw = jest.fn((query: Prisma.Sql) =>
    Promise.resolve(selectQueueIds(rows, query)),
  );
  const prisma = db.asPrisma();
  Object.defineProperty(prisma, '$queryRaw', { value: queryRaw });
  return { prisma, queryRaw };
}

const read = (
  prisma: ReturnType<typeof school>['prisma'],
  query: { cursor?: string; limit?: number } = {},
) =>
  readGradesAwaitingPublication(prisma, actorFor(PUBLISHER, AWAITING), {
    assessment_id: ASSESSMENT,
    ...query,
  });

function granted(role: string) {
  const db = new FakeAcademicDb();
  db.tables.profiles = [
    {
      id: PUBLISHER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      school_id: null,
    },
  ];
  db.tables.organizations = [
    {
      id: SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  db.tables.access_grants = [
    {
      id: '88888888-8888-4888-8888-888888888881',
      tenant_id: TENANT,
      scope_kind: 'SCHOOL',
      organization_id: SCHOOL,
      principal_id: PUBLISHER,
      role,
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 86_400_000),
      effective_to: null,
    },
  ];
  return db.asPrisma();
}

const request = {
  user: { sub: PUBLISHER, tenant_id: TENANT },
  authorizedRoles: [],
  organizationScope: { tenantWide: false, organizationIds: [] },
} as never;

describe('BP-GRADE-PUBLISH-001 FR-020 awaiting-publication read: admission', () => {
  it('BP-GRADE-PUBLISH-001 FR-020 is bound to the publish duty alone and widens no other read', () => {
    expect(ACADEMIC_PUBLICATION_LIST_A[AWAITING]).toBe('BP-GRADE-PUBLISH-001');
    expect(
      academicPublicationListACapabilities(OPS.GRADE_HISTORY_READ),
    ).not.toContain('BP-GRADE-PUBLISH-001');
    expect(
      academicPublicationListACapabilities(OPS.GRADE_REVIEW_QUEUE_READ),
    ).not.toContain('BP-GRADE-PUBLISH-001');
  });

  it('BP-GRADE-PUBLISH-001 FR-020 admits a live publish grant in its school and refuses a teacher', async () => {
    await expect(
      admitAcademicOperation(
        granted('school_administrator'),
        request,
        AWAITING,
      ),
    ).resolves.toMatchObject({ organizationId: SCHOOL, actorId: PUBLISHER });
    await expect(
      admitAcademicOperation(granted('teacher'), request, AWAITING),
    ).rejects.toMatchObject({ code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' });
  });
});

describe('BP-GRADE-PUBLISH-001 FR-020 awaiting-publication read: rows', () => {
  it('BP-GRADE-PUBLISH-001 FR-020 returns only the latest approved version of this school, with no history fields', async () => {
    const { prisma } = school([
      row(1, 1, 'SUBMITTED'),
      row(1, 2, 'APPROVED'),
      row(2, 1, 'APPROVED'),
      row(2, 2, 'PUBLISHED'),
      row(3, 1, 'PUBLISHED'),
      row(3, 2, 'WITHDRAWN'),
      row(4, 1, 'APPROVED'),
      row(4, 2, 'REJECTED'),
      row(5, 1, 'APPROVED', { organization_id: OTHER_SCHOOL }),
      row(6, 1, 'APPROVED', { tenant_id: OTHER_TENANT }),
    ]);

    await expect(read(prisma)).resolves.toEqual({
      items: [
        {
          id: row(1, 2, 'APPROVED').id,
          assessment_id: ASSESSMENT,
          learner_id: learner(1),
          version: 2,
          state: 'APPROVED',
          value: '41',
          value_status: 'ENTERED',
          max_value: '100',
        },
      ],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
    });
  });

  it('BP-GRADE-PUBLISH-001 FR-020 reaches the 101st learner by the cursor and never returns more than 100', async () => {
    const rows = Array.from({ length: 101 }, (_, i) =>
      row(i + 1, 1, 'APPROVED'),
    );
    const first = await read(school(rows).prisma, { limit: 1000 });
    expect(first.items).toHaveLength(100);
    expect(first.next_cursor).toBe(learner(100));
    const second = await read(school(rows).prisma, {
      cursor: first.next_cursor!,
    });
    expect(second.items.map((item) => item.learner_id)).toEqual([learner(101)]);
    expect(second.next_cursor).toBeNull();
  });

  it('BP-GRADE-PUBLISH-001 FR-020 a cursor naming a row of another school pages like one naming no row', async () => {
    const own = [row(1, 1, 'APPROVED'), row(3, 1, 'APPROVED')];
    const foreign = row(2, 1, 'APPROVED', { organization_id: OTHER_SCHOOL });
    const cursor = foreign.learner_id;
    await expect(
      read(school([...own, foreign]).prisma, { cursor }),
    ).resolves.toEqual(await read(school(own).prisma, { cursor }));
  });

  it("BP-GRADE-PUBLISH-001 FR-020 refuses another school's assessment before reading any version", async () => {
    const { prisma, queryRaw } = school([row(1, 1, 'APPROVED')]);
    await expect(
      readGradesAwaitingPublication(
        prisma,
        { ...actorFor(PUBLISHER, AWAITING), organizationId: OTHER_SCHOOL },
        { assessment_id: ASSESSMENT },
      ),
    ).rejects.toBeInstanceOf(Error);
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
