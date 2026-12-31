/**
 * INV-AUTHZ-046 / feature 01 (BP-BLUEPRINT-0183-001, FR-009, FR-011): the two
 * administrator grade read-backs are supporting reads of the duty that
 * produces their rows. GET academic-publication/grades/published is admitted
 * by a live grant of BP-GRADE-PUBLISH-001; GET
 * academic-publication/grades/history/:learnerId by a live grant of
 * BP-GRADE-APPROVE-001, BP-GRADE-CORRECT-001 or BP-GRADE-WITHDRAW-001 — never
 * by the draft grant. A caller holding no grant reads neither, and a grant of
 * school A never reads school B's assessment. Every query keeps the explicit
 * tenant + leaf organization predicates of grade-published-read.service.ts;
 * the school is derived from the grant store, never from the request body.
 */
import { Prisma } from '@prisma/client';
import {
  ACADEMIC_PUBLICATION_OPERATIONS as OPS,
  type AcademicPublicationOperation,
} from '../common/capabilities/academic-publication.capabilities';
import {
  ACADEMIC_PUBLICATION_LIST_A,
  academicPublicationListACapabilities,
} from '../auth/role-grants/role-grant-module-adapters';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  SCHOOL,
  TENANT,
  seedSchool,
} from './academic-publication.spec-helper';
import { GradePublishedReadService } from './grade-published-read.service';

const OTHER_SCHOOL = '99999999-9999-4999-8999-999999999999';
const GRANT_ID = '88888888-8888-4888-8888-888888888881';

/** A profile in SCHOOL, an active leaf SCHOOL, and (optionally) one live grant. */
function schoolDb(role: string | null = 'school_administrator') {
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
    {
      id: OTHER_SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  db.tables.access_grants = role
    ? [
        {
          id: GRANT_ID,
          tenant_id: TENANT,
          scope_kind: 'SCHOOL',
          organization_id: SCHOOL,
          principal_id: PUBLISHER,
          role,
          status: 'ACTIVE',
          effective_from: new Date(Date.now() - 86_400_000),
          effective_to: null,
        },
      ]
    : [];
  return db;
}

const request = () =>
  ({
    user: { sub: PUBLISHER, tenant_id: TENANT },
    authorizedRoles: [],
    organizationScope: { tenantWide: false, organizationIds: [] },
  }) as never;

/** seedSchool's assessment plus one current PUBLISHED projection per learner. */
function seededReads(organizationId: string = SCHOOL) {
  const db = schoolDb();
  seedSchool(db);
  db.tables.assessments = db.tables.assessments.map((row) => ({
    ...row,
    organization_id: organizationId,
  }));
  db.tables.grade_versions = [LEARNER_A, LEARNER_B].map((learner, i) => ({
    id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i + 1).padStart(12, '0')}`,
    tenant_id: TENANT,
    organization_id: organizationId,
    assessment_id: ASSESSMENT,
    learner_id: learner,
    version: 3,
    state: 'PUBLISHED',
    source: 'MANUAL',
    value: new Prisma.Decimal('71'),
    max_value: new Prisma.Decimal('100'),
    base_version: null,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: PUBLISHER,
    acted_at: new Date('2026-11-23T10:00:00Z'),
  }));
  db.tables.grade_current_projections = [LEARNER_A, LEARNER_B].map(
    (learner, i) => ({
      tenant_id: TENANT,
      organization_id: organizationId,
      assessment_id: ASSESSMENT,
      learner_id: learner,
      current_version_id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i + 1).padStart(12, '0')}`,
      projection_version: 1,
      state: 'PUBLISHED',
    }),
  );
  return db;
}

const reads = (db: FakeAcademicDb) =>
  new GradePublishedReadService(db.asPrisma());

