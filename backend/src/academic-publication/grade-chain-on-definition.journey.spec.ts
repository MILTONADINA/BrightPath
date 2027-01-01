/**
 * The whole grade chain on an assessment definition (J051-J054, item 7), with
 * no legacy `assessments` row anywhere. Two people hold stored grants and no
 * role label. Every step runs the real handler behind its real grant guard
 * over one in-memory store, and takes its id from the list before it. The
 * database's own acceptance of a definition id is migration 20261120160000.
 */
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AcademicStructureController } from '../academic/academic-structure.controller';
import { AssessmentDefinitionBindingService } from '../academic/assessment-definition-binding.service';
import {
  TENANT,
  defineDto,
} from '../academic/academic-structure-wired.spec-helper';
import { AssessmentListReadGuard } from '../assessments/assessments-list-read.guard';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { GradesAssessmentDetailService } from '../grades/grades-assessment-detail.service';
import { GradeAssessmentDetailReadGuard } from '../grades/grades-assessment-detail-read.guard';
import { GradesVerificationController } from '../grades/grades-verification.controller';
import { AcademicPublicationDraftAssessmentsController } from './academic-publication-draft-assessments.controller';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { AcademicPublicationAwaitingController } from './academic-publication-awaiting.controller';
import { GradeAwaitingPublicationService } from './grade-awaiting-publication.service';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import { ADMIN, TEACHER, world } from './grade-chain-on-definition.spec-helper';
import { randomUUID } from 'node:crypto';
import { GradeCorrectionService } from './grade-correction.service';
import { GradeDraftService } from './grade-draft.service';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { GradeReviewService } from './grade-review.service';
import { GradeSubmissionService } from './grade-submission.service';

type Row = Record<string, unknown>;

const request = (who: string) =>
  ({
    user: { sub: who, tenant_id: TENANT, sessionId: 'session-1' },
    authorizedRoles: [],
    params: {},
    query: {},
    body: {},
    headers: {},
  }) as never;

