import { EmploymentRelationshipsReadService } from '../staff/employment-relationships-read.service';
import { ownDietScreen } from '../ux-journeys/record-screen-publication.helper';
import { BoardingDietLimitsModule } from './boarding-diet-limits.module';
import { summariseDeclaredDietLimits } from './boarding-diet-limit-summary.helper';
import {
  RECORD_SCREEN_APPROVER_LISTS,
  recordScreensPublishedTo,
} from '../ux-journeys/record-screen-publication.helper';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  type CanActivate,
  type ExecutionContext,
  type HttpException,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { BoardingAssignmentsModule } from './boarding-assignments.module';
import { actorDormitoryGrants } from './boarding-placement-list.helper';

/*
 * J122, J123, J164 (feature-30 FR-022, FR-073) for GRANT-ONLY people: no
 * user_roles row exists. Each person holds a live school role grant, and the
 * approver is named through the real issuer service. The routes run their real
 * modules, RolesGuard and approver adapter on PGlite holding the whole
 * migration chain; only SupabaseGuard is stubbed, for the session. This runtime
 * is a test one, so the release guards are not mounted and the boarding
 * controllers are registered. This file reads supabase/, so it is a
 * repo-contract test (gate [84]).
 *
 * RED today, and kept red: RolesGuard admits no person without a role row
 * until these routes opt in to the staff grant admission, and naming and the
 * approval check read membership from role rows (approver-grants schoolMember).
 */
const REPO = resolve(__dirname, '../../..');
const SERVER = join(
  __dirname,
  '../release-authority/testing/release-authority-pglite.server.mjs',
);

jest.setTimeout(300_000);

const ref = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = ref(1);
const school = ref(2);
const sibling = ref(3);
const issuer = ref(4);
const named = ref(5);
const unnamed = ref(6);
const subject = ref(7);
const staff = ref(21);
const dormitory = ref(20);
const employment = ref(40);
const department = ref(41);

const assignment = (capability: string) => ({
  dormitory_id: dormitory,
  staff_user_id: subject,
  capability,
});
const items = [
  {
    item: 'J122',
    name: 'welfare',
    ac: 'AS-BA',
    family: 'boarding.welfare_assignments' as const,
    path: 'boarding/schools/:school/welfare-assignments',
    target: assignment('WELFARE_READ'),
    unknown: [{ dormitory_id: ref(98) }, { staff_user_id: ref(97) }],
    table: 'boarding_welfare_assignments' as const,
  },
  {
    item: 'J123',
    name: 'placement',
    ac: 'AS-BA',
    family: 'boarding.placement_assignments' as const,
    path: 'boarding/schools/:school/placement-assignments',
    target: assignment('BOARDING_PLACE'),
    unknown: [{ dormitory_id: ref(98) }, { staff_user_id: ref(97) }],
    table: 'boarding_placement_assignments' as const,
  },
  {
    item: 'J164',
    name: 'staff',
    ac: 'AS-HA',
    family: 'employment.assignments' as const,
    path: 'staff/schools/:school/hr-assignments',
    target: {
      employment_id: employment,
      kind: 'department',
      target_id: department,
    },
    unknown: [{ employment_id: ref(98) }],
    table: 'hr_staff_assignments' as const,
  },
];

let server: ChildProcess;
let prisma: PrismaService;
let app: INestApplication;
let caller = named;
/** The provider session the request carries; its elevation is the step-up. */
const ELEVATED = 'assignment-session';
let session = ELEVATED;

/** A live school role grant: how an invited staff member holds a school. */
function roleGrant(
  person: string,
  role: 'teacher' | 'school_administrator',
  operations: readonly string[],
) {
  return prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      principal_id: person,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role,
      granted_by: person === issuer ? unnamed : issuer,
      operations: [...operations],
      effective_from: new Date('2000-01-01Z'),
      mfa_condition: 'NONE',
      intent_id: randomUUID(),
      request_digest: 'test-digest',
      grant_key: `test-${role}-${person}`,
    },
  });
}

