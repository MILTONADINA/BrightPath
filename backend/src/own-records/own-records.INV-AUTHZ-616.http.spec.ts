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
import { relationshipHeldPublishedTo } from '../ux-journeys/relationship-held-publication.helper';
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
  INVOICES,
  PAYMENTS,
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

  let added: Row[] | null = null;
  afterEach(() => {
    added?.pop();
    added = null;
  });

  it.each([0, 1])(
    'pages %s by keyset; a foreign cursor answers like an unknown one',
    async (route) => {
      // A second own row, so a foreign anchor would have something to answer.
      const rows = [INVOICES, PAYMENTS][route] as Row[];
      rows.push({ ...rows[0], id: id(99) });
      added = rows;
      const first = await get(`${SELF[route]}?limit=1`);
      const page = first.body.data ?? first.body;
      const rest = await get(
        `${SELF[route]}?limit=1&after=${page.next_cursor}`,
      );
      expect(rest.status).toBe(200);
      expect(
        (rest.body.data?.items ?? rest.body.items).map((r: Row) => r.id),
      ).toEqual([id(99)]);
      const unknown = await get(`${SELF[route]}?after=${id(999)}`);
      // The stranger's rows and the other tenant's row of this learner.
      for (const foreign of [id(103), id(105), id(202)]) {
        const answer = await get(`${SELF[route]}?after=${foreign}`);
        expect(answer.status).toBe(unknown.status);
        expect(answer.body.data ?? answer.body).toEqual(
          unknown.body.data ?? unknown.body,
        );
      }
    },
  );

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
    ['superseded state', () => (link().state = 'superseded')],
    ['a held state, unknown to the model', () => (link().state = 'held')],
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

  it('a release-restricted runtime serves and publishes nothing', async () => {
    const before = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const paths = [...SELF, ...GUARDED];
      for (const status of await statuses(paths)) {
        expect([403, 503]).toContain(status);
      }
      expect(
        await relationshipHeldPublishedTo(
          prisma as PrismaService,
          TENANT,
          SCHOOL,
          PERSON,
        ),
      ).toEqual([]);
    } finally {
      if (before === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = before;
    }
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
