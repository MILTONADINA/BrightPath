/**
 * Feature 85 stored school grants (b1231 AC1 to AC5), over HTTP from an empty
 * school: only its administrator's appointment is seeded. The staff role and the
 * named grant are written by the product routes. RolesGuard, the admission guard
 * and the one capability reader are real; only SupabaseGuard (who is signed in)
 * and the step-up record of the administrator's own session are stood in.
 */
import { randomUUID } from 'node:crypto';
import {
  ExecutionContext,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ADMIN,
  END,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import * as intake from '../auth/bff-request-intake.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import { SchoolCapabilityGrantsController } from '../school-capability-grants/school-capability-grants.controller';
import { SchoolCapabilityGrantsService } from '../school-capability-grants/school-capability-grants.service';
import { heldTertiaryAttendance } from './tertiary-attendance-held.helper';
import { TertiaryAttendanceModule } from './tertiary-attendance.module';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';
import { DisabledTertiaryAttendanceStore } from './tertiary-attendance-store.port';

const READ = 'tertiary.attendance.roster.read';
const CORRECT = 'tertiary.attendance.session.correct';
const OFFERING = '40000000-0000-4000-8000-000000000001';
const RECORD = '50000000-0000-4000-8000-000000000001';

/** The dates a JSON round trip turned into text. */
const revive = (where: object): object =>
  JSON.parse(JSON.stringify(where), (_key, value: unknown) =>
    typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)
      ? new Date(value)
      : value,
  ) as object;

let app: INestApplication;
let w: ReturnType<typeof world>;
let store: jest.SpyInstance;

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  jest.spyOn(intake, 'hasValidatedBffPrincipal').mockReturnValue(true);
  w = world();
  // An empty school: no role label for anyone, only the administrator's grant.
  w.db.user_roles.rows.splice(0);
  const webSession = randomUUID();
  Object.assign(w.db, {
    session_elevations: {
      findFirst: () => Promise.resolve({ id: 'step-up' }),
    },
    session_reauth_proofs: {
      findFirst: () =>
        Promise.resolve({ authenticated_at: new Date(), method: 'password' }),
    },
    students: { findMany: () => Promise.resolve([]) },
  });
  // The operational-school filter is read for its tenant and school only.
  Object.assign(w.db.organizations, {
    findFirst: ({ where }: { where: { AND?: object[] } }) => {
      const asked = (where.AND?.[0] ?? where) as Record<string, unknown>;
      return Promise.resolve(
        w.db.organizations.rows.find(
          (row) => row.tenant_id === asked.tenant_id && row.id === asked.id,
        ) ?? null,
      );
    },
  });
  // `operations: { has }` is not modelled by the shared matcher: a named row
  // (role null) is kept only when it lists the asked id.
  const readGrants = w.db.access_grants.findMany;
  Object.assign(w.db.access_grants, {
    findMany: async (args: { where?: object }) => {
      let asked: string | undefined;
      const where = JSON.parse(
        JSON.stringify(args.where ?? {}),
        (key, value: unknown) => {
          // Every row here has no purposes.
          if (key === 'purposes') return undefined;
          if (key !== 'operations') return value;
          asked = (value as { has?: string }).has ?? asked;
          return undefined;
        },
      ) as object;
      if (!asked) return readGrants({ ...args, where: revive(where) });
      const rows = await readGrants({ ...args, where: revive(where) });
      return rows.filter(
        (row) =>
          row.role !== null || (row.operations as string[]).includes(asked!),
      );
    },
  });
  Object.assign(w.db.audit_logs, { findFirst: () => Promise.resolve(null) });
  // The issued grant is read back by id; the world models findFirst only.
  Object.assign(w.db.access_grants, {
    findFirstOrThrow: w.db.access_grants.findFirst,
  });
  const signedIn = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<{
        headers: Record<string, string>;
        user?: object;
      }>();
      const sub = req.headers['x-actor'];
      req.user = {
        sub,
        userId: sub,
        tenant_id: TENANT,
        sessionId: 'session-fresh',
        ...(req.headers['x-support']
          ? { actorSub: OTHER, impersonationSessionId: randomUUID() }
          : {}),
      };
      attachSnapshot(req, {
        kind: 'request',
        subjectId: sub,
        sessionId: 'session-fresh',
        principalTenantId: TENANT,
        profile: { found: true, status: 'active', tenantId: TENANT },
        tenantState: null,
        roleRows: req.headers['x-label']
          ? [{ role: 'teacher', organization_id: SCHOOL }]
          : [],
        sessionRevoked: false,
        mfa: {
          requireMfa: false,
          factor: null,
          sessionProven: !req.headers['x-no-factor'],
          hasVerifiedFactor: true,
        },
      } as never);
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, RoleGrantsModule, TertiaryAttendanceModule],
    controllers: [SchoolCapabilityGrantsController],
    providers: [
      SchoolCapabilityGrantsService,
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          context: {
            policy: { sessionHandle: () => 'handle' },
            store: {
              load: () =>
                Promise.resolve({
                  binding: {
                    userId: ADMIN,
                    tenantId: TENANT,
                    sessionId: webSession,
                    generation: 1,
                  },
                }),
            },
            crypto: { digestHandle: () => 'digest' },
          },
        },
      },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn)
    // The administrator's step-up is not this spec's subject.
    .overrideGuard(RecentReauthGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(ApproverPathSchoolGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  await app.init();
});
afterAll(async () => {
  await app.close();
  jest.restoreAllMocks();
});
beforeEach(() => {
  store?.mockRestore();
  store = jest.spyOn(
    DisabledTertiaryAttendanceStore.prototype,
    'listPublishedSessions',
  );
});

