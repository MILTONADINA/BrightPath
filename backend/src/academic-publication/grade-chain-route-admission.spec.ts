/**
 * Every route of the grade chain (J051-J054, item 7) with the whole guard chain
 * its controller declares. Nest boots the real controllers and assembles each
 * route's guards from its decorators; only `SupabaseGuard` is replaced, to
 * supply the session. The admitted people hold `access_grants` rows and no
 * `user_roles` row. Each route is asked three ways before the next step: by the
 * same role at a sibling school, by an impersonated session, then by the holder.
 * The application-wide release guards of `app.module` are not booted here.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AcademicAssessmentAssignmentsController } from '../academic/academic-assessment-assignments.controller';
import { AcademicAssessmentPolicyController } from '../academic/academic-assessment-policy.controller';
import { AcademicStructureController } from '../academic/academic-structure.controller';
import {
  ORG,
  TENANT,
  defineDto,
} from '../academic/academic-structure-wired.spec-helper';
import { AssessmentAssignmentsService } from '../academic/assessment-assignments.service';
import { AssessmentDefinitionBindingService } from '../academic/assessment-definition-binding.service';
import { AssessmentPolicyVersionsService } from '../academic/assessment-policy-versions.service';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { AssessmentsService } from '../assessments/assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { GradesAssessmentDetailService } from '../grades/grades-assessment-detail.service';
import { GradesVerificationController } from '../grades/grades-verification.controller';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationDraftAssessmentsController } from './academic-publication-draft-assessments.controller';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import { AcademicPublicationPolicyController } from './academic-publication-policy.controller';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import { academicSession } from './academic-factor.spec-helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { AcademicPublicationAwaitingController } from './academic-publication-awaiting.controller';
import { GradeAwaitingPublicationService } from './grade-awaiting-publication.service';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';
import {
  ADMIN,
  SIBLING_ADMIN,
  SIBLING_ORG,
  SIBLING_TEACHER,
  TEACHER,
  world,
} from './grade-chain-on-definition.spec-helper';
import { GradeCorrectionService } from './grade-correction.service';
import { GradeDraftService } from './grade-draft.service';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { GradeReviewService } from './grade-review.service';
import { GradeSubmissionService } from './grade-submission.service';

type Store = ReturnType<typeof world>;

const SIBLING: Record<string, string> = {
  [TEACHER]: SIBLING_TEACHER,
  [ADMIN]: SIBLING_ADMIN,
};

// FR-025: a second school administrator signs what the first drafted.
const SECOND_ADMIN = '40000000-0000-4000-8000-0000000000ae';
SIBLING[SECOND_ADMIN] = SIBLING_ADMIN;

function seedSecondAdmin(store: Store): void {
  for (const [table, key] of [
    ['profiles', 'id'],
    ['access_grants', 'principal_id'],
  ]) {
    const rows = store.db.rows(table);
    const first = rows.find((row) => row[key] === ADMIN)!;
    rows.push({
      ...first,
      ...(table === 'access_grants' ? { id: SECOND_ADMIN } : {}),
      [key]: SECOND_ADMIN,
    });
  }
}

async function boot(store: Store): Promise<INestApplication> {
  const prisma = store.prisma;
  const module = await Test.createTestingModule({
    controllers: [
      AcademicStructureController,
      AcademicAssessmentPolicyController,
      AcademicAssessmentAssignmentsController,
      AcademicPublicationPolicyController,
      AcademicPublicationGradesController,
      AcademicPublicationDraftAssessmentsController,
      AcademicPublicationReviewsController,
      AcademicPublicationReadsController,
      AcademicPublicationAwaitingController,
      AcademicPublicationPublicationController,
      AssessmentsReadController,
      GradesVerificationController,
    ],
    providers: [
      { provide: PrismaService, useValue: prisma },
      AssessmentDefinitionBindingService,
      AssessmentPolicyVersionsService,
      AssessmentAssignmentsService,
      AcademicPublicationPolicyService,
      {
        provide: NamedApproverService,
        useValue: {
          requireNamedApprover: jest.fn(),
          requireNamedApproverInTransaction: jest.fn(),
        },
      },
      GradeDraftService,
      GradeSubmissionService,
      GradeReviewService,
      GradePublicationService,
      GradeCorrectionService,
      GradePublishedReadService,
      GradeReviewQueueService,
      GradeAwaitingPublicationService,
      {
        provide: AssessmentsService,
        useValue: new AssessmentsService(prisma, {} as never),
      },
      {
        provide: GradesAssessmentDetailService,
        useValue: new GradesAssessmentDetailService(prisma, {} as never),
      },
    ],
  })
    // Dependencies of routes outside the chain.
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          query: { publication?: string };
          user?: object;
        }>();
        if (
          context.getClass() === AcademicPublicationPolicyController ||
          req.query.publication
        )
          academicSession(req, req.headers['x-who'], TENANT);
        req.user = {
          sub: req.headers['x-who'],
          sessionId: 'session-1',
          tenant_id: TENANT,
          ...(req.headers['x-impersonated']
            ? { actorSub: ADMIN, impersonationSessionId: 'imp-1' }
            : {}),
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}

type Method = 'get' | 'post' | 'put';

const storedRows = (store: Store) =>
  JSON.stringify(
    [
      // The store adds an empty table on first read; that is not a write.
      Object.entries(store.db.tables)
        .filter(([, rows]) => (rows as unknown[]).length > 0)
        .sort(([a], [b]) => a.localeCompare(b)),
      store.seed.policies,
      store.seed.definitions,
      store.seed.versions,
    ],
    (_, value: unknown) =>
      typeof value === 'bigint' ? value.toString() : value,
  );

describe('BP-ASSESSMENT-POLICY-001 BP-ASSESSMENT-DEFINE-001 BP-GRADE-DRAFT-001 BP-GRADE-SUBMIT-001 BP-GRADE-APPROVE-001 BP-GRADE-PUBLISH-001 BP-GRADE-CORRECT-001 BP-GRADE-WITHDRAW-001 FR-021 the declared guard chain of every grade route', () => {
  it('BP-GRADE-PUBLISH-001 FR-021 admits a grant-only holder on every route and refuses a sibling school and an impersonated session', async () => {
    const store = world();
    seedSecondAdmin(store);
    const app = await boot(store);
    const table: string[] = [];
    /** Ids and names that belong to this school's chain. */
    const secrets: string[] = [];

    const send = (
      who: string,
      method: Method,
      url: string,
      body?: object,
      extra: Record<string, string> = {},
    ) => {
      const call = request(app.getHttpServer())
        [method](url)
        .set({
          'x-who': who,
          'idempotency-key': `chain-${randomUUID()}`,
          ...extra,
        });
      return body ? call.send(body) : call;
    };

    /** Refusals first, on state where the holder's own call succeeds. */
    const route = async (
      name: string,
      who: string,
      method: Method,
      url: string,
      body?: object,
    ) => {
      const answer = async (actor: string, extra?: Record<string, string>) => {
        const before = storedRows(store);
        const res = await send(actor, method, url, body, extra);
        // A refusal may repeat the id the caller sent; only an answer can leak.
        const answered = res.status < 400;
        const list = res.body as { items?: unknown[]; data?: unknown[] };
        const rows = list.items ?? list.data;
        const count =
          answered && Array.isArray(rows) ? ` rows=${rows.length}` : '';
        const shown =
          answered &&
          secrets.some((secret) => JSON.stringify(res.body).includes(secret));
        const wrote = storedRows(store) !== before;
        return `${res.status}${count}${shown ? ' SHOWS' : ''}${wrote ? ' WROTE' : ''}`;
      };
      const sibling = await answer(SIBLING[who]);
      const impersonated = await answer(who, { 'x-impersonated': '1' });
      const res = await send(who, method, url, body);
      // Name the route that refused its holder; later steps depend on it.
      if (res.status >= 400)
        throw new Error(
          `${name}: holder refused ${res.status} ${JSON.stringify(res.body)}`,
        );
      table.push(
        `${name}: sibling ${sibling} | impersonated ${impersonated} | holder ${res.status}`,
      );
      return res.body as Record<string, never>;
    };

    const GRADES = '/academic-publication/grades';
    const draftPolicy = (await route(
      'publication policy draft',
      ADMIN,
      'post',
      '/academic-publication/policy/drafts',
      {
        moderation_required: false,
        appeal_enabled: false,
        appeal_window_days: null,
        appeal_evidence_minimum: null,
        bulk_attendance_enabled: false,
        bulk_grade_draft_enabled: false,
      },
    )) as unknown as { id: string };
    // The route takes no school: a sibling's draft is their own school's.
    expect(
      store.db
        .rows('academic_publication_policies')
        .filter((row) => !row.signed_at)
        .map((row) => row.organization_id)
        .sort(),
    ).toEqual([ORG, SIBLING_ORG].sort());
    await route(
      'publication policy sign',
      SECOND_ADMIN,
      'post',
      `/academic-publication/policy/drafts/${draftPolicy.id}/sign`,
    );
    await route(
      'assignments for the define form',
      ADMIN,
      'get',
      `/academic/assessment-assignments/school?organization_id=${ORG}`,
    );
    await route(
      'define',
      ADMIN,
      'post',
      '/academic/assessments',
      defineDto() as object,
    );
    const assessmentId = String(
      (store.seed.definitions as { id: string }[]).at(-1)?.id,
    );
    secrets.push(assessmentId);
    // A school with no assessment policy publishes one, then revises it.
    store.seed.policies.splice(0);
    const content = (effective_from: string) => ({
      organization_id: ORG,
      effective_from,
      rounding_policy: 'HALF_UP_2DP',
      required_total: '100',
      weights: [
        { component_key: 'test', weight: '30' },
        { component_key: 'exam', weight: '70' },
      ],
      intent_id: randomUUID(),
    });
    const policy = (await route(
      'assessment policy publish',
      ADMIN,
      'post',
      '/academic/assessment-policies',
      content('2027-01-01'),
    )) as unknown as { id: string; version: number };
    await route(
      'assessment policy supersede',
      ADMIN,
      'post',
      `/academic/assessment-policies/${policy.id}/supersede`,
      { ...content('2028-01-01'), base_version: policy.version },
    );

    await route('teacher list', TEACHER, 'get', `${GRADES}/draft-assessments`);
    const cohort = (await route(
      'draft roster',
      TEACHER,
      'get',
      `${GRADES}/drafts/${assessmentId}/cohort`,
    )) as unknown as {
      max_value: string;
      learners: { learner_id: string }[];
    };
    const learners = cohort.learners.map((learner) => learner.learner_id);
    secrets.push(...learners);
    const drafted: { learner_id: string; version: number }[] = [];
    const draft = () => ({
      intent_id: randomUUID(),
      base_version: null,
      value: '15',
      drafted_max_value: cohort.max_value,
    });
    const first = (await route(
      'draft save',
      TEACHER,
      'put',
      `${GRADES}/drafts/${assessmentId}/${learners[0]}`,
      draft(),
    )) as unknown as { version: number };
    drafted.push({ learner_id: learners[0], version: first.version });
    const second = await send(
      TEACHER,
      'put',
      `${GRADES}/drafts/${assessmentId}/${learners[1]}`,
      draft(),
    );
    drafted.push({
      learner_id: learners[1],
      version: (second.body as { version: number }).version,
    });
    await route('submit', TEACHER, 'post', `${GRADES}/submissions`, {
      intent_id: randomUUID(),
      assessment_id: assessmentId,
      base_versions: drafted,
    });

    await route('administrator list', ADMIN, 'get', '/assessments?limit=100');
    await send(ADMIN, 'get', '/assessments?publication=publish').expect(200);
    await route(
      'assessment header',
      ADMIN,
      'get',
      `/grades/assessments/${assessmentId}/detail`,
    );
    const queue = (await route(
      'approval read',
      ADMIN,
      'get',
      `${GRADES}/review-queue?assessment_id=${assessmentId}`,
    )) as unknown as { items: { version: { id: string } }[] };
    const decision = () => ({
      intent_id: randomUUID(),
      decision: 'APPROVE',
      reason: 'Checked',
      conflict_declared: false,
    });
    const versionIds = queue.items.map((item) => item.version.id);
    secrets.push(...versionIds);
    await route(
      'approve',
      ADMIN,
      'post',
      `${GRADES}/${versionIds[0]}/decision`,
      decision(),
    );
    await send(
      ADMIN,
      'post',
      `${GRADES}/${versionIds[1]}/decision`,
      decision(),
    );

    const awaiting = (await route(
      'awaiting publication list',
      ADMIN,
      'get',
      `${GRADES}/awaiting-publication`,
    )) as unknown as { items: { version: { id: string } }[] };
    const approved = awaiting.items.map((item) => item.version.id);
    const audience = () => ({
      intent_id: randomUUID(),
      audience: 'AUTHORIZED_STAFF',
    });
    await route(
      'publish',
      ADMIN,
      'post',
      `${GRADES}/${approved[0]}/publication`,
      audience(),
    );
    await send(
      ADMIN,
      'post',
      `${GRADES}/${approved[1]}/publication`,
      audience(),
    );
    const published = (await route(
      'published read',
      ADMIN,
      'get',
      `${GRADES}/published?assessment_id=${assessmentId}`,
    )) as unknown as { items: { grade_version_id: string }[] };
    await route(
      'correct',
      ADMIN,
      'post',
      `${GRADES}/${published.items[0].grade_version_id}/corrections`,
      { intent_id: randomUUID(), value: '18', reason: 'Marking error' },
    );
    await route(
      'withdraw',
      ADMIN,
      'post',
      `${GRADES}/${published.items[1].grade_version_id}/withdrawal`,
      {
        intent_id: randomUUID(),
        reason: 'Wrong cohort',
        notice: 'Withdrawn for review',
      },
    );

    expect(store.db.rows('user_roles')).toEqual([]);
    // The one sibling write is the draft of their own school's policy.
    expect(table).toEqual([
      'publication policy draft: sibling 201 WROTE | impersonated 403 | holder 201',
      'publication policy sign: sibling 404 | impersonated 403 | holder 201',
      'assignments for the define form: sibling 404 | impersonated 403 | holder 200',
      'define: sibling 404 | impersonated 403 | holder 201',
      'assessment policy publish: sibling 404 | impersonated 403 | holder 201',
      'assessment policy supersede: sibling 404 | impersonated 403 | holder 201',
      'teacher list: sibling 200 rows=0 | impersonated 403 | holder 200',
      'draft roster: sibling 404 | impersonated 403 | holder 200',
      'draft save: sibling 404 | impersonated 403 | holder 200',
      'submit: sibling 404 | impersonated 403 | holder 201',
      'administrator list: sibling 200 rows=0 | impersonated 403 | holder 200',
      'assessment header: sibling 404 | impersonated 403 | holder 200',
      'approval read: sibling 404 | impersonated 403 | holder 200',
      'approve: sibling 404 | impersonated 403 | holder 201',
      'awaiting publication list: sibling 200 rows=0 | impersonated 403 | holder 200',
      'publish: sibling 404 | impersonated 403 | holder 201',
      'published read: sibling 404 | impersonated 403 | holder 200',
      'correct: sibling 404 | impersonated 403 | holder 201',
      'withdraw: sibling 404 | impersonated 403 | holder 201',
    ]);
    await app.close();
  }, 60_000);
});
