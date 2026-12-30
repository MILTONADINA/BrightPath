/**
 * FR-035-AC-6 (J175, J196): fund and provider governance through the real
 * routes, with the real RolesGuard, service, capability grant route and
 * PrismaService over a PostgreSQL (PGlite) that holds every repository
 * migration. The one double is token verification (SupabaseGuard).
 *
 * This is a ROLE-LABEL case: the route's role gate admits role rows only.
 *
 * Written directly, not through a route:
 *  - the tenant, school and people (provisioning);
 *  - the administrator's `school_administrator` grant and step-up proof;
 *  - the drafter's and publisher's `user_roles` rows;
 *  - their second-factor elevation, through the writer the provider ceremony
 *    uses (recordSessionElevation).
 * Their staff membership is written by POST /access/role-grants and every
 * governance capability by POST /access/schools/:id/capabilities.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  type ExecutionContext,
  type INestApplication,
  Logger,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { recordSessionElevation } from '../auth-ceremonies/mfa-elevation.helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ReleaseAuthorityDb,
  startReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SchoolCapabilityGrantsModule } from '../school-capability-grants/school-capability-grants.module';
import { FinanceGovernanceController } from './finance-governance.controller';
import { FinanceGovernanceService } from './finance-governance.service';

jest.setTimeout(180_000);

const TENANT = randomUUID();
const SCHOOL = randomUUID();
const ADMIN = randomUUID();
const DRAFTER = randomUUID();
const PUBLISHER = randomUUID();
/** Holds the same grants as a publisher, but no role row. */
const GRANT_ONLY = randomUUID();
const BASE = '/finance/governance';
const FAMILIES = ['fund_policy', 'fund', 'provider_policy', 'provider'];
const DAY = 86_400_000;
/** One end for every publication: a record never outlives its policy. */
const UNTIL = new Date(Date.now() + 10 * DAY).toISOString();
const saved = { ...process.env };

let db: ReleaseAuthorityDb;
let app: INestApplication;

const sessionOf = (person: string) => `session-${person}`;

