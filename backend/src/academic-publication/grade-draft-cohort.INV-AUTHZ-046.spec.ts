/**
 * INV-AUTHZ-046: the BP-GRADE-DRAFT-001 supporting read (GET
 * academic-publication/grades/drafts/:assessmentId/cohort) is an additive
 * admission bound to that one operation and its granted school. It returns the
 * roster the draft write accepts and the newest version per listed learner,
 * applies the write's own assessment-scope and live-assignment checks first,
 * bounds the list at 100 and reports truncation, and is refused to an
 * impersonated request.
 */
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ACADEMIC_PUBLICATION_LIST_A,
  academicPublicationListACapabilities,
} from '../auth/role-grants/role-grant-module-adapters';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { DomainException } from '../common/errors';
import { ErrorCode } from '../common/errors/error-codes';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  ASSESSMENT,
  CLASS,
  FakeAcademicDb,
  SCHOOL,
  SUBJECT,
  TEACHER,
  TENANT,
  actorFor,
} from './academic-publication.spec-helper';
import {
  GRADE_DRAFT_COHORT_MAX,
  readGradeDraftCohort,
} from './grade-draft-cohort.helper';
import * as target from './grade-target.helper';

const COHORT = OPS.GRADE_DRAFT_COHORT_READ;

function grantedDb(role: string) {
  const db = new FakeAcademicDb();
  db.tables.profiles = [
    {
      id: TEACHER,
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
      principal_id: TEACHER,
      role,
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 86_400_000),
      effective_to: null,
    },
  ];
  return db;
}

const request = (user: Record<string, unknown> = {}) =>
  ({
    user: { sub: TEACHER, tenant_id: TENANT, ...user },
    authorizedRoles: [],
    organizationScope: { tenantWide: false, organizationIds: [] },
  }) as never;

describe('INV-AUTHZ-046 grade draft cohort read: admission', () => {
  it('INV-AUTHZ-046 the cohort read is bound to BP-GRADE-DRAFT-001 and nothing else', () => {
    expect(ACADEMIC_PUBLICATION_LIST_A[COHORT]).toBe('BP-GRADE-DRAFT-001');
    // The draft grant admits no other duty's read: the history and published
    // read-backs are bound to the duties that produce their rows, never to the draft.
    expect(
      academicPublicationListACapabilities(OPS.GRADE_HISTORY_READ),
    ).not.toContain('BP-GRADE-DRAFT-001');
    expect(
      academicPublicationListACapabilities(OPS.GRADE_PUBLISHED_READ),
    ).not.toContain('BP-GRADE-DRAFT-001');
  });

  it('INV-AUTHZ-046 a live teacher grant (holds BP-GRADE-DRAFT-001) is admitted in its school only', async () => {
    const actor = await admitAcademicOperation(
      grantedDb('teacher').asPrisma(),
      request(),
      COHORT,
    );
    expect(actor).toMatchObject({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: TEACHER,
      operation: COHORT,
    });
  });

  it('INV-AUTHZ-046 a grant without BP-GRADE-DRAFT-001 is refused', async () => {
    await expect(
      admitAcademicOperation(
        grantedDb('finance_preparer').asPrisma(),
        request(),
        COHORT,
      ),
    ).rejects.toMatchObject({ code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' });
  });

  it('INV-AUTHZ-046 impersonated grant use is refused even with a live teacher grant', async () => {
    const attempt = admitAcademicOperation(
      grantedDb('teacher').asPrisma(),
      request({ actorSub: '99999999-9999-4999-8999-999999999999' }),
      COHORT,
    );
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(attempt).rejects.toThrow('not available while impersonating');
  });
});

interface RosterArgs {
  where: Record<string, unknown>;
  take: number;
}
interface VersionArgs {
  where: { learner_id: { in: string[] } } & Record<string, unknown>;
}

function enrolment(i: number) {
  return {
    student_id: `66666666-6666-4666-8666-${String(i).padStart(12, '0')}`,
    students: {
      admission_number: `ADM-${i}`,
      profiles: { full_name: ` Learner ${i} ` },
    },
  };
}

function versionRow(learnerId: string, version: number) {
  return {
    id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(version).padStart(12, '0')}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    assessment_id: ASSESSMENT,
    learner_id: learnerId,
    version,
    state: 'DRAFT',
    source: 'MANUAL',
    value: new Prisma.Decimal('7'),
    max_value: new Prisma.Decimal('30'),
    base_version: null,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: TEACHER,
    acted_at: new Date('2026-11-23T10:00:00Z'),
  };
}

/** A prisma double: a legacy assessment of CLASS in SCHOOL, a roster, and versions. */
function cohortPrisma(options: {
  assessmentOrg?: string;
  roster?: ReturnType<typeof enrolment>[];
  versions?: ReturnType<typeof versionRow>[];
}) {
  const assessmentOrg = options.assessmentOrg ?? SCHOOL;
  return {
    assessment_definitions: { findFirst: jest.fn().mockResolvedValue(null) },
    assessments: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.id === ASSESSMENT &&
          where.tenant_id === TENANT &&
          where.organization_id === assessmentOrg
            ? {
                id: ASSESSMENT,
                class_section_id: CLASS,
                subject_id: SUBJECT,
                max_marks_exact: new Prisma.Decimal('30'),
              }
            : null,
      ),
    },
    student_enrollments: {
      findMany: jest.fn(async (args: RosterArgs) =>
        (options.roster ?? []).slice(0, args.take),
      ),
    },
    grade_versions: {
      findMany: jest.fn(async () => options.versions ?? []),
    },
  };
}

