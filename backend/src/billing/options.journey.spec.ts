/**
 * J081 over the whole way: real capability guard, real durable-mutation guard,
 * real replay interceptor. Only the sign-in, the database and the named
 * approver are stand-ins; the database answers by the statement it is sent.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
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

const [tenant, school, grade, year, group, studentId] = Array.from(
  { length: 6 },
  () => randomUUID(),
);
const [drafter, publisher, registrar, learner] = Array.from({ length: 4 }, () =>
  randomUUID(),
);
const staff = [drafter, publisher, registrar];

function keyStore() {
  type Stored = Record<string, unknown>;
  type Where = { key: string; response?: { equals: unknown } };
  const rows = new Map<string, Stored>();
  const hit = ({ key, response }: Where) => {
    const row = rows.get(key);
    if (!row || !response) return row;
    return JSON.stringify(row.response) === JSON.stringify(response.equals)
      ? row
      : undefined;
  };
  return {
    create: ({ data }: { data: Stored }) => {
      const key = data.key as string;
      if (rows.has(key))
        return Promise.reject(
          Object.assign(new Error('dup'), { code: 'P2002' }),
        );
      rows.set(key, { ...data });
      return Promise.resolve(data);
    },
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(rows.get(where.key) ?? null),
    update: ({ where, data }: { where: Where; data: Stored }) =>
      Promise.resolve(Object.assign(rows.get(where.key) as Stored, data)),
    updateMany: ({ where, data }: { where: Where; data: Stored }) => {
      const row = hit(where);
      if (row) Object.assign(row, data);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
    deleteMany: ({ where }: { where: Where }) => {
      const row = hit(where);
      if (row) rows.delete(where.key);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
  };
}

/** The rows the journey changes. */
function world() {
  const state = {
    submittedBy: learner,
    confirmedAt: null as Date | null,
    enrolled: new Set<string>(),
  };
  const answer = (strings: TemplateStringsArray): object[] => {
    const sql = strings.join('?');
    if (sql.includes('for update'))
      return [
        {
          student_id: studentId,
          draft_id: group,
          confirmed_at: state.confirmedAt,
          submitted_by: state.submittedBy,
          withdrawn_at: null,
        },
      ];
    if (sql.includes('coalesce(max(base_version')) return [{ version: 0 }];
    if (sql.includes('d.drafted_by,d.year_id'))
      return [
        {
          id: group,
          drafted_by: drafter,
          year_id: year,
          grade_id: grade,
          program_id: null,
          name: 'Arts',
          base_version: 0,
          minimum: 1,
          maximum: 1,
          subjects: ['Art'],
          exclusions: [],
          prerequisites: [],
        },
      ];
    if (sql.includes('select code,is_core'))
      return [{ code: 'Art', is_core: false }];
    if (sql.includes('select subject_code from school_option_choices'))
      return [{ subject_code: 'Art' }];
    if (sql.includes('select a.id from school_option_selections')) return [];
    return [{ id: year }];
  };
  const db = {
    idempotency_keys: keyStore(),
    students: {
      findFirst: jest.fn().mockResolvedValue({ profile_id: learner }),
    },
    student_subject_enrollments: {
      findMany: jest.fn().mockResolvedValue([]),
      // The active-enrolment unique index: a second insert returns nothing.
      createManyAndReturn: jest.fn(
        async ({ data }: { data: { subject_code: string }[] }) =>
          data
            .filter((row) => !state.enrolled.has(row.subject_code))
            .map(({ subject_code }) => {
              state.enrolled.add(subject_code);
              return { id: randomUUID(), subject_code };
            }),
      ),
    },
    $executeRaw: jest.fn(async () => 1),
    $queryRaw: jest.fn(async (strings: TemplateStringsArray) =>
      answer(strings),
    ),
    $transaction: async (work: (tx: object) => Promise<object>) => work(db),
    access_grants: {
      findMany: async ({ where }: { where: { principal_id: string } }) =>
        staff.includes(where.principal_id)
          ? [
              {
                id: school,
                organization_id: school,
                role: 'school_administrator',
              },
            ]
          : [],
    },
    access_grant_revocations: { findMany: async () => [] },
    schools: { findMany: async () => [] },
    organizations: {
      findMany: async () => [
        { id: school, type: 'school', is_active: true, archived_at: null },
      ],
    },
  };
  return { db, state };
}

let app: INestApplication;
let now: ReturnType<typeof world>;
beforeEach(async () => {
  now = world();
  const module = await Test.createTestingModule({
    controllers: [OptionsController],
    providers: [
      OptionsService,
      { provide: PrismaService, useValue: now.db },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      {
        provide: NamedApproverService,
        useValue: {
          isNamedApprover: async (_s: string, _f: string, person: string) =>
            person === publisher,
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: req.headers['x-as'], tenant_id: tenant };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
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
