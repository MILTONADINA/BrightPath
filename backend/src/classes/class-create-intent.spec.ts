/**
 * Feature 31 AS-CI1..AS-CI5: POST /classes replay contract on the real route, with
 * the real role gate, contract guard and shared idempotency interceptor. Only
 * the session and the database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';

const YEAR = 'd0000000-0000-4000-8000-000000000001';
const GRADE = 'd0000000-0000-4000-8000-000000000002';
const INTENT = 'e0000000-0000-4000-8000-000000000001';
const OTHER_PERSON = 'c0000000-0000-4000-8000-000000000009';

class RouteModule {}
const route = {
  module: RouteModule,
  controllers: [ClassesController],
  providers: [
    ClassesService,
    { provide: ClassesGradeLevelsService, useValue: {} },
    { provide: PrismaService, useValue: {} },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
};

/** The shared store, with its primary key. */
function keyStore() {
  const rows = new Map<string, Row>();
  const is = (row: Row | undefined, response?: { equals: unknown }) =>
    !!row &&
    (!response ||
      JSON.stringify(row.response) === JSON.stringify(response.equals));
  type Where = { key: string; response?: { equals: unknown } };
  return {
    rows,
    create: ({ data }: { data: Row }) => {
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
    update: ({ where, data }: { where: Where; data: Row }) =>
      Promise.resolve(Object.assign(rows.get(where.key) as Row, data)),
    updateMany: ({ where, data }: { where: Where; data: Row }) => {
      const row = rows.get(where.key);
      if (!is(row, where.response)) return Promise.resolve({ count: 0 });
      Object.assign(row as Row, data);
      return Promise.resolve({ count: 1 });
    },
    deleteMany: ({ where }: { where: Where }) => {
      const hit = is(rows.get(where.key), where.response);
      if (hit) rows.delete(where.key);
      return Promise.resolve({ count: hit ? 1 : 0 });
    },
  };
}

let world: GrantWorld;
let keys: ReturnType<typeof keyStore>;
const apps: INestApplication[] = [];

async function appFor(user: Row = {}) {
  const app = await moduleOver(world, [route], user);
  app.useGlobalPipes(new BrightPathValidationPipe());
  apps.push(app);
  return app;
}

const administrator = (overrides: Row = {}) =>
  world.grant({
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
    ...overrides,
  });

const post = (
  app: INestApplication,
  body: Row = {},
  key: string | null = INTENT,
) => {
  const call = request(app.getHttpServer()).post('/classes');
  if (key) void call.set('Idempotency-Key', key);
  return call.send({
    intent_id: INTENT,
    name: 'Grade 4 East',
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    grade_level_id: GRADE,
    ...body,
  });
};

beforeEach(() => {
  world = grantWorld({
    academic_years: [{ id: YEAR, tenant_id: TENANT }],
    grade_levels: [{ id: GRADE, tenant_id: TENANT, organization_id: null }],
    profiles: [PERSON, OTHER_PERSON].map((id) => ({
      id,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    })),
  });
  keys = keyStore();
  world.db.idempotency_keys = keys;
  administrator();
});
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

it('AS-CI1 answers a repeat with the stored class and writes one', async () => {
  const app = await appFor();
  const first = await post(app);
  const again = await post(app);
  expect([first.status, again.status]).toEqual([201, 201]);
  expect(again.body).toEqual(first.body);
  expect(world.rows('classes')).toHaveLength(1);
  expect(world.rows('classes')[0]).not.toHaveProperty('intent_id');
  expect([...keys.rows.keys()][0].startsWith(`${TENANT}:`)).toBe(true);
});

it('AS-CI2 refuses the same intent with other content', async () => {
  const app = await appFor();
  await post(app);
  expect((await post(app, { name: 'Grade 4 West' })).status).toBe(409);
  expect(world.rows('classes')).toHaveLength(1);
});

it('AS-CI3 writes one class for two requests at the same time', async () => {
  // Hold the first write open so the second request arrives while it runs.
  const classes = world.db.classes as {
    create: (args: unknown) => Promise<unknown>;
  };
  const write = classes.create;
  classes.create = async (args) => {
    await new Promise((done) => setTimeout(done, 150));
    return write(args);
  };
  const app = await appFor();
  const both = await Promise.all([post(app), post(app)]);
  expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(world.rows('classes')).toHaveLength(1);
});

it('AS-CI4 does not give the stored class to another caller or school', async () => {
  administrator({ principal_id: OTHER_PERSON });
  administrator({ organization_id: SIBLING });
  const app = await appFor();
  await post(app);
  const other = await post(await appFor({ sub: OTHER_PERSON }));
  expect(PERSON).not.toBe(OTHER_PERSON);
  expect(other.status).toBe(409);
  expect((await post(app, { organization_id: SIBLING })).status).toBe(409);
  expect(world.rows('classes')).toHaveLength(1);
});

it('AS-CI5 refuses a create with no intent or no key', async () => {
  const app = await appFor();
  expect((await post(app, { intent_id: undefined })).status).toBe(400);
  expect((await post(app, {}, null)).status).toBe(400);
  expect(world.rows('classes')).toHaveLength(0);
});
