import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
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
 * BP-BOARDING-PLACE-001 through the real route: the school comes from the room
 * row under the caller's tenant. People hold access_grants rows only; only
 * SupabaseGuard is stubbed, for the session. This file reads supabase/, so it
 * is a repo-contract test (gate [84]). The route was unreachable for everyone
 * while it was @SkipRoles() with nothing setting the school scope.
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
const sibling = ref(3);
const otherTenant = ref(8);
const otherSchool = ref(9);
const learner = ref(31);
const secondLearner = ref(34);
const firstIntent = ref(70);
/** One dormitory with one room at each school. */
const places = [
  { tenant, school, dormitory: ref(20), room: ref(30) },
  { tenant, school: sibling, dormitory: ref(21), room: ref(32) },
  {
    tenant: otherTenant,
    school: otherSchool,
    dormitory: ref(22),
    room: ref(33),
  },
] as const;
const [home, away, foreign] = places;

let server: ChildProcess;
let prisma: PrismaService;
let app: INestApplication;
let caller = placer;
let impersonation: string | undefined;

/** A live teacher grant: how an invited staff member holds a school. */
function staffGrant(person: string) {
  return prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      principal_id: person,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role: 'teacher',
      granted_by: person === placer ? other : placer,
      operations: [...ROLE_CAPABILITIES.teacher],
      effective_from: new Date('2000-01-01Z'),
      mfa_condition: 'NONE',
      intent_id: randomUUID(),
      request_digest: 'test-digest',
      grant_key: `test-teacher-${person}`,
    },
  });
}

async function seed(): Promise<void> {
  for (const [id, slug] of [
    [tenant, 'placement-route'],
    [otherTenant, 'placement-route-other'],
  ]) {
    await prisma.tenants.create({
      data: {
        id,
        name: slug,
        type: 'school',
        slug,
        country_code: 'KE',
        status: 'active',
        subscription_status: 'active',
      },
    });
  }
  for (const place of places) {
    await prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: {
          id: place.school,
          tenant_id: place.tenant,
          name: place.school,
          type: 'school',
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: place.tenant,
          organization_id: place.school,
          name: place.school,
        },
      });
    });
  }
  for (const id of [placer, other]) {
    const email = `${id}@example.invalid`;
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`INSERT INTO public.users(id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${email}, 'Synthetic', 'Proof')`;
    await prisma.$executeRaw`INSERT INTO public.profiles(id, tenant_id, organization_id, status)
      VALUES (${id}::uuid, ${tenant}::uuid, ${school}::uuid, 'active')
      ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = EXCLUDED.tenant_id, organization_id = EXCLUDED.organization_id`;
  }
  await staffGrant(placer);
  await staffGrant(other);
  for (const place of places) {
    await prisma.$executeRaw`INSERT INTO public.dormitories(id, tenant_id, organization_id, name, capacity)
      VALUES (${place.dormitory}::uuid, ${place.tenant}::uuid, ${place.school}::uuid, 'Proof dormitory', 1)`;
    await prisma.$executeRaw`INSERT INTO public.dormitory_rooms(id, tenant_id, dormitory_id, room_number, capacity)
      VALUES (${place.room}::uuid, ${place.tenant}::uuid, ${place.dormitory}::uuid, 'R-1', 3)`;
  }
  for (const [id, admission] of [
    [learner, 'P-1'],
    [secondLearner, 'P-2'],
  ]) {
    await prisma.students.create({
      data: {
        id,
        tenant_id: tenant,
        organization_id: school,
        admission_number: admission,
        first_name: 'Synthetic',
        last_name: 'Learner',
      },
    });
  }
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
  // BOARDING_PLACE at home and at the sibling school, where the placer holds no
  // grant: the assignment alone must not admit there.
  for (const place of [home, away]) {
    await prisma.boarding_placement_assignments.create({
      data: {
        tenant_id: tenant,
        organization_id: place.school,
        dormitory_id: place.dormitory,
        staff_user_id: placer,
        capability: 'BOARDING_PLACE',
        granted_by: other,
        granted_at: new Date('2026-01-01Z'),
      },
    });
  }
}