/** The route's real grant guard, when the route declares a capability. */
async function admitted(
  store: Store,
  who: string,
  controller: { prototype: object },
  method: string,
) {
  const req = request(who);
  const handler = (controller.prototype as Row)[method] as object;
  const context = {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  await new SchoolCapabilityGuard(new Reflector(), store.prisma).canActivate(
    context,
  );
  return req;
}

const grades = (s: Store) =>
  new AcademicPublicationGradesController(
    s.prisma,
    new GradeDraftService(s.prisma),
    new GradeSubmissionService(s.prisma),
  );
const reviews = (s: Store) =>
  new AcademicPublicationReviewsController(
    s.prisma,
    new GradeReviewService(s.prisma),
  );
const publications = (s: Store) =>
  new AcademicPublicationPublicationController(
    s.prisma,
    new GradePublicationService(s.prisma),
    new GradeCorrectionService(s.prisma),
  );
const reads = (s: Store) =>
  new AcademicPublicationReadsController(
    s.prisma,
    new GradePublishedReadService(s.prisma),
    new GradeReviewQueueService(s.prisma),
  );

/** The administrator's assessment list, the start of approve and publish. */
async function administratorList(store: Store) {
  const req = request(ADMIN);
  const handler = AssessmentsReadController.prototype.findAll;
  await new AssessmentListReadGuard(new Reflector(), store.prisma).canActivate({
    getClass: () => AssessmentsReadController,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext);
  const page = (await new AssessmentsReadController(
    new AssessmentsService(store.prisma, {} as never),
  ).findAll(
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
    100,
    undefined as never,
    req,
  )) as { data: { id: string; name: string }[] };
  return page.data;
}

/** The read the approval screen makes before it shows anything else. */
async function approvalScreenHeader(store: Store, id: string) {
  const req = request(ADMIN);
  const handler = GradesVerificationController.prototype.getAssessmentDetail;
  await new GradeAssessmentDetailReadGuard(
    new Reflector(),
    store.prisma,
  ).canActivate({
    getClass: () => GradesVerificationController,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext);
  const controller = Object.create(
    GradesVerificationController.prototype,
  ) as GradesVerificationController;
  Object.assign(controller, {
    assessmentDetail: new GradesAssessmentDetailService(
      store.prisma,
      {} as never,
    ),
  });
  return controller.getAssessmentDetail(id, req) as unknown as Promise<Row>;
}

describe('BP-ASSESSMENT-DEFINE-001 BP-GRADE-DRAFT-001 BP-GRADE-SUBMIT-001 BP-GRADE-APPROVE-001 BP-GRADE-PUBLISH-001 BP-GRADE-CORRECT-001 BP-GRADE-WITHDRAW-001 FR-021 the grade chain on a definition', () => {
  it('BP-GRADE-PUBLISH-001 FR-021 define, draft, submit, approve, publish, correct and withdraw with stored grants and no legacy row', async () => {
    const store = world();

    // 1. The administrator defines through the grant route.
    const defining = await admitted(
      store,
      ADMIN,
      AcademicStructureController,
      'define',
    );
    await new AcademicStructureController(
      new AssessmentDefinitionBindingService(store.prisma),
    ).define(defining, defineDto() as never, 'journey-define-key');

    // 2. The teacher finds it in their own list.
    const own = await new AcademicPublicationDraftAssessmentsController(
      store.prisma,
    ).listDraftAssessments(
      await admitted(
        store,
        TEACHER,
        AcademicPublicationDraftAssessmentsController,
        'listDraftAssessments',
      ),
      {},
    );
    expect(own.items.map((item) => item.name)).toEqual(['test']);
    const assessmentId = own.items[0].id;

    // 3. The teacher drafts for the roster the cohort read returns, then submits.
    const cohort = await grades(store).draftCohort(
      await admitted(
        store,
        TEACHER,
        AcademicPublicationGradesController,
        'draftCohort',
      ),
      assessmentId,
    );
    const learners = cohort.learners.map((learner) => learner.learner_id);
    expect(learners).toHaveLength(2);
    const drafted = [];
    for (const learnerId of learners) {
      const version = await grades(store).saveDraft(
        await admitted(
          store,
          TEACHER,
          AcademicPublicationGradesController,
          'saveDraft',
        ),
        assessmentId,
        learnerId,
        {
          intent_id: randomUUID(),
          base_version: null,
          value: '15',
          drafted_max_value: cohort.max_value,
        } as never,
      );
      drafted.push({ learner_id: learnerId, version: version.version });
    }
    await grades(store).submit(
      await admitted(
        store,
        TEACHER,
        AcademicPublicationGradesController,
        'submit',
      ),
      {
        intent_id: randomUUID(),
        assessment_id: assessmentId,
        base_versions: drafted,
      } as never,
    );

    // 4. The administrator finds the assessment and approves from the queue.
    const approvable = await administratorList(store);
    expect(approvable.map((row) => row.name)).toEqual(['test']);
    await expect(
      approvalScreenHeader(store, approvable[0].id),
    ).resolves.toMatchObject({ name: 'test' });
    const queue = await reads(store).listReviewQueue(
      await admitted(
        store,
        ADMIN,
        AcademicPublicationReadsController,
        'listReviewQueue',
      ),
      { assessment_id: approvable[0].id },
    );
    expect(queue.items).toHaveLength(2);
    for (const item of queue.items) {
      await reviews(store).decide(
        await admitted(
          store,
          ADMIN,
          AcademicPublicationReviewsController,
          'decide',
        ),
        item.version.id,
        {
          intent_id: randomUUID(),
          decision: 'APPROVE',
          reason: 'Checked',
          conflict_declared: false,
        } as never,
      );
    }

    // 5. Publish from the awaiting-publication list.
    const awaiting = await new AcademicPublicationAwaitingController(
      store.prisma,
      new GradeAwaitingPublicationService(store.prisma),
    ).list(
      await admitted(
        store,
        ADMIN,
        AcademicPublicationAwaitingController,
        'list',
      ),
      {},
    );
    expect(awaiting.items).toHaveLength(2);
    for (const item of awaiting.items) {
      await publications(store).publish(
        await admitted(
          store,
          ADMIN,
          AcademicPublicationPublicationController,
          'publish',
        ),
        item.version.id,
        { intent_id: randomUUID(), audience: 'AUTHORIZED_STAFF' } as never,
      );
    }
    const published = async () =>
      (
        await reads(store).listPublished(request(ADMIN), {
          assessment_id: approvable[0].id,
        })
      ).items;
    const current = await published();
    expect(current).toHaveLength(2);

    // 6. Correct one published grade and withdraw the other.
    const [first, second] = current;
    const correction = await publications(store).correct(
      await admitted(
        store,
        ADMIN,
        AcademicPublicationPublicationController,
        'correct',
      ),
      first.grade_version_id,
      {
        intent_id: randomUUID(),
        value: '18',
        reason: 'Marking error',
      } as never,
    );
    expect(correction).toMatchObject({ state: 'SUBMITTED', value: '18' });
    const withdrawal = await publications(store).withdraw(
      await admitted(
        store,
        ADMIN,
        AcademicPublicationPublicationController,
        'withdraw',
      ),
      second.grade_version_id,
      {
        intent_id: randomUUID(),
        reason: 'Wrong cohort',
        notice: 'Withdrawn for review',
      } as never,
    );
    expect(withdrawal).toMatchObject({ state: 'WITHDRAWN' });
    expect((await published()).map((row) => row.learner_id)).toEqual([
      first.learner_id,
    ]);
    expect(store.db.rows('assessments')).toEqual([]);
  });
});