const list = (
  actor: string,
  school = SCHOOL,
  headers: Record<string, string> = {},
) =>
  request(app.getHttpServer())
    .get('/tertiary/attendance/sessions')
    .set({ 'x-actor': actor, ...headers })
    .query({ organization_id: school, offering_id: OFFERING });

const correct = (actor: string, headers: Record<string, string> = {}) =>
  request(app.getHttpServer())
    .post(`/tertiary/attendance/sessions/${RECORD}/corrections`)
    .set({ 'x-actor': actor, 'idempotency-key': 'intent-0001', ...headers })
    .send({ intent_id: randomUUID(), organization_id: SCHOOL });

const grant = async (capability: string) => {
  // The database clock must not be behind the rows the routes just wrote.
  w.clock.now = new Date();
  const response = await request(app.getHttpServer())
    .post(`/access/schools/${SCHOOL}/capabilities`)
    .set({ 'x-actor': ADMIN, 'idempotency-key': randomUUID() })
    .send({
      intent_id: randomUUID(),
      capability,
      person_id: PERSON,
      effective_to: END.toISOString(),
      reason: 'Appointed to record course attendance',
    });
  expect([response.status, response.body]).toEqual([
    201,
    expect.objectContaining({ id: expect.any(String) }),
  ]);
};

it('admits the named holder from an empty school, and nobody else', async () => {
  // Nobody is anyone yet.
  expect((await list(PERSON)).status).toBe(403);

  // The administrator makes PERSON staff, then grants the one capability.
  const staff = await request(app.getHttpServer())
    .post('/access/role-grants')
    .set({ 'x-actor': ADMIN })
    .send({
      intent_id: randomUUID(),
      principal_id: PERSON,
      role: 'teacher',
      scope_kind: 'SCHOOL',
      organization_id: SCHOOL,
    });
  expect([staff.status, staff.body]).toEqual([201, expect.anything()]);
  expect((await list(PERSON)).status).toBe(403);
  // The staff label passes RolesGuard and still admits nothing.
  expect((await list(PERSON, SCHOOL, { 'x-label': '1' })).status).toBe(403);
  expect(store).not.toHaveBeenCalled();
  await grant(READ);

  // Admitted: the request reaches the store, which is still the refusing one.
  const admitted = await list(PERSON);
  expect(store).toHaveBeenCalledTimes(1);
  expect(admitted.body).toMatchObject({
    message: expect.stringContaining('Tertiary course attendance'),
  });

  store.mockClear();
  // Another school, a support session, and a person without the grant.
  // A school outside the grant is the opaque not-found.
  expect((await list(PERSON, SIBLING)).status).toBe(404);
  expect((await list(PERSON, SCHOOL, { 'x-support': '1' })).status).toBe(403);
  expect((await list(ADMIN)).status).toBe(403);
  expect(store).not.toHaveBeenCalled();

  // AC2: correction needs the second factor, and only the granted act opens.
  expect((await correct(PERSON)).status).toBe(403);
  await grant(CORRECT);
  const stale = await correct(PERSON, { 'x-no-factor': '1' });
  expect([stale.status, stale.body.code]).toEqual([
    403,
    'SECURITY.STEP_UP.REQUIRED',
  ]);
  // With the factor the guards admit: what answers is past them.
  const proven = await correct(PERSON);
  expect(proven.body.code).not.toBe('SECURITY.STEP_UP.REQUIRED');
  expect(proven.status).not.toBe(403);
});

