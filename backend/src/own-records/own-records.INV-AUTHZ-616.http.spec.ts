/**
 * INV-AUTHZ-616 / feature 30 FR-100 to FR-102 through the real route: the whole
 * application module with every global guard, the real guard, resolver and
 * service. The bearer token is signed, SupabaseGuard is stubbed for the
 * session and the store is in memory. The person has NO role row and no grant:
 * only the relationship can admit.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { loadAppModule } from '../common/testing/app-module-routes.spec-helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { relationshipHeldPublishedTo } from '../ux-journeys/relationship-held-publication.helper';
import { StagingUxOperationGrants } from '../ux-journeys/staging-release-catalogue.adapter';
import { SearchService } from '../search/search.service';

import {
  id,
  TENANT,
  OTHER_TENANT,
  SCHOOL,
  OTHER_SCHOOL,
  PERSON,
  CHILD,
  STRANGER,
  SESSION,
  ENVIRONMENT,
  current,
  prisma,
  type Row,
  resetWorld,
} from './own-records.world.spec-helper';

let app: INestApplication;
const saved = { ...process.env };

beforeAll(async () => {
  Object.assign(process.env, ENVIRONMENT);
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      loadAppModule({ fullSurface: true }),
    ],
  })
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user?: object }>();
        req.user = {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: SESSION,
          ...current.actingAs,
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
}, 300_000);

afterAll(async () => {
  await app.close();
  process.env = saved;
});

beforeEach(() => {
  resetWorld();
});

const token = () =>
  sign(
    { sub: PERSON, role: 'authenticated', session_id: SESSION },
    ENVIRONMENT.SUPABASE_JWT_SECRET,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${ENVIRONMENT.SUPABASE_URL}/auth/v1`,
      expiresIn: 600,
    },
  );

const get = (path: string) =>
  request(app.getHttpServer())
    .get(`/api/v1${path}`)
    .set('Authorization', `Bearer ${token()}`);

const SELF = ['/own-records/fees/invoices', '/own-records/fees/payments'];
const GUARDED = [
  '/own-records/children',
  `/own-records/children/${CHILD}/invoices`,
  `/own-records/children/${CHILD}/payments`,
];

const statuses = async (paths: string[]) => {
  const answered: number[] = [];
  for (const path of paths) answered.push((await get(path)).status);
  return answered;
};
const all = (paths: string[], status: number) => paths.map(() => status);

/** A staff role at another school makes that school the acting one. */
const actAtOtherSchool = () => {
  current.profileSchool = OTHER_SCHOOL;
  current.roles = [
    {
      id: id(30),
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      role: 'teacher',
    },
  ];
};

const labelled = (role: string) => {
  current.roles = [
    {
      id: id(31),
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role,
    },
  ];
};

const own = () => current.students[0];
const link = () => current.relationships[0];

describe('a learner reads own fees with no role row', () => {
  it('answers own issued invoices and payments only', async () => {
    const invoices = await get(SELF[0]);
    expect(invoices.status).toBe(200);
    expect(invoices.body.data?.items ?? invoices.body.items).toEqual([
      expect.objectContaining({
        invoice_number: 'INV-1',
        total_amount: '100.50',
        due_date: '2026-10-01',
      }),
    ]);
    const payments = await get(SELF[1]);
    expect(
      (payments.body.data?.items ?? payments.body.items).map(
        (p: Row) => p.receipt_number,
      ),
    ).toEqual(['R-0']);
  });

  it.each([
    ['withdrawn', () => (own().current_status = 'withdrawn')],
    ['graduated', () => (own().current_status = 'graduated')],
    ['deleted', () => (own().deleted_at = new Date())],
    ['no linked account', () => (own().profile_id = null)],
    ['another tenant', () => (own().tenant_id = OTHER_TENANT)],
    ['another acting school', actAtOtherSchool],
    ['a support session', () => (current.actingAs = { actorSub: STRANGER })],
  ])('refuses: %s', async (_name, change) => {
    change();
    expect(await statuses(SELF)).toEqual(all(SELF, 403));
  });
});

