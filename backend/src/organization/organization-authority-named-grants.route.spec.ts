/**
 * features/feature-62, "Named grants for the organization-module authorities"
 * (ITEM44-ORG-AUTHORITIES, PROVISIONAL), over HTTP: the real controllers, the
 * real RolesGuard, the real one reader and the real services, against stored
 * `access_grants` rows. No `user_roles` row exists for anyone. Only the
 * identity step (who is signed in, and whether the session proved a second
 * factor) is a stand-in.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import {
  adoptCarriedSnapshot,
  carrySnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { OrganizationAuthorityModule } from './organization-authority.module';
import {
  type AuthorityPrisma,
  LEAF_A,
  LEAF_B,
  TENANT,
  assignment,
  createAuthorityPrisma,
  grantNamed,
} from './organization-authority.spec-fixture';

const USER = '90000000-0000-4000-8000-000000000001';
const ID = '90000000-0000-4000-8000-0000000000e1';
const INTENT = '90000000-0000-4000-8000-0000000000f1';

interface World {
  secondFactor?: boolean;
  impersonated?: boolean;
}

async function appOver(prisma: AuthorityPrisma, world: World) {
  const moduleRef = await Test.createTestingModule({
    imports: [OrganizationAuthorityModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          sub: USER,
          tenant_id: TENANT,
          ...(world.impersonated && { impersonationSessionId: 'session' }),
        };
        carrySnapshot(req.user, {
          kind: 'request',
          subjectId: USER,
          principalTenantId: TENANT,
          roleRows: [],
          profile: { status: 'active' },
          tenant: { inactive: false },
          mfa: { sessionProven: world.secondFactor === true },
        } as never);
        adoptCarriedSnapshot(req);
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

type Send = (app: INestApplication, school: string) => request.Test;

const post =
  (path: string, body: (school: string) => object): Send =>
  (app, school) =>
    request(app.getHttpServer() as never)
      .post(`/organization/${path}`)
      .set('Idempotency-Key', INTENT)
      .send({ intent_id: INTENT, ...body(school) });

const get =
  (path: string): Send =>
  (app, school) =>
    request(app.getHttpServer() as never)
      .get(`/organization/${path}`)
      .query({ organization_id: school });

const inSchool = (extra: object) => (school: string) => ({
  organization_id: school,
  ...extra,
});

const P = 'institution-model.';

/**
 * `admitted` is the status a holder sees. Acts on a record that does not exist
 * answer 404, and a merchant proposal 422 (no provider operation is admitted):
 * both are reached only past the authority check.
 */
const ROUTES: ReadonlyArray<
  readonly [string, 'NONE' | 'REQUIRED', number, Send]
> = [
  [
    `${P}staff-assignment.create`,
    'REQUIRED',
    404,
    post(
      'staff-assignments',
      inSchool({
        staff_user_id: ID,
        operation_id: `${P}communication.compose`,
        effective_from: '2026-01-01T00:00:00Z',
      }),
    ),
  ],
  [`${P}staff-assignment.read`, 'NONE', 200, get('staff-assignments')],
  [
    `${P}staff-assignment.revoke`,
    'REQUIRED',
    404,
    post(`staff-assignments/${ID}/revocation`, inSchool({ reason: 'left' })),
  ],
  [
    `${P}communication.compose`,
    'NONE',
    201,
    post(
      'communication-compositions',
      inSchool({
        purpose_id: 'notice',
        channel: 'sms',
        content_version: 1,
        body: 'Closed Friday',
      }),
    ),
  ],
  [
    `${P}communication.compose`,
    'NONE',
    404,
    get(`communication-compositions/${ID}/audience`),
  ],
  [
    `${P}communication.dispatch`,
    'REQUIRED',
    404,
    post(`communication-compositions/${ID}/dispatches`, inSchool({})),
  ],
  [
    `${P}merchant-binding.propose`,
    'REQUIRED',
    422,
    post(
      'merchant-bindings',
      inSchool({
        provider_operation_id: 'sandbox.collect',
        environment: 'sandbox',
        merchant_owner_ref: 'owner-001',
        merchant_account_ref: 'acct-11112222',
      }),
    ),
  ],
  [
    `${P}merchant-binding.approve`,
    'REQUIRED',
    404,
    post(
      `merchant-bindings/${ID}/approval`,
      inSchool({
        reviewed_digest: 'a'.repeat(64),
        owner_verified: true,
        owner_verification_ref: 'kyc-1',
      }),
    ),
  ],
  [
    `${P}merchant-binding.revoke`,
    'REQUIRED',
    404,
    post(`merchant-bindings/${ID}/revocation`, inSchool({ reason: 'closed' })),
  ],
];

