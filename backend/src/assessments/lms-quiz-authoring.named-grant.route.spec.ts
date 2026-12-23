/**
 * Feature 71 FR-003 / OWNER-GRANT-001: drafting a quiz is held by a named grant
 * at the school of its anchor. The real module, adapter, reader and authoring
 * service run; only the database and sign-in are replaced.
 */
import 'reflect-metadata';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  grantTables,
  namedGrant,
  REFUSED_AT_THE_ROLE_GATE,
  refusals,
  ROLE_REFUSED,
  type Signed,
  staffGrant,
  withPrincipalReads,
} from '../lms/lms-named-grant.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsModule } from './assessments.module';
import {
  CLASS_7A,
  QuizWorld,
  SUBJECT_X,
  T,
  USER_TEACHER,
  uuid,
  X,
  Y,
} from './lms-quiz-acceptance.spec-helper';

const AUTHOR = 'lms.quiz.author';
const here = {
  tenant_id: T,
  organization_id: X,
  principal_id: USER_TEACHER,
};
const member = staffGrant(here);
const named = namedGrant(AUTHOR, here);

function world(
  grants: Record<string, unknown>[],
  revocations: Record<string, unknown>[] = [],
) {
  const quiz = new QuizWorld();
  const reader = grantTables(grants, revocations, {
    tenant: T,
    person: USER_TEACHER,
    schools: [X, Y],
  });
  const profiles = Object.assign(Object.create(quiz.prisma.profiles), {
    findFirst: reader.profiles.findFirst,
  });
  const prisma = Object.assign(quiz.prisma, {
    ...reader,
    profiles,
    // The caller's live teaching assignment, stamped.
    class_subjects: {
      findFirst: () =>
        Promise.resolve({ updated_at: new Date('2026-09-01T00:00:00Z') }),
    },
    tenants: {
      findUnique: () => Promise.resolve({ timezone: 'Africa/Nairobi' }),
    },
  });
  return { quiz, prisma };
}

async function boot(prisma: object, signed: Partial<Signed> = {}) {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { sub: USER_TEACHER, tenant_id: T, ...signed };
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AssessmentsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(withPrincipalReads(prisma, [], { tenant: T, school: X }))
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

describe('LMS quiz drafting by named school grant (FR-003)', () => {
  let app: INestApplication;
  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  const create = () =>
    request(app.getHttpServer())
      .post('/lms/quizzes')
      .send({
        intent_id: uuid(0x99),
        title: 'Fractions',
        assessment_category_version: 'category/v1',
        class_id: CLASS_7A,
        subject_id: SUBJECT_X,
      });

  it('OWNER-GRANT-001 FR-003: a named grant at the anchor school drafts a quiz', async () => {
    const w = world([member, named]);
    app = await boot(w.prisma);
    const res = await create();
    expect([res.status, res.body.code]).toEqual([201, undefined]);
    expect(w.quiz.tables.lms_quizzes).toHaveLength(1);
  });

  it.each(refusals(AUTHOR, member, named))(
    'OWNER-GRANT-001 FR-003: %s drafts nothing',
    async (_name, { grants, revocations, signed }) => {
      const w = world(grants, revocations);
      app = await boot(w.prisma, signed);
      const res = await create();
      expect([res.status, res.body.code]).toEqual([
        403,
        REFUSED_AT_THE_ROLE_GATE.has(_name)
          ? ROLE_REFUSED
          : ErrorCode.QUIZ_AUTHORITY_DENIED,
      ]);
      expect(w.quiz.tables.lms_quizzes).toHaveLength(0);
    },
  );
});

describe('LMS quiz authoring routes on a staff role grant (FR-073)', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  const policy = {
    max_score: '10',
    score_unit: 'points',
    score_precision: 0,
    scoring_policy_ref: 'scoring/v1',
    publication_policy_ref: 'publication/v1',
    timing_policy_ref: 'timing/v1',
    accommodation_policy_ref: uuid(0x77),
    attempt_policy_ref: 'attempt/v1',
    delivery_policy_ref: 'delivery/v1',
    integrity_policy_ref: 'integrity/v1',
    attempts_allowed: 1,
    explanation_policy: 'NEVER',
    duration_seconds: 600,
    opens_at: '2026-11-20T08:00:00Z',
    closes_at: '2026-11-20T17:00:00Z',
    opens_inclusive: true,
    closes_inclusive: false,
    local_timezone: 'Africa/Nairobi',
    calendar_version: 'calendar/v1',
  };

  const authoring = async (quizId: string) => {
    const http = () => request(app.getHttpServer());
    const base = `/lms/quizzes/${quizId}`;
    const answers = [
      await http()
        .patch(base)
        .send({ expected_row_version: 1, title: 'Renamed' }),
      await http()
        .put(`${base}/policies`)
        .send({ ...policy, intent_id: uuid(0x61) }),
      await http()
        .post(`${base}/questions`)
        .send({
          intent_id: uuid(0x62),
          question_type: 'TRUE_FALSE',
          prompt: 'Is half of four two?',
          points: '1',
          payload: { correct: true },
          accessibility: {},
        }),
      await http()
        .put(`${base}/questions/order`)
        .send({ intent_id: uuid(0x63), question_ids: [uuid(0x55)] }),
    ];
    return answers.map((response) => [response.status, response.body.code]);
  };

  it('FR-073 AS-R7-AC1: each authoring route admits the named holder and refuses without the named grant', async () => {
    const w = world([member, named]);
    app = await boot(w.prisma);
    await request(app.getHttpServer())
      .post('/lms/quizzes')
      .send({
        intent_id: uuid(0x98),
        title: 'Decimals',
        assessment_category_version: 'category/v1',
        class_id: CLASS_7A,
        subject_id: SUBJECT_X,
      })
      .expect(201);
    const quizId = String(w.quiz.tables.lms_quizzes[0].id);

    // Past both gates: not refused at the door, not answered "no such quiz",
    // and the body reached the service.
    for (const [status, code] of await authoring(quizId)) {
      expect(status).not.toBe(403);
      expect(['QUIZ_NOT_FOUND', 'VALIDATION.FIELD_INVALID']).not.toContain(
        code,
      );
    }

    const store = (
      w.prisma as unknown as { access_grants: { rows: { role: unknown }[] } }
    ).access_grants;
    store.rows.splice(
      store.rows.findIndex((row) => row.role === null),
      1,
    );
    expect(await authoring(quizId)).toEqual(
      Array(4).fill([404, 'QUIZ_NOT_FOUND']),
    );
  });
});
