/**
 * Feature 71 FR-004: an answer key is written on this session's own second
 * factor. Without it the write is refused and leaves the key free, so the same
 * intent runs once after the step-up. The real module, grant reader, guards and
 * replay interceptor run; only the database and sign-in are replaced.
 */
import 'reflect-metadata';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import {
  idempotencyKeyStore,
  sessionAssurance,
} from '../common/testing/idempotency-key-store.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  grantTables,
  namedGrant,
  type Signed,
  staffGrant,
  withPrincipalReads,
} from '../lms/lms-named-grant.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsModule } from './assessments.module';
import {
  createDraft,
  QuizWorld,
  serviceDriver,
  T,
  USER_TEACHER,
  uuid,
  X,
  Y,
} from './lms-quiz-acceptance.spec-helper';

const KEY_WRITE = 'lms.quiz.key.write';
const here = {
  tenant_id: T,
  organization_id: X,
  principal_id: USER_TEACHER,
};
const member = staffGrant(here);
const named = namedGrant(KEY_WRITE, here);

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

async function boot(
  prisma: object,
  signed: Partial<Signed> & { sessionId?: string } = {},
  labels: Record<string, unknown>[] = [],
) {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { sub: USER_TEACHER, tenant_id: T, ...signed };
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [AssessmentsModule],
    // The app's own global second-factor guard and replay interceptor.
    providers: [
      { provide: APP_GUARD, useClass: MfaPolicyGuard },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(withPrincipalReads(prisma, labels, { tenant: T, school: X }))
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  // Global guards run before the controller's sign-in: give them the session.
  app.use((req: { user?: object }, _res: unknown, next: () => void) => {
    req.user = { sub: USER_TEACHER, tenant_id: T, ...signed };
    next();
  });
  await app.init();
  return app;
}

describe('write an answer key with the second factor of the session', () => {
  let app: INestApplication;
  let quiz: QuizWorld;
  afterEach(async () => {
    await app.close();
    quiz.dispose();
  });

  async function question(grants: Record<string, unknown>[], enrolled = false) {
    const w = world(grants);
    quiz = w.quiz;
    const drive = serviceDriver(quiz);
    const quizId = await createDraft(quiz, drive);
    const added = await drive.addQuestion(USER_TEACHER, quizId, {
      intent_id: quiz.nextId(),
      question_type: 'TRUE_FALSE',
      prompt: 'True?',
      points: '1',
      payload: {},
      accessibility: { text_alternative: 'True?' },
    });
    const session = sessionAssurance(enrolled);
    Object.assign(w.prisma, {
      $queryRaw: session.read,
      idempotency_keys: idempotencyKeyStore(),
    });
    app = await boot(w.prisma, { sessionId: uuid(0x09) }, [
      { role: 'teacher', tenant_id: T, organization_id: X },
    ]);
    const keys = quiz.tables.lms_question_keys;
    const before = keys.length;
    const write = () =>
      request(app.getHttpServer())
        .put(`/lms/quizzes/${quizId}/keys/${added.id}`)
        .set('Idempotency-Key', uuid(0x07))
        .send({ intent_id: uuid(0x07), key_payload: { correct: true } });
    return { write, session, written: () => keys.length - before };
  }

  it.each([
    ['no factor yet: the handler asks', false, 'SECURITY.STEP_UP.REQUIRED'],
    ['a stale elevation: the global guard asks', true, 'MFA_REQUIRED'],
  ])('FR-004 %s, then the key is written once', async (_n, enrolled, code) => {
    const q = await question([member, named], enrolled);
    const asked = await q.write();
    expect([asked.status, asked.body.code, q.written()]).toEqual([
      403,
      code,
      0,
    ]);

    q.session.stepUp();
    const done = await q.write();
    expect(done.status).toBe(200);
    const again = await q.write();
    expect([again.status, again.body]).toEqual([200, done.body]);
    expect(q.written()).toBe(1);
  });

  it('FR-004: the factor does not carry a grant of the sibling school', async () => {
    const q = await question([
      member,
      namedGrant(KEY_WRITE, { ...here, organization_id: Y }),
    ]);
    q.session.stepUp();
    const res = await q.write();
    expect([res.status, res.body.code, q.written()]).toEqual([
      403,
      ErrorCode.KEY_ACCESS_DENIED,
      0,
    ]);
  });
});
