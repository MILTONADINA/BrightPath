/**
 * FR-031-AC-5 and AC-6 (J109, J110): publication through the real routes, with
 * the finance module's own binding, the real NamedApproverService, the real
 * RolesGuard and the real PrismaService over a PostgreSQL (PGlite) that holds
 * every repository migration. The one double is token verification
 * (SupabaseGuard): there is no auth provider here.
 *
 * Written directly, not through a route:
 *  - the tenant, school and people (provisioning);
 *  - the administrator's `school_administrator` grant, in the shape
 *    POST /access/role-grants stores (role-grant-issue.helper.ts), and the
 *    administrator's step-up proof (the re-authentication ceremony);
 *  - the drafter's and approver's `user_roles` rows. POST /user-roles writes
 *    them, but only in a school whose founder signed up and holds a role row. A
 *    school provisioned by the platform operator holds none (feature 19,
 *    PROVISIONAL under FR-031), so this proves nothing for such a school.
 * The nominations that admit the approver are written by the naming route only.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  type ExecutionContext,
  type INestApplication,
  Logger,
  type Provider,
  type Type,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ReleaseAuthorityDb,
  startReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { FinanceModule } from './finance.module';
import { PROCUREMENT_APPROVER_PORT } from './procurement-governance-contract.helper';
import { ProcurementGovernanceController } from './procurement-governance.controller';
import { ProcurementGovernanceService } from './procurement-governance.service';

// Importing the finance module pulls ExcelJS (ESM-only uuid) through the
// reports controller, which this proof does not mount.
jest.mock('./finance-reports.controller', () => ({
  FinanceReportsController: class FinanceReportsController {},
}));

jest.setTimeout(180_000);

const TENANT = randomUUID();
const SCHOOL = randomUUID();
const ADMIN = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();
/** Holds no role row: the operator chain writes only role grants. */
const GRANT_ONLY = randomUUID();
const OPERATOR = randomUUID();
const BASE = '/finance/procurement/governed/drafts';
const NAMING = `/access/schools/${SCHOOL}/approvers`;
const saved = { ...process.env };

let db: ReleaseAuthorityDb;
let app: INestApplication;

const sessionOf = (person: string) => `session-${person}`;

/** The finance module's own wiring for the governed procurement routes. */
function financeProcurementWiring() {
  const providers = (
    Reflect.getMetadata('providers', FinanceModule) as Provider[]
  ).filter(
    (p) =>
      p === ProcurementGovernanceService ||
      (typeof p === 'object' && p.provide === PROCUREMENT_APPROVER_PORT),
  );
  const imports = (
    Reflect.getMetadata('imports', FinanceModule) as Type[]
  ).filter((m) => m === PrismaModule || m === ApproverGrantsModule);
  return { providers, imports };
}

async function seed(prisma: PrismaService) {
  await prisma.$executeRaw`
    INSERT INTO tenants(id,name,type,slug,country_code,currency,timezone)
    VALUES (${TENANT}::uuid,'Binding proof','school','binding-proof','KE','KES','UTC')`;
  // A leaf organization and its one school profile commit together.
  await prisma.$transaction([
    prisma.$executeRaw`
      INSERT INTO organizations(id,tenant_id,name,type)
      VALUES (${SCHOOL}::uuid,${TENANT}::uuid,'Leaf school','school')`,
    prisma.$executeRaw`
      INSERT INTO schools(tenant_id,organization_id,name,type,level)
      VALUES (${TENANT}::uuid,${SCHOOL}::uuid,'Leaf school','k12','primary')`,
  ]);
  const people = [ADMIN, DRAFTER, APPROVER, GRANT_ONLY];
  for (const [index, id] of people.entries()) {
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`
      INSERT INTO public.users(id,tenant_id,email,first_name,last_name)
      VALUES (${id}::uuid,${TENANT}::uuid,${`binding-${index}@example.test`},'Synthetic','Person')
      ON CONFLICT (id) DO NOTHING`;
    await prisma.$executeRaw`
      INSERT INTO public.profiles(id,tenant_id) VALUES (${id}::uuid,${TENANT}::uuid)
      ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id`;
  }
  await prisma.access_grants.create({
    data: {
      tenant_id: TENANT,
      scope_kind: 'SCHOOL',
      organization_id: SCHOOL,
      principal_id: ADMIN,
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      effective_from: new Date(Date.now() - 3_600_000),
      status: 'ACTIVE',
      version: 1,
      granted_by: OPERATOR,
      intent_id: randomUUID(),
      request_digest: createHash('sha256').update('admin').digest('hex'),
      grant_key: createHash('sha256').update('admin-key').digest('hex'),
    },
  });
  await prisma.session_reauth_proofs.create({
    data: {
      tenant_id: TENANT,
      user_id: ADMIN,
      session_id: sessionOf(ADMIN),
      authenticated_at: new Date(),
    },
  });
  await prisma.user_roles.createMany({
    data: [DRAFTER, APPROVER].map((user_id) => ({
      user_id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'finance',
    })),
  });
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  await seed(db.prisma);
  const wiring = financeProcurementWiring();
  const module = await Test.createTestingModule({
    imports: [...wiring.imports, ApproverGrantsHttpModule, RoleGrantsModule],
    controllers: [ProcurementGovernanceController],
    providers: wiring.providers,
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user?: object;
        }>();
        const sub = req.headers['x-test-user'];
        req.user = { sub, tenant_id: TENANT, sessionId: sessionOf(sub) };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  jest.restoreAllMocks();
  process.env = { ...saved };
});