describe('INV-AUTHZ-046 administrator grade read-backs: binding', () => {
  it('INV-AUTHZ-046 BP-BLUEPRINT-0183-001 FR-023 the published read-back is bound to PUBLISH, CORRECT or WITHDRAW', () => {
    expect(ACADEMIC_PUBLICATION_LIST_A[OPS.GRADE_PUBLISHED_READ]).toEqual([
      'BP-GRADE-PUBLISH-001',
      'BP-GRADE-CORRECT-001',
      'BP-GRADE-WITHDRAW-001',
    ]);
  });

  it('INV-AUTHZ-046 BP-BLUEPRINT-0183-001 the history read-back is bound to APPROVE, CORRECT or WITHDRAW and never to the draft', () => {
    expect(
      academicPublicationListACapabilities(OPS.GRADE_HISTORY_READ),
    ).toEqual([
      'BP-GRADE-APPROVE-001',
      'BP-GRADE-CORRECT-001',
      'BP-GRADE-WITHDRAW-001',
    ]);
    expect(
      academicPublicationListACapabilities(OPS.GRADE_HISTORY_READ),
    ).not.toContain('BP-GRADE-DRAFT-001');
    expect(
      academicPublicationListACapabilities(OPS.GRADE_PUBLISHED_READ),
    ).not.toContain('BP-GRADE-DRAFT-001');
  });
});

const READ_BACKS: ReadonlyArray<
  readonly [label: string, operation: AcademicPublicationOperation]
> = [
  ['the published read-back', OPS.GRADE_PUBLISHED_READ],
  ['the history read-back', OPS.GRADE_HISTORY_READ],
];

describe('INV-AUTHZ-046 administrator grade read-backs: admission', () => {
  it('INV-AUTHZ-046 FR-009 a live grant of BP-GRADE-PUBLISH-001 reads the published projection back', async () => {
    const db = seededReads();
    const actor = await admitAcademicOperation(
      db.asPrisma(),
      request(),
      OPS.GRADE_PUBLISHED_READ,
    );
    expect(actor).toMatchObject({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: PUBLISHER,
      operation: OPS.GRADE_PUBLISHED_READ,
    });
    const page = await reads(db).listPublished(actor, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((row) => row.learner_id)).toEqual([
      LEARNER_A,
      LEARNER_B,
    ]);
    expect(page.items[0]).toMatchObject({ value: '71', max_value: '100' });
  });

  it('INV-AUTHZ-046 FR-011 a live grant of the reviewing duties reads one learner’s version history back', async () => {
    const db = seededReads();
    const actor = await admitAcademicOperation(
      db.asPrisma(),
      request(),
      OPS.GRADE_HISTORY_READ,
    );
    const page = await reads(db).history(actor, LEARNER_A, {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((row) => row.learner_id)).toEqual([LEARNER_A]);
    expect(page.items[0]).toMatchObject({ version: 3, state: 'PUBLISHED' });
  });

  // The closed role catalogue cannot grant approve/correct/withdraw alone: the
  // school_administrator grant carries all three, so the any-of binding is
  // pinned in the map test above and exercised by the one live grant. A teacher
  // grant holds the draft (and submit) capabilities and none of those duties.
  it.each(READ_BACKS)(
    'INV-AUTHZ-046 FR-009 a teacher grant (draft, no publish/approve/correct/withdraw) is refused %s',
    async (_label, operation) => {
      await expect(
        admitAcademicOperation(
          schoolDb('teacher').asPrisma(),
          request(),
          operation,
        ),
      ).rejects.toMatchObject({ code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' });
    },
  );

  it.each(READ_BACKS)(
    'INV-AUTHZ-046 SC-008 a caller holding no grant is refused %s',
    async (_label, operation) => {
      await expect(
        admitAcademicOperation(schoolDb(null).asPrisma(), request(), operation),
      ).rejects.toMatchObject({ code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' });
    },
  );

  it('INV-AUTHZ-046 SC-008 a grant in school A never reads school B’s published projection or history', async () => {
    const db = seededReads(OTHER_SCHOOL);
    const actor = await admitAcademicOperation(
      db.asPrisma(),
      request(),
      OPS.GRADE_PUBLISHED_READ,
    );
    expect(actor.organizationId).toBe(SCHOOL);
    // The assessment row belongs to OTHER_SCHOOL; the scoped findFirst (tenant
    // AND leaf) does not find it, so nothing of school B is read or returned.
    await expect(
      reads(db).listPublished(actor, { assessment_id: ASSESSMENT }),
    ).rejects.toMatchObject({ code: 'GRADE.ASSESSMENT.NOT_FOUND' });
    await expect(
      reads(db).history(actor, LEARNER_A, { assessment_id: ASSESSMENT }),
    ).rejects.toMatchObject({ code: 'GRADE.ASSESSMENT.NOT_FOUND' });
  });
});
