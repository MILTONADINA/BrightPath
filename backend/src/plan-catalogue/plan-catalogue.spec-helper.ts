// Route harness for feature 93 PLC-1 to PLC-5. Real: module, controllers,
// services, authentication guard and token strategy, operator-grant guard,
// validation pipe and the bootstrap ceremony that writes the operator's grant.
// Only the database is in memory.
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { signHs256 } from '../common/testing/hs256-token.spec-helper';
import request from 'supertest';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import {
  grantStoreFake,
  matches,
  OPERATOR,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { PlanCatalogueModule } from './plan-catalogue.module';

type Row = Record<string, unknown>;

const ISSUER = 'https://plan-catalogue.test.invalid';
const SECRET = randomBytes(32).toString('hex');
export const LABELLED = '66666666-6666-4666-8666-666666666666';

/** `table` plus the guarded `updateMany` the lifecycles use. */
function writable(uniques: string[][]) {
  const base = table([], uniques);
  return {
    ...base,
    updateMany: jest.fn((a: { where: Row; data: Row }) => {
      const hits = base.rows.filter((r) => matches(r, a.where));
      for (const row of hits) Object.assign(row, a.data);
      return Promise.resolve({ count: hits.length });
    }),
  };
}

/** Unmodelled tables of the token strategy answer "no row". */
const emptyTable = () => ({
  ...table([], []),
  upsert: jest.fn(() => Promise.resolve({})),
  updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
  aggregate: jest.fn(() => Promise.resolve({ _max: {} })),
  groupBy: jest.fn(() => Promise.resolve([])),
});

function world() {
  const grants = grantStoreFake();
  grants.profiles.rows.push(
    ...[OPERATOR, LABELLED].map((id) => ({
      id,
      tenant_id: null,
      status: 'active',
      email: `${id}@example.test`,
    })),
  );
  grants.public_users.rows.push({
    id: LABELLED,
    tenant_id: null,
    status: 'active',
    deleted_at: null,
    email: `${LABELLED}@example.test`,
  });
  const tables = {
    plan_feature_catalog: writable([['id'], ['key']]),
    plan_parameter_catalog: writable([['id'], ['key']]),
    plan_addon_catalog: writable([['id'], ['key']]),
    plan_pricing_rules: writable([['id']]),
    plan_instances: writable([['id']]),
    plan_definitions: writable([['id']]),
    subscription_invoices: writable([['id']]),
    tenants: table([{ id: TENANT_A }, { id: TENANT_B }], [['id']]),
    // LABELLED holds the platform_admin role label and no grant.
    user_roles: table(
      [{ user_id: LABELLED, tenant_id: null, role: 'platform_admin' }],
      [],
    ),
  };
  const others = new Map<string, ReturnType<typeof emptyTable>>();
  const known: Record<string, unknown> = Object.assign(grants, tables);
  const store: Record<string, unknown> = new Proxy(known, {
    get(target, key) {
      if (typeof key !== 'string') return undefined;
      if (key === '$transaction')
        return (work: (tx: unknown) => unknown) => work(store);
      if (key in target) return target[key];
      if (key.startsWith('$') || key === 'then' || key.startsWith('on'))
        return undefined;
      if (!others.has(key)) others.set(key, emptyTable());
      return others.get(key);
    },
  });
  return { grants, tables, store };
}

export async function bootPlanCatalogue() {
  const saved = { ...process.env };
  process.env.SUPABASE_URL = ISSUER;
  process.env.SUPABASE_JWT_SECRET = SECRET;
  process.env.AUTH_JWKS_VALIDATION = 'dual';
  const w = world();
  const booted = await bootstrapFirstPlatformOperator(w.store as never, {
    principalId: OPERATOR,
    reason: 'first operator',
  });
  expect(booted).toMatchObject({ ok: true });
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, PlanCatalogueModule],
    providers: [SupabaseStrategy],
  })
    .overrideProvider(PrismaService)
    .useValue(w.store)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();

  const token = (sub: string) =>
    signHs256(
      {
        sub,
        role: 'authenticated',
        iss: `${ISSUER}/auth/v1`,
        aud: 'authenticated',
      },
      SECRET,
      600,
    );
  const get = (url: string, sub: string = OPERATOR) =>
    request(app.getHttpServer())
      .get(url)
      .set('Authorization', `Bearer ${token(sub)}`);
  const post = (url: string, body: object = {}, sub: string = OPERATOR) =>
    request(app.getHttpServer())
      .post(url)
      .set('Authorization', `Bearer ${token(sub)}`)
      .send(body);
  const revoke = () => {
    for (const grant of w.grants.access_grants.rows)
      grant.effective_to = new Date(Date.now() - 1000);
  };
  const close = async () => {
    await app.close();
    process.env = { ...saved };
  };
  return { ...w, app, get, post, revoke, close };
}
