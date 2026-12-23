import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { HrStaffAssignmentsController } from '../staff/hr-staff-assignments.controller';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { BoardingAssignmentsModule } from './boarding-assignments.module';
import { actorDormitoryGrants } from './boarding-placement-list.helper';
import { BoardingPlacementAssignmentsController } from './boarding-placement-assignments.controller';
import { BoardingWelfareAssignmentsController } from './boarding-welfare-assignments.controller';
import {
  BFF_TEST_HEADERS,
  signedReleaseGate,
} from './release-gate.spec-helper';

// The BFF cookie intake is outside this proof: one test header stands in for it.
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: {
    headers: Record<string, string | undefined>;
  }) => req.headers['x-test-channel'] === 'bff',
}));

/*
 * J122, J123, J164 (feature-30 FR-022) through the real routes: the real
 * modules, approver adapter, RolesGuard and release guards behind a signed test
 * manifest, on PGlite holding the whole migration chain. The person is admitted
 * by a nomination the issuer service stored. Only sign-in stands in: the
 * provider token cannot be verified here. This file reads supabase/, so it is a
 * repo-contract test (gate [84]). The boarding controllers are registered
 * because this runtime is a test one: a release build registers no
 * department-family controller until its family is admitted.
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
/** The person's live provider session. */
const sessionOf = (person: string) => person.replace(/^1/, '9');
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
    path: 'boarding/schools/:school/welfare-assignments',
    target: assignment('WELFARE_READ'),
    table: 'boarding_welfare_assignments' as const,
  },
  {
    item: 'J123',
    name: 'placement',
    path: 'boarding/schools/:school/placement-assignments',
    target: assignment('BOARDING_PLACE'),
    table: 'boarding_placement_assignments' as const,
  },
  {
    item: 'J164',
    name: 'staff',
    path: 'staff/schools/:school/hr-assignments',
    target: {
      employment_id: employment,
      kind: 'department',
      target_id: department,
    },
    table: 'hr_staff_assignments' as const,
  },
];

let server: ChildProcess;
let prisma: PrismaService;
let app: INestApplication;
let caller = named;
let previousNodeEnv: string | undefined;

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
  // The provider's own table, which the replay does not hold (SEC-059): a
  // production runtime admits only a subject whose session is in it.
  await prisma.$executeRaw`CREATE TABLE auth.sessions (id uuid PRIMARY KEY, user_id uuid NOT NULL, not_after timestamptz)`;
  for (const id of [issuer, named, unnamed, subject]) {
    const email = `${id}@example.invalid`;
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`INSERT INTO auth.sessions(id, user_id)
      VALUES (${sessionOf(id)}::uuid, ${id}::uuid)`;
    await prisma.$executeRaw`INSERT INTO public.users(id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${email}, 'Synthetic', 'Proof')`;
    await prisma.$executeRaw`INSERT INTO public.profiles(id, tenant_id, organization_id, status)
      VALUES (${id}::uuid, ${tenant}::uuid, ${school}::uuid, 'active')
      ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = EXCLUDED.tenant_id, organization_id = EXCLUDED.organization_id`;
    await prisma.user_roles.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        user_id: id,
        role: 'teacher',
      },
    });
  }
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

/** The real issuer stores one nomination of each family at the first school. */
async function nominate(): Promise<void> {
  await prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      principal_id: issuer,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role: 'school_administrator',
      granted_by: unnamed,
      operations: ['BP-GRANT-ISSUE-001'],
      effective_from: new Date('2000-01-01Z'),
      mfa_condition: 'NONE',
      intent_id: issuer,
      request_digest: 'test-digest',
      grant_key: 'test-key-issuer',
    },
  });
  const grants = new ApproverGrantsService(prisma);
  const from = new Date(Date.now() + 3000);
  const families = [
    'boarding.welfare_assignments',
    'boarding.placement_assignments',
    'employment.assignments',
  ] as const;
  for (const [index, family] of families.entries()) {
    await grants.issue(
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
        intentId: ref(50 + index),
        reason: 'School names an assignment approver',
        effectiveFrom: from,
        effectiveTo: new Date('2099-02-01Z'),
      },
    );
  }
  await sleep(Math.max(0, from.getTime() - Date.now()) + 500);
}

