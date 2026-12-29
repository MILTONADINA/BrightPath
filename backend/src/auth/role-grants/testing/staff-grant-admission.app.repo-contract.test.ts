/**
 * Feature 30 FR-073, once through the whole application: AppModule with every
 * global guard over the replayed migration chain. The staff member comes from
 * the product's provisioning, invitation and acceptance and holds grants only.
 * Replaced: the credential intake (SupabaseGuard) and the search engine.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../../app-setup';
import { PrismaService } from '../../../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../../../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../../../search/search.service';
import { SupabaseGuard } from '../../supabase.guard';
import { ROLE_CAPABILITIES } from '../first-school-role.catalogue';
import {
  accept,
  platformInvite,
  provision,
  PROVISIONING_ENV,
  provisioningWorld,
} from './provisioned-owner.spec-helper';
import { providerSubject, startWholeChain } from './tenant-owner.spec-helper';

jest.setTimeout(300_000);

const ORIGIN = 'https://portal.brightpath.example';
const READ = 'lms.assignment.lateness.read';
const env = {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 13).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_SETUP_LINK_SECONDS: '3600',
  EVENT_FEED_CURSOR_SECRET: 'fixture-event-feed-cursor-secret-32-ch',
  FRONTEND_URL: ORIGIN,
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
  SUPABASE_JWT_SECRET: 'fixture-user-jwt-secret-32-characters',
};

const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let caller: { sub: string; tenant_id: string; actorSub?: string } = {
  sub: '',
  tenant_id: '',
};
let holder = '';
let bare = '';
let tenantId = '';
let assignmentId = '';
// The quiz list (feature 70): two schools, and who teaches in them.
let school = '';
let sibling = '';
let siblingTeacher = '';
let ended = '';
let expired = '';
const quizTitles: Record<string, string> = {};

/** A person who accepted a staff invitation: a role grant and no label. */
async function staffMember(
  world: Awaited<ReturnType<typeof provisioningWorld>>,
  tenant: { tenantId: string; organizationId: string },
): Promise<string> {
  const email = `staff-${randomUUID()}@fixture.example`;
  const token = await platformInvite(world, tenant, email);
  return accept(world, token, email);
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startWholeChain();
  prisma = db.prisma;
  const world = await provisioningWorld(prisma);
  const tenant = await provision(
    world,
    `owner-${randomUUID()}@fixture.example`,
  );
  tenantId = tenant.tenantId;
  const organizationId = tenant.organizationId;
  holder = await staffMember(world, tenant);
  bare = await staffMember(world, tenant);
  const year = await prisma.academic_years.create({
    data: {
      tenant_id: tenantId,
      name: '2026',
      start_date: new Date('2026-01-01'),
      end_date: new Date('2026-12-31'),
      status: 'active',
    },
  });
  const level = await prisma.grade_levels.create({
    data: {
      tenant_id: tenantId,
      name: 'Form 1',
      code: 'F1',
      level: 1,
      education_level: 'secondary',
    },
  });
  const klass = await prisma.classes.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      academic_year_id: year.id,
      grade_level_id: level.id,
      name: '1A',
    },
  });
  const subject = await prisma.subjects.create({
    data: { tenant_id: tenantId, name: 'Mathematics', code: 'MAT' },
  });
  const assignment = await prisma.lms_assignments.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      title: 'Fractions',
      description: 'Practice',
      created_by: holder,
      anchor_kind: 'class_subject',
      class_id: klass.id,
      subject_id: subject.id,
    },
  });
  assignmentId = assignment.id;
  await prisma.lms_capability_profile.create({
    data: {
      operation_id: 'BPB-LMS-ASSIGNMENT-MODEL',
      tenant_id: tenantId,
      organization_id: organizationId,
      capability: 'assessment',
      outcome_id: 'outcome-1',
      release_profile_version: 'fixture',
      enabled: true,
    },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: holder,
      operations: [READ],
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      granted_by: world.operator,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID().replaceAll('-', '').repeat(2),
    },
  });
  await seedQuizList(
    world.operator,
    organizationId,
    year.id,
    level.id,
    klass.id,
    subject.id,
  );
  const { AppModule } = jest.requireActual<
    typeof import('../../../app.module')
  >('../../../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
});

// The throttle counts calls across cases: without this, the sixth list call
// inside one second is answered 429 and the case depends on machine speed.
beforeEach(async () => {
  await prisma.rate_limit.deleteMany();
});

/** A person with one teacher role grant at a school and nothing else. */
async function grantedTeacher(
  operator: string,
  organizationId: string,
  effectiveTo: Date | null = null,
): Promise<string> {
  const person = await providerSubject(prisma);
  await prisma.profiles.create({
    data: {
      id: person.id,
      tenant_id: tenantId,
      email: person.email,
      full_name: 'Granted Teacher',
      status: 'active',
    },
  });
  await prisma.public_users.create({
    data: {
      id: person.id,
      tenant_id: tenantId,
      email: person.email,
      first_name: 'Granted',
      last_name: 'Teacher',
    },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: person.id,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 172_800_000),
      effective_to: effectiveTo,
      granted_by: operator,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID().replaceAll('-', '').repeat(2),
    },
  });
  return person.id;
}