it('AC1: with no role label the grants alone open every grantable route', async () => {
  for (const capability of [
    'tertiary.attendance.session.publish',
    'tertiary.attendance.signal.submit',
    'tertiary.attendance.record.commit',
    'tertiary.attendance.record.correct',
    'tertiary.attendance.remark.write',
  ])
    await grant(capability);
  const guard = jest.spyOn(
    TertiaryAttendanceAdmissionGuard.prototype,
    'canActivate',
  );
  const session = `sessions/${RECORD}`;
  const routes: ['get' | 'post' | 'put', string][] = [
    ['post', 'session-batches'],
    ['post', `session-batches/${RECORD}/publish`],
    ['get', 'sessions'],
    ['get', `${session}/roster`],
    ['post', `${session}/corrections`],
    ['post', `${session}/signals`],
    ['post', `${session}/records`],
    ['post', `records/${RECORD}/corrections`],
    ['put', `records/${RECORD}/remark`],
  ];
  const admitted: unknown[] = [];
  for (const [method, path] of routes) {
    guard.mockClear();
    await request(app.getHttpServer())
      [method](`/tertiary/attendance/${path}`)
      .set({ 'x-actor': PERSON, 'idempotency-key': randomUUID() })
      .query({ organization_id: SCHOOL, offering_id: OFFERING })
      .send(
        method === 'get'
          ? undefined
          : { intent_id: randomUUID(), organization_id: SCHOOL },
      );
    // RolesGuard runs first: the admission guard is reached only past it.
    admitted.push([path, await guard.mock.results[0]?.value]);
  }
  expect(admitted).toEqual(routes.map(([, path]) => [path, true]));
  guard.mockRestore();
  // AC2: publish and record correction also ask the second factor.
  for (const path of [
    `session-batches/${RECORD}/publish`,
    `records/${RECORD}/corrections`,
  ]) {
    const stale = await request(app.getHttpServer())
      .post(`/tertiary/attendance/${path}`)
      .set({
        'x-actor': PERSON,
        'x-no-factor': '1',
        'idempotency-key': randomUUID(),
      })
      .send({ intent_id: randomUUID(), organization_id: SCHOOL });
    expect([stale.status, stale.body.code]).toEqual([
      403,
      'SECURITY.STEP_UP.REQUIRED',
    ]);
  }
});

it('AC1: a release-restricted runtime stays off even for a holder', async () => {
  const saved = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = 'production';
  try {
    const refused = await list(PERSON);
    expect([refused.status, refused.body.code]).toEqual([
      403,
      'TERTIARY_ATTENDANCE_DISABLED',
    ]);
    expect(store).not.toHaveBeenCalled();
  } finally {
    if (saved === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved;
  }
});

it('AC3, AC5: biometric cannot be granted or used, card revocation stays refused', async () => {
  const issued = await request(app.getHttpServer())
    .post(`/access/schools/${SCHOOL}/capabilities`)
    .set({ 'x-actor': ADMIN, 'idempotency-key': randomUUID() })
    .send({
      intent_id: randomUUID(),
      capability: 'tertiary.attendance.biometric.manage',
      person_id: PERSON,
      effective_to: END.toISOString(),
      reason: 'Not grantable',
    });
  expect(issued.status).toBe(400);
  const post = (path: string) =>
    request(app.getHttpServer())
      .post(`/tertiary/attendance/${path}`)
      .set({ 'x-actor': PERSON, 'idempotency-key': 'intent-0002' })
      .send({ intent_id: randomUUID(), organization_id: SCHOOL });
  for (const path of [
    'biometrics/enrolments',
    'biometrics/matches',
    `nfc/cards/${RECORD}/revocations`,
    `sessions/${RECORD}/qr-responses`,
  ])
    expect((await post(path)).status).toBe(403);
});

describe('AC4: who the held rows name', () => {
  const person = (rows: { organization_id: string }[]) => {
    const findMany = jest.fn(() => Promise.resolve(rows));
    return { findMany, prisma: { students: { findMany } } as never };
  };
  const req = { user: { sub: PERSON, tenant_id: TENANT } } as never;

  it('qr.respond is admitted by the caller own live student record', async () => {
    const { findMany, prisma } = person([{ organization_id: SCHOOL }]);
    await expect(
      heldTertiaryAttendance(prisma, req, 'tertiary.attendance.qr.respond'),
    ).resolves.toEqual([
      { role: 'tertiary.attendance.qr.respond', organization_id: SCHOOL },
    ]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, profile_id: PERSON, deleted_at: null },
      }),
    );
  });

  it('a person with no student record holds nothing', async () => {
    await expect(
      heldTertiaryAttendance(
        person([]).prisma,
        req,
        'tertiary.attendance.qr.respond',
      ),
    ).resolves.toEqual([]);
  });
});