async function application(): Promise<INestApplication> {
  const gate = signedReleaseGate(
    [
      BoardingWelfareAssignmentsController,
      BoardingPlacementAssignmentsController,
      HrStaffAssignmentsController,
    ],
    tenant,
    school,
  );
  const signedIn: CanActivate = {
    canActivate: (context: ExecutionContext) =>
      Boolean(context.switchToHttp().getRequest<{ user?: object }>().user),
  };
  const module = await Test.createTestingModule({
    imports: [BoardingAssignmentsModule, HrStaffAssignmentsModule],
    providers: [
      // AppModule order: admission, then operation.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      ...gate.providers,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn)
    .compile();
  const nest = module.createNestApplication({ logger: ['error'] });
  nest.setGlobalPrefix('api/v1');
  // What authentication leaves on a request: the subject and its live snapshot.
  nest.use((req: object, _res: unknown, next: (error?: unknown) => void) => {
    Object.assign(req, {
      user: { sub: caller, tenant_id: tenant, sessionId: sessionOf(caller) },
    });
    requestAuthorizationSnapshot(prisma, req).then(() => next(), next);
  });
  nest.useGlobalPipes(new BrightPathValidationPipe());
  nest.useGlobalInterceptors(
    module.get(ReleaseAuthorityFenceInterceptor),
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
  await nominate();
  app = await application();
  previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
});

afterAll(async () => {
  if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnv;
  await app?.close();
  await prisma?.$disconnect();
  server.removeAllListeners('exit');
  const closed = new Promise<void>((done) => server.once('exit', () => done()));
  server.stdin!.end();
  await closed;
  jest.restoreAllMocks();
});

describe.each(items)('$item $name assignment routes', (entry) => {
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
      .set(BFF_TEST_HEADERS)
      .send(body());
  const read = (at: string) =>
    request(app.getHttpServer()).get(url(at)).set(BFF_TEST_HEADERS);
  const stored = async () =>
    (
      (await prisma[entry.table].findMany({
        where: { tenant_id: tenant },
        take: 10,
      })) as { organization_id: string }[]
    ).map((row) => row.organization_id);

  it('refuses a person the school did not name, and writes nothing', async () => {
    caller = unnamed;
    const refused = await decide(school);
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({
      error: { code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED' },
    });
    expect((await read(school)).status).toBe(403);
    await expect(stored()).resolves.toEqual([]);
  });

  // The role scope refuses here, before the nomination is read: a person with
  // roles in two schools has no single leaf school for the release gate. The
  // nomination's own school filter is proven by the G3.3 assignment rows.
  it('refuses the named person at a sibling school outside their role scope, and writes nothing', async () => {
    caller = named;
    // Not disclosed: the answer is the one a school that does not exist gets.
    const answer = await decide(sibling);
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect((await read(sibling)).status).toBe(404);
    await expect(stored()).resolves.toEqual([]);
  });

  it('admits the stored nomination: decides and reads at its school', async () => {
    caller = named;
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
  });

  it('a revocation today brings forward an ending scheduled for next month', async () => {
    caller = named;
    const before = await read(school);
    const [assignment] = (before.body as { data: { data: { id: string }[] } })
      .data.data;
    const revoke = (effective_from: string) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .set(BFF_TEST_HEADERS)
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

  it('a revocation also cancels a replacement that is scheduled and has not started', async () => {
    caller = named;
    const day = (ahead: number) =>
      new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
    const send = (extra: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .set(BFF_TEST_HEADERS)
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

  it('an assignment can be ended after its person is offboarded', async () => {
    caller = named;
    const day = (ahead: number) =>
      new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
    const send = (extra: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .set(BFF_TEST_HEADERS)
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
  it('replays the same intent to the same decision, and refuses a changed one', async () => {
    caller = named;
    const send = (payload: Record<string, unknown>) =>
      request(app.getHttpServer())
        .post(`${url(school)}/decisions`)
        .set(BFF_TEST_HEADERS)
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
});