async function application(): Promise<INestApplication> {
  const signedIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user?: object }>().user = {
        sub: caller,
        tenant_id: tenant,
        impersonationSessionId: impersonation,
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

const place = (roomId: string, changes: Record<string, string> = {}) =>
  request(app.getHttpServer())
    .post('/api/v1/boarding/placements')
    .send({
      intent_id: randomUUID(),
      learner_id: learner,
      room_id: roomId,
      bed_number: '1',
      start_date: '2026-02-01',
      reason: 'Proof placement',
      ...changes,
    });
const answer = (res: { status: number; body: unknown }) => ({
  status: res.status,
  refusal: (res.body as { error?: { message?: string } }).error?.message,
});
const placed = () =>
  prisma.bed_allocations.count({ where: { tenant_id: tenant } });
const notFound = { status: 404, refusal: 'Room not found' };

describe('BP-BOARDING-PLACE-001 placement route admission', () => {
  beforeEach(() => {
    caller = placer;
    impersonation = undefined;
  });

  it('AS-PR-AC2: a room of a sibling school is not found and nothing is written', async () => {
    expect(answer(await place(away.room))).toEqual(notFound);
    await expect(placed()).resolves.toBe(0);
  });

  it('AS-PR-AC3: a room of another tenant and a missing room are not found', async () => {
    expect(answer(await place(foreign.room))).toEqual(notFound);
    expect(answer(await place(ref(99)))).toEqual(notFound);
    await expect(placed()).resolves.toBe(0);
  });

  it('AS-PR-AC4: a support session is answered as for a missing room', async () => {
    impersonation = ref(98);
    expect(answer(await place(home.room))).toEqual(notFound);
    await expect(placed()).resolves.toBe(0);
  });

  it('AS-PR-AC5: staff of the school without BOARDING_PLACE are refused', async () => {
    caller = other;
    const refused = await place(home.room);
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({
      error: { code: 'BOARDING_CAPABILITY_REQUIRED' },
    });
    await expect(placed()).resolves.toBe(0);
  });

  it('AS-PR-AC1: a grant holder with BOARDING_PLACE places a learner', async () => {
    expect(answer(await place(home.room, { intent_id: firstIntent }))).toEqual({
      status: 201,
      refusal: undefined,
    });
    await expect(placed()).resolves.toBe(1);
  });

  // Placement state is for the holder of BOARDING_PLACE alone.
  it('AS-PR-AC6: staff without BOARDING_PLACE learn nothing about a learner', async () => {
    caller = other;
    const attempts = [
      // Already placed, unknown, placeable, and the first decision replayed.
      { learner_id: learner, bed_number: '2' },
      { learner_id: ref(35), bed_number: '2' },
      { learner_id: secondLearner, bed_number: '2' },
      { learner_id: learner, intent_id: firstIntent },
    ];
    const answers: { status: number; error: Record<string, unknown> }[] = [];
    for (const attempt of attempts) {
      const res = await place(home.room, attempt);
      const { error } = res.body as { error?: Record<string, unknown> };
      answers.push({
        status: res.status,
        error: { ...error, correlation_id: '-', request_id: '-' },
      });
    }

    expect(answers.map((a) => [a.status, a.error.code])).toEqual(
      attempts.map(() => [403, 'BOARDING_CAPABILITY_REQUIRED']),
    );
    for (const later of answers) expect(later).toEqual(answers[0]);
    await expect(placed()).resolves.toBe(1);
  });
});

// The end of a placement takes the rule of its creation. Grant-only callers.
describe('BP-BOARDING-PLACE-001 placement end admission', () => {
  const end = (id: string) =>
    request(app.getHttpServer())
      .post(`/api/v1/boarding/placements/${id}/end`)
      .send({ end_date: '2026-03-01' });
  const occupied = () =>
    prisma.bed_allocations.count({
      where: { tenant_id: tenant, status: 'occupied' },
    });
  let atHome: string;
  let atSibling: string;

  beforeAll(async () => {
    caller = placer;
    const made = await place(home.room, {
      learner_id: secondLearner,
      bed_number: '2',
    });
    atHome = (made.body as { data: { id: string } }).data.id;
    await prisma.students.create({
      data: {
        id: ref(36),
        tenant_id: tenant,
        organization_id: sibling,
        admission_number: 'P-3',
        first_name: 'Synthetic',
        last_name: 'Learner',
      },
    });
    const year = await prisma.academic_years.findFirstOrThrow({
      where: { tenant_id: tenant },
    });
    atSibling = (
      await prisma.bed_allocations.create({
        data: {
          tenant_id: tenant,
          student_id: ref(36),
          dormitory_room_id: away.room,
          dormitory_id: away.dormitory,
          academic_year_id: year.id,
          bed_number: '1',
          allocation_date: new Date('2026-02-01Z'),
          status: 'occupied',
        },
      })
    ).id;
  });

  it('AS-PR-AC8: without BOARDING_PLACE an existing and a missing placement answer alike', async () => {
    caller = other;
    const before = await occupied();
    for (const id of [atHome, atSibling, ref(99)]) {
      const res = await end(id);
      expect([res.status, res.body]).toMatchObject([
        403,
        { error: { code: 'BOARDING_CAPABILITY_REQUIRED' } },
      ]);
    }
    await expect(occupied()).resolves.toBe(before);
  });

  it('AS-PR-AC9: a sibling school placement is not found and stays', async () => {
    caller = placer;
    const before = await occupied();
    for (const id of [atSibling, ref(99)]) {
      expect(answer(await end(id))).toEqual({
        status: 404,
        refusal: 'Allocation not found',
      });
    }
    await expect(occupied()).resolves.toBe(before);
  });

  it('AS-PR-AC7: the grant holder with BOARDING_PLACE ends a placement', async () => {
    caller = placer;
    const before = await occupied();
    expect(answer(await end(atHome))).toEqual({
      status: 201,
      refusal: undefined,
    });
    await expect(occupied()).resolves.toBe(before - 1);
  });

  // Runs after AC7 has ended the placement in bed 2.
  it('AS-PR-AC12: a vacated bed is filled again in the same year', async () => {
    caller = placer;
    const before = await occupied();
    expect(
      answer(
        await place(home.room, { learner_id: secondLearner, bed_number: '2' }),
      ),
    ).toEqual({ status: 201, refusal: undefined });
    await expect(occupied()).resolves.toBe(before + 1);
  });

  it('AS-PR-AC10: the older allocation end route takes the same rule', async () => {
    const endOld = (id: string) =>
      request(app.getHttpServer())
        .post(`/api/v1/boarding/allocations/${id}/end`)
        .send({ endDate: '2026-03-01' });
    await prisma.students.create({
      data: {
        id: ref(37),
        tenant_id: tenant,
        organization_id: school,
        admission_number: 'P-4',
        first_name: 'Synthetic',
        last_name: 'Learner',
      },
    });
    const year = await prisma.academic_years.findFirstOrThrow({
      where: { tenant_id: tenant },
    });
    const { id: held } = await prisma.bed_allocations.create({
      data: {
        tenant_id: tenant,
        student_id: ref(37),
        dormitory_room_id: home.room,
        dormitory_id: home.dormitory,
        academic_year_id: year.id,
        bed_number: '9',
        allocation_date: new Date('2026-02-01Z'),
        status: 'occupied',
      },
    });
    const before = await occupied();

    // A role label that the old list admitted is not the duty.
    const label = await prisma.user_roles.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        user_id: other,
        role: 'school_admin',
      },
    });
    caller = other;
    for (const id of [held, ref(99)]) {
      const res = await endOld(id);
      expect([res.status, res.body]).toMatchObject([
        403,
        { error: { code: 'BOARDING_CAPABILITY_REQUIRED' } },
      ]);
    }
    await prisma.user_roles.delete({ where: { id: label.id } });

    caller = placer;
    expect(answer(await endOld(atSibling))).toEqual({
      status: 404,
      refusal: 'Allocation not found',
    });
    await expect(occupied()).resolves.toBe(before);
    expect(answer(await endOld(held))).toEqual({
      status: 201,
      refusal: undefined,
    });
    await expect(occupied()).resolves.toBe(before - 1);
  });

  // INV-VERIFY-024-CLASS: Enumerates every controller for one forbidden import.
  it('AS-PR-AC10: no controller imports the soft-delete cascade', () => {
    const src = resolve(__dirname, '..');
    const importers = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.controller.ts'))
      .filter((file) =>
        readFileSync(join(src, file), 'utf8').includes(
          'student-membership-release.helper',
        ),
      );
    expect(importers).toEqual([]);
  });
});