describe('a role label is not a relationship', () => {
  it.each(['student', 'parent', 'admin'])(
    'the %s label alone is refused',
    async (role) => {
      labelled(role);
      current.students[0].profile_id = null;
      current.relationships = [];
      const paths = [...SELF, ...GUARDED];
      expect(await statuses(paths)).toEqual(all(paths, 403));
    },
  );
});

describe('a guardian reads a child with no role row', () => {
  it('lists the live child and answers only that child', async () => {
    const children = await get(GUARDED[0]);
    expect(children.status).toBe(200);
    expect(
      (children.body.data?.items ?? children.body.items).map((c: Row) => c.id),
    ).toEqual([CHILD]);
    const invoices = await get(GUARDED[1]);
    expect(
      (invoices.body.data?.items ?? invoices.body.items).map(
        (i: Row) => i.invoice_number,
      ),
    ).toEqual(['INV-2']);
    expect((await get(GUARDED[2])).status).toBe(200);
  });

  it('refuses a learner the link does not name, and a forged id', async () => {
    expect(
      await statuses([
        `/own-records/children/${STRANGER}/invoices`,
        `/own-records/children/${STRANGER}/payments`,
        '/own-records/children/not-an-id/invoices',
      ]),
    ).toEqual([403, 403, 403]);
  });

  it.each([
    ['ended state', () => (link().state = 'ended')],
    ['revoked state', () => (link().state = 'revoked')],
    ['disputed state', () => (link().state = 'disputed')],
    ['past its end', () => (link().effective_to = new Date('2026-02-01'))],
    ['payer purpose only', () => (link().purpose = 'payer')],
    ['filed at another school', () => (link().organization_id = OTHER_SCHOOL)],
    ['another tenant', () => (link().tenant_id = OTHER_TENANT)],
    ['departed child', () => (current.students[1].current_status = 'left')],
    ['another acting school', actAtOtherSchool],
    ['a support session', () => (current.actingAs = { actorSub: STRANGER })],
  ])('refuses: %s', async (_name, change) => {
    change();
    expect(await statuses(GUARDED)).toEqual(all(GUARDED, 403));
  });

  it('refuses while the relationship model is off', async () => {
    process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'off';
    try {
      expect(await statuses(GUARDED)).toEqual(all(GUARDED, 403));
    } finally {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    }
  });
});

describe('the menu is published by the same reading', () => {
  const LEARNER_ID = 'BP-LEARNER-OWN-FEES-READ-001';
  const GUARDIAN_ID = 'BP-GUARDIAN-CHILD-FEES-READ-001';
  const published = (school: string | null) =>
    relationshipHeldPublishedTo(
      prisma as PrismaService,
      TENANT,
      school,
      PERSON,
    );

  it.each([
    ['both live', () => undefined, [LEARNER_ID, GUARDIAN_ID]],
    [
      'departed learner',
      () => (own().current_status = 'withdrawn'),
      [GUARDIAN_ID],
    ],
    ['ended link', () => (link().state = 'ended'), [LEARNER_ID]],
    ['disputed link', () => (link().state = 'disputed'), [LEARNER_ID]],
  ])('%s', async (_name, change, expected) => {
    change();
    expect(await published(SCHOOL)).toEqual(expected);
  });

  it('publishes nothing at another school or for another tenant', async () => {
    expect(await published(OTHER_SCHOOL)).toEqual([]);
    expect(
      await relationshipHeldPublishedTo(
        prisma as PrismaService,
        OTHER_TENANT,
        null,
        PERSON,
      ),
    ).toEqual([]);
  });

  it('the projection asks only for the own session', async () => {
    const grants = (ownSession: boolean) =>
      new StagingUxOperationGrants(
        prisma as never,
        new Set<RoleCapability>(['BP-STATEMENT-VIEW-001']),
      ).grantedOperations(TENANT, PERSON, 'portal', SCHOOL, ownSession);
    expect([...(await grants(true))]).toEqual(
      expect.arrayContaining([LEARNER_ID, GUARDIAN_ID]),
    );
    expect([...(await grants(false))]).not.toEqual(
      expect.arrayContaining([LEARNER_ID]),
    );
  });
});
