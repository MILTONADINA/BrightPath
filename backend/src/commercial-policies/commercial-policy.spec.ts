import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { LIFECYCLE_RETAINED_PATHS } from '../tenancy-lifecycle/lifecycle-boundary.helper';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { CommercialPolicyController } from './commercial-policy.controller';
import {
  CommercialPolicyAuthority,
  RefusingCommercialPolicyAuthority,
} from './commercial-policy.port';
import { CommercialPolicyService } from './commercial-policy.service';
import { pgliteSql } from './commercial-policy-pglite.spec-helper';

const A = '11111111-1111-4111-8111-111111111111';
const B = '11111111-1111-4111-8111-1111111111bb';
const DRAFTER = '99999999-9999-4999-8999-999999999991';
const PUBLISHER = '99999999-9999-4999-8999-999999999992';
const NOW = new Date('2027-03-01T00:00:00Z');

/** The service's database port over the in-memory PostgreSQL. */
function postgres() {
  const pg = pgliteSql();
  const sql = {
    query: <T extends object>(s: { text: string; values: unknown[] }) =>
      pg.query(s.text, s.values) as Promise<T[]>,
  };
  return {
    run: (text: string, values?: unknown[]) =>
      values ? pg.query(text, values) : pg.exec(text),
    database: {
      ...sql,
      transaction: <T>(work: (tx: typeof sql) => Promise<T>) =>
        pg.transaction(() => work(sql)),
    },
    close: pg.close,
  };
}

const allow: CommercialPolicyAuthority = { assert: () => Promise.resolve() };
const terms = {
  notice_period_days: 11,
  appeal_period_days: 7,
  reactivation_window_days: 13,
  retained_paths: ['export', 'rights'],
  source_ref: 'agreement-7',
};
const draftOf = (intent_id: string) => ({
  ...terms,
  intent_id,
  reason: 'Signed agreement',
});