// RolesGuard still asks this route for a role label, so these callers hold one.
describe('BP-BOARDING-WELFARE-001 welfare event write order', () => {
  const label = (person: string) =>
    prisma.user_roles.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        user_id: person,
        role: 'teacher',
      },
    });
  const record = (learnerId: string) =>
    request(app.getHttpServer()).post('/api/v1/boarding/welfare-events').send({
      intent_id: randomUUID(),
      learner_id: learnerId,
      category: 'WELFARE_SUPPORT',
      detail: 'Proof note',
    });
  const events = () =>
    prisma.boarding_welfare_events.count({ where: { tenant_id: tenant } });

  beforeAll(async () => {
    await label(placer);
    await label(other);
    await prisma.boarding_welfare_assignments.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        dormitory_id: home.dormitory,
        staff_user_id: placer,
        capability: 'WELFARE_WRITE',
        granted_by: other,
        granted_at: new Date('2026-01-01Z'),
      },
    });
  });

  it('AS-WE-AC1: without WELFARE_WRITE an unknown and a real learner answer alike', async () => {
    caller = other;
    const answers: unknown[] = [];
    for (const id of [learner, ref(35)]) {
      const res = await record(id);
      answers.push(answer(res));
    }
    expect(answers).toEqual(
      [learner, ref(35)].map(() => ({
        status: 403,
        refusal: 'Welfare capability required for this learner',
      })),
    );
    await expect(events()).resolves.toBe(0);
  });

  it('AS-WE-AC1: the holder of WELFARE_WRITE still records', async () => {
    caller = placer;
    expect((await record(learner)).status).toBe(201);
    await expect(events()).resolves.toBe(1);
  });
});

// Last in the file: the PGlite socket closes after a constraint refusal.
describe('BP-BOARDING-PLACE-001 one live holder per bed', () => {
  it('AS-PR-AC12: the database refuses a second live holder of a bed', async () => {
    // Two live holders of one bed are still refused by the database itself.
    const row = await prisma.bed_allocations.findFirstOrThrow({
      where: { tenant_id: tenant, bed_number: '2', status: 'occupied' },
    });
    await expect(
      prisma.bed_allocations.create({
        data: {
          tenant_id: tenant,
          student_id: ref(36),
          dormitory_id: row.dormitory_id,
          dormitory_room_id: row.dormitory_room_id,
          academic_year_id: row.academic_year_id,
          bed_number: '2',
          allocation_date: row.allocation_date,
          status: 'active',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});
