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
