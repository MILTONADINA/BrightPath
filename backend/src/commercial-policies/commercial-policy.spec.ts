import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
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
  COMMERCIAL_POLICY_AUTHORITY,
  CommercialPolicyAuthority,
  RefusingCommercialPolicyAuthority,
} from './commercial-policy.port';
import { CommercialPolicyService } from './commercial-policy.service';

const A = '11111111-1111-4111-8111-111111111111';
const B = '11111111-1111-4111-8111-1111111111bb';
const DRAFTER = '99999999-9999-4999-8999-999999999991';
const PUBLISHER = '99999999-9999-4999-8999-999999999992';
const NOW = new Date('2027-03-01T00:00:00Z');

/** One in-memory PostgreSQL in a child process (Jest cannot load it). */
function postgres() {
  const child = spawn(process.execPath, [
    join(__dirname, '../signup-safeguards/signup-pglite.spec-helper.mjs'),
  ]);
  const waiting = new Map<number, (value: Record<string, unknown>) => void>();
  createInterface({ input: child.stdout }).on('line', (line) => {
    const answer = JSON.parse(line) as Record<string, unknown>;
    waiting.get(answer.id as number)?.(answer);
  });
  let next = 0;
  const send = async (kind: string, text?: string, values?: unknown[]) => {
    const id = ++next;
    const answer = await new Promise<Record<string, unknown>>((resolve) => {
      waiting.set(id, resolve);
      child.stdin.write(JSON.stringify({ id, kind, text, values }) + '\n');
    });
    if (answer.error) throw new Error(answer.error as string);
    return (answer.result as { rows?: unknown[] } | null)?.rows ?? [];
  };
  const sql = {
    query: <T extends object>(s: { text: string; values: unknown[] }) =>
      send('query', s.text, s.values) as Promise<T[]>,
  };
  return {
    run: (text: string, values?: unknown[]) =>
      send(values ? 'query' : 'exec', text, values),
    database: {
      ...sql,
      transaction: async <T>(work: (tx: typeof sql) => Promise<T>) => {
        await send('exec', 'BEGIN');
        try {
          const result = await work(sql);
          await send('exec', 'COMMIT');
          return result;
        } catch (error) {
          await send('exec', 'ROLLBACK');
          throw error;
        }
      },
    },
    close: async () => {
      await send('close');
      child.stdin.end();
    },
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
const draftOf = (tenant_id: string | null, intent_id: string) => ({
  tenant_id,
  intent_id,
  reason: 'Signed agreement',
  terms,
});
const saasTerms = {
  grace_period_hours: null,
  notice_hours: 5,
  appeal_window_hours: null,
  skew_tolerance_seconds: 9,
  outage_rule: null,
  allows_immediate_cancel: false,
  minimum_rights: ['export'],
};

describe('INV-AUTHZ-564 commercial policy lifecycle', () => {
  let db: ReturnType<typeof postgres>;
  let service: CommercialPolicyService;

  beforeAll(async () => {
    db = postgres();
    for (const file of ['base', 'schema'])
      await db.run(
        readFileSync(
          join(__dirname, `commercial-policy-${file}.spec-helper.sql`),
          'utf8',
        ),
      );
    await db.run('INSERT INTO public.tenants (id) VALUES ($1), ($2)', [A, B]);
    service = new CommercialPolicyService(db.database, allow, {
      now: () => NOW,
    });
  });
  afterAll(() => db.close());

  const publish = async (
    tenant: string | null,
    intent: string,
    family: 'cancellation' | 'subscription' = 'cancellation',
  ) => {
    const draft = await service.draft(DRAFTER, family, {
      ...draftOf(tenant, intent),
      terms: family === 'cancellation' ? terms : saasTerms,
    });
    return service.publish(PUBLISHER, family, draft.id, {
      tenant_id: tenant,
      intent_id: `publish-${intent}`,
    });
  };

  it('refuses every step while no authority is bound', async () => {
    const dark = new CommercialPolicyService(
      db.database,
      new RefusingCommercialPolicyAuthority(),
    );
    for (const attempt of [
      dark.draft(DRAFTER, 'cancellation', draftOf(A, 'dark')),
      dark.publish(PUBLISHER, 'cancellation', A, {
        tenant_id: A,
        intent_id: 'dark',
      }),
      dark.list(DRAFTER, 'cancellation', { tenant_id: A }),
    ])
      await expect(attempt).rejects.toMatchObject({ status: 403 });
    await expect(
      db.run('SELECT 1 FROM public.commercial_policy_drafts', []),
    ).resolves.toEqual([]);
  });

  it('publishes exactly the drafted terms as a new approved version', async () => {
    await expect(publish(A, 'first')).resolves.toMatchObject({ version: 1 });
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
    const draft = await service.draft(
      DRAFTER,
      'cancellation',
      draftOf(A, 'self'),
    );
    await expect(
      service.publish(DRAFTER, 'cancellation', draft.id, {
        tenant_id: A,
        intent_id: 'self',
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      db.run(
        `INSERT INTO public.commercial_policy_publications
           (draft_id, drafted_by, published_by, intent_id, policy_id, published_at)
         VALUES ($1, $2, $2, 'x', gen_random_uuid(), now())`,
        [draft.id, DRAFTER],
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it('applies a replayed write once and refuses a reused intent', async () => {
    const first = await service.draft(
      DRAFTER,
      'cancellation',
      draftOf(A, 'replay'),
    );
    await expect(
      service.draft(DRAFTER, 'cancellation', draftOf(A, 'replay')),
    ).resolves.toMatchObject({ id: first.id });
    await expect(
      service.draft(DRAFTER, 'cancellation', {
        ...draftOf(A, 'replay'),
        terms: { ...terms, notice_period_days: 99 },
      }),
    ).rejects.toMatchObject({ status: 409 });
    const body = { tenant_id: A, intent_id: 'replay-publish' };
    const published = await service.publish(
      PUBLISHER,
      'cancellation',
      first.id,
      body,
    );
    await expect(
      service.publish(PUBLISHER, 'cancellation', first.id, body),
    ).resolves.toEqual(published);
    await expect(
      service.publish(PUBLISHER, 'cancellation', first.id, {
        ...body,
        intent_id: 'other',
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      db.run(
        'SELECT count(*)::int AS n FROM public.tenant_cancellation_policies WHERE id = $1',
        [published.policy_id],
      ),
    ).resolves.toEqual([{ n: 1 }]);
  });

  it('keeps two tenants apart in every query', async () => {
    // Same intent id for another tenant is another draft.
    const own = await service.draft(
      DRAFTER,
      'cancellation',
      draftOf(B, 'replay'),
    );
    // Naming the wrong tenant finds nothing.
    await expect(
      service.publish(PUBLISHER, 'cancellation', own.id, {
        tenant_id: A,
        intent_id: 'cross',
      }),
    ).rejects.toMatchObject({ status: 404 });
    // The version counter is the tenant's own.
    await expect(
      service.publish(PUBLISHER, 'cancellation', own.id, {
        tenant_id: B,
        intent_id: 'own',
      }),
    ).resolves.toMatchObject({ version: 1 });
    const listed = await service.list(DRAFTER, 'cancellation', {
      tenant_id: B,
    });
    expect(listed.data.map((row) => row.id)).toEqual([own.id]);
    // Another tenant's draft is no cursor into this tenant's page. It is newer
    // than every draft of A, so an unscoped cursor would return them all.
    const later = new CommercialPolicyService(db.database, allow, {
      now: () => new Date(NOW.getTime() + 1000),
    });
    const foreign = await later.draft(
      DRAFTER,
      'cancellation',
      draftOf(B, 'later'),
    );
    await expect(
      service.list(DRAFTER, 'cancellation', {
        tenant_id: A,
        cursor: foreign.id,
      }),
    ).resolves.toMatchObject({ data: [] });
    // A draft of the other family is not found under this one.
    await expect(
      service.publish(PUBLISHER, 'subscription', own.id, {
        tenant_id: B,
        intent_id: 'family',
      }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      service.list(DRAFTER, 'subscription', { tenant_id: B }),
    ).resolves.toMatchObject({ data: [] });
  });

  it('keeps the platform default and a tenant subscription policy apart', async () => {
    await publish(null, 'default-1', 'subscription');
    await publish(null, 'default-2', 'subscription');
    await expect(publish(B, 'tenant-b', 'subscription')).resolves.toMatchObject(
      { version: 1 },
    );
    await expect(
      db.run(
        `SELECT tenant_id, policy_version, notice_hours, grace_period_hours,
           approved_by, supersedes IS NOT NULL AS supersedes
         FROM public.subscription_policies
         ORDER BY tenant_id NULLS FIRST, policy_version`,
        [],
      ),
    ).resolves.toEqual(
      [
        [null, 1, false],
        [null, 2, true],
        [B, 1, false],
      ].map(([tenant_id, policy_version, supersedes]) => ({
        tenant_id,
        policy_version,
        notice_hours: 5,
        grace_period_hours: null,
        approved_by: PUBLISHER,
        supersedes,
      })),
    );
    const defaults = await service.list(DRAFTER, 'subscription', {
      tenant_id: null,
    });
    expect(defaults.data.map((row) => row.tenant_id)).toEqual([null, null]);
  });

  it('refuses a window that is over before publication', async () => {
    const draft = await service.draft(DRAFTER, 'cancellation', {
      ...draftOf(A, 'expired'),
      valid_to: '2027-02-01T00:00:00Z',
    });
    await expect(
      service.publish(PUBLISHER, 'cancellation', draft.id, {
        tenant_id: A,
        intent_id: 'expired',
      }),
    ).rejects.toMatchObject({ status: 400 });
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
    const all = await service.list(DRAFTER, 'cancellation', { tenant_id: A });
    const seen: string[] = [];
    let cursor: string | null | undefined;
    do {
      const page = await service.list(DRAFTER, 'cancellation', {
        tenant_id: A,
        limit: 2,
        cursor: cursor ?? undefined,
      });
      seen.push(...page.data.map((row) => row.id));
      cursor = page.meta.nextCursor;
    } while (cursor);
    expect(seen).toEqual(all.data.map((row) => row.id));
    expect(seen.length).toBeGreaterThan(2);
    await expect(
      service.list(DRAFTER, 'cancellation', { tenant_id: A, limit: 500 }),
    ).resolves.toMatchObject({ meta: { limit: 100 } });
  });
});

/** The signed-in principal's own tenant; undefined is a principal without one. */
let principalTenant: string | undefined = A;

class Principal implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    context.switchToHttp().getRequest<{ user: unknown }>().user = {
      sub: DRAFTER,
      tenant_id: principalTenant,
    };
    return true;
  }
}

describe('INV-AUTHZ-564 commercial policy routes', () => {
  let app: INestApplication;
  const calls: unknown[][] = [];
  const recording = {
    draft: (...args: unknown[]) => Promise.resolve(calls.push(args)),
    publish: (...args: unknown[]) => Promise.resolve(calls.push(args)),
    list: (...args: unknown[]) => Promise.resolve(calls.push(args)),
  };
  const base = '/platform/commercial-policies';
  const body = {
    intent_id: 'i-1',
    reason: 'Signed agreement',
    ...terms,
  };
  const saasBody = {
    intent_id: 'i-2',
    reason: 'Platform default',
    skew_tolerance_seconds: 4,
    allows_immediate_cancel: false,
    minimum_rights: ['export'],
  };
  const routes = [
    ['post', `${base}/cancellation/drafts`],
    ['post', `${base}/subscription/drafts`],
    ['get', `${base}/cancellation/drafts`],
    ['post', `${base}/cancellation/drafts/${A}/publication`],
  ] as const;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [CommercialPolicyController],
      providers: [
        { provide: CommercialPolicyService, useValue: recording },
        {
          provide: COMMERCIAL_POLICY_AUTHORITY,
          useClass: RefusingCommercialPolicyAuthority,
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
    principalTenant = A;
  });

  it('passes exactly the entered terms and the verified actor', async () => {
    await request(app.getHttpServer())
      .post(routes[0][1])
      .send(body)
      .expect(201);
    expect(calls).toEqual([
      [
        DRAFTER,
        'cancellation',
        {
          tenant_id: A,
          intent_id: 'i-1',
          reason: 'Signed agreement',
          effective_from: undefined,
          valid_to: undefined,
          terms,
        },
      ],
    ]);
  });

  it.each([
    'notice_period_days',
    'appeal_period_days',
    'reactivation_window_days',
    'retained_paths',
    'source_ref',
  ])('defaults no term: %s is required', async (term) => {
    await request(app.getHttpServer())
      .post(routes[0][1])
      .send({ ...body, [term]: undefined })
      .expect(400);
    expect(calls).toEqual([]);
  });

  it.each([
    [{ retained_paths: ['marketing'] }],
    [{ notice_period_days: -1 }],
    [{ drafted_by: PUBLISHER }],
  ])('refuses %j', async (change) => {
    await request(app.getHttpServer())
      .post(routes[0][1])
      .send({ ...body, ...change })
      .expect(400);
  });

  it('sends an omitted subscription term as not set, never as a number', async () => {
    principalTenant = undefined;
    await request(app.getHttpServer())
      .post(routes[1][1])
      .send(saasBody)
      .expect(201);
    expect(calls).toMatchObject([
      [
        DRAFTER,
        'subscription',
        {
          tenant_id: null,
          terms: {
            grace_period_hours: null,
            notice_hours: null,
            appeal_window_hours: null,
            outage_rule: null,
            skew_tolerance_seconds: 4,
          },
        },
      ],
    ]);
  });

  it('publishes the named draft in the principal scope', async () => {
    await request(app.getHttpServer())
      .post(routes[3][1])
      .send({ intent_id: 'p-1' })
      .expect(201);
    expect(calls).toEqual([
      [DRAFTER, 'cancellation', A, { tenant_id: A, intent_id: 'p-1' }],
    ]);
  });

  it.each([
    ['cancellation draft', 0, () => ({ ...body, tenant_id: B })],
    ['subscription draft', 1, () => ({ ...saasBody, tenant_id: B })],
    ['publication', 3, () => ({ intent_id: 'p-2', tenant_id: B })],
  ] as const)(
    'refuses a %s that names a tenant',
    async (_name, route, send) => {
      await request(app.getHttpServer())
        .post(routes[route][1])
        .send(send())
        .expect(400);
      expect(calls).toEqual([]);
    },
  );

  it('refuses a draft list that names a tenant', async () => {
    await request(app.getHttpServer())
      .get(`${routes[2][1]}?tenant_id=${B}`)
      .expect(400);
    expect(calls).toEqual([]);
  });

  it('takes the scope of every step from the principal', async () => {
    principalTenant = B;
    await request(app.getHttpServer())
      .post(routes[0][1])
      .send(body)
      .expect(201);
    await request(app.getHttpServer())
      .post(routes[1][1])
      .send(saasBody)
      .expect(201);
    await request(app.getHttpServer()).get(routes[2][1]).expect(200);
    await request(app.getHttpServer())
      .post(routes[3][1])
      .send({ intent_id: 'p-3' })
      .expect(201);
    expect(calls.map((call) => call.at(-1))).toEqual(
      Array(4).fill(expect.objectContaining({ tenant_id: B })),
    );
  });

  it('gives a principal without a tenant the platform default scope only', async () => {
    principalTenant = undefined;
    await request(app.getHttpServer())
      .post(routes[0][1])
      .send(body)
      .expect(403);
    await request(app.getHttpServer()).get(routes[2][1]).expect(200);
    expect(calls).toEqual([[DRAFTER, 'cancellation', { tenant_id: null }]]);
  });

  it('BP-TENANT-CANCEL-001 takes no more retained paths than there are', async () => {
    const paths = Array<string>(LIFECYCLE_RETAINED_PATHS.length + 1).fill(
      'export',
    );
    const refused = await request(app.getHttpServer())
      .post(routes[0][1])
      .send({ ...body, retained_paths: paths })
      .expect(400);
    expect(JSON.stringify(refused.body)).toContain(
      `retained_paths must contain no more than ${LIFECYCLE_RETAINED_PATHS.length} elements`,
    );
    expect(calls).toEqual([]);
  });

  it('lists at most 100 at a time', async () => {
    await request(app.getHttpServer())
      .get(`${routes[2][1]}?limit=101`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`${routes[2][1]}?limit=100`)
      .expect(200);
  });

  it.each(routes)(
    '%s %s is refused in a release runtime',
    async (verb, path) => {
      const env = jest.replaceProperty(process, 'env', {
        ...process.env,
        NODE_ENV: 'production',
      });
      const refused = await request(app.getHttpServer())[verb](path).send(body);
      env.restore();
      expect(refused.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(calls).toEqual([]);
    },
  );
});
