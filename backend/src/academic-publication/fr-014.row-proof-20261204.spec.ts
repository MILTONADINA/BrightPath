import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ROLES_KEY } from '../auth/roles.decorator';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { assertReportCardStudentAccess } from '../academic/report-cards/report-card-class-authz.helper';
import { GradesAcademicReportsController } from '../grades/grades-academic-reports.controller';
import { GradesAcademicStandingController } from '../grades/grades-academic-standing.controller';
import { GradesAssessmentReadsController } from '../grades/grades-assessment-reads.controller';
import { GradesReadController } from '../grades/grades-read.controller';
import { decideGradeRevision } from '../grades/grades-revision-decision.helper';
import { GradesStatsController } from '../grades/grades-stats.controller';
import { GradesStudentReportController } from '../grades/grades-student-report.controller';
import { GradesController } from '../grades/grades.controller';
import { learnerGradeVisibilityWhere } from '../grades/grades-learner-visibility.helper';
import { LearnerGradeChannelClosedGuard } from '../grades/learner-grade-channel.guard';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  REVIEWER,
  SCHOOL,
  TEACHER,
  TENANT,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { AcademicPublicationPublishGradeDto } from './dto/academic-publication-grade-publication.dto';
import { GradeCorrectionService } from './grade-correction.service';
import { GradeDraftService } from './grade-draft.service';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewService } from './grade-review.service';
import { GRADE_PUBLICATION_AUDIENCES } from './grade-version-states';
import {
  LEARNER_GRADE_AUDIENCES,
  assertLearnerGradesPublished,
} from './learner-grade-publication.helper';

/**
 * features/feature-01-academic-publication.md FR-014 (LB-07-ACADEMIC), clause
 * by clause, through the real grade lifecycle services on the in-memory
 * academic database (only Prisma is doubled):
 *   - BP-GRADE-APPROVE-001: the submitter cannot approve their own grade;
 *   - BP-GRADE-PUBLISH-001: publication is one explicit act, admitted only to
 *     staff holding a current BP-GRADE-PUBLISH-001 grant, to AUTHORIZED_STAFF
 *     only; no learner or guardian sees a grade through BrightPath;
 *   - BP-GRADE-CORRECT-001 / BP-GRADE-WITHDRAW-001: a published grade is
 *     corrected or withdrawn only by appending a reasoned version;
 *   - BP-GRADE-DRAFT-001: drafts stay invisible and nothing is invented.
 */

const DAY = 86_400_000;

function decideDto(reason = 'checked') {
  return {
    intent_id: uuid(),
    decision: 'APPROVE' as const,
    reason,
    conflict_declared: false,
  };
}

function staffRequest(sub: string): AuthenticatedRequest {
  return { user: { sub, tenant_id: TENANT } };
}

/** One current role grant of `role` at the seeded school. */
function seedGrant(db: FakeAcademicDb, principal: string, role: string) {
  db.tables.profiles = [
    {
      id: principal,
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
      id: uuid(),
      tenant_id: TENANT,
      scope_kind: 'SCHOOL',
      organization_id: SCHOOL,
      principal_id: principal,
      role,
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - DAY),
      effective_to: null,
    },
  ];
}

function guardContext(roles: string[]) {
  return new ExecutionContextHost([{ authorizedRoles: roles }]);
}

