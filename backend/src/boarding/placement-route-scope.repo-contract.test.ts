import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { BoardingModule } from './boarding.module';

/*
 * BP-BOARDING-PLACE-001 through the real route. The person holds everything a
 * placement can ask for: a school role grant, a role label and BOARDING_PLACE
 * for the dormitory. Only SupabaseGuard is stubbed, for the session. This file
 * reads supabase/, so it is a repo-contract test (gate [84]).
 *
 * RED today, and kept red: the route is @SkipRoles(), RolesGuard returns before
 * it sets the school scope, and the service reads no scope as no school.
 */
const REPO = resolve(__dirname, '../../..');
const SERVER = join(
  __dirname,
  '../release-authority/testing/release-authority-pglite.server.mjs',
);

jest.setTimeout(300_000);

const ref = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = ref(1);
const school = ref(2);
const placer = ref(5);
const other = ref(6);
const dormitory = ref(20);
const room = ref(30);
const learner = ref(31);

let server: ChildProcess;
let prisma: PrismaService;
let app: INestApplication;

async function seed(): Promise<void> {
  await prisma.tenants.create({
    data: {
      id: tenant,
      name: 'Placement route',
      type: 'school',
      slug: 'placement-route',
      country_code: 'KE',
      status: 'active',
      subscription_status: 'active',
    },
  });
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id: school, tenant_id: tenant, name: 'School', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenant, organization_id: school, name: 'School' },
    });
  });
  for (const id of [placer, other]) {
    const email = `${id}@example.invalid`;
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`INSERT INTO public.users(id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${email}, 'Synthetic', 'Proof')`;
    await prisma.$executeRaw`INSERT INTO public.profiles(id, tenant_id, organization_id, status)
      VALUES (${id}::uuid, ${tenant}::uuid, ${school}::uuid, 'active')
      ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = EXCLUDED.tenant_id, organization_id = EXCLUDED.organization_id`;
  }
  await prisma.user_roles.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      user_id: placer,
      role: 'teacher',
    },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      principal_id: placer,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role: 'teacher',
      granted_by: other,
      operations: [...ROLE_CAPABILITIES.teacher],
      effective_from: new Date('2000-01-01Z'),
      mfa_condition: 'NONE',
      intent_id: randomUUID(),
      request_digest: 'test-digest',
      grant_key: 'test-teacher-placer',
    },
  });
  await prisma.$executeRaw`INSERT INTO public.dormitories(id, tenant_id, organization_id, name, capacity)
    VALUES (${dormitory}::uuid, ${tenant}::uuid, ${school}::uuid, 'Proof dormitory', 1)`;
  await prisma.$executeRaw`INSERT INTO public.dormitory_rooms(id, tenant_id, dormitory_id, room_number, capacity)
    VALUES (${room}::uuid, ${tenant}::uuid, ${dormitory}::uuid, 'R-1', 1)`;
  await prisma.students.create({
    data: {
      id: learner,
      tenant_id: tenant,
      organization_id: school,
      admission_number: 'P-1',
      first_name: 'Synthetic',
      last_name: 'Learner',
    },
  });
  await prisma.academic_years.create({
    data: {
      tenant_id: tenant,
      name: 'Proof year',
      start_date: new Date('2026-01-01Z'),
      end_date: new Date('2026-12-31Z'),
      status: 'active',
      is_current: true,
    },
  });
  await prisma.boarding_placement_policy_versions.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      version: 1,
      inclusive_placement_review: false,
      safeguarding_review_required: false,
      configured_by: other,
      intent_id: randomUUID(),
    },
  });
  await prisma.boarding_placement_assignments.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      dormitory_id: dormitory,
      staff_user_id: placer,
      capability: 'BOARDING_PLACE',
      granted_by: other,
      granted_at: new Date('2026-01-01Z'),
    },
  });
}

async function application(): Promise<INestApplication> {
  const signedIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user?: object }>().user = {
        sub: placer,
        tenant_id: tenant,
      };
      return true;
    },
  };
  const module = await Test.createTestingModule({ imports: [BoardingModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn)
    .compile();
  const nest = module.createNestApplication({ logger: ['error'] });
  nest.setGlobalPrefix('api/v1');
  nest.useGlobalPipes(new BrightPathValidationPipe());
  nest.useGlobalInterceptors(new ResponseInterceptor());
  await nest.init();
  return nest;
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
  await seed();
  app = await application();
});

afterAll(async () => {
  await app?.close();
  await prisma?.$disconnect();
  server.removeAllListeners('exit');
  const closed = new Promise<void>((done) => server.once('exit', () => done()));
  server.stdin!.end();
  await closed;
});

it('POST /boarding/placements places a learner for a person who holds BOARDING_PLACE', async () => {
  const placed = await request(app.getHttpServer())
    .post('/api/v1/boarding/placements')
    .send({
      intent_id: randomUUID(),
      learner_id: learner,
      room_id: room,
      bed_number: '1',
      start_date: '2026-02-01',
      reason: 'Proof placement',
    });

  const { error } = placed.body as { error?: { message?: string } };
  expect({ status: placed.status, refusal: error?.message }).toEqual({
    status: 201,
    refusal: undefined,
  });
  await expect(
    prisma.bed_allocations.count({
      where: { tenant_id: tenant, student_id: learner },
    }),
  ).resolves.toBe(1);
});
