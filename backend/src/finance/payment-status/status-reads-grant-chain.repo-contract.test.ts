/**
 * J076 and J082 (CTO default 23, PROVISIONAL): the school grant is written
 * through the product (POST /access/schools/:organizationId/capabilities with
 * the administrator's step-up), and that stored row alone then opens the menu
 * ids and the reads the two pages make, through the real controllers and
 * RolesGuard. SupabaseGuard, the BFF session lookup and the local staging
 * manifest stand in.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PurposeElevationVerifier } from '../../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../../auth/web-credentials/session-elevation.store';
import { MfaBindingStore } from '../../auth/web-ceremonies/mfa-binding.store';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { SchoolCapabilityGrantsModule } from '../../school-capability-grants/school-capability-grants.module';
import { EmploymentCurrentTransitionModule } from '../../staff/employment-current-transition.module';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { UxJourneysModule } from '../../ux-journeys/ux-journeys.module';
import { PaymentStatusModule } from './payment-status.module';

jest.setTimeout(180_000);

jest.mock('../../auth/bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../../auth/bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const PAYMENT = 'finance.payment_status.read';
const EXIT = 'employment.exit.read';
const DAY = 86_400_000;

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let factors: MfaBindingStore;
let elevations: SessionElevationStore;
/** The session the BFF would have admitted for the next request. */
let acting = {
  userId: '',
  tenantId: '',
  /** The web session: what the step-up is written and read under. */
  sessionId: '',
  /** The provider's session: the principal's own, another number. */
  providerSessionId: '',
  actorSub: undefined as string | undefined,
  /** False: a Bearer caller, not the browser session. */
  browser: true,
};

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const root = resolve(__dirname, '../../../..');
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  factors = new MfaBindingStore(prisma);
  elevations = new SessionElevationStore(prisma);
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({
            binding: {
              userId: acting.userId,
              tenantId: acting.tenantId,
              sessionId: acting.sessionId,
              generation: 1,
            },
          }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: factors,
      elevations,
    }),
  };
  // In the app AuthModule is global and provides the ceremonies runtime.
  class Ceremonies {}
  const module = await Test.createTestingModule({
    imports: [
      {
        module: Ceremonies,
        global: true,
        providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
        exports: [WEB_CEREMONIES_RUNTIME],
      },
      SchoolCapabilityGrantsModule,
      PaymentStatusModule,
      EmploymentCurrentTransitionModule,
      UxJourneysModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    // A local staging manifest, without which no runtime publishes a menu.
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue({ projection: new Set(['BP-ENROLMENT-CREATE-001']) })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest(), {
          __bff: acting.browser,
          user: {
            sub: acting.userId,
            userId: acting.userId,
            tenant_id: acting.tenantId,
            sessionId: acting.providerSessionId,
            actorSub: acting.actorSub,
          },
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterAll(async () => {
  await app.close();
  await db.stop();
  jest.restoreAllMocks();
});

/** A person of the tenant who is a member of the given schools. */
async function person(tenantId: string, schools: string[]): Promise<string> {
  const id = randomUUID();
  const email = `${id}@fixture.example`;
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${email}, now())`;
  await prisma.profiles.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      full_name: 'Fixture Person',
      status: 'active',
    },
  });
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      first_name: 'Fixture',
      last_name: 'Person',
    },
  });
  for (const organizationId of schools) {
    await roleGrant(tenantId, organizationId, id, 'teacher');
  }
  return id;
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

/** A live staff role grant: what makes a person a member of a school. */
async function roleGrant(
  tenantId: string,
  organizationId: string,
  principalId: string,
  role: 'school_administrator' | 'teacher',
  until: Date | null = null,
  salt = '',
): Promise<void> {
  const key = sha(`${principalId}:${organizationId}:${role}${salt}`);
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: principalId,
      role,
      operations: [...ROLE_CAPABILITIES[role]],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: role === 'teacher' ? 'NONE' : 'REQUIRED',
      effective_from: new Date(Date.now() - DAY),
      effective_to: until,
      status: 'ACTIVE',
      version: 1,
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: key,
      grant_key: key,
    },
  });
}

/** The school-administrator role grant the issuer holds (FR-082). */
async function administratorOf(tenantId: string, organizationId: string) {
  const id = await person(tenantId, []);
  await roleGrant(tenantId, organizationId, id, 'school_administrator');
  return id;
}

/** One tenant with two leaf schools, an administrator and staff. */
async function world() {
  const tenantId = randomUUID();
  await prisma.tenants.create({
    data: {
      id: tenantId,
      name: 'Fixture Group',
      type: 'group',
      slug: `t-${tenantId}`,
      status: 'active',
      country_code: 'KE',
    },
  });
  // A leaf and its one school profile are written in one transaction.
  const school = () =>
    prisma.$transaction(async (tx) => {
      const organization = await tx.organizations.create({
        data: {
          tenant_id: tenantId,
          name: 'Leaf',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: tenantId,
          organization_id: organization.id,
          name: 'Leaf',
          type: 'secondary',
        },
      });
      return organization.id;
    });
  const a = await school();
  const b = await school();
  return {
    tenantId,
    a,
    b,
    admin: await administratorOf(tenantId, a),
    staff: await person(tenantId, [a]),
    other: await person(tenantId, [b]),
  };
}
type World = Awaited<ReturnType<typeof world>>;

/** Sign in as this person; `elevated` completes the role-grant step-up. */
async function signIn(
  tenantId: string,
  userId: string,
  elevated = true,
): Promise<void> {
  acting = {
    userId,
    tenantId,
    sessionId: randomUUID(),
    providerSessionId: randomUUID(),
    actorSub: undefined,
    browser: true,
  };
  if (!elevated) return;
  if ((await factors.active(userId)).length === 0) {
    await prisma.mfa_factor_bindings.create({
      data: {
        user_id: userId,
        provider_factor_id: randomUUID(),
        status: 'ACTIVE',
        factor_version: 1,
        enrolment_session_id: acting.sessionId,
        enrolment_generation: 1,
        enrolment_handle_digest: 'digest',
        pending_expires_at: new Date(Date.now() + 600_000),
        activated_at: new Date(),
      },
    });
  }
  const [factor] = await factors.active(userId);
  await elevations.grant(
    { tenantId, userId, sessionId: acting.sessionId, sessionGeneration: 1 },
    'ROLE_GRANT',
    { id: factor.providerFactorId, version: factor.factorVersion },
    'PASSWORD_TOTP',
    Date.now() - 1000,
  );
}

async function asAdmin(): Promise<World> {
  const w = await world();
  await signIn(w.tenantId, w.admin);
  return w;
}

const post = (path: string, body: object) =>
  request(app.getHttpServer())
    .post(path)
    .set('Idempotency-Key', randomUUID())
    .send(body);

const body = (personId: string, over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  capability: PAYMENT,
  person_id: personId,
  effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
  reason: 'Appointed by the head of school',
  ...over,
});

const grant = (
  school: string,
  personId: string,
  over: Record<string, unknown> = {},
) => post(`/access/schools/${school}/capabilities`, body(personId, over));

const server = () => app.getHttpServer();
const reads = () =>
  Promise.all(
    ['/payments/initiations', '/employment-exit/staff'].map((path) =>
      request(server()).get(path),
    ),
  );
const statuses = async () => (await reads()).map((answer) => answer.status);
/** The ids GET /me/capabilities answers: what the portal menu is built from. */
const menu = async (): Promise<string[]> => {
  const answer = await request(server()).get('/me/capabilities?surface=portal');
  expect(answer.status).toBe(200);
  return (answer.body.items as { operation_id: string }[]).map(
    (row) => row.operation_id,
  );
};

it('writes each grant through the product, which alone opens the menu id and the reads', async () => {
  const w = await asAdmin();
  await signIn(w.tenantId, w.staff, false);
  expect(await statuses()).toEqual([403, 403]);
  expect(await menu()).not.toContain(PAYMENT);
  expect(await menu()).not.toContain(EXIT);

  await signIn(w.tenantId, w.admin);
  for (const capability of [PAYMENT, EXIT]) {
    const answer = await grant(w.a, w.staff, { capability });
    expect([answer.status, capability]).toEqual([201, capability]);
  }

  await signIn(w.tenantId, w.staff, false);
  expect(await menu()).toEqual(expect.arrayContaining([PAYMENT, EXIT]));
  expect(await statuses()).toEqual([200, 200]);
  expect(
    (await request(server()).get('/payments/status/no-such-reference')).status,
  ).toBe(404);

  // A support session and a colleague of another school hold nothing.
  acting.actorSub = randomUUID();
  expect(await statuses()).toEqual([403, 403]);
  await signIn(w.tenantId, w.other, false);
  expect(await statuses()).toEqual([403, 403]);
});