const post = (person: string, path: string, body: object) =>
  request(app.getHttpServer() as Parameters<typeof request>[0])
    .post(path)
    .set('x-test-user', person)
    .set('Idempotency-Key', randomUUID())
    .send(body);

const name = (family: string, person: string = APPROVER) =>
  post(ADMIN, NAMING, {
    intent_id: randomUUID(),
    family,
    person_id: person,
    effective_to: new Date(Date.now() + 86_400_000).toISOString(),
    reason: 'Appointed by the school board',
  });

const publish = (draftId: string, person: string = APPROVER) =>
  post(person, `${BASE}/${draftId}/publish`, {
    intent_id: randomUUID(),
    expected_previous_id: null,
    reason: 'Checked against the school file',
  });

const notNamed = {
  code: 'FINANCE.PROCUREMENT.APPROVER_REQUIRED',
};

const versions = async () => {
  const rows = await db.prisma.$queryRaw<{ kind: string; by: string }[]>`
    SELECT d.kind, v.created_by::text AS by
    FROM public.finance_procurement_versions v
    JOIN public.finance_procurement_drafts d ON d.id = v.draft_id
    ORDER BY d.kind DESC`;
  return rows;
};

it('FR-031-AC-5 FR-031-AC-6 a person the school named publishes a supplier and a purchase order', async () => {
  const asked = jest.spyOn(
    NamedApproverService.prototype,
    'requireNamedApproverInTransaction',
  );
  const supplier = await post(DRAFTER, BASE, {
    organization_id: SCHOOL,
    kind: 'SUPPLIER',
    event_kind: 'PUBLISH',
    supplier: { name: 'Acme Stationers' },
    intent_id: randomUUID(),
  }).expect(201);
  const early = await publish(supplier.body.id as string).expect(409);
  expect(early.body).toMatchObject(notNamed);

  await name('FINANCE_SUPPLIER').expect(201);
  await publish(supplier.body.id as string).expect(201);
  expect(asked).toHaveBeenLastCalledWith(
    expect.anything(),
    TENANT,
    SCHOOL,
    'FINANCE_SUPPLIER',
    APPROVER,
  );

  const order = await post(DRAFTER, BASE, {
    organization_id: SCHOOL,
    kind: 'PURCHASE_ORDER',
    event_kind: 'PUBLISH',
    currency: 'KES',
    order: {
      po_number: 'PO-1',
      supplier_id: supplier.body.record_id as string,
      order_date: new Date().toISOString().slice(0, 10),
      lines: [{ description: 'Chalk', quantity: '2', unit_price: '1.50' }],
    },
    intent_id: randomUUID(),
  }).expect(201);
  // Named for suppliers only: the order family admits nobody yet.
  const other = await publish(order.body.id as string).expect(409);
  expect(other.body).toMatchObject(notNamed);

  await name('FINANCE_PURCHASE_ORDER').expect(201);
  await publish(order.body.id as string).expect(201);

  expect(await versions()).toEqual([
    { kind: 'SUPPLIER', by: APPROVER },
    { kind: 'PURCHASE_ORDER', by: APPROVER },
  ]);
});

it('FR-031-AC-7 a staff member by grant alone is named, and the role gate still refuses their publish', async () => {
  await post(ADMIN, '/access/role-grants', {
    intent_id: randomUUID(),
    principal_id: GRANT_ONLY,
    role: 'finance_approver',
    organization_id: SCHOOL,
  }).expect(201);
  const named = await name('FINANCE_SUPPLIER', GRANT_ONLY);
  expect({ status: named.status, body: named.body as object }).toMatchObject({
    status: 201,
    body: { person_id: GRANT_ONLY, state: 'ACTIVE' },
  });
  const checker = new NamedApproverService(db.prisma, {
    user: { tenant_id: TENANT },
  });
  await expect(
    db.prisma.$transaction((tx) =>
      checker.requireNamedApproverInTransaction(
        tx,
        TENANT,
        SCHOOL,
        'FINANCE_SUPPLIER',
        GRANT_ONLY,
      ),
    ),
  ).resolves.not.toThrow();
  expect(
    await db.prisma.user_roles.count({ where: { user_id: GRANT_ONLY } }),
  ).toBe(0);

  const draft = await post(DRAFTER, BASE, {
    organization_id: SCHOOL,
    kind: 'SUPPLIER',
    event_kind: 'PUBLISH',
    supplier: { name: 'Second Supplier' },
    intent_id: randomUUID(),
  }).expect(201);
  const before = await versions();
  const refused = await publish(draft.body.id as string, GRANT_ONLY).expect(
    403,
  );
  expect(refused.body).toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
  expect(await versions()).toEqual(before);
});
