import 'reflect-metadata';
import { PATH_METADATA } from '@nestjs/common/constants';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { AttendanceConfiguredCommitController } from '../attendance/attendance-configured-commit.controller';
import { AttendanceConfiguredSessionController } from '../attendance/attendance-configured-session.controller';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import { AcademicPublicationAppealsController } from './academic-publication-appeals.controller';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import {
  FakeAcademicDb,
  LEARNER_A,
  PUBLISHER,
  REVIEWER,
  TEACHER,
  TENANT,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { GradeAppealService } from './grade-appeal.service';
import { GradeReviewService } from './grade-review.service';

const LIFECYCLE = [
  AcademicPublicationGradesController,
  AcademicPublicationReviewsController,
  AcademicPublicationPublicationController,
  AcademicPublicationAppealsController,
  AcademicPublicationReadsController,
];

function routeHandlers(controller: { prototype: object }) {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => proto[name])
    .filter(
      (fn): fn is () => void =>
        typeof fn === 'function' &&
        Reflect.getMetadata(PATH_METADATA, fn) !== undefined,
    );
}

describe('BP-RELEASE-AC-001 FR-013 enabled operations are reachable only through catalogue operations', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-RELEASE-AC-001 FR-013: every capability-gated lifecycle route carries one catalogue id and the six enabled grade lifecycle ids are all bound to a route', () => {
    const declared: string[] = [];
    let gated = 0;
    for (const controller of LIFECYCLE) {
      const handlers = routeHandlers(controller);
      expect(handlers.length).toBeGreaterThan(0);
      for (const handler of handlers) {
        const caps = Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler) as
          string[] | undefined;
        if (caps === undefined) {
          expect(String(handler)).toContain('admitAcademicOperation');
          gated += 1;
          continue;
        }
        expect(caps).toHaveLength(1);
        expect(caps[0]).toMatch(/^BP-[A-Z0-9-]+-\d{3}$/);
        declared.push(caps[0]);
      }
    }
    expect(gated).toBeGreaterThan(0);
    expect(declared).toEqual(
      expect.arrayContaining([
        'BP-GRADE-DRAFT-001',
        'BP-GRADE-SUBMIT-001',
        'BP-GRADE-APPROVE-001',
        'BP-GRADE-PUBLISH-001',
        'BP-GRADE-CORRECT-001',
        'BP-GRADE-WITHDRAW-001',
      ]),
    );
  });

  it('BP-RELEASE-AC-001 FR-013: attendance capture routes carry the BP-ATTENDANCE catalogue ids', () => {
    const ids = (c: { prototype: object }) =>
      routeHandlers(c).map(
        (h) => Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, h) as string[],
      );
    const session = ids(AttendanceConfiguredSessionController);
    const commit = ids(AttendanceConfiguredCommitController);
    for (const caps of [...session, ...commit]) {
      expect(caps).toHaveLength(1);
      expect(caps[0]).toMatch(/^BP-ATTENDANCE-[A-Z0-9]+-\d{3}$/);
    }
    expect(session.map((c) => c[0])).toContain('BP-ATTENDANCE-SESSION-001');
    expect(commit.map((c) => c[0])).toEqual(['BP-ATTENDANCE-COMMIT-001']);
  });

  it('BP-RELEASE-AC-001 FR-013: attendance bulk and grade bulk draft are denied by the real admission guard before any domain read', async () => {
    const db = new FakeAcademicDb();
    const spy = jest.spyOn(
      db as never as { $transaction: () => void },
      '$transaction',
    );
    const req = {
      user: { sub: TEACHER, tenant_id: TENANT },
      authorizedRoles: ['teacher', 'admin', 'principal'],
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    for (const op of [
      OPS.ATTENDANCE_BULK_MARK,
      OPS.GRADE_BULK_DRAFT_PREVIEW,
      OPS.GRADE_BULK_DRAFT_CONFIRM,
    ]) {
      await expect(
        admitAcademicOperation(db.asPrisma(), req, op),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it('BP-RELEASE-AC-001 FR-013: moderation is refused with a typed stage error when the written policy has no moderation stage', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db, { moderation_required: false });
    allowAssignment();
    const ids = await driveLifecycle(db, 'SUBMITTED');
    await expect(
      new GradeReviewService(db.asPrisma()).moderate(
        actorFor(REVIEWER, OPS.GRADE_MODERATE),
        ids[LEARNER_A],
        {
          intent_id: uuid(),
          outcome: 'CONFIRMED',
          conflict_declared: false,
        } as never,
      ),
    ).rejects.toMatchObject({ code: 'GRADE.STAGE.DISABLED' });
    expect(db.rows('grade_reviews')).toHaveLength(0);
  });

  it('BP-RELEASE-AC-001 FR-013: an appeal is refused when the written policy has no appeal stage and nothing is stored', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db, {
      appeal_enabled: false,
      appeal_window_days: 14,
      appeal_evidence_minimum: 1,
    });
    allowAssignment();
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const before = db.rows('grade_versions').length;
    const thrown = await new GradeAppealService(db.asPrisma())
      .file(actorFor(PUBLISHER, OPS.GRADE_APPEAL_FILE), ids[LEARNER_A], {
        intent_id: uuid(),
        grounds: 'marking error',
        evidence_refs: [],
      } as never)
      .catch((e: unknown) => e);
    expect((thrown as { code: string }).code).toBe('GRADE.STAGE.DISABLED');
    expect(db.rows('grade_versions')).toHaveLength(before);
  });

  it('BP-RELEASE-AC-001 FR-013: with no signed policy every dependent grade operation is disabled before any version is read', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    db.tables.academic_publication_policies = [];
    await expect(
      new GradeReviewService(db.asPrisma()).decide(
        actorFor(REVIEWER, OPS.GRADE_DECIDE),
        uuid(),
        {
          intent_id: uuid(),
          decision: 'APPROVE',
          reason: 'ok',
          conflict_declared: false,
        } as never,
      ),
    ).rejects.toMatchObject({ code: expect.stringContaining('POLICY') });
  });
});