async function seed(): Promise<void> {
  await prisma.tenants.create({
    data: {
      id: tenant,
      name: 'Assignment routes',
      type: 'school',
      slug: 'assignment-routes',
      country_code: 'KE',
      status: 'active',
      subscription_status: 'active',
    },
  });
  for (const id of [school, sibling]) {
    await prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: { id, tenant_id: tenant, name: id, type: 'school' },
      });
      await tx.schools.create({
        data: { tenant_id: tenant, organization_id: id, name: id },
      });
    });
  }
  for (const id of [issuer, named, unnamed, subject]) {
    const email = `${id}@example.invalid`;
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`INSERT INTO public.users(id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${email}, 'Synthetic', 'Proof')`;
    await prisma.$executeRaw`INSERT INTO public.profiles(id, tenant_id, organization_id, status, full_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${school}::uuid, 'active', 'Synthetic Proof')
      ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, status = 'active', tenant_id = EXCLUDED.tenant_id, organization_id = EXCLUDED.organization_id`;
    await roleGrant(id, 'teacher', ROLE_CAPABILITIES.teacher);
  }
  // The named approver, and the assignee who tries to decide for themselves,
  // passed a second factor in this session.
  await elevate(named);
  await elevate(subject);
  // The issuer may name approvers on a grant of its own.
  await roleGrant(issuer, 'school_administrator', ['BP-GRANT-ISSUE-001']);
  await prisma.$executeRaw`INSERT INTO public.staff
    (id, tenant_id, organization_id, user_id, staff_number, employee_type, designation, gender, phone, hire_date)
    VALUES (${staff}::uuid, ${tenant}::uuid, ${school}::uuid, ${subject}::uuid, 'S-1', 'teacher', 'Proof duty', 'other', '0000000000', '2026-01-01')`;
  await prisma.$executeRaw`INSERT INTO public.dormitories(id, tenant_id, organization_id, name, capacity)
    VALUES (${dormitory}::uuid, ${tenant}::uuid, ${school}::uuid, 'Proof dormitory', 1)`;
  await prisma.$executeRaw`INSERT INTO public.hr_employments
    (id, tenant_id, organization_id, staff_id, status, effective_from, current_version, intent_id, created_by)
    VALUES (${employment}::uuid, ${tenant}::uuid, ${school}::uuid, ${staff}::uuid, 'active', '2026-01-01', 1, ${ref(42)}::uuid, ${issuer}::uuid)`;
  await prisma.$executeRaw`INSERT INTO public.departments(id, tenant_id, organization_id, school_id, name, is_active)
    VALUES (${department}::uuid, ${tenant}::uuid, ${school}::uuid, ${school}::uuid, 'Proof department', true)`;
  await prisma.$executeRaw`INSERT INTO public.staff_departments(tenant_id, staff_id, department_id, joined_at)
    VALUES (${tenant}::uuid, ${staff}::uuid, ${department}::uuid, '2026-01-01')`;
}

async function elevate(person: string): Promise<void> {
  await prisma.$executeRaw`INSERT INTO public.bff_session_principals(user_id, epoch)
    VALUES (${person}::uuid, 0) ON CONFLICT (user_id) DO NOTHING`;
  await prisma.$executeRaw`INSERT INTO public.auth_mfa_elevations
    (subject_user_id, provider_session_id, factor_id, principal_epoch)
    SELECT ${person}::uuid, ${ELEVATED}, 'factor-1', epoch
      FROM public.bff_session_principals WHERE user_id = ${person}::uuid`;
}