/** A published quiz in a fresh section of a class, taught by `teacher`. */
async function taughtQuiz(
  organizationId: string,
  classId: string,
  subjectId: string,
  teacher: string,
  title: string,
  assignmentEnds: Date | null = null,
): Promise<void> {
  const section = await prisma.class_sections.create({
    data: { tenant_id: tenantId, class_id: classId, name: title },
  });
  await prisma.class_subjects.create({
    data: {
      tenant_id: tenantId,
      class_section_id: section.id,
      subject_id: subjectId,
      teacher_id: teacher,
      effective_to: assignmentEnds,
    },
  });
  const quiz = await prisma.lms_quizzes.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      class_id: classId,
      subject_id: subjectId,
      assessment_category_version: 'category/v1',
      title,
      creator_principal_id: teacher,
      creator_assignment_version: 1,
      intent_id: randomUUID(),
    },
  });
  quizTitles[quiz.id] = title;
  await prisma.lms_quiz_publications.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      quiz_id: quiz.id,
      version_no: 1,
      base_version: 1,
      class_section_id: section.id,
      subject_id: subjectId,
      question_snapshot: [],
      policy_snapshot: [],
      duration_seconds: 600,
      attempt_allowance: 1,
      cap_at_window_close: false,
      window_opens_local: '2026-11-20T08:00',
      window_closes_local: '2026-11-20T17:00',
      timezone: 'Africa/Nairobi',
      calendar_version_id: randomUUID(),
      window_opens_at: new Date('2026-11-20T05:00:00Z'),
      window_closes_at: new Date('2026-11-20T14:00:00Z'),
      cohort_size: 1,
      published_by: teacher,
      assignment_ref: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'b'.repeat(64),
    },
  });
}

async function seedQuizList(
  operator: string,
  organizationId: string,
  yearId: string,
  levelId: string,
  classId: string,
  subjectId: string,
): Promise<void> {
  school = organizationId;
  // Fixture: a second school of the same tenant.
  sibling = await prisma.$transaction(async (tx) => {
    const made = await tx.organizations.create({
      data: { tenant_id: tenantId, name: 'Sibling', type: 'school' },
    });
    await tx.schools.create({
      data: {
        tenant_id: tenantId,
        organization_id: made.id,
        name: 'Sibling',
        type: 'secondary',
      },
    });
    return made.id;
  });
  const siblingClass = await prisma.classes.create({
    data: {
      tenant_id: tenantId,
      organization_id: sibling,
      academic_year_id: yearId,
      grade_level_id: levelId,
      name: '1B',
    },
  });
  siblingTeacher = await grantedTeacher(operator, sibling);
  ended = await grantedTeacher(operator, school);
  expired = await grantedTeacher(
    operator,
    school,
    new Date(Date.now() - 86_400_000),
  );
  const yesterday = new Date(Date.now() - 86_400_000);
  await taughtQuiz(school, classId, subjectId, holder, 'Own quiz');
  await taughtQuiz(
    sibling,
    siblingClass.id,
    subjectId,
    siblingTeacher,
    'Sibling quiz',
  );
  await taughtQuiz(school, classId, subjectId, ended, 'Ended quiz', yesterday);
  await taughtQuiz(school, classId, subjectId, expired, 'Expired quiz');
}

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

const lateness = (sub: string) => {
  caller = { sub, tenant_id: tenantId };
  return request(app.getHttpServer()).get(
    `/api/v1/lms/assignments/${assignmentId}/lateness`,
  );
};

describe('FR-073 AS-R7-AC1 through the whole application', () => {
  it('holds grants only', async () => {
    await expect(
      prisma.user_roles.count({ where: { user_id: { in: [holder, bare] } } }),
    ).resolves.toBe(0);
  });

  it('admits the named holder past every global guard', async () => {
    const response = await lateness(holder);
    expect([response.status, response.body.success]).toEqual([200, true]);
  });

  it('refuses a staff member without the named grant at the capability check', async () => {
    const response = await lateness(bare);
    expect([response.status, response.body.error?.code]).toEqual([
      403,
      'LMS_CAPABILITY_DENIED',
    ]);
  });
});

const quizzes = async (sub: string, organizationId: string) => {
  caller = { sub, tenant_id: tenantId };
  const response = await request(app.getHttpServer())
    .get('/api/v1/lms/quizzes')
    .query({ organization_id: organizationId });
  const body = response.body as {
    data?: { items?: { quiz_id: string }[] };
    error?: { code?: string };
  };
  return {
    status: response.status,
    titles: body.data?.items?.map((item) => quizTitles[item.quiz_id]),
  };
};

describe('FR-003 the quiz list rests on the teaching assignment, on grants alone', () => {
  it("answers a teacher their own live assignment's quizzes and no one else's", async () => {
    await expect(quizzes(holder, school)).resolves.toEqual({
      status: 200,
      titles: ['Own quiz'],
    });
  });

  it("refuses a sibling school's teacher here, who sees only their own there", async () => {
    await expect(quizzes(siblingTeacher, school)).resolves.toMatchObject({
      status: 403,
    });
    await expect(quizzes(siblingTeacher, sibling)).resolves.toEqual({
      status: 200,
      titles: ['Sibling quiz'],
    });
  });

  it('answers an empty list once the assignment has ended', async () => {
    await expect(quizzes(ended, school)).resolves.toEqual({
      status: 200,
      titles: [],
    });
  });

  it('refuses a support session of the teacher', async () => {
    caller = { sub: holder, tenant_id: tenantId, actorSub: randomUUID() };
    const response = await request(app.getHttpServer())
      .get('/api/v1/lms/quizzes')
      .query({ organization_id: school });
    expect(response.status).toBe(403);
  });

  it('refuses once the staff grant has ended, assignment or not', async () => {
    await expect(quizzes(expired, school)).resolves.toMatchObject({
      status: 403,
    });
  });
});