describe('INV-AUTHZ-564 commercial policy lifecycle', () => {
  let db: ReturnType<typeof postgres>;
  let service: CommercialPolicyService;

  beforeAll(async () => {
    db = postgres();
    for (const file of [
      'commercial-policy-base.spec-helper.sql',
      'commercial-policy-schema.spec-helper.sql',
    ])
      await db.run(readFileSync(join(__dirname, file), 'utf8'));
    await db.run('ALTER TABLE public.tenants ADD COLUMN name text', undefined);
    await db.run(
      readFileSync(
        join(
          __dirname,
          '../../../supabase/migrations/20261230000200_commercial_policy_cancellation_typed_terms.sql',
        ),
        'utf8',
      ),
    );
    await db.run('INSERT INTO public.tenants (id) VALUES ($1), ($2)', [A, B]);
    service = new CommercialPolicyService(db.database, allow, {
      now: () => NOW,
    });
  });
  afterAll(() => db.close());

  const publish = (draftId: string, intent: string, actor = PUBLISHER) =>
    service.publish(actor, draftId, intent);

  it('refuses every step while no authority is bound', async () => {
    const dark = new CommercialPolicyService(
      db.database,
      new RefusingCommercialPolicyAuthority(),
    );
    for (const attempt of [
      dark.draft(DRAFTER, A, draftOf('dark')),
      dark.publish(PUBLISHER, A, 'dark'),
      dark.list(DRAFTER, A, {}),
      dark.tenants(DRAFTER, {}),
    ])
      await expect(attempt).rejects.toMatchObject({ status: 403 });
    await expect(
      db.run('SELECT 1 FROM public.commercial_policy_drafts', []),
    ).resolves.toEqual([]);
  });

  it('publishes exactly the drafted terms as a new approved version', async () => {
    const first = await service.draft(DRAFTER, A, draftOf('first'));
    await expect(publish(first.id, 'publish-first')).resolves.toMatchObject({
      version: 1,
    });
    await expect(
      db.run(
        `SELECT tenant_id, version, notice_period_days, appeal_period_days,
           reactivation_window_days, retained_paths, source_ref, state,
           approved_by, valid_from = $1::timestamptz AS "fromPublication"
         FROM public.tenant_cancellation_policies`,
        [NOW],
      ),
    ).resolves.toEqual([
      {
        tenant_id: A,
        version: 1,
        ...terms,
        state: 'approved',
        approved_by: PUBLISHER,
        fromPublication: true,
      },
    ]);
  });

  it('never lets the drafter publish, in the service or in the database', async () => {
    const draft = await service.draft(DRAFTER, A, draftOf('self'));
    await expect(publish(draft.id, 'self', DRAFTER)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      db.run(
        `INSERT INTO public.commercial_policy_publications
           (draft_id, tenant_id, drafted_by, published_by, intent_id, policy_id, published_at)
         VALUES ($1, $2, $3, $3, 'x', gen_random_uuid(), now())`,
        [draft.id, A, DRAFTER],
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it('applies a replayed write once and refuses a reused intent', async () => {
    const first = await service.draft(DRAFTER, A, draftOf('replay'));
    await expect(
      service.draft(DRAFTER, A, draftOf('replay')),
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      service.draft(DRAFTER, A, {
        ...draftOf('replay'),
        notice_period_days: 99,
      }),
    ).rejects.toMatchObject({ status: 409 });
    const published = await publish(first.id, 'replay-publish');
    await expect(publish(first.id, 'replay-publish')).resolves.toEqual(
      published,
    );
    await expect(publish(first.id, 'other')).rejects.toMatchObject({
      status: 409,
    });
    await expect(
      db.run(
        'SELECT count(*)::int AS n FROM public.tenant_cancellation_policies WHERE id = $1',
        [published.policy_id],
      ),
    ).resolves.toEqual([{ n: 1 }]);
  });

  it('keeps two tenants apart in every query', async () => {
    // Same intent id for another tenant is another draft.
    const own = await service.draft(DRAFTER, B, draftOf('replay'));
    // The tenant and its version counter come from the stored draft.
    await expect(publish(own.id, 'own')).resolves.toMatchObject({
      version: 1,
    });
    const listed = await service.list(DRAFTER, B, {});
    expect(listed.data.map((row) => row.id)).toEqual([own.id]);
    // Another tenant's draft is no cursor into this tenant's page. It is newer
    // than every draft of A, so an unscoped cursor would return them all.
    const later = new CommercialPolicyService(db.database, allow, {
      now: () => new Date(NOW.getTime() + 1000),
    });
    const foreign = await later.draft(DRAFTER, B, draftOf('later'));
    await expect(
      service.list(DRAFTER, A, { cursor: foreign.id }),
    ).resolves.toMatchObject({ data: [] });
  });

  // J201's subscription family has no store here: every draft names a tenant.
  it('holds no platform default and no family or JSON term column', async () => {
    await expect(
      db.run(
        `SELECT column_name, is_nullable, data_type FROM information_schema.columns
         WHERE table_name IN ('commercial_policy_drafts', 'commercial_policy_publications')
           AND (column_name IN ('tenant_id', 'family', 'terms') OR data_type = 'jsonb')`,
        [],
      ),
    ).resolves.toEqual(
      Array(2).fill({
        column_name: 'tenant_id',
        is_nullable: 'NO',
        data_type: 'uuid',
      }),
    );
  });

  it('refuses a window that is over before publication', async () => {
    const draft = await service.draft(DRAFTER, A, {
      ...draftOf('expired'),
      valid_to: '2027-02-01T00:00:00Z',
    });
    await expect(publish(draft.id, 'expired')).rejects.toMatchObject({
      status: 400,
    });
  });

  // The chain proof covers the older delete guard of the cancellation table.
  it.each([
    'UPDATE public.commercial_policy_drafts SET reason = reason',
    'DELETE FROM public.commercial_policy_drafts',
    'UPDATE public.commercial_policy_publications SET intent_id = intent_id',
    'DELETE FROM public.commercial_policy_publications',
    'UPDATE public.tenant_cancellation_policies SET source_ref = source_ref',
  ])('refuses %s', async (statement) => {
    await expect(db.run(statement)).rejects.toThrow(/append-only/);
  });

  it('pages drafts without repeating or skipping one', async () => {
    const all = await service.list(DRAFTER, A, {});
    const seen: string[] = [];
    let cursor: string | null | undefined;
    do {
      const next = await service.list(DRAFTER, A, {
        limit: 2,
        cursor: cursor ?? undefined,
      });
      seen.push(...next.data.map((row) => row.id));
      cursor = next.meta.nextCursor;
    } while (cursor);
    expect(seen).toEqual(all.data.map((row) => row.id));
    expect(seen.length).toBeGreaterThan(2);
    await expect(
      service.list(DRAFTER, A, { limit: 500 }),
    ).resolves.toMatchObject({ meta: { limit: 100 } });
  });
});

/** Supplies the session only; the real chain is in commercial-policy.route.spec.ts. */
class Principal implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    context.switchToHttp().getRequest<{ user: unknown }>().user = {
      sub: DRAFTER,
    };
    return true;
  }
}

describe('INV-AUTHZ-564 commercial policy route input', () => {
  let app: INestApplication;
  const calls: unknown[][] = [];
  const record = (...args: unknown[]) => Promise.resolve(calls.push(args));
  const base = '/platform/commercial-policies';
  const drafts = `${base}/cancellation/tenants/${A}/drafts`;
  const publication = `${base}/cancellation/drafts/${B}/publication`;
  const body = draftOf('i-1');

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CommercialPolicyController],
      providers: [
        {
          provide: CommercialPolicyService,
          useValue: {
            draft: record,
            publish: record,
            list: record,
            tenants: record,
          },
        },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useClass(Principal)
      .overrideGuard(PlatformOperatorGrantGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    calls.length = 0;
  });

  it('passes exactly the entered terms, the path tenant and the verified actor', async () => {
    await request(app.getHttpServer()).post(drafts).send(body).expect(201);
    expect(calls).toEqual([[DRAFTER, A, body]]);
  });

  it.each([
    'notice_period_days',
    'appeal_period_days',
    'reactivation_window_days',
    'retained_paths',
    'source_ref',
  ])('defaults no term: %s is required', async (term) => {
    await request(app.getHttpServer())
      .post(drafts)
      .send({ ...body, [term]: undefined })
      .expect(400);
    expect(calls).toEqual([]);
  });

  it.each([
    [{ retained_paths: ['marketing'] }],
    [{ notice_period_days: -1 }],
    [{ drafted_by: PUBLISHER }],
    [{ tenant_id: B }],
  ])('refuses %j', async (change) => {
    await request(app.getHttpServer())
      .post(drafts)
      .send({ ...body, ...change })
      .expect(400);
  });

  it('publishes the named draft as the signed-in person', async () => {
    await request(app.getHttpServer())
      .post(publication)
      .send({ intent_id: 'p-1' })
      .expect(201);
    expect(calls).toEqual([[DRAFTER, B, 'p-1']]);
  });

  it.each([
    ['post', `${base}/subscription/drafts`],
    ['get', `${base}/subscription/drafts`],
    ['post', `${base}/subscription/drafts/${A}/publication`],
  ] as const)(
    'serves no subscription policy route: %s %s',
    async (verb, path) => {
      await request(app.getHttpServer())[verb](path).send(body).expect(404);
      expect(calls).toEqual([]);
    },
  );

  it('BP-TENANT-CANCEL-001 takes no more retained paths than there are', async () => {
    const paths = Array<string>(LIFECYCLE_RETAINED_PATHS.length + 1).fill(
      'export',
    );
    const refused = await request(app.getHttpServer())
      .post(drafts)
      .send({ ...body, retained_paths: paths })
      .expect(400);
    expect(JSON.stringify(refused.body)).toContain(
      `retained_paths must contain no more than ${LIFECYCLE_RETAINED_PATHS.length} elements`,
    );
    expect(calls).toEqual([]);
  });

  it('lists at most 100 at a time', async () => {
    await request(app.getHttpServer()).get(`${drafts}?limit=101`).expect(400);
    await request(app.getHttpServer()).get(`${drafts}?limit=100`).expect(200);
  });
});
