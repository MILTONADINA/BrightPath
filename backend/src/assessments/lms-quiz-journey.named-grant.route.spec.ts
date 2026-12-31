/**
 * Feature 70 FR-003 / AS-QG1: listing a quiz's attempts and granting an
 * extension are held by a named grant at the school. The real journey module,
 * adapter, reader and services run; only the database and sign-in are replaced.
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
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  grantTables,
  intent,
  namedGrant,
  refusals,
  type Signed,
  staffGrant,
  withPrincipalReads,
  denialsDuring,
} from '../lms/lms-named-grant.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { LmsQuizJourneyModule } from './lms-quiz-journey.module';
import { NamedLmsQuizJourneyGrants } from './named-lms-quiz-journey-grants';
import {
  ATTEMPT,
  attemptRow,
  mockPrisma,
  OTHER_SCHOOL,
  publicationRow,
  QUIZ,
  SCHOOL,
  TEACHER,
  TENANT,
} from './lms-quiz-journey.spec-helper';

const READ = 'lms.quiz.attempts_read';
const EXTEND = 'lms.attempt.extend';
const here = {
  tenant_id: TENANT,
  organization_id: SCHOOL,
  principal_id: TEACHER,
};
const member = staffGrant(here);
const named = (capability: string) => namedGrant(capability, here);

function world(
  grants: Record<string, unknown>[],
  revocations: Record<string, unknown>[] = [],
) {
  const { prisma, tx } = mockPrisma();
  tx.lms_quiz_publications.findFirst.mockResolvedValue(publicationRow());
  tx.lms_attempt_timing.findMany.mockResolvedValue([attemptRow()]);
  tx.lms_attempt_timing.findFirst.mockResolvedValue(attemptRow());
  tx.lms_attempt_extensions.findFirst.mockResolvedValue(null);
  tx.lms_attempt_extensions.create.mockResolvedValue({ id: 'ext-1' });
  tx.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-1' });
  const reader = grantTables(grants, revocations, {
    tenant: TENANT,
    person: TEACHER,
    schools: [SCHOOL, OTHER_SCHOOL],
  });
  Object.assign(prisma, reader);
  Object.assign(tx, reader);
  return { prisma, tx };
}

async function boot(
  prisma: object,
  signed: Partial<Signed> = {},
  labels: Record<string, unknown>[] = [],
) {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { sub: TEACHER, tenant_id: TENANT, ...signed };
      // Both schools are in the person's role scope: only the grant decides.
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [LmsQuizJourneyModule],
  })
    .overrideProvider(PrismaService)
    .useValue(
      withPrincipalReads(prisma, labels, { tenant: TENANT, school: SCHOOL }),
    )
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

describe('LMS quiz staff capabilities by named school grant (FR-003)', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  const list = () =>
    request(app.getHttpServer())
      .get(`/lms/quizzes/${QUIZ}/attempts`)
      .query({ organization_id: SCHOOL });
  const extend = () =>
    request(app.getHttpServer())
      .post(`/lms/attempts/${ATTEMPT}/extensions`)
      .set('Idempotency-Key', 'extend-1')
      .send({
        organization_id: SCHOOL,
        intent_id: intent(1),
        extra_seconds: 300,
        reason: 'power cut in the room',
      });

  it('OWNER-GRANT-001 FR-003 AS-QG1: a named grant lists the attempts of a published quiz', async () => {
    const w = world([member, named(READ)]);
    app = await boot(w.prisma);
    const res = await list();
    expect([res.status, res.body.items?.length]).toEqual([200, 1]);
  });

  it('OWNER-GRANT-001 FR-003 AS-QG1: a named grant records a reasoned extension', async () => {
    const w = world([member, named(EXTEND)]);
    app = await boot(w.prisma);
    const res = await extend();
    expect([res.status, res.body.code]).toEqual([201, undefined]);
    expect(w.tx.lms_attempt_extensions.create).toHaveBeenCalledTimes(1);
  });

  it.each(refusals(EXTEND, member, named(EXTEND)))(
    'OWNER-GRANT-001 FR-003 AS-QG1: %s is answered not found with no effect',
    async (_name, { grants, revocations, signed }) => {
      const w = world(grants, revocations);
      app = await boot(w.prisma, signed);
      const res = await extend();
      expect(res.status).toBe(404);
      expect(w.tx.lms_attempt_extensions.create).not.toHaveBeenCalled();
    },
  );
});

describe('LMS quiz publish and reconcile on a staff role grant (FR-073)', () => {
  afterEach(() => jest.restoreAllMocks());

  // The draft source is still unbound, so publish cannot complete for anyone;
  // the verdict refuses on the answer asked for here (publish service spec).
  it.each([true, false])(
    'FR-073 AS-R9-AC1: publish asks the capability for the staff member (held: %s)',
    async (held) => {
      const holds = jest.spyOn(NamedLmsQuizJourneyGrants.prototype, 'holds');
      const grants = held ? [member, named('lms.quiz.publish')] : [member];
      const app = await boot(world(grants).prisma);
      const res = await request(app.getHttpServer())
        .post(`/lms/quizzes/${QUIZ}/publish`)
        .set('Idempotency-Key', intent(7))
        .send({
          organization_id: SCHOOL,
          intent_id: intent(7),
          base_version: 1,
          window_opens_local: '2026-11-20T08:00',
          window_closes_local: '2026-11-20T17:00',
          timezone: 'Africa/Nairobi',
          calendar_version_id: intent(8),
        });
      await app.close();
      expect(res.body.code).not.toBe('OPERATION.NOT_PERMITTED');
      expect(holds).toHaveBeenCalledWith(
        { tenantId: TENANT, organizationId: SCHOOL },
        TEACHER,
        'lms.quiz.publish',
      );
      await expect(holds.mock.results[0]?.value).resolves.toBe(held);
    },
  );

  it('FR-073 AS-R9-AC1: reconcile admits its named holder and refuses without it', async () => {
    const send = async (grants: Record<string, unknown>[]) => {
      const app = await boot(world(grants).prisma);
      const res = await request(app.getHttpServer())
        .post(`/lms/attempts/${ATTEMPT}/reconcile`)
        .set('Idempotency-Key', intent(9))
        .send({ organization_id: SCHOOL, intent_id: intent(9) });
      await app.close();
      return [res.status, res.body.code as string | undefined];
    };
    // The holder reaches the attempt rule; without the grant there is no quiz.
    const [status] = await send([member, named('lms.attempt.reconcile')]);
    expect([400, 404]).not.toContain(status);
    expect((await send([member]))[0]).toBe(404);
  });
});

describe('LMS quiz staff routes answer every outsider alike', () => {
  const unknownSchool = 'c0000000-0000-4000-8000-00000000dead';
  const siblingLabel = {
    role: 'teacher',
    tenant_id: TENANT,
    organization_id: OTHER_SCHOOL,
  };
  const siblingGrant = staffGrant({ ...here, organization_id: OTHER_SCHOOL });
  const publish = {
    intent_id: intent(7),
    base_version: 1,
    window_opens_local: '2026-11-20T08:00',
    window_closes_local: '2026-11-20T17:00',
    timezone: 'Africa/Nairobi',
    calendar_version_id: intent(8),
  };

  it.each([
    ['get', `/lms/quizzes/${QUIZ}/attempts`, {}],
    ['post', `/lms/quizzes/${QUIZ}/publish`, publish],
    [
      'post',
      `/lms/attempts/${ATTEMPT}/extensions`,
      { intent_id: intent(1), extra_seconds: 60, reason: 'power cut' },
    ],
    ['post', `/lms/attempts/${ATTEMPT}/reconcile`, { intent_id: intent(9) }],
  ] as ['get' | 'post', string, Record<string, unknown>][])(
    '%s %s: one body for a sibling label, a sibling grant and an unknown school',
    async (method, path, body) => {
      const answer = async (
        grants: Record<string, unknown>[],
        labels: Record<string, unknown>[],
        organization_id: string,
      ) => {
        const app = await boot(world(grants).prisma, {}, labels);
        const call = request(app.getHttpServer())
          [method](path)
          .set('Idempotency-Key', 'alike-key-1');
        const res = await (method === 'get'
          ? call.query({ organization_id })
          : call.send({ ...body, organization_id }));
        await app.close();
        return [res.status, res.body as unknown];
      };
      const label = await answer([], [siblingLabel], SCHOOL);
      expect(label[0]).toBe(404);
      await expect(
        denialsDuring(() => answer([siblingGrant], [], SCHOOL)),
      ).resolves.toEqual({ result: label, denials: 1 });
      await expect(
        denialsDuring(() => answer([siblingGrant], [], unknownSchool)),
      ).resolves.toEqual({ result: label, denials: 1 });
    },
  );
});

describe('LMS quiz publish asks the capability before anything else (FR-003)', () => {
  // A replay and a first call: without the grant both answer "no such quiz",
  // and no publication, receipt or draft reason is read or shown.
  it.each([
    ['a first call', null],
    ['a replay of a stored publication', publicationRow()],
  ])(
    'FR-003: %s without the named grant is answered not found',
    async (_c, stored) => {
      const w = world([member]);
      w.tx.lms_quiz_publications.findFirst.mockResolvedValue(stored);
      const app = await boot(w.prisma);
      const res = await request(app.getHttpServer())
        .post(`/lms/quizzes/${QUIZ}/publish`)
        .set('Idempotency-Key', intent(7))
        .send({
          organization_id: SCHOOL,
          intent_id: intent(7),
          base_version: 1,
          window_opens_local: '2026-11-20T08:00',
          window_closes_local: '2026-11-20T17:00',
          timezone: 'Africa/Nairobi',
          calendar_version_id: intent(8),
        });
      await app.close();
      expect(res.status).toBe(404);
      expect(res.body.reasons ?? res.body.details).toBeUndefined();
      expect(w.tx.lms_quiz_publications.findFirst).not.toHaveBeenCalled();
      expect(w.tx.lms_quiz_publications.create).not.toHaveBeenCalled();
    },
  );
});