/** A holder's stored rows at LEAF_A, with the current assignment FR-010 asks. */
function holding(capability: string, overrides: object = {}) {
  const prisma = createAuthorityPrisma();
  grantNamed(prisma, USER, LEAF_A, [capability], { ...overrides });
  assignment(prisma, {
    organization_id: LEAF_A,
    staff_user_id: USER,
    operation_id: capability,
    effective_from: new Date('2026-01-01'),
  });
  return prisma;
}

async function send(
  prisma: AuthorityPrisma,
  world: World,
  route: Send,
  school = LEAF_A,
) {
  const app = await appOver(prisma, world);
  try {
    const answer = await route(app, school);
    return {
      status: answer.status,
      code: answer.body?.code as string | undefined,
      body: answer.body as { data?: { organization_id: string }[] },
    };
  } finally {
    await app.close();
  }
}

describe.each(ROUTES)(
  'ITEM44-ORG-AUTHORITIES %s',
  (capability, mfa, admitted, route) => {
    const proven = { secondFactor: mfa === 'REQUIRED' };

    it('admits a holder of the named grant who has no role label', async () => {
      const answer = await send(holding(capability), proven, route);
      expect(answer.status).toBe(admitted);
    });

    it.each<[string, () => AuthorityPrisma]>([
      ['a member with no named grant', () => holding(`${P}other.act`)],
      [
        'a revoked grant',
        () => {
          const prisma = holding(capability);
          prisma.access_grant_revocations.rows.push(
            ...prisma.access_grants.rows
              .filter((row) => row.role === null)
              .map((row) => ({
                tenant_id: TENANT,
                grant_id: row.id,
              })),
          );
          return prisma;
        },
      ],
      [
        'an ended grant',
        () =>
          holding(capability, { effective_to: new Date(Date.now() - 1000) }),
      ],
    ])('refuses %s', async (_case, world) => {
      const answer = await send(world(), proven, route);
      expect(answer.status).toBe(403);
    });

    it("refuses another school's holder", async () => {
      const answer = await send(holding(capability), proven, route, LEAF_B);
      expect(answer.status).toBe(403);
    });

    it('refuses an impersonated request', async () => {
      const world = { ...proven, impersonated: true };
      const answer = await send(holding(capability), world, route);
      expect(answer.status).toBe(403);
    });

    if (mfa === 'REQUIRED') {
      it('demands step-up when the session proved no second factor', async () => {
        const answer = await send(
          holding(capability),
          { secondFactor: false },
          route,
        );
        expect(answer).toMatchObject({
          status: 403,
          code: 'SECURITY.STEP_UP.REQUIRED',
        });
      });
    }
  },
);

describe.each([
  [`${P}network-report.read`, 'network/reports'],
  [`${P}merchant-binding.read`, 'merchant-bindings'],
])('ITEM44-ORG-AUTHORITIES %s list', (capability, path) => {
  const list: Send = (app) =>
    request(app.getHttpServer() as never).get(`/organization/${path}`);
  const holder = () => {
    const prisma = createAuthorityPrisma();
    grantNamed(prisma, USER, LEAF_A, [capability]);
    grantNamed(prisma, USER, LEAF_B, [`${P}other.act`]);
    for (const [index, leaf] of [LEAF_A, LEAF_B].entries())
      prisma.merchant_bindings.rows.push({
        id: `90000000-0000-4000-8000-00000000000${index + 2}`,
        tenant_id: TENANT,
        organization_id: leaf,
        merchant_owner_ref: 'owner-001',
        merchant_account_ref: 'acct-11112222',
      });
    return prisma;
  };

  it('covers only the school the named grant is for', async () => {
    const answer = await send(holder(), {}, list);
    expect(answer.status).toBe(200);
    expect(answer.body.data?.map((row) => row.organization_id)).toEqual([
      LEAF_A,
    ]);
  });

  it('shows an impersonated request nothing', async () => {
    const answer = await send(holder(), { impersonated: true }, list);
    expect(answer.status).toBe(403);
  });
});
