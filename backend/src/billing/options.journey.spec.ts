/**
 * J081 over the whole way: real capability guard, real durable-mutation guard,
 * real replay interceptor and named approver. Sign-in and storage are fixtures.
 */
import type { INestApplication } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { intake } from './options-session.spec-helper';
import {
  tenant,
  school,
  grade,
  year,
  group,
  studentId,
  drafter,
  publisher,
  registrar,
  learner,
  world,
} from './options-world.spec-helper';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { OptionsController } from './options.controller';
import { OptionsService } from './options.service';

let app: INestApplication;
let now: ReturnType<typeof world>;
let identity: ReturnType<typeof intake>['identity'];
beforeEach(async () => {
  now = world();
  const session = intake(tenant, drafter, () => now.state.proof);
  identity = session.identity;
  const module = await Test.createTestingModule({
    controllers: [OptionsController],
    providers: [
      OptionsService,
      { provide: PrismaService, useValue: now.db },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      NamedApproverService,
      session.provider,
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(session.guard)
    .compile();
  app = module.createNestApplication({ logger: ['error'] });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterEach(() => app.close());

const send = (as: string, act: string, body: object, intent = randomUUID()) =>
  request(app.getHttpServer())
    .post(`/subject-options/${act}`)
    .set('x-as', as)
    .set('Idempotency-Key', intent)
    .send({ organizationId: school, intent_id: intent, ...body });

const selection = { id: randomUUID(), groupId: group, studentId };
const BODIES = {
  draft: {
    id: group,
    yearId: year,
    gradeId: grade,
    name: 'Arts',
    subjects: ['Art'],
    minimum: 1,
    maximum: 1,
    exclusions: [],
    prerequisites: [],
  },
  publish: { id: group, reason: 'Reviewed' },
  select: { ...selection, subjects: ['Art'] },
  propose: { ...selection, subjects: ['Art'] },
  confirm: { id: selection.id },
  withdraw: { id: selection.id },
};
const WHO = {
  draft: drafter,
  publish: publisher,
  select: registrar,
  propose: learner,
  confirm: registrar,
  withdraw: registrar,
};

const writes = ['draft', 'publish', 'select', 'confirm', 'withdraw'] as const;
it.each(writes)(
  '%s refuses missing, label-only, sibling, foreign and support authority',
  async (act) => {
    await send(learner, act, BODIES[act]).expect(403);
    identity.role = 'school_administrator';
    await send(learner, act, BODIES[act]).expect(403);
    delete identity.role;
    await send(WHO[act], act, {
      ...BODIES[act],
      organizationId: randomUUID(),
    }).expect(404);
    identity.tenant_id = randomUUID();
    await send(WHO[act], act, BODIES[act]).expect(403);
    delete identity.tenant_id;
    identity.impersonationSessionId = 'support';
    await send(WHO[act], act, BODIES[act]).expect(403);
    expect(now.db.$executeRaw).not.toHaveBeenCalled();
  },
);
it('refuses confirmation by the proposer even with a staff grant', async () => {
  now.state.submittedBy = registrar;
  await send(registrar, 'confirm', BODIES.confirm).expect(403);
  expect(now.state.enrolled.size).toBe(0);
});
it('withholds the proposal receipt once the learner link ends', async () => {
  const intent = randomUUID();
  await send(learner, 'propose', BODIES.propose, intent).expect(201);
  now.db.students.findFirst.mockResolvedValue(null);
  await send(learner, 'propose', BODIES.propose, intent).expect(403);
});
it.each(writes)(
  '%s requires current school duty even on replay',
  async (act) => {
    const intent = randomUUID();
    const submit = () => send(WHO[act], act, BODIES[act], intent);
    for (const proof of ['missing', 'expired']) {
      now.state.proof = proof;
      await submit()
        .expect(403)
        .expect(({ body }) =>
          expect(body.code).toBe('SECURITY.STEP_UP.REQUIRED'),
        );
      expect(now.db.$executeRaw).not.toHaveBeenCalled();
    }
    now.state.proof = 'fresh';
    await submit().expect(201);
    const effects = now.db.$executeRaw.mock.calls.length;
    await submit().expect(201);
    now.state.proof = 'expired';
    await submit().expect(403);
    now.state.proof = 'fresh';
    now.state.revoked = true;
    await submit().expect(403);
    expect(now.db.$executeRaw).toHaveBeenCalledTimes(effects);
  },
);
it.each(['select', 'propose', 'confirm'] as const)(
  '%s requires live grade membership',
  async (act) => {
    now.state.deleted = true;
    await send(WHO[act], act, BODIES[act]).expect(422);
    now.state.deleted = false;
    now.state.status = 'withdrawn';
    await send(WHO[act], act, BODIES[act]).expect(422);
    expect(now.state.enrolled.size).toBe(0);
    now.state.status = 'active';
    await send(WHO[act], act, BODIES[act]).expect(201);
  },
);
it('refuses publication replay after the nomination ends', async () => {
  const intent = randomUUID();
  await send(publisher, 'publish', BODIES.publish, intent).expect(201);
  now.state.nominated = false;
  await send(publisher, 'publish', BODIES.publish, intent).expect(403);
});
it('real named publisher locks series before checking version', async () => {
  await send(publisher, 'publish', BODIES.publish).expect(201);
  const lock = now.state.trace.findIndex((q) =>
    q.includes('school-option-series'),
  );
  expect(lock).toBeGreaterThanOrEqual(0);
  expect(
    now.state.trace.findIndex((q) => q.includes('coalesce(max(base_version')),
  ).toBeGreaterThan(lock);
});
it('runs from draft to a confirmed enrolment, and two confirmations at once enrol once', async () => {
  await send(drafter, 'draft', BODIES.draft).expect(201);
  await send(drafter, 'publish', BODIES.publish).expect(403);
  await send(publisher, 'publish', BODIES.publish).expect(201);
  await send(learner, 'propose', BODIES.propose).expect(201);
  expect(now.state.enrolled.size).toBe(0);
  await send(learner, 'confirm', BODIES.confirm).expect(403);
  const both = await Promise.all([
    send(registrar, 'confirm', BODIES.confirm),
    send(drafter, 'confirm', BODIES.confirm),
  ]);
  expect(both.map((res) => res.status).sort()).toEqual([201, 409]);
  expect([...now.state.enrolled]).toEqual(['Art']);
});

it.each(Object.keys(BODIES) as (keyof typeof BODIES)[])(
  '%s: the same key and content gives the first answer, other content is refused',
  async (act) => {
    const intent = randomUUID();
    const first = await send(WHO[act], act, BODIES[act], intent).expect(201);
    const writes = now.db.$executeRaw.mock.calls.length;
    const again = await send(WHO[act], act, BODIES[act], intent).expect(201);
    expect(again.body).toEqual(first.body);
    const other = await send(
      WHO[act],
      act,
      { ...BODIES[act], id: randomUUID() },
      intent,
    );
    expect([409, 422]).toContain(other.status);
    expect(now.db.$executeRaw.mock.calls.length).toBe(writes);
  },
);

it('J081-AC6 with no approver named answers the invitation and frees the key', async () => {
  const intent = randomUUID();
  now.state.nominated = false;
  await send(publisher, 'publish', BODIES.publish, intent)
    .expect(403)
    .expect(({ body }) =>
      expect(body.message).toBe('INVITE_AND_NAME_APPROVER'),
    );
  expect(now.db.$executeRaw).not.toHaveBeenCalled();
  now.state.nominated = true;
  await send(publisher, 'publish', BODIES.publish, intent).expect(201);
  const effects = now.db.$executeRaw.mock.calls.length;
  await send(publisher, 'publish', BODIES.publish, intent).expect(201);
  expect(now.db.$executeRaw).toHaveBeenCalledTimes(effects);
});

const written = () =>
  now.state.trace.filter((sql) => /^\s*(insert|update)\b/i.test(sql)).length;

describe('J081-AC8 authority and intent inside the write', () => {
  it.each(writes)(
    '%s: a grant that ends while the request waits refuses with no row and frees the key',
    async (act) => {
      const intent = randomUUID();
      now.state.onLock = () => {
        now.state.revoked = true;
      };
      await send(WHO[act], act, BODIES[act], intent).expect(403);
      expect(written()).toBe(0);
      now.state.onLock = null;
      now.state.revoked = false;
      await send(WHO[act], act, BODIES[act], intent).expect(201);
    },
  );
  it.each(writes)(
    '%s: a second factor that runs out during the wait refuses with no row and frees the key',
    async (act) => {
      const intent = randomUUID();
      now.state.onLock = () => {
        now.state.proof = 'expired';
      };
      await send(WHO[act], act, BODIES[act], intent)
        .expect(403)
        .expect(({ body }) =>
          expect(body.code).toBe('SECURITY.STEP_UP.REQUIRED'),
        );
      expect(written()).toBe(0);
      now.state.onLock = null;
      now.state.proof = 'fresh';
      await send(WHO[act], act, BODIES[act], intent).expect(201);
    },
  );
  it.each(Object.keys(BODIES) as (keyof typeof BODIES)[])(
    '%s: the act keeps its own intent, also under another key',
    async (act) => {
      const intent = randomUUID();
      const again = (body: object) =>
        send(WHO[act], act, body).send({
          organizationId: school,
          ...body,
          intent_id: intent,
        });
      await send(WHO[act], act, BODIES[act], intent).expect(201);
      const rows = written();
      await again(BODIES[act]).expect(201);
      expect(written()).toBe(rows);
      await again({ ...BODIES[act], id: randomUUID() })
        .expect(409)
        .expect(({ body }) => expect(body.message).toBe('INTENT_REUSED'));
      expect(written()).toBe(rows);
    },
  );
  it('a conflict the database aborted frees the key', async () => {
    const intent = randomUUID();
    now.db.$executeRaw.mockImplementationOnce(() => {
      throw new Prisma.PrismaClientKnownRequestError('aborted', {
        code: 'P2034',
        clientVersion: 'test',
      });
    });
    await send(drafter, 'draft', BODIES.draft, intent).expect(409);
    await send(drafter, 'draft', BODIES.draft, intent).expect(201);
  });
  it('an unknown failure keeps the key', async () => {
    const intent = randomUUID();
    now.db.$executeRaw.mockImplementationOnce(() => {
      throw new Error('connection lost');
    });
    await send(drafter, 'draft', BODIES.draft, intent).expect(500);
    await send(drafter, 'draft', BODIES.draft, intent).expect(409);
  });
});

describe('J081-AC8 a stored answer passes the live read', () => {
  it.each(['select', 'propose', 'confirm'] as const)(
    '%s: a replay after the selection is withdrawn is refused',
    async (act) => {
      const intent = randomUUID();
      await send(WHO[act], act, BODIES[act], intent).expect(201);
      await send(WHO[act], act, BODIES[act], intent).expect(201);
      await send(registrar, 'withdraw', { id: selection.id }).expect(201);
      await send(WHO[act], act, BODIES[act], intent)
        .expect(409)
        .expect(({ body }) => expect(body.message).toBe('SELECTION_WITHDRAWN'));
    },
  );
  it.each(writes)(
    '%s: a replay after the session second factor ends is refused',
    async (act) => {
      const intent = randomUUID();
      await send(WHO[act], act, BODIES[act], intent).expect(201);
      now.state.sessionEnded = true;
      await send(WHO[act], act, BODIES[act], intent)
        .expect(403)
        .expect(({ body }) =>
          expect(body.code).toBe('SECURITY.STEP_UP.REQUIRED'),
        );
    },
  );
  it('a stored answer is not given for another school', async () => {
    const intent = randomUUID();
    await send(drafter, 'draft', BODIES.draft, intent).expect(201);
    await send(
      drafter,
      'draft',
      { ...BODIES.draft, organizationId: randomUUID() },
      intent,
    )
      .expect(404)
      .expect(({ body }) => expect(body.id).toBeUndefined());
  });
});