async function seed(prisma: PrismaService) {
  await prisma.$executeRaw`
    INSERT INTO tenants(id,name,type,slug,country_code,currency,timezone)
    VALUES (${TENANT}::uuid,'Governance proof','school','governance-proof','KE','KES','UTC')`;
  // A leaf organization and its one school profile commit together.
  await prisma.$transaction([
    prisma.$executeRaw`
      INSERT INTO organizations(id,tenant_id,name,type)
      VALUES (${SCHOOL}::uuid,${TENANT}::uuid,'Leaf school','school')`,
    prisma.$executeRaw`
      INSERT INTO schools(tenant_id,organization_id,name,type,level)
      VALUES (${TENANT}::uuid,${SCHOOL}::uuid,'Leaf school','k12','primary')`,
  ]);
  const people = [ADMIN, DRAFTER, PUBLISHER, GRANT_ONLY];
  for (const [index, id] of people.entries()) {
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${id}::uuid)`;
    await prisma.$executeRaw`
      INSERT INTO public.users(id,tenant_id,email,first_name,last_name)
      VALUES (${id}::uuid,${TENANT}::uuid,${`governance-${index}@example.test`},'Synthetic','Person')
      ON CONFLICT (id) DO NOTHING`;
    await prisma.$executeRaw`
      INSERT INTO public.profiles(id,tenant_id) VALUES (${id}::uuid,${TENANT}::uuid)
      ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id`;
  }
  const digest = (text: string) =>
    createHash('sha256').update(text).digest('hex');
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
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: digest('admin'),
      grant_key: digest('admin-key'),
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
    data: [DRAFTER, PUBLISHER].map((user_id) => ({
      user_id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'finance',
    })),
  });
}

const post = (person: string, path: string, body: object) =>
  request(app.getHttpServer() as Parameters<typeof request>[0])
    .post(path)
    .set('x-test-user', person)
    .set('Idempotency-Key', randomUUID())
    .send(body);

const list = (person: string) =>
  request(app.getHttpServer() as Parameters<typeof request>[0])
    .get(`${BASE}/drafts`)
    .set('x-test-user', person);

const elevate = (person: string) =>
  expect(
    recordSessionElevation(db.prisma, {
      subjectId: person,
      sessionId: sessionOf(person),
      factorId: randomUUID(),
    }),
  ).resolves.toBe(true);

const draftBody = (
  family: string,
  subject: string,
  content: object,
): object => ({
  organization_id: SCHOOL,
  family,
  subject_ref: subject,
  content,
  intent_id: randomUUID(),
});

const publication = (draftId: string, fromMs: number) => ({
  organization_id: SCHOOL,
  draft_id: draftId,
  intent_id: randomUUID(),
  expected_previous_id: null,
  event_kind: 'PUBLISH',
  effective_from: new Date(fromMs).toISOString(),
  effective_to: UNTIL,
  reason: 'school-reason-1',
  evidence_ref: 'school-evidence-1',
  provenance_ref: 'school-provenance-1',
});

const fund = {
  purpose_ref: 'school-purpose-1',
  currency: 'KES',
  custody_ref: 'school-custody-1',
  retirement_rule_ref: 'school-retirement-1',
};
const provider = {
  operation: 'PROMPT',
  provider: 'stripe',
  product_version: 'school-version-1',
  account_ref: 'school-account-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  custody_ref: 'school-custody-2',
  retirement_rule_ref: 'school-retirement-2',
  evidence_state: 'CLEAR',
};

const stored = () =>
  db.prisma.$queryRaw<{ family: string; by: string }[]>`
    SELECT family, created_by::text AS by
    FROM public.finance_governance_versions ORDER BY family`;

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
  const module = await Test.createTestingModule({
    imports: [PrismaModule, RoleGrantsModule, SchoolCapabilityGrantsModule],
    controllers: [FinanceGovernanceController],
    providers: [FinanceGovernanceService],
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
        req.user = {
          sub,
          userId: sub,
          tenant_id: TENANT,
          sessionId: sessionOf(sub),
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  jest.restoreAllMocks();
  process.env = { ...saved };
});

it('FR-035-AC-6 granted holders draft, publish and list fund and provider records; the grant alone is refused', async () => {
  const appointments = [
    { person: DRAFTER, duty: 'draft' },
    { person: PUBLISHER, duty: 'publish' },
    { person: GRANT_ONLY, duty: 'publish' },
  ];
  for (const { person, duty } of appointments) {
    await post(ADMIN, '/access/role-grants', {
      intent_id: randomUUID(),
      principal_id: person,
      role: 'finance_approver',
      organization_id: SCHOOL,
    }).expect(201);
    for (const family of FAMILIES) {
      await post(ADMIN, `/access/schools/${SCHOOL}/capabilities`, {
        intent_id: randomUUID(),
        capability: `finance.governance.${family}.${duty}`,
        person_id: person,
        effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
        reason: 'Appointed by the school board',
      }).expect(201);
    }
    await elevate(person);
  }

  const records = [
    { family: 'FUND_POLICY', subject: 'policy', content: { rules: [fund] } },
    { family: 'FUND', subject: 'fund-1', content: fund },
    {
      family: 'PROVIDER_POLICY',
      subject: 'policy',
      content: { rules: [provider] },
    },
    { family: 'PROVIDER', subject: 'provider-1', content: provider },
  ];
  const start = Date.now() + 60_000;
  const published: string[] = [];
  for (const [index, record] of records.entries()) {
    const draft = await post(
      DRAFTER,
      `${BASE}/drafts`,
      draftBody(record.family, record.subject, record.content),
    ).expect(201);
    const draftId = draft.body.id as string;
    // Each record starts after the policy it is published under.
    const body = publication(draftId, start + index * 1000);
    const before = await stored();
    // The drafter holds no publish grant.
    await post(DRAFTER, `${BASE}/publications`, body).expect(403);
    // The same publish grants without a role row do not pass the route.
    const refused = await post(GRANT_ONLY, `${BASE}/publications`, body);
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
    expect(await stored()).toEqual(before);
    await post(PUBLISHER, `${BASE}/publications`, body).expect(201);
    published.push(draftId);
  }

  expect(await stored()).toEqual(
    ['FUND', 'FUND_POLICY', 'PROVIDER', 'PROVIDER_POLICY'].map((family) => ({
      family,
      by: PUBLISHER,
    })),
  );
  const listed = await list(PUBLISHER).expect(200);
  expect(
    (listed.body as { data: { id: string }[] }).data.map((d) => d.id).sort(),
  ).toEqual([...published].sort());
  await list(GRANT_ONLY).expect(403);
  expect(
    await db.prisma.user_roles.count({ where: { user_id: GRANT_ONLY } }),
  ).toBe(0);
});