describe("INV-AUTHZ-046 grade draft cohort read: the draft write's own checks and bounds", () => {
  const actor = actorFor(TEACHER, COHORT);
  let assignment: jest.SpyInstance;

  beforeEach(() => {
    assignment = jest
      .spyOn(target, 'assertLiveAssignment')
      .mockResolvedValue(undefined);
  });
  afterEach(() => assignment.mockRestore());

  it('INV-AUTHZ-046 an assessment outside the actor tenant and school is 404 before any roster read', async () => {
    const prisma = cohortPrisma({
      assessmentOrg: '22222222-2222-4222-8222-999999999999',
    });
    await expect(
      readGradeDraftCohort(prisma as never, actor, ASSESSMENT),
    ).rejects.toMatchObject({
      code: ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
    });
    expect(prisma.assessments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      }),
    );
    expect(assignment).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 a teacher with no live assignment for the class and subject reads nothing', async () => {
    assignment.mockRejectedValue(
      new DomainException(ErrorCode.GRADE_ASSIGNMENT_REQUIRED, 'no assignment'),
    );
    const prisma = cohortPrisma({ roster: [enrolment(1)] });
    await expect(
      readGradeDraftCohort(prisma as never, actor, ASSESSMENT),
    ).rejects.toMatchObject({
      code: ErrorCode.GRADE_ASSIGNMENT_REQUIRED,
    });
    expect(assignment).toHaveBeenCalledWith(
      prisma,
      actor,
      expect.objectContaining({
        id: ASSESSMENT,
        classReferenceId: CLASS,
        subjectId: SUBJECT,
      }),
    );
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(prisma.grade_versions.findMany).not.toHaveBeenCalled();
  });

  it("INV-AUTHZ-046 the roster is exactly the draft write's roster predicate, tenant and school bound", async () => {
    const prisma = cohortPrisma({
      roster: [enrolment(1), enrolment(2)],
      versions: [versionRow(enrolment(2).student_id, 3)],
    });
    const view = await readGradeDraftCohort(prisma as never, actor, ASSESSMENT);
    const [rosterCall] = prisma.student_enrollments.findMany.mock.calls[0] as [
      RosterArgs,
    ];
    const assessment = await target.loadScopedAssessment(
      prisma as never,
      actor,
      ASSESSMENT,
    );
    expect(rosterCall.where).toEqual(target.rosterWhere(actor, assessment));
    expect(rosterCall.where).toMatchObject({
      tenant_id: TENANT,
      status: 'enrolled',
      deleted_at: null,
      students: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    });
    expect(view).toMatchObject({
      assessment_id: ASSESSMENT,
      max_value: '30',
      truncated: false,
      learners: [
        { learner_id: enrolment(1).student_id, label: 'Learner 1' },
        { learner_id: enrolment(2).student_id, label: 'Learner 2' },
      ],
    });
    expect(view.latest_versions).toHaveLength(1);
    expect(view.latest_versions[0]).toMatchObject({
      learner_id: enrolment(2).student_id,
      version: 3,
      value: '7',
      max_value: '30',
    });
  });

  it('INV-AUTHZ-046 versions are read only for this assessment, this school and the listed learners', async () => {
    const prisma = cohortPrisma({ roster: [enrolment(1), enrolment(2)] });
    await readGradeDraftCohort(prisma as never, actor, ASSESSMENT);
    const [versionCall] = prisma.grade_versions.findMany.mock
      .calls[0] as unknown as [VersionArgs];
    expect(versionCall.where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      assessment_id: ASSESSMENT,
      learner_id: { in: [enrolment(1).student_id, enrolment(2).student_id] },
    });
  });

  it('INV-AUTHZ-046 a roster over 100 lists 100, reports truncation and reads no version beyond them', async () => {
    const roster = Array.from({ length: GRADE_DRAFT_COHORT_MAX + 5 }, (_, i) =>
      enrolment(i + 1),
    );
    const prisma = cohortPrisma({ roster });
    const view = await readGradeDraftCohort(prisma as never, actor, ASSESSMENT);
    expect(GRADE_DRAFT_COHORT_MAX).toBe(100);
    expect(
      (prisma.student_enrollments.findMany.mock.calls[0] as [RosterArgs])[0]
        .take,
    ).toBe(101);
    expect(view.learners).toHaveLength(100);
    expect(view.truncated).toBe(true);
    const [versionCall] = prisma.grade_versions.findMany.mock
      .calls[0] as unknown as [VersionArgs];
    expect(versionCall.where.learner_id.in).toHaveLength(100);
    expect(versionCall.where.learner_id.in).not.toContain(
      roster[100].student_id,
    );
  });

  it('INV-AUTHZ-046 an empty roster reads no versions', async () => {
    const prisma = cohortPrisma({ roster: [] });
    const view = await readGradeDraftCohort(prisma as never, actor, ASSESSMENT);
    expect(view).toMatchObject({
      learners: [],
      latest_versions: [],
      truncated: false,
    });
    expect(prisma.grade_versions.findMany).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 a learner with no name is labelled by admission number', async () => {
    const nameless = {
      ...enrolment(9),
      students: { admission_number: 'ADM-9', profiles: { full_name: '  ' } },
    };
    const prisma = cohortPrisma({ roster: [nameless] });
    const view = await readGradeDraftCohort(prisma as never, actor, ASSESSMENT);
    expect(view.learners[0].label).toBe('ADM-9');
  });
});