async function application(): Promise<INestApplication> {
  // The session only: who signed in, for which tenant.
  const signedIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<{ user?: object }>().user = {
        sub: caller,
        tenant_id: tenant,
        sessionId: session,
      };
      return true;
    },
  };
  const module = await Test.createTestingModule({
    imports: [
      BoardingAssignmentsModule,
      HrStaffAssignmentsModule,
      BoardingDietLimitsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn)
    .compile();
  const nest = module.createNestApplication({ logger: ['error'] });
  nest.setGlobalPrefix('api/v1');
  nest.useGlobalPipes(new BrightPathValidationPipe());
  nest.useGlobalInterceptors(
    new IdempotencyInterceptor(prisma),
    new ResponseInterceptor(),
  );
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

/** One family's cases. AC1 is first: the later ones use its stored nomination. */
function assignmentCases(entry: (typeof items)[number]): void {
  const { family, ac } = entry;
  it(`${ac}-AC1: names a staff member of the school who holds only a role grant`, async () => {
    const from = new Date(Date.now() + 3000);
    const outcome = await new ApproverGrantsService(prisma)
      .issue(
        {
          tenantId: tenant,
          principalId: issuer,
          mfaVerified: true,
          impersonated: false,
        },
        {
          organizationId: school,
          personId: named,
          family,
          intentId: randomUUID(),
          reason: 'School names an assignment approver',
          effectiveFrom: from,
          effectiveTo: new Date('2099-02-01Z'),
        },
      )
      .then(
        () => 'named',
        (error: HttpException) => error.getResponse(),
      );
    expect(outcome).toBe('named');
    await sleep(Math.max(0, from.getTime() - Date.now()) + 500);
  });

  const url = (at: string) => `/api/v1/${entry.path.replace(':school', at)}`;
  const body = () => ({
    intent_id: randomUUID(),
    action: 'ISSUE',
    reason: 'School recorded assignment',
    evidence_ref: 'paper-1',
    evidence_provenance: 'School recorded nomination',
    effective_from: '2026-01-01',
    ...entry.target,
  });
  const decide = (at: string) =>
    request(app.getHttpServer())
      .post(`${url(at)}/decisions`)
      .send(body());
  const read = (at: string) => request(app.getHttpServer()).get(url(at));
  const stored = async () =>
    (
      (await prisma[entry.table].findMany({
        where: { tenant_id: tenant },
        take: 10,
      })) as { organization_id: string }[]
    ).map((row) => row.organization_id);

  // The decision asks this session's own second factor, read in the writing
  // transaction; the refusal wrote nothing and frees the key.
  it(`${entry.ac}-AC11: a decision without a live second factor asks for step-up and writes nothing`, async () => {
    caller = named;
    session = 'never-elevated';
    try {
      const refused = await decide(school);
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        error: { code: 'SECURITY.STEP_UP.REQUIRED' },
      });
    } finally {
      session = ELEVATED;
    }
    await expect(stored()).resolves.toEqual([]);
  });

  it(`${entry.ac}-AC2: refuses a person the school did not name, and writes nothing`, async () => {
    caller = unnamed;
    const refused = await decide(school);
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({
      error: { code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED' },
    });
    expect((await read(school)).status).toBe(403);
    await expect(stored()).resolves.toEqual([]);
  });

  it(`${entry.ac}-AC10: a person the school did not name cannot tell a real target from an unknown one`, async () => {
    caller = unnamed;
    const answers: unknown[] = [];
    for (const changes of [{}, ...entry.unknown]) {
      const res = await request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .send({ ...body(), ...changes });
      const { error } = res.body as { error?: Record<string, unknown> };
      answers.push({
        status: res.status,
        error: { ...error, correlation_id: '-', request_id: '-' },
      });
    }
    expect(answers[0]).toMatchObject({
      status: 403,
      error: { code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED' },
    });
    for (const other of answers) expect(other).toEqual(answers[0]);
    await expect(stored()).resolves.toEqual([]);
  });

  // feature-06 cross-scope rule: a grant holder gets the answer a label holder
  // gets, the same as for a school that does not exist, never a 403 that says
  // the school is there.
  it(`${entry.ac}-AC3: refuses the named person at a sibling school they hold no grant at, and writes nothing`, async () => {
    caller = named;
    // Control: a refusal of everybody would prove nothing about the sibling.
    expect((await read(school)).status).toBe(200);
    const unknown = ref(99);
    for (const act of [decide, read]) {
      const there = await act(sibling);
      const nowhere = await act(unknown);
      expect(there.status).toBe(404);
      expect(there.body).toMatchObject({
        error: { code: 'NOT_FOUND', message: 'School not found' },
      });
      // The whole error body but the two per-request ids, so no extra field
      // can tell the two schools apart.
      const { error } = there.body as { error: Record<string, unknown> };
      expect(nowhere.status).toBe(404);
      expect((nowhere.body as { error: object }).error).toEqual({
        ...error,
        correlation_id: expect.any(String) as string,
        request_id: expect.any(String) as string,
      });
    }
    await expect(stored()).resolves.toEqual([]);
  });

  it(`${entry.ac}-AC4: admits the stored nomination: decides and reads at its school`, async () => {
    caller = named;
    // The menu offers the screen to the named person, and to nobody else.
    const menu = (person: string) =>
      recordScreensPublishedTo(prisma, tenant, school, person);
    const screen = RECORD_SCREEN_APPROVER_LISTS[entry.family];
    await expect(menu(named)).resolves.toContain(screen);
    await expect(menu(unnamed)).resolves.not.toContain(screen);
    const issued = await decide(school);
    expect({ status: issued.status, body: issued.body }).toMatchObject({
      status: 201,
    });
    const history = await read(school);
    expect(history.status).toBe(200);
    expect(JSON.stringify(history.body)).toContain(
      (issued.body as { data: { id: string } }).data.id,
    );
    await expect(stored()).resolves.toEqual([school]);
    // J164: the employment record the school reads shows the assignment.
    if (entry.name === 'staff') {
      const record = await new EmploymentRelationshipsReadService(
        prisma,
        {} as never,
      ).findOne(
        tenant,
        { tenantWide: false, organizationIds: [school] },
        employment,
        [],
      );
      expect(record.assignments).toEqual([
        expect.objectContaining({ target_id: department }),
      ]);
    }
  });

  it(`${entry.ac}-AC11: a school administrator label without a nomination is refused`, async () => {
    caller = issuer;
    for (const path of [
      '',
      '/options?kind=' + (entry.name === 'staff' ? 'employment' : 'dormitory'),
    ]) {
      const read = await request(app.getHttpServer()).get(
        `${url(school)}${path}`,
      );
      expect(read.status).toBe(403);
    }
    const write = await request(app.getHttpServer())
      .post(`${url(school)}/decisions`)
      .set('X-Idempotency-Key', randomUUID())
      .send(body());
    expect(write.status).toBe(403);
  });

  it(`${entry.ac}-AC12: the named person picks every reference from a list of this school and reads names in the history`, async () => {
    caller = named;
    const list = async (query: string) => {
      const res = await request(app.getHttpServer()).get(
        `${url(school)}/options?${query}`,
      );
      expect({ status: res.status, body: res.body }).toMatchObject({
        status: 200,
      });
      return (
        res.body as { data: { data: { value: string; label: string }[] } }
      ).data.data;
    };
    const ids = (rows: { value: string }[]) => rows.map((row) => row.value);
    if (entry.name === 'staff') {
      expect(ids(await list('kind=employment'))).toEqual([employment]);
      expect(
        ids(await list(`kind=department&employment_id=${employment}`)),
      ).toEqual([department]);
    } else {
      expect(ids(await list('kind=staff'))).toContain(subject);
      expect(ids(await list('kind=dormitory'))).toEqual([dormitory]);
    }
    const history = await read(school);
    expect(history.body).toMatchObject({
      data: {
        data: [
          {
            who_name: 'Synthetic Proof',
            where_name:
              entry.name === 'staff' ? 'Proof department' : 'Proof dormitory',
          },
        ],
      },
    });
    for (const person of [unnamed, subject]) {
      caller = person;
      const refused = await request(app.getHttpServer()).get(
        `${url(school)}/options?kind=${entry.name === 'staff' ? 'employment' : 'staff'}`,
      );
      expect(refused.status).toBe(403);
    }
    caller = named;
    const elsewhere = await request(app.getHttpServer()).get(
      `${url(sibling)}/options?kind=${entry.name === 'staff' ? 'employment' : 'staff'}`,
    );
    expect(elsewhere.status).toBe(404);
  });

  it(`${entry.ac}-AC5: a revocation today brings forward an ending scheduled for next month`, async () => {
    caller = named;
    const before = await read(school);
    const [assignment] = (before.body as { data: { data: { id: string }[] } })
      .data.data;
    const revoke = (effective_from: string) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .send({
          ...body(),
          action: 'REVOKE',
          prior_id: assignment.id,
          effective_from,
        });
    const day = (ahead: number) =>
      new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
    const [today, nextMonth] = [day(0), day(30)];
    expect((await revoke(nextMonth)).status).toBe(201);

    expect((await revoke(today)).status).toBe(201);

    // The row is live for nobody who reads today's assignments.
    await expect(
      (prisma[entry.table] as typeof prisma.boarding_welfare_assignments).count(
        {
          where: {
            tenant_id: tenant,
            id: assignment.id,
            endings: { none: { effective_at: { lte: new Date() } } },
          },
        },
      ),
    ).resolves.toBe(0);
    const after = await read(school);
    expect(
      (after.body as { data: { data: { ending_at: string }[] } }).data.data[0]
        .ending_at,
    ).toContain(today);
    // Nothing later than the end in force can be appended: the end is earliest.
    expect((await revoke(nextMonth)).status).toBe(409);
  });

  it(`${entry.ac}-AC6: a revocation also cancels a replacement that is scheduled and has not started`, async () => {
    caller = named;
    const day = (ahead: number) =>
      new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
    const send = (extra: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .send({ ...body(), effective_from: day(0), ...extra });
    const accepted = async (extra: Record<string, unknown>) => {
      const res = await send(extra);
      expect({ status: res.status, body: res.body }).toMatchObject({
        status: 201,
      });
      return (res.body as { data: { id: string } }).data.id;
    };
    const replacement = (prior_id: string) =>
      accepted({ action: 'CORRECT', prior_id, effective_from: day(30) });
    const revoke = (prior_id: string) =>
      accepted({ action: 'REVOKE', prior_id });

    /** The history shows the replacement cancelled: who did it and when. */
    const cancelled = async (id: string) => {
      const res = await read(school);
      const rows = (res.body as { data: { data: Record<string, unknown>[] } })
        .data.data;
      const row = rows.find((item) => item.id === id);
      expect(row).toMatchObject({ ending_recorded_by: named });
      expect(String(row?.ending_at)).toContain(day(0));
      expect(String(row?.ending_recorded_at)).toContain(day(0));
    };

    // Revoking the running assignment cancels its scheduled replacement.
    const first = await accepted({});
    const second = await replacement(first);
    await revoke(first);
    await cancelled(second);
    // The scheduled replacement can also be revoked itself, before it starts.
    const third = await accepted({});
    const fourth = await replacement(third);
    await revoke(fourth);
    await cancelled(fourth);
    await revoke(third);

    // Past the replacements' start date, the person holds nothing.
    const later = new Date(Date.now() + 40 * 86_400_000);
    jest.useFakeTimers({
      now: later,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    try {
      if (entry.name === 'staff') {
        await expect(
          prisma.hr_staff_assignments.count({
            where: {
              tenant_id: tenant,
              effective_from: { lte: new Date() },
              endings: { none: { effective_at: { lte: new Date() } } },
            },
          }),
        ).resolves.toBe(0);
      } else {
        const held = await actorDormitoryGrants(prisma, tenant, subject, {
          tenantWide: false,
          organizationIds: [school],
        });
        const map = entry.name === 'welfare' ? held.welfareRead : held.place;
        expect([...map.keys()]).toEqual([]);
      }
    } finally {
      jest.useRealTimers();
    }
  });

  it(`${entry.ac}-AC7: an assignment can be ended after its person is offboarded`, async () => {
    caller = named;
    const day = (ahead: number) =>
      new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
    const send = (extra: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .send({ ...body(), effective_from: day(0), ...extra });
    const id = (res: { body: unknown }) =>
      (res.body as { data: { id: string } }).data.id;
    const assigned = await send({});
    expect(assigned.status).toBe(201);
    const replacement = await send({
      action: 'CORRECT',
      prior_id: id(assigned),
      effective_from: day(30),
    });
    expect(replacement.status).toBe(201);

    // As offboarding leaves the row: a tombstone and a terminated state.
    await prisma.$executeRaw`UPDATE public.staff
      SET deleted_at = now(), employment_status = 'terminated' WHERE id = ${staff}::uuid`;
    try {
      // Creating or replacing still needs a live staff member.
      expect((await send({})).status).toBe(404);
      expect(
        (await send({ action: 'CORRECT', prior_id: id(replacement) })).status,
      ).toBe(404);

      const revoked = await send({
        action: 'REVOKE',
        prior_id: id(assigned),
      });
      expect({ status: revoked.status, body: revoked.body }).toMatchObject({
        status: 201,
      });

      const rows = (
        (await read(school)).body as {
          data: { data: Record<string, unknown>[] };
        }
      ).data.data;
      for (const decision of [assigned, replacement]) {
        const row = rows.find((item) => item.id === id(decision));
        expect(row).toMatchObject({ ending_recorded_by: named });
        expect(String(row?.ending_at)).toContain(day(0));
        expect(String(row?.ending_recorded_at)).toContain(day(0));
      }
      // Nothing of this person's stays live for the family.
      const at = new Date(Date.now() + 40 * 86_400_000);
      await expect(
        (
          prisma[entry.table] as typeof prisma.boarding_welfare_assignments
        ).count({
          where: {
            tenant_id: tenant,
            id: { in: [id(assigned), id(replacement)] },
            endings: { none: { effective_at: { lte: at } } },
          },
        }),
      ).resolves.toBe(0);
    } finally {
      await prisma.$executeRaw`UPDATE public.staff
        SET deleted_at = NULL, employment_status = 'active' WHERE id = ${staff}::uuid`;
    }
  });

  // The stored decision is what a retry is compared with, field by field.
  it(`${entry.ac}-AC8: replays the same intent to the same decision, and refuses a changed one`, async () => {
    caller = named;
    const send = (payload: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .send(payload);
    const day = new Date().toISOString().slice(0, 10);
    const issue = { ...body(), effective_from: day };
    const issued = await send(issue);
    expect(issued.status).toBe(201);
    const id = (issued.body as { data: { id: string } }).data.id;
    const revoke = {
      ...body(),
      action: 'REVOKE',
      prior_id: id.toUpperCase(),
      effective_from: day,
    };
    const revoked = await send(revoke);
    expect(revoked.status).toBe(201);
    // A staff revocation's receipt also says when the assignment ends.
    if (entry.name === 'staff')
      expect(
        String(
          (revoked.body as { data: { effective_at?: string } }).data
            .effective_at,
        ),
      ).toContain(day);
    for (const [payload, first] of [
      [issue, issued],
      [revoke, revoked],
    ] as const) {
      const again = await send(payload);
      expect([again.status, (again.body as { data: object }).data]).toEqual([
        201,
        (first.body as { data: object }).data,
      ]);
      for (const changed of [
        { reason: 'another reason' },
        { evidence_ref: 'paper-2' },
        { evidence_provenance: 'another provenance' },
      ]) {
        expect((await send({ ...payload, ...changed })).status).toBe(409);
      }
    }
  });

  // feature-30 FR-037 and the row: nobody approves their own item. The assignee
  // is a named approver too, so only the self check can refuse them.
  it(`${entry.ac}-AC9: a named approver cannot decide their own assignment`, async () => {
    const day = new Date().toISOString().slice(0, 10);
    const send = (extra: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .send({ ...body(), effective_from: day, ...extra });
    const name = (personId: string, effectiveFrom: Date) =>
      new ApproverGrantsService(prisma).issue(
        {
          tenantId: tenant,
          principalId: issuer,
          mfaVerified: true,
          impersonated: false,
        },
        {
          organizationId: school,
          personId,
          family: entry.family,
          intentId: randomUUID(),
          reason: 'School names an assignment approver',
          effectiveFrom,
          effectiveTo: new Date('2099-02-01Z'),
        },
      );
    const from = new Date(Date.now() + 3000);
    await expect(name(issuer, from)).rejects.toMatchObject({
      response: { code: 'APPROVER_SELF_NAMING' },
    });
    await name(subject, from);
    await sleep(Math.max(0, from.getTime() - Date.now()) + 500);
    // Someone else's decision, for the assignee to try to correct or revoke.
    caller = named;
    const issued = await send({});
    expect({ status: issued.status, body: issued.body }).toMatchObject({
      status: 201,
    });
    const { id } = (issued.body as { data: { id: string } }).data;
    const written = async () => ({
      rows: (await stored()).length,
      history: JSON.stringify(
        ((await read(school)).body as { data: object }).data,
      ),
    });
    const before = await written();

    caller = subject;
    for (const attempt of [
      {},
      { action: 'CORRECT', prior_id: id },
      { action: 'REVOKE', prior_id: id },
    ]) {
      const refused = await send(attempt);
      expect({ status: refused.status, body: refused.body }).toMatchObject({
        status: 403,
        body: { error: { code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' } },
      });
    }

    caller = named;
    await expect(written()).resolves.toEqual(before);
  });

  it(`${entry.ac}-AC13: a refusal before the first write frees the Idempotency-Key`, async () => {
    caller = named;
    const rows = (
      (await read(school)).body as {
        data: { data: { id: string; ending_at: string | null }[] };
      }
    ).data.data;
    const live = rows.find((row) => row.ending_at === null);
    const key = randomUUID();
    const payload = {
      ...body(),
      action: 'REVOKE',
      prior_id: live?.id,
      effective_from: new Date().toISOString().slice(0, 10),
    };
    const send = () =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .set('X-Idempotency-Key', key)
        .send(payload);
    session = 'never-elevated';
    try {
      expect((await send()).status).toBe(403);
    } finally {
      session = ELEVATED;
    }
    const saved = await send();
    expect({ status: saved.status, body: saved.body }).toMatchObject({
      status: 201,
    });
  });
}

describe('BP-BOARDING-WELFARE-001 FR-019 J122 welfare assignment routes', () => {
  assignmentCases(items[0]);
});
describe('BP-BOARDING-PLACE-001 FR-020 J123 placement assignment routes', () => {
  assignmentCases(items[1]);
});
describe('BP-EMPLOYMENT-TERMS-001 FR-018 J164 staff assignment routes', () => {
  assignmentCases(items[2]);
});

describe('BP-BOARDING-CUSTODY-001 FR-014 J090 diet limit routes', () => {
  const guardian = ref(60);
  const record = ref(61);
  const learner = ref(62);

  beforeAll(async () => {
    const email = `${guardian}@example.invalid`;
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${guardian}::uuid)`;
    await prisma.$executeRaw`INSERT INTO public.users(id, tenant_id, email, first_name, last_name)
      VALUES (${guardian}::uuid, ${tenant}::uuid, ${email}, 'Synthetic', 'Guardian')`;
    await prisma.students.create({
      data: {
        id: learner,
        tenant_id: tenant,
        organization_id: school,
        admission_number: 'D-1',
        first_name: 'Synthetic',
        last_name: 'Learner',
      },
    });
    await prisma.guardians.create({
      data: {
        id: record,
        tenant_id: tenant,
        user_id: guardian,
        first_name: 'Synthetic',
        last_name: 'Guardian',
        phone_primary: '0000000000',
      },
    });
    await prisma.student_guardians.create({
      data: {
        tenant_id: tenant,
        student_id: learner,
        guardian_id: record,
        relationship: 'parent',
      },
    });
  });

  it('J090-AC1: a guardian opens it from the menu, declares, and the kitchen view counts it', async () => {
    caller = guardian;
    const screen = (person: string) =>
      ownDietScreen(prisma, tenant, school, person);
    await expect(screen(guardian)).resolves.toEqual([
      'boarding.diet_limit.list',
    ]);
    await expect(screen(unnamed)).resolves.toEqual([]);
    const picked = await request(app.getHttpServer()).get(
      '/api/v1/boarding/diet-limits/learners',
    );
    expect(picked.body).toMatchObject({
      data: { data: [{ id: learner, name: 'Synthetic Learner' }] },
    });
    const key = randomUUID();
    const limit = {
      intent_id: randomUUID(),
      learner_id: learner,
      diet_limit: 'No pork',
    };
    const declare = () =>
      request(app.getHttpServer())
        .post('/api/v1/boarding/diet-limits')
        .set('X-Idempotency-Key', key)
        .send(limit);
    const declared = await declare();
    expect({ status: declared.status, body: declared.body }).toMatchObject({
      status: 201,
    });
    const kitchen = () =>
      summariseDeclaredDietLimits(prisma, tenant, {
        tenantWide: false,
        organizationIds: [school],
      });
    await expect(kitchen()).resolves.toEqual([{ type: 'No pork', count: 1 }]);
    caller = unnamed;
    const stranger = await request(app.getHttpServer()).get(
      `/api/v1/boarding/diet-limits?learner_id=${learner}`,
    );
    expect(stranger.status).toBe(404);
  });
});
