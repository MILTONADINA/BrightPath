import type {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Prisma } from '@prisma/client';
import request from 'supertest';
import { ProductionSignalService } from '../../audit/production-signal.service';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { IntegrationsController } from '../../integrations/integrations.controller';
import { IntegrationsService } from '../../integrations/integrations.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SearchController } from '../../search/search.controller';
import { SearchService } from '../../search/search.service';
import {
  ABUSE_BUDGET_CONFIG_TOKEN,
  type AbuseBudgetConfig,
} from './abuse-budget.config';
import { AbuseBudgetService } from './abuse-budget.service';

/**
 * Preflight G3.5, through two real budgeted routes. Two Nest applications stand
 * for two instances: each has its own AbuseBudgetService and guard, and they
 * share only a database. The budget SQL runs on a real PostgreSQL engine
 * (PGlite in a child process) against the counter table of the shipped
 * migration. Each statement replays the committed ones into a fresh database,
 * so a rolled-back transaction leaves nothing. Only the session and role
 * guards are replaced; every caller has the same address.
 *
 * Not proven here: concurrent connections, the owner's approval of the numbers
 * (the shipped configuration is `approved: false`), the load harness, and the
 * fallback cap being shared (it is per instance, in memory).
 */

const BACKEND = join(__dirname, '..', '..', '..');
const RUNNER = join(BACKEND, 'src', 'queues', 'scale-pglite-runner.mjs');
const MIGRATION = join(
  BACKEND,
  '..',
  'supabase',
  'migrations',
  '20261110124415_55_api_provider_observability.sql',
);
const TENANT = '11111111-1111-4111-8111-111111111135';
const FIRST = '20000000-0000-4000-8000-000000000351';
const SECOND = '20000000-0000-4000-8000-000000000352';

const CONFIG: AbuseBudgetConfig = {
  version: 'g35-test',
  approved: false,
  calibration: null,
  degradedOriginCapPerWindow: 2,
  operations: {
    'search.query': {
      operationClass: 'search',
      amplifying: false,
      credentialBearing: false,
      windowSeconds: 86_400,
      limits: { principal: 2, tenant: 100 },
    },
    'integrations.provider-test': {
      operationClass: 'provider',
      amplifying: true,
      credentialBearing: false,
      windowSeconds: 86_400,
      limits: { principal: 2, tenant: 100 },
    },
  },
};

interface Step {
  sql: string;
  values?: unknown[];
}

/** The one durable store both instances talk to. */
function sharedDatabase() {
  const table =
    /CREATE TABLE IF NOT EXISTS public\.abuse_budget_counters \([\s\S]*?\n\);/.exec(
      readFileSync(MIGRATION, 'utf8'),
    )?.[0];
  if (!table) throw new Error('counter table not found in the migration');
  const schema: Step = {
    sql: `CREATE TABLE public.tenants (id uuid PRIMARY KEY);
      INSERT INTO public.tenants VALUES ('${TENANT}');
      ${table}`,
  };
  const committed: Step[] = [];
  const state = { down: false };

  function run(statements: Step[]): { count: number }[] {
    const results = JSON.parse(
      execFileSync(process.execPath, [RUNNER], {
        input: JSON.stringify([schema, ...statements]),
        cwd: BACKEND,
      }).toString(),
    ) as { rows?: { count: number }[]; error?: string }[];
    const failed = results.find((r) => r.error);
    if (failed) throw new Error(failed.error);
    return results[results.length - 1].rows ?? [];
  }

  const prisma = {
    async $transaction<T>(
      work: (tx: {
        $queryRaw: (sql: Prisma.Sql) => Promise<unknown>;
      }) => Promise<T>,
    ): Promise<T> {
      if (state.down) throw new Error('database unreachable');
      const staged: Step[] = [];
      const result = await work({
        $queryRaw: async (sql) => {
          const step = { sql: sql.text, values: sql.values };
          const rows = run([...committed, ...staged, step]);
          staged.push(step);
          return rows;
        },
      });
      committed.push(...staged);
      return result;
    },
  };
  return { prisma, state };
}

const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: { sub: string; tenant_id: string };
      organizationScope?: { tenantWide: boolean; organizationIds: string[] };
    }>();
    req.user = { sub: req.headers['x-test-principal'], tenant_id: TENANT };
    req.organizationScope = { tenantWide: true, organizationIds: [] };
    return true;
  },
};
const admitted: CanActivate = { canActivate: () => true };

async function instance(prisma: object): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [SearchController, IntegrationsController],
    providers: [
      AbuseBudgetService,
      { provide: PrismaService, useValue: prisma },
      { provide: ProductionSignalService, useValue: { record: jest.fn() } },
      { provide: ABUSE_BUDGET_CONFIG_TOKEN, useValue: CONFIG },
      {
        provide: SearchService,
        useValue: { globalSearch: async () => ({ results: [] }) },
      },
      {
        provide: IntegrationsService,
        useValue: { testConnection: async () => ({ success: true }) },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn)
    .overrideGuard(RolesGuard)
    .useValue(admitted)
    .compile();
  const app = module.createNestApplication({ logger: false });
  await app.init();
  return app;
}

const search = (app: INestApplication, principal: string) =>
  request(app.getHttpServer())
    .get('/search?q=ada')
    .set('x-test-principal', principal);
const providerTest = (app: INestApplication, principal: string) =>
  request(app.getHttpServer())
    .post('/integrations/test/sms')
    .set('x-test-principal', principal)
    .send({ provider: 'sandbox' });

describe('G3.5 abuse budgets across instances', () => {
  it('G3.5 BP-BLUEPRINT-0413-001 a budget spent on one instance is refused on another, stays separate for another operation and for another principal behind the same address, and falls back to a bounded cap, never unlimited, when the store is unreachable', async () => {
    const database = sharedDatabase();
    const one = await instance(database.prisma);
    const two = await instance(database.prisma);
    try {
      expect((await search(one, FIRST)).status).toBe(200);
      expect((await search(one, FIRST)).status).toBe(200);
      const elsewhere = await search(two, FIRST);
      expect(elsewhere.status).toBe(429);
      expect(elsewhere.headers['retry-after']).toMatch(/^[1-9]\d*$/);

      expect((await search(two, SECOND)).status).toBe(200);
      expect((await providerTest(two, FIRST)).status).toBe(200);

      database.state.down = true;
      const degraded: number[] = [];
      for (let i = 0; i < 4; i += 1) {
        degraded.push((await search(two, SECOND)).status);
      }
      expect(degraded).toEqual([200, 200, 429, 429]);
    } finally {
      await one.close();
      await two.close();
    }
  }, 120_000);
});
