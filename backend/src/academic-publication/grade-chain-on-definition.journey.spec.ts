/**
 * The whole grade chain on an assessment definition (J051-J054, item 7), with
 * no legacy `assessments` row anywhere. Two people hold stored grants and no
 * role label. Every step runs the real handler behind its real grant guard
 * over one in-memory store, and takes its id from the list before it. The
 * database's own acceptance of a definition id is migration 20261120160000.
 */
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { AcademicStructureController } from '../academic/academic-structure.controller';
import { AssessmentDefinitionBindingService } from '../academic/assessment-definition-binding.service';
import {
  ORG,
  SUBJECT,
  TENANT,
  USER,
  defineDto,
  makeTx,
  seedWorld,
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
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import { FakeAcademicDb } from './academic-publication.spec-helper';
import { GradeCorrectionService } from './grade-correction.service';
import { GradeDraftService } from './grade-draft.service';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { GradeReviewService } from './grade-review.service';
import { GradeSubmissionService } from './grade-submission.service';
import { selectQueueIds } from './grade-review-queue-postgres.spec-helper';

const TEACHER = USER;
const ADMIN = '40000000-0000-4000-8000-0000000000ad';
const LEARNERS = [
  '66666666-6666-4666-8666-666666666661',
  '66666666-6666-4666-8666-666666666662',
];

type Row = Record<string, unknown>;

/** One store for the define path, the grant tables and the grade lifecycle. */
function world() {
  const seed = seedWorld();
  const define = makeTx(seed);
  const db = new FakeAcademicDb();
  db.tables.tenants = [
    { id: TENANT, status: 'active', is_active: true, timezone: 'UTC' },
  ];
  db.tables.organizations = [
    {
      id: ORG,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  db.tables.profiles = [TEACHER, ADMIN].map((id) => ({
    id,
    tenant_id: TENANT,
    organization_id: ORG,
    school_id: null,
  }));
  db.tables.access_grants = [
    [TEACHER, 'teacher'],
    [ADMIN, 'school_administrator'],
  ].map(([principal_id, role]) => ({
    id: randomUUID(),
    tenant_id: TENANT,
    scope_kind: 'SCHOOL',
    organization_id: ORG,
    principal_id,
    role,
    status: 'ACTIVE',
    effective_from: new Date(Date.now() - 86_400_000),
    effective_to: null,
  }));
  // The define seed matches on relations; a stored assignment also has its section.
  const SECTION = '44444444-4444-4444-8444-444444444441';
  db.tables.class_subjects = seed.class_subjects.map((row) => ({
    effective_to: null,
    ...row,
    class_section_id: SECTION,
    class_sections: {
      id: SECTION,
      name: 'Form 2 East',
      ...(row.class_sections as Row),
    },
  }));
  db.tables.student_enrollments = LEARNERS.map((student_id, i) => ({
    id: randomUUID(),
    tenant_id: TENANT,
    student_id,
    deleted_at: null,
    status: 'enrolled',
    students: {
      admission_number: `A-${i + 1}`,
      profiles: { full_name: `Learner ${i + 1}` },
    },
  }));
  db.tables.academic_publication_policies = [
    {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: ORG,
      version: 1,
      moderation_required: false,
      appeal_enabled: false,
      appeal_window_days: null,
      appeal_evidence_minimum: null,
      bulk_attendance_enabled: false,
      bulk_grade_draft_enabled: false,
      signed_at: new Date(),
      superseded_at: null,
    },
  ];
  db.tables.assessments = []; // no legacy row anywhere
  db.tables.assessment_definitions = seed.definitions as Row[];
  db.tables.assessment_definition_versions = seed.versions as Row[];

  const base = () => db.asPrisma() as unknown as Record<string, Row>;
  /** A definition as the list reads select it. */
  const listed = (where: Row) =>
    (seed.definitions as Row[])
      .filter((d) => d.tenant_id === where.tenant_id)
      .map((d) => ({
        ...d,
        subjects: { id: SUBJECT, name: 'Mathematics', code: 'MATH' },
        classes: { id: d.cohort_id, name: 'Form 2' },
        terms: { name: 'Term 1', is_current: true },
        assessment_definition_versions: (seed.versions as Row[]).filter(
          (v) => v.definition_id === d.id,
        ),
      }));
  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_, key: string) => {
        if (key === 'then') return undefined;
        if (key === '$transaction')
          return (work: (tx: unknown) => unknown) => work(prisma);
        if (key === '$queryRaw')
          return (query: { text?: string; values?: unknown[] }) =>
            query?.text?.includes('grade_versions')
              ? Promise.resolve(
                  selectQueueIds(
                    db.rows('grade_versions') as never,
                    query as never,
                  ),
                )
              : define.$queryRaw();
        // The legacy table stays empty; every read answers from its rows.
        if (key === 'assessments')
          return {
            count: () => Promise.resolve(db.rows('assessments').length),
            findMany: () => Promise.resolve(db.rows('assessments')),
            findFirst: () => Promise.resolve(db.rows('assessments')[0] ?? null),
          };
        if (key === 'assessment_definitions')
          return {
            ...base().assessment_definitions,
            create: define.assessment_definitions.create,
            findFirst: (args: { where: Row; select?: Row }) =>
              args.select?.subjects
                ? Promise.resolve(
                    listed(args.where).find(
                      (d) => (d as Row).id === args.where.id,
                    ) ?? null,
                  )
                : (
                    base().assessment_definitions.findFirst as (
                      a: unknown,
                    ) => unknown
                  )(args),
            findMany: ({ where }: { where: Row }) =>
              Promise.resolve(listed(where)),
            count: ({ where }: { where: Row }) =>
              Promise.resolve(listed(where).length),
          };
        if (
          [
            'terms',
            'classes',
            'assessment_policy_versions',
            'academic_effect_intents',
            'assessment_definition_version_actors',
          ].includes(key)
        )
          return (define as unknown as Row)[key];
        if (key === 'assessment_definition_versions')
          return define.assessment_definition_versions;
        const own = (db as unknown as Row)[key];
        return own ?? (define as unknown as Row)[key];
      },
    },
  );
  return { db, prisma: prisma as never };
}

type Store = ReturnType<typeof world>;

const request = (who: string) =>
  ({
    user: { sub: who, tenant_id: TENANT },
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
    const awaiting = await reads(store).listAwaitingPublication(
      await admitted(
        store,
        ADMIN,
        AcademicPublicationReadsController,
        'listAwaitingPublication',
      ),
      { assessment_id: approvable[0].id },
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
        item.id,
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