describe('feature 01 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title) row proof (2026-12-04)', () => {
  let db: FakeAcademicDb;
  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-GRADE-APPROVE-001 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title): a submitter cannot approve their own grade', async () => {
    const review = new GradeReviewService(db.asPrisma());
    const submitted = await driveLifecycle(db, 'SUBMITTED');
    const versionsBefore = db.rows('grade_versions').length;

    // TEACHER drafted and submitted learner A's grade: refused, nothing written.
    await expect(
      review.decide(
        actorFor(TEACHER, OPS.GRADE_DECIDE),
        submitted[LEARNER_A],
        decideDto(),
      ),
    ).rejects.toMatchObject({ code: 'GRADE.APPROVAL.SELF_FORBIDDEN' });
    expect(db.rows('grade_reviews')).toHaveLength(0);
    expect(db.rows('grade_versions')).toHaveLength(versionsBefore);

    // A different reviewer's approval of the same version is admitted.
    const approved = await review.decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      submitted[LEARNER_A],
      decideDto(),
    );
    expect(approved.state).toBe('APPROVED');
    expect(db.rows('grade_reviews')).toEqual([
      expect.objectContaining({ reviewer_id: REVIEWER, outcome: 'APPROVE' }),
    ]);
  });

  it('BP-GRADE-PUBLISH-001 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title): publication is an explicit per-grade act by staff holding BP-GRADE-PUBLISH-001, to AUTHORIZED_STAFF only', async () => {
    // Admission: a teacher grant (draft/submit only) is refused the publish
    // operation; a school_administrator grant (holds BP-GRADE-PUBLISH-001) is
    // admitted at its school.
    seedGrant(db, TEACHER, 'teacher');
    await expect(
      admitAcademicOperation(
        db.asPrisma(),
        staffRequest(TEACHER),
        OPS.GRADE_PUBLISH,
      ),
    ).rejects.toMatchObject({ code: 'ACADEMIC.CAPABILITY.NOT_GRANTED' });
    const staff = new FakeAcademicDb();
    seedGrant(staff, PUBLISHER, 'school_administrator');
    await expect(
      admitAcademicOperation(
        staff.asPrisma(),
        staffRequest(PUBLISHER),
        OPS.GRADE_PUBLISH,
      ),
    ).resolves.toMatchObject({
      actorId: PUBLISHER,
      organizationId: SCHOOL,
      roles: ['school_administrator'],
    });

    // The only audience is AUTHORIZED_STAFF; a learner/guardian audience is
    // refused by the DTO before the service.
    expect(GRADE_PUBLICATION_AUDIENCES).toEqual(['AUTHORIZED_STAFF']);
    const learnerAudience = await validate(
      plainToInstance(AcademicPublicationPublishGradeDto, {
        intent_id: uuid(),
        audience: 'LEARNERS_AND_GUARDIANS',
      }),
    );
    expect(learnerAudience.map((e) => e.property)).toEqual(['audience']);

    // Nothing is published implicitly: approval alone creates no publication,
    // and a version not yet approved cannot be published.
    const publication = new GradePublicationService(db.asPrisma());
    const submitted = await driveLifecycle(db, 'SUBMITTED');
    await expect(
      publication.publish(
        actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
        submitted[LEARNER_A],
        { intent_id: uuid(), audience: 'AUTHORIZED_STAFF' },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.PUBLICATION.NOT_APPROVED' });
    const approved = await new GradeReviewService(db.asPrisma()).decide(
      actorFor(REVIEWER, OPS.GRADE_DECIDE),
      submitted[LEARNER_A],
      decideDto(),
    );
    expect(db.rows('grade_publications')).toHaveLength(0);

    // One explicit act publishes exactly that learner's grade, to staff.
    await publication.publish(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISH),
      approved.id,
      { intent_id: uuid(), audience: 'AUTHORIZED_STAFF' },
    );
    expect(db.rows('grade_publications')).toEqual([
      expect.objectContaining({
        learner_id: LEARNER_A,
        audience: 'AUTHORIZED_STAFF',
        published_by: PUBLISHER,
      }),
    ]);
  });

  it('BP-GRADE-PUBLISH-001 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title): no learner or guardian sees a grade through BrightPath in the first profile', async () => {
    const guard = new LearnerGradeChannelClosedGuard();
    for (const roles of [['student'], ['parent'], ['student', 'parent']]) {
      expect(() => guard.canActivate(guardContext(roles))).toThrow(
        expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
      );
    }
    expect(guard.canActivate(guardContext(['teacher']))).toBe(true);
    expect(guard.canActivate(guardContext(['parent', 'teacher']))).toBe(true);

    // Every legacy grade read that admits STUDENT or PARENT lists the closed
    // channel guard FIRST (before ParentChildGuard, so it is no oracle).
    const controllers = [
      GradesReadController,
      GradesStudentReportController,
      GradesAcademicReportsController,
      GradesAcademicStandingController,
      GradesController,
      GradesAssessmentReadsController,
      GradesStatsController,
    ];
    const learnerRoutes: string[] = [];
    for (const controller of controllers) {
      const proto: object = controller.prototype;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler: unknown = Reflect.get(proto, name);
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const roles: unknown = Reflect.getMetadata(ROLES_KEY, handler);
        const admitsLearner =
          Array.isArray(roles) &&
          roles.some((r) => r === 'student' || r === 'parent');
        if (!admitsLearner) continue;
        learnerRoutes.push(`${controller.name}.${name}`);
        const guards: unknown = Reflect.getMetadata(GUARDS_METADATA, handler);
        expect([
          `${controller.name}.${name}`,
          Array.isArray(guards) ? guards[0] : undefined,
        ]).toEqual([
          `${controller.name}.${name}`,
          LearnerGradeChannelClosedGuard,
        ]);
      }
    }
    expect(learnerRoutes.length).toBeGreaterThanOrEqual(8);

    // The legacy report card refuses a learner-only session before any read.
    await expect(
      assertReportCardStudentAccess(
        await prismaStub({}),
        TENANT,
        LEARNER_A,
        uuid(),
        LEARNER_A,
        ['student'],
      ),
    ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });

    // A service reached another way answers no legacy grade to a learner, and
    // no academic-publication audience reaches a learner or guardian, so a
    // learner grade notification is refused before reading anything.
    expect(learnerGradeVisibilityWhere(true)).toMatchObject({ id: { in: [] } });
    expect(LEARNER_GRADE_AUDIENCES).toEqual([]);
    const loadCovered = jest.fn();
    await driveLifecycle(db, 'PUBLISHED');
    await expect(
      assertLearnerGradesPublished(db.asPrisma(), TENANT, loadCovered),
    ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
    expect(loadCovered).not.toHaveBeenCalled();
  });

  it('BP-GRADE-CORRECT-001 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title): a published grade is corrected only by appending a reasoned linked version', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const corrections = new GradeCorrectionService(db.asPrisma());
    const correct = (versionId: string, reason: string) =>
      corrections.correct(actorFor(TEACHER, OPS.GRADE_CORRECT), versionId, {
        intent_id: uuid(),
        value: '45',
        reason,
      });
    const published = db
      .rows('grade_versions')
      .find((r) => r.id === ids[LEARNER_A]);
    const snapshot = { ...published };
    const versionsBefore = db.rows('grade_versions').length;

    // No reason, no correction.
    await expect(correct(ids[LEARNER_A], '   ')).rejects.toMatchObject({
      code: 'VALIDATION.FIELD_REQUIRED',
    });
    expect(db.rows('grade_versions')).toHaveLength(versionsBefore);

    // A version that is not the published grade cannot be "corrected".
    const fresh = new FakeAcademicDb();
    seedSchool(fresh);
    const approved = await driveLifecycle(fresh, 'APPROVED');
    await expect(
      new GradeCorrectionService(fresh.asPrisma()).correct(
        actorFor(TEACHER, OPS.GRADE_CORRECT),
        approved[LEARNER_A],
        { intent_id: uuid(), value: '45', reason: 'marking error' },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });

    // The correction appends one SUBMITTED version linked to the published
    // one, with its reason; the published row is untouched and the staff
    // published read still shows the published value until re-approval.
    const correction = await correct(ids[LEARNER_A], 'marking error');
    expect(correction).toMatchObject({
      state: 'SUBMITTED',
      source: 'CORRECTION',
      correction_of_version_id: ids[LEARNER_A],
      reason: 'marking error',
    });
    expect(db.rows('grade_versions')).toHaveLength(versionsBefore + 1);
    expect(
      db.rows('grade_versions').find((r) => r.id === ids[LEARNER_A]),
    ).toEqual(snapshot);
    const page = await new GradePublishedReadService(
      db.asPrisma(),
    ).listPublished(actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ), {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.find((i) => i.learner_id === LEARNER_A)).toMatchObject({
      grade_version_id: ids[LEARNER_A],
      value: '40',
    });
  });

  it('BP-GRADE-WITHDRAW-001 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title): a published grade is withdrawn only by appending a reasoned version that keeps its history', async () => {
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const publication = new GradePublicationService(db.asPrisma());
    const withdraw = (versionId: string, reason: string) =>
      publication.withdraw(actorFor(PUBLISHER, OPS.GRADE_WITHDRAW), versionId, {
        intent_id: uuid(),
        reason,
        notice: 'Grade withdrawn pending re-sit',
      });
    const versionsBefore = db.rows('grade_versions').length;
    const published = {
      ...db.rows('grade_versions').find((r) => r.id === ids[LEARNER_B]),
    };

    await expect(withdraw(ids[LEARNER_B], '  ')).rejects.toMatchObject({
      code: 'VALIDATION.FIELD_REQUIRED',
    });
    expect(db.rows('grade_versions')).toHaveLength(versionsBefore);
    expect(
      db.rows('grade_publications').every((p) => p.withdrawn_at == null),
    ).toBe(true);

    const withdrawn = await withdraw(ids[LEARNER_B], 'invalid paper');
    expect(withdrawn).toMatchObject({
      state: 'WITHDRAWN',
      reason: 'invalid paper',
    });
    expect(db.rows('grade_versions')).toHaveLength(versionsBefore + 1);
    expect(
      db.rows('grade_versions').find((r) => r.id === ids[LEARNER_B]),
    ).toEqual(published);
    expect(
      db.rows('grade_publications').find((p) => p.learner_id === LEARNER_B),
    ).toMatchObject({
      withdrawn_by: PUBLISHER,
      withdrawn_reason: 'invalid paper',
    });
    const page = await new GradePublishedReadService(
      db.asPrisma(),
    ).listPublished(actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ), {
      assessment_id: ASSESSMENT,
    });
    expect(page.items.map((i) => i.learner_id)).toEqual([LEARNER_A]);
  });

  it('BP-GRADE-DRAFT-001 FR-014 NOT_PROVEN (the legacy revision approval still updates or soft-deletes the grades row in place instead of appending a reasoned version; see the sibling it.each title): drafts stay invisible and no scale, rounding or default score is invented', async () => {
    const drafts = await driveLifecycle(db, 'DRAFT');
    const read = new GradePublishedReadService(db.asPrisma());
    const published = () =>
      read.listPublished(actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ), {
        assessment_id: ASSESSMENT,
      });
    expect((await published()).items).toEqual([]);
    expect(db.rows('grade_publications')).toEqual([]);
    expect(db.rows('grade_current_projections')).toEqual([]);
    // A draft is not eligible for any approval decision.
    await expect(
      new GradeReviewService(db.asPrisma()).decide(
        actorFor(REVIEWER, OPS.GRADE_DECIDE),
        drafts[LEARNER_A],
        decideDto(),
      ),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.INVALID_TRANSITION' });
    // A learner-only read of legacy grade rows matches no row at all.
    expect(learnerGradeVisibilityWhere(true)).toEqual({
      assessments: { deleted_at: null },
      id: { in: [] },
    });

    // Nothing invented: the server maximum is bound, a changed scale
    // conflicts instead of rounding, a blank is NOT_ENTERED and never zero.
    const fresh = new FakeAcademicDb();
    seedSchool(fresh);
    const service = new GradeDraftService(fresh.asPrisma());
    const save = (value: string | null, drafted_max_value: string) =>
      service.saveDraft(
        actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE),
        ASSESSMENT,
        LEARNER_A,
        { intent_id: uuid(), base_version: null, value, drafted_max_value },
      );
    await expect(save('40', '50')).rejects.toMatchObject({
      code: 'GRADE.SCALE.CHANGED',
    });
    const blank = await save(null, '100');
    expect([blank.value, blank.value_status, blank.max_value]).toEqual([
      null,
      'NOT_ENTERED',
      '100',
    ]);
  });

  it.each(['CORRECT', 'WITHDRAW'] as const)(
    'BP-GRADE-CORRECT-001 BP-GRADE-WITHDRAW-001 FR-014 NOT_PROVEN (legacy revision approval updates the verified grades row in place or soft-deletes it instead of appending a reasoned version): %s retains the prior_* snapshot only',
    async (action) => {
      const grade = {
        id: uuid(),
        assessment_id: ASSESSMENT,
        marks_obtained: 70,
        max_marks: 100,
        letter_grade: 'B',
        remarks: 'original remark',
        verified_at: new Date('2026-10-01T10:00:00Z'),
        deleted_at: null,
        entered_by: TEACHER,
        class_sections: {
          classes: { organization_id: SCHOOL },
          programs: null,
        },
      };
      const prior = {
        prior_marks_obtained: grade.marks_obtained,
        prior_max_marks: grade.max_marks,
        prior_letter_grade: grade.letter_grade,
        prior_remarks: grade.remarks,
      };
      const revision = {
        id: uuid(),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grade_id: grade.id,
        action,
        status: 'PENDING',
        requested_by: TEACHER,
        reason: 'transcription error',
        ...prior,
        new_marks_obtained: action === 'CORRECT' ? 80 : null,
        new_max_marks: action === 'CORRECT' ? 100 : null,
        new_letter_grade: action === 'CORRECT' ? 'A' : null,
        new_remarks: action === 'CORRECT' ? 'corrected remark' : null,
      };
      const updateGrade = jest.fn().mockResolvedValue({ count: 1 });
      const updateRevision = jest.fn().mockResolvedValue({ count: 1 });
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([
          {
            id: ASSESSMENT,
            status: 'draft',
            max_marks: 100,
            max_marks_exact: '100',
          },
        ]),
        grades: { updateMany: updateGrade },
        grade_revisions: { updateMany: updateRevision },
      };
      const prisma = await prismaStub({
        grades: { findFirst: jest.fn().mockResolvedValue(grade) },
        grade_revisions: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(revision)
            .mockResolvedValue({
              ...revision,
              status: 'APPROVED',
              decided_by: REVIEWER,
            }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'principal', organization_id: SCHOOL },
            ]),
        },
        $transaction: jest.fn(
          async (write: (client: object) => Promise<void>) => write(tx),
        ),
      });
      const audit = new AuditService(prisma);
      jest.spyOn(audit, 'log').mockImplementation(() => undefined);

      const approved = await decideGradeRevision(prisma, audit, {
        tenantId: TENANT,
        userId: REVIEWER,
        gradeId: grade.id,
        revisionId: revision.id,
        decision: 'APPROVE',
      });
      expect(approved).toMatchObject({
        status: 'APPROVED',
        decided_by: REVIEWER,
        reason: 'transcription error',
        ...prior,
      });
      expect(updateRevision).toHaveBeenCalledWith({
        where: {
          id: revision.id,
          tenant_id: TENANT,
          grade_id: grade.id,
          status: 'PENDING',
        },
        data: {
          status: 'APPROVED',
          decided_by: REVIEWER,
          decided_at: expect.any(Date),
        },
      });
      // Only updateMany delegates exist on tx: an appended version would fail.
      expect(updateGrade).toHaveBeenCalledTimes(1);
      expect(updateGrade).toHaveBeenCalledWith({
        where: {
          id: grade.id,
          tenant_id: TENANT,
          deleted_at: null,
          verified_at: { not: null },
          marks_obtained: prior.prior_marks_obtained,
          max_marks: prior.prior_max_marks,
          letter_grade: prior.prior_letter_grade,
          remarks: prior.prior_remarks,
        },
        data:
          action === 'CORRECT'
            ? {
                marks_obtained: 80,
                max_marks: 100,
                letter_grade: 'A',
                remarks: 'corrected remark',
                updated_at: expect.any(Date),
              }
            : {
                deleted_at: expect.any(Date),
                withdrawn_at: expect.any(Date),
                updated_at: expect.any(Date),
              },
      });
    },
  );
});
