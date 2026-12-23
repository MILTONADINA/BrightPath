/**
 * D17-HIRE on a real database: PGlite holding the whole committed migration
 * chain, the real PrismaService and driver adapter, and the real routes. Only
 * authentication is replaced. This file reads supabase/, so it is a
 * repo-contract test (gate [84]).
 */
import {
  ExecutionContext,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import request = require('supertest');
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { StaffHireModule } from './hire-existing-member.module';

const REPO = resolve(__dirname, '../../../..');
const SERVER = join(
  __dirname,
  '../../release-authority/testing/release-authority-pglite.server.mjs',
);

jest.setTimeout(300_000);

let server: ChildProcess;
let prisma: PrismaService;
let app: INestApplication;
let tenant: string;
let school: string;
let sibling: string;
let admin: string;

async function newSchool(): Promise<string> {
  const id = randomUUID();
  // A school leaf and its one profile must appear in the same transaction.
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id, tenant_id: tenant, name: 'School', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenant, organization_id: id, name: 'School' },
    });
  });
  return id;
}

/** One sign-in account of the tenant holding one live role grant at a school. */
async function person(
  organizationId: string,
  role: string,
  name: string,
): Promise<string> {
  const id = randomUUID();
  await prisma.$executeRaw`INSERT INTO auth.users (id) VALUES (${id}::uuid)`;
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenant,
      email: `${id}@example.test`,
      first_name: name,
      last_name: 'Test',
    },
  });
  await prisma.profiles.create({
    data: { id, tenant_id: tenant, full_name: name, status: 'active' },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: organizationId,
      scope_kind: 'SCHOOL',
      principal_id: id,
      role,
      operations: ['BP-GRANT-ISSUE-001'],
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'digest',
      grant_key: randomUUID(),
    },
  });
  return id;
}

beforeAll(async () => {
  server = spawn(process.execPath, [SERVER], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: {
      ...process.env,
      RELEASE_AUTHORITY_PGLITE_PROFILE: 'boot-sign-in',
      MIGRATIONS_DIR: join(REPO, 'supabase/migrations'),
      PGLITE_REPLAY_MODULE: join(
        REPO,
        'scripts/lib/pglite-whole-chain-replay.mjs',
      ),
    },
  });
  const port = await new Promise<number>((done, fail) => {
    server.once('exit', () => fail(new Error('PGlite server exited early')));
    createInterface({ input: server.stdout! }).once('line', (line) =>
      done((JSON.parse(line) as { port: number }).port),
    );
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  prisma = new PrismaService();
  await prisma.$connect();

  tenant = randomUUID();
  await prisma.tenants.create({
    data: {
      id: tenant,
      name: 'Institution',
      type: 'school',
      slug: tenant,
      country_code: 'KE',
    },
  });
  school = await newSchool();
  sibling = await newSchool();
  admin = await person(school, 'school_administrator', 'Ada');

  const module = await Test.createTestingModule({
    imports: [PrismaModule, StaffHireModule],
    providers: [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const r = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        r.user = { sub: r.headers['x-principal'], tenant_id: tenant };
        attachSnapshot(r, { assurance: 'aal2' } as Parameters<
          typeof attachSnapshot
        >[1]);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
  server.removeAllListeners('exit');
  const closed = new Promise<void>((done) => server.once('exit', () => done()));
  server.stdin!.end();
  await closed;
});

const hire = (userId: string, principal = admin) =>
  request(app.getHttpServer())
    .post(`/schools/${school}/staff-records`)
    .set('x-principal', principal)
    .set('Idempotency-Key', randomUUID())
    .send({ userId });

const answer = (r: { status: number; body: { code?: string } }) => ({
  status: r.status,
  code: r.body.code,
});

const rowsOf = (userId: string) =>
  prisma.staff.findMany({ where: { tenant_id: tenant, user_id: userId } });

it('[D17-HIRE-003 D17-HIRE-004] stores one row with no hire date, and refuses the second by code', async () => {
  const member = await person(school, 'teacher', 'Musa');
  expect((await hire(member)).status).toBe(201);
  expect(await rowsOf(member)).toEqual([
    expect.objectContaining({ organization_id: school, hire_date: null }),
  ]);
  expect(answer(await hire(member))).toEqual({
    status: 409,
    code: 'STAFF.RECORD.ALREADY_EXISTS',
  });
});

/** A leftover row the account holds somewhere: a school of any tenant. */
const staffRow = (
  userId: string,
  tenantId: string,
  organizationId: string,
  extra: { deleted_at?: Date } = {},
) =>
  prisma.staff.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      user_id: userId,
      staff_number: randomUUID(),
      employee_type: 'full_time',
      designation: 'Staff',
      gender: 'not_specified',
      phone: '',
      employment_status: 'active',
      ...extra,
    },
  });

it('[D17-HIRE-006] a person recorded at the sibling school is told of a transfer, with no school or id', async () => {
  const member = await person(school, 'teacher', 'Sia');
  await staffRow(member, tenant, sibling);
  const refused = await hire(member);
  expect(answer(refused)).toEqual({
    status: 409,
    code: 'STAFF.RECORD.OTHER_SCHOOL',
  });
  expect(JSON.stringify(refused.body)).toMatch(/institution.*transfer/i);
  expect(JSON.stringify(refused.body)).not.toContain(sibling);
  expect(await rowsOf(member)).toHaveLength(1);
});

it('[D17-HIRE-007] a row in another institution gives one neutral answer that names nothing', async () => {
  const outside = randomUUID();
  await prisma.tenants.create({
    data: {
      id: outside,
      name: 'Elsewhere',
      type: 'school',
      slug: outside,
      country_code: 'KE',
    },
  });
  const theirs = randomUUID();
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id: theirs, tenant_id: outside, name: 'S', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: outside, organization_id: theirs, name: 'S' },
    });
  });
  const working = await person(school, 'teacher', 'Wanja');
  const left = await person(school, 'teacher', 'Zuri');
  await staffRow(working, outside, theirs);
  await staffRow(left, outside, theirs, { deleted_at: new Date() });
  const warned = jest.spyOn(Logger.prototype, 'warn');
  const first = await hire(working);
  const second = await hire(left);
  expect(answer(first)).toEqual({
    status: 409,
    code: 'STAFF.HIRE.NOT_AVAILABLE',
  });
  expect(second.status).toBe(first.status);
  expect(second.body).toEqual(first.body);
  const said = JSON.stringify([first.body, warned.mock.calls]);
  for (const secret of [working, left, outside, theirs, school, tenant])
    expect(said).not.toContain(secret);
  expect(JSON.stringify(warned.mock.calls)).toContain(
    'staff_hire_not_available_total',
  );
  warned.mockRestore();
});

it('[D17-HIRE-005] an administrator cannot record themselves; another administrator can', async () => {
  expect(answer(await hire(admin))).toEqual({
    status: 403,
    code: 'STAFF.HIRE.SELF_REFUSED',
  });
  expect(await rowsOf(admin)).toEqual([]);
  const listed = await request(app.getHttpServer())
    .get(`/schools/${school}/staff-candidates`)
    .set('x-principal', admin);
  expect(
    (listed.body as { items: { userId: string }[] }).items.map((i) => i.userId),
  ).not.toContain(admin);
  const second = await person(school, 'school_administrator', 'Bea');
  expect((await hire(admin, second)).status).toBe(201);
});
