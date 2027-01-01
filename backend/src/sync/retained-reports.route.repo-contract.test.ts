import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import * as grantRules from '../auth/role-grants/role-grant-rules.helper';
import { PROVISIONING_ENV } from '../auth/role-grants/testing/provisioned-owner.spec-helper';
import {
  seedSchool,
  seedTenant,
  seedUser,
  startChainDb,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from '../search/search.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';

jest.setTimeout(300_000);
const path = '/api/v1/sync/retained-reports';
const permission = 'reports.retained.read';
const underlying = 'finance.export.retrieve';
const DAY = 86400000;
const saved = { ...process.env };
let db: Awaited<ReturnType<typeof startChainDb>>;
let prisma: PrismaService;
let app: INestApplication;
let tenantId: string, school: string, sibling: string, otherTenant: string;
let holder: string,
  bare: string,
  dataOnly: string,
  namedOnly: string,
  split: string;
let leaf: string | null;
let exportId: string;
let caller: { sub: string; tenant_id: string; actorSub?: string },
  proven = true;
const id = randomUUID();
const reportIds: string[] = [];
const ORIGIN = 'https://portal.brightpath.example';

const env = {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 13).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_SETUP_LINK_SECONDS: '3600',
  EVENT_FEED_CURSOR_SECRET: 'e'.repeat(40),
  FRONTEND_URL: ORIGIN,
  ENCRYPTION_KEY: 'x'.repeat(40),
  SUPABASE_URL: 'https://identity.fixture.example',
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'test-only',
  SUPABASE_JWT_SECRET: 'j'.repeat(40),
};
async function person(): Promise<string> {
  const id = await seedUser(prisma, tenantId);
  await prisma.profiles.upsert({
    where: { id },
    create: { id, tenant_id: tenantId },
    update: { tenant_id: tenantId },
  });
  return id;
}

async function grant(
  principal: string,
  schoolId: string,
  role: string | null,
  operations: string[],
) {
  const actor = randomUUID();
  const effective_from = new Date(Date.now() - DAY);
  const intent = { intent_id: randomUUID(), request_digest: 'a'.repeat(64) };
  const scope = { tenant_id: tenantId, organization_id: schoolId };
  // A nomination is stored with its ISSUED event, as the naming path writes it.
  await prisma.$transaction(async (tx) => {
    const row = await tx.access_grants.create({
      data: {
        ...scope,
        ...intent,
        scope_kind: 'SCHOOL',
        principal_id: principal,
        role,
        operations,
        delegable: false,
        granted_by: actor,
        effective_from,
        effective_to: new Date(Date.now() + 30 * DAY),
        status: 'ACTIVE',
        grant_key: randomUUID(),
      },
      select: { id: true },
    });
    if (role !== null) return;
    await tx.access_grant_events.create({
      data: {
        ...scope,
        ...intent,
        grant_id: row.id,
        kind: 'ISSUED',
        to_version: 1,
        effective_at: effective_from,
        actor_id: actor,
        reason: 'Named by the school',
      },
    });
  });
}

async function staff(...ops: string[]) {
  const user = await person();
  await grant(user, school, 'teacher', ['BP-ATTENDANCE-COMMIT-001']);
  for (const op of ops) await grant(user, school, null, [op]);
  return user;
}
beforeAll(async () => {
  Object.assign(process.env, PROVISIONING_ENV, env);
  db = await startChainDb();
  prisma = db.prisma;
  tenantId = await seedTenant(prisma);
  otherTenant = await seedTenant(prisma);
  school = (await seedSchool(prisma, tenantId)).schoolId;
  sibling = (await seedSchool(prisma, tenantId)).schoolId;
  holder = await staff(permission, underlying);
  bare = await staff();
  dataOnly = await staff(underlying);
  namedOnly = await staff(permission);
  split = await staff(permission);
  await grant(split, sibling, 'teacher', ['BP-ATTENDANCE-COMMIT-001']);
  await grant(split, sibling, null, [underlying]);
  const report = {
    tenant_id: tenantId,
    organization_id: school,
    principal_id: holder,
    report_kind: 'finance.export',
    as_of_identity: 'Balance',
    as_of_observed_at: new Date(0),
    expires_at: new Date(Date.now() + 3_600_000),
  };
  await prisma.sync_retained_reports.create({ data: { ...report, id } });
  for (const change of [
    { organization_id: sibling },
    { principal_id: bare },
    { report_kind: 'unmapped' },
    {
      tenant_id: otherTenant,
      organization_id: (await seedSchool(prisma, otherTenant)).schoolId,
    },
    { expires_at: new Date(1) },
    { revoked_at: new Date() },
  ]) {
    reportIds.push(
      (
        await prisma.sync_retained_reports.create({
          data: { ...report, ...change },
        })
      ).id,
    );
  }
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...caller,
          id: caller.sub,
          userId: caller.sub,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  app.use((req: object, _res: object, next: () => void) => {
    const { sub, tenant_id: tenant } = caller;
    const snapshot: RequestAuthorizationSnapshot = {
      kind: 'request',
      subjectId: sub,
      tenantId: tenant,
      leafSchoolId: leaf,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: proven ? 'aal2' : 'aal1',
      revoked: false,
      capabilities: new Set(),
      takenAt: new Date().toISOString(),
      sessionId: randomUUID(),
      principalTenantId: tenant,
      profile: {
        found: true,
        status: 'active',
        tenantId: tenant,
        organizationId: school,
        mustChangePassword: false,
        updatedAtMs: null,
      },
      tenantState: {
        found: true,
        status: 'active',
        isActive: true,
        inactive: false,
      },
      roleRows: [],
      mfa: {
        requireMfa: false,
        factor: proven
          ? { id: sub, version: 1, verifiedAtMs: Date.now() }
          : null,
        sessionProven: proven,
        hasVerifiedFactor: false,
      },
      sessionRevoked: false,
    };
    attachSnapshot(req, snapshot);
    next();
  });
  configureApp(app, { skipCors: true });
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = saved;
});
beforeEach(async () => {
  caller = { sub: holder, tenant_id: tenantId };
  proven = true;
  leaf = school;
});
async function get(report?: string) {
  // Pace requests under the real short-window throttle.
  await new Promise((resolve) => setTimeout(resolve, 270));
  return request(app.getHttpServer()).get(report ? `${path}/${report}` : path);
}
it('AC1 lists only live own reports and persists a READ for each open without role labels', async () => {
  expect(await prisma.user_roles.count({ where: { user_id: holder } })).toBe(0);
  const list = await get();
  expect([list.status, list.body.data]).toEqual([
    200,
    {
      pagination: 'LIVE_KEYSET',
      exports: [],
      items: [
        {
          id,
          report_kind: 'finance.export',
          as_of_observed_at: new Date(0).toISOString(),
        },
      ],
      nextCursor: null,
    },
  ]);
  for (let count = 1; count <= 2; count++) {
    const res = await get(id);
    expect(res.body.data).toMatchObject({
      reportId: id,
      asOfIdentity: 'Balance',
      readAuthority: 'NOT_RENEWED',
      currentDataImplied: false,
    });
    expect(
      await prisma.audit_logs.count({
        where: {
          tenant_id: tenantId,
          school_id: school,
          user_id: holder,
          resource_id: id,
          resource_type: 'sync.retained_report',
          action: 'READ',
        },
      }),
    ).toBe(count);
  }
});
it('AC1 withholds the report when the audit fails', async () => {
  const audit = jest
    .spyOn(AuditService.prototype, 'logAwait')
    .mockRejectedValueOnce(new Error('offline'));
  try {
    const res = await get(id);
    expect(res.status).toBe(500);
    expect(res.text).not.toContain('Balance');
  } finally {
    audit.mockRestore();
  }
});
it.each([
  'bare',
  'data only',
  'named only',
  'split schools',
  'other tenant',
  'support',
  'no MFA',
])('AC2 refuses both reads: %s', async (mode) => {
  caller.sub =
    new Map([
      ['bare', bare],
      ['data only', dataOnly],
      ['named only', namedOnly],
      ['split schools', split],
    ]).get(mode) ?? holder;
  if (mode === 'support') caller.actorSub = randomUUID();
  if (mode === 'other tenant') caller.tenant_id = otherTenant;
  proven = mode !== 'no MFA';
  expect([(await get()).status, (await get(id)).status]).toEqual([403, 403]);
});
it('AC2 rechecks school, principal, kind, tenant, expiry and revocation at open', async () => {
  const statuses = [];
  for (const report of reportIds) statuses.push((await get(report)).status);
  expect(statuses).toEqual([404, 404, 404, 404, 410, 403]);
});
it('AC3 pins both reads beside the FR-032 creation refusal, with no revoke route', () => {
  const rows = RELEASE_CATALOGUE_ENTRIES.filter((row) =>
    row.binding.includes(path),
  );
  expect(rows.map((row) => row.binding).sort()).toEqual([
    `GET ${path}`,
    `GET ${path}/:reportId`,
    `POST ${path}`,
  ]);
  expect(new Set(rows.map((row) => row.catalogue_operation_id)).size).toBe(3);
  for (const row of rows) expect(validateCatalogueEntry(row)).toEqual([]);
});

// ── J203 (BM-345): the retention rule and the create lane ─────────────────
// A person who holds only the stored grant, with no role label, reaches the
// rule lane and finishes the act; no client-side preflight is involved.

const rulePath = '/api/v1/sync/retention-rules';
let ruleDrafts = '';
let rulePublish = '';

async function rulePeople() {
  school = (await seedSchool(prisma, tenantId)).schoolId;
  leaf = school;
  holder = await staff(permission, underlying);
  exportId = (
    await prisma.finance_exports.create({
      data: {
        tenant_id: tenantId,
        organization_id: school,
        created_by: holder,
        kind: 'settlements',
        as_of: new Date(),
        cohort_digest: 'a'.repeat(64),
        row_count: 0,
        purpose: 'Audit',
        snapshot: { rows: [] },
        download_expires_at: new Date(Date.now() + DAY),
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
      },
    })
  ).id;
  ruleDrafts = await staff(
    'reports.retention.draft',
    'reports.retention.publish',
  );
  rulePublish = await staff('reports.retention.publish');
}

async function postTo(url: string, body: unknown) {
  // Pace requests under the real short-window throttle.
  await new Promise((resolve) => setTimeout(resolve, 270));
  return request(app.getHttpServer()).post(url).send(body);
}

async function draftRule(sub: string, periodDays = 7) {
  caller = { sub, tenant_id: tenantId };
  proven = true;
  return postTo(`${rulePath}/draft`, {
    period_days: periodDays,
    lawful_basis: 'LEGAL_OBLIGATION',
    basis_reason: 'Statutory retention of finance exports',
    intent_id: randomUUID(),
  });
}

async function publishRule(ruleId: string, version: number, sub = rulePublish) {
  caller = { sub, tenant_id: tenantId };
  proven = true;
  return postTo(`${rulePath}/publish`, {
    rule_id: ruleId,
    reviewed_version: version,
    intent_id: randomUUID(),
  });
}

async function keepReport(identity: string, intent?: string) {
  caller = { sub: holder, tenant_id: tenantId };
  proven = true;
  await new Promise((resolve) => setTimeout(resolve, 270));
  const req = request(app.getHttpServer())
    .post(path)
    .send({
      report_kind: 'finance.export',
      as_of_identity: identity,
      intent_id: intent ?? randomUUID(),
    });
  if (intent) req.set('Idempotency-Key', intent);
  return req;
}

it('AC1 the rule lane reaches the server for grant holders alone', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts);
  expect(draft.status).toBe(201);
  expect(draft.body.data).toMatchObject({
    state: 'draft',
    version: 1,
    period_days: 7,
    lawful_basis: 'LEGAL_OBLIGATION',
  });
  const published = await publishRule(draft.body.data.id, 1);
  expect(published.status).toBe(201);
  expect(published.body.data).toMatchObject({ state: 'live', version: 1 });
  caller = { sub: rulePublish, tenant_id: tenantId };
  proven = true;
  await new Promise((resolve) => setTimeout(resolve, 270));
  const state = await request(app.getHttpServer()).get(rulePath);
  expect(state.status).toBe(200);
  expect(state.body.data.live).toMatchObject({ version: 1, period_days: 7 });
});

it('AC2 the author of a draft is not its judge, and the end stops new keeps', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts);
  const ruleId = draft.body.data.id;
  const self = await publishRule(ruleId, 1, ruleDrafts);
  expect(self.status).toBe(409);
  expect(self.body.error.code).toBe('TENANT.RESTRICTION.CONFLICT');
  const published = await publishRule(ruleId, 1);
  expect(published.status).toBe(201);
  expect(published.body.data).toMatchObject({ state: 'live', version: 1 });
  caller = { sub: ruleDrafts, tenant_id: tenantId };
  proven = true;
  await new Promise((resolve) => setTimeout(resolve, 270));
  const ended = await postTo(`${rulePath}/terminate`, {
    reason: 'Superseded by counsel',
    reviewed_version: 1,
    intent_id: randomUUID(),
  });
  expect(ended.status).toBe(201);
  expect(ended.body.data.live).toBeNull();
  const refused = await keepReport('after-end');
  expect(refused.status).toBe(404);
  expect(refused.body.error.code).toBe('RELEASE.OPERATION.DISABLED');
});

it('AC2 the create reads the live rule in one transaction and stores its version', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  const intent = randomUUID();
  const kept = await keepReport(exportId, intent);
  expect(kept.status).toBe(201);
  expect(kept.body.data).toMatchObject({
    reportKind: 'finance.export',
    asOfIdentity: exportId,
    readAuthority: 'NOT_RENEWED',
    retentionRuleVersion: 1,
  });
  const replay = await keepReport(exportId, intent);
  expect(replay.status).toBe(201);
  expect(replay.body.data.reportId).toBe(kept.body.data.reportId);
  const conflict = await keepReport('finance-q3', intent);
  expect(conflict.status).toBe(409);
  expect(conflict.body.error.code).toBe(
    'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  );
});

it('AC2 a refusal before the first write carries provenNoEffect, so the key works once the cause is gone', async () => {
  await rulePeople();
  caller = { sub: holder, tenant_id: tenantId };
  proven = true;
  const dead = randomUUID();
  const refused = await keepReport(exportId, dead);
  expect(refused.status).toBe(404);
  expect(refused.body.error.code).toBe('RELEASE.OPERATION.DISABLED');
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  const kept = await keepReport(exportId, dead);
  expect(kept.status).toBe(201);
});

it('AC2 the create lane refuses without the capability and for a support session', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  caller = { sub: bare, tenant_id: tenantId };
  proven = true;
  await new Promise((resolve) => setTimeout(resolve, 270));
  const noGrant = await request(app.getHttpServer()).post(path).send({
    report_kind: 'finance.export',
    as_of_identity: 'finance-q2',
    intent_id: randomUUID(),
  });
  expect(noGrant.status).toBe(403);
  caller = { sub: holder, tenant_id: tenantId, actorSub: randomUUID() };
  proven = true;
  await new Promise((resolve) => setTimeout(resolve, 270));
  const support = await request(app.getHttpServer()).post(path).send({
    report_kind: 'finance.export',
    as_of_identity: 'finance-q2',
    intent_id: randomUUID(),
  });
  expect(support.status).toBe(403);
});

async function revokeGrant(principal: string) {
  await prisma.access_grants.updateMany({
    where: {
      tenant_id: tenantId,
      principal_id: principal,
      organization_id: school,
    },
    data: { status: 'REVOKED' },
  });
}
const settled = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

it('AC2 a person who only drafts reads the rule they drafted', async () => {
  await rulePeople();
  const drafter = await staff('reports.retention.draft');
  expect((await draftRule(drafter)).status).toBe(201);
  await settled(270);
  const state = await request(app.getHttpServer()).get(rulePath);
  expect(state.status).toBe(200);
  expect(state.body.data.versions).toHaveLength(1);
  const publish = await publishRule(state.body.data.versions[0].id, 1, drafter);
  expect(publish.status).toBe(403);
});

it('AC2 the same draft intent sent again writes one version, other content is refused', async () => {
  await rulePeople();
  caller = { sub: ruleDrafts, tenant_id: tenantId };
  const body = {
    period_days: 7,
    lawful_basis: 'CONSENT',
    basis_reason: 'First',
    intent_id: randomUUID(),
  };
  const first = await postTo(`${rulePath}/draft`, body);
  const again = await postTo(`${rulePath}/draft`, body);
  const other = await postTo(`${rulePath}/draft`, { ...body, period_days: 9 });
  expect([first.status, again.status, other.status]).toEqual([201, 201, 409]);
  expect(again.body.data.id).toBe(first.body.data.id);
  expect(
    await prisma.sync_retention_rules.count({
      where: { tenant_id: tenantId, organization_id: school },
    }),
  ).toBe(1);
});

it('AC2 a newer rule ends the live one, and an unseen version is never ended', async () => {
  await rulePeople();
  const one = await draftRule(ruleDrafts, 7);
  await publishRule(one.body.data.id, 1);
  const two = await draftRule(ruleDrafts, 9);
  expect((await publishRule(two.body.data.id, 2)).status).toBe(201);
  const rows = await prisma.sync_retention_rules.findMany({
    where: { tenant_id: tenantId, organization_id: school },
    orderBy: { version: 'asc' },
    select: { state: true },
  });
  expect(rows.map((row) => row.state)).toEqual(['ended', 'live']);
  caller = { sub: ruleDrafts, tenant_id: tenantId };
  const stale = await postTo(`${rulePath}/terminate`, {
    reason: 'Old screen',
    reviewed_version: 1,
    intent_id: randomUUID(),
  });
  expect(stale.status).toBe(409);
});

it('AC2 the table itself refuses a second live rule, a rewrite and a way back', async () => {
  await rulePeople();
  const one = await draftRule(ruleDrafts, 7);
  await publishRule(one.body.data.id, 1);
  const two = await draftRule(ruleDrafts, 9);
  const change = (id: string, data: { state?: string; period_days?: number }) =>
    prisma.sync_retention_rules.update({ where: { id }, data });
  await expect(change(two.body.data.id, { state: 'live' })).rejects.toThrow();
  await expect(change(one.body.data.id, { period_days: 30 })).rejects.toThrow();
  await expect(change(one.body.data.id, { state: 'draft' })).rejects.toThrow();
});

it('AC2 a keep without the header is still kept once for its intent', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  caller = { sub: holder, tenant_id: tenantId };
  const body = {
    report_kind: 'finance.export',
    as_of_identity: exportId,
    intent_id: randomUUID(),
  };
  const first = await postTo(path, body);
  const again = await postTo(path, body);
  const other = await postTo(path, { ...body, as_of_identity: 'another' });
  expect([first.status, again.status, other.status]).toEqual([201, 201, 409]);
  expect(again.body.data.reportId).toBe(first.body.data.reportId);
});

it('AC-D.3 a grant that ends after the guard, before the lock, writes nothing', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  const lock = jest
    .spyOn(grantRules, 'lockSchoolGrants')
    .mockImplementationOnce(async (tx) => {
      // The one database connection is the writer's: end the grant on it. The
      // refusal rolls this back with the rest, so the grant is there again.
      await tx.$executeRaw`UPDATE public.access_grants SET status='REVOKED' WHERE tenant_id=${tenantId}::uuid AND organization_id=${school}::uuid AND principal_id=${holder}::uuid`;
    });
  const intent = randomUUID();
  try {
    expect((await keepReport(exportId, intent)).status).toBe(403);
    expect(lock).toHaveBeenCalledTimes(1);
  } finally {
    lock.mockRestore();
  }
  const where = { as_of_identity: exportId };
  expect(await prisma.sync_retained_reports.count({ where })).toBe(0);
  // Nothing was written, so the same intent works once the grant is back.
  expect((await keepReport(exportId, intent)).status).toBe(201);
});

async function regrantHolder() {
  // The role grant is the staff membership holdsCapability re-reads; the named
  // grants are the capabilities the write lane checks.
  await grant(holder, school, 'teacher', ['BP-ATTENDANCE-COMMIT-001']);
  await grant(holder, school, null, [permission]);
  await grant(holder, school, null, [underlying]);
}

it('AC-D.1 a grant that ended while the request waited refuses with zero rows', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  await revokeGrant(holder);
  const kept = await keepReport('finance-ended');
  expect(kept.status).toBe(403);
  expect(
    await prisma.sync_retained_reports.count({
      where: { as_of_identity: 'finance-ended' },
    }),
  ).toBe(0);
  await regrantHolder();
});

it('AC-D.2 a person who lost the grant gets the refusal on replay, not the old answer', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts, 7);
  await publishRule(draft.body.data.id, 1);
  const intent = randomUUID();
  const kept = await keepReport(exportId, intent);
  expect(kept.status).toBe(201);
  await revokeGrant(holder);
  const replay = await keepReport(exportId, intent);
  expect(replay.status).toBe(403);
  await regrantHolder();
});

it('AC3 the rule catalogue rows validate beside the retained reads', () => {
  const rows = RELEASE_CATALOGUE_ENTRIES.filter((row) =>
    row.binding.includes(rulePath),
  );
  expect(rows.map((row) => row.catalogue_operation_id).sort()).toEqual([
    'sync.retention_rule.draft',
    'sync.retention_rule.publish',
    'sync.retention_rule.state',
    'sync.retention_rule.terminate',
  ]);
  for (const row of rows) expect(validateCatalogueEntry(row)).toEqual([]);
});

it('AC2 refuses stale publication even in a race and protects lifecycle evidence', async () => {
  await rulePeople();
  const one = await draftRule(ruleDrafts);
  const two = await draftRule(ruleDrafts);
  caller.sub = rulePublish;
  const publish = (rule_id: string, reviewed_version: number) =>
    postTo(`${rulePath}/publish`, {
      rule_id,
      reviewed_version,
      intent_id: randomUUID(),
    });
  const race = await Promise.all([
    publish(one.body.data.id, 1),
    publish(two.body.data.id, 2),
  ]);
  expect(race.map((res) => res.status)).toEqual([409, 201]);
  expect((await publish(one.body.data.id, 1)).status).toBe(409);
  const newest = await prisma.sync_retention_rules.findFirstOrThrow({
    where: { tenant_id: tenantId, organization_id: school, state: 'live' },
  });
  expect(newest.version).toBe(2);
  await expect(
    prisma.sync_retention_rules.create({
      data: {
        ...newest,
        organization_id: sibling,
        id: randomUUID(),
        intent_id: randomUUID(),
        approved_by: null,
      },
    }),
  ).rejects.toThrow();
  await expect(
    prisma.sync_retention_rules.delete({ where: { id: one.body.data.id } }),
  ).rejects.toThrow();
  await expect(
    prisma.sync_retention_rules.update({
      where: { id: two.body.data.id },
      data: { state: 'ended' },
    }),
  ).rejects.toThrow();
});

it('AC1 binds all seven repeated routes to the acting school before reservation', async () => {
  await rulePeople();
  const duties = ['reports.retention.draft', 'reports.retention.publish'];
  for (const op of duties) await grant(holder, school, null, [op]);
  await grant(holder, sibling, 'teacher', ['BP-ATTENDANCE-COMMIT-001']);
  for (const op of [permission, underlying, ...duties])
    await grant(holder, sibling, null, [op]);
  caller.sub = holder;
  const send = async (url: string, body: { intent_id: string }) => {
    await settled(300);
    return request(app.getHttpServer())
      .post(url)
      .set('Idempotency-Key', body.intent_id)
      .send(body);
  };
  const draft = {
    period_days: 7,
    lawful_basis: 'CONSENT',
    basis_reason: 'Audit',
    intent_id: randomUUID(),
  };
  const draftUrl = `${rulePath}/draft`;
  leaf = null;
  expect((await send(draftUrl, draft)).status).toBe(403);
  leaf = school;
  expect((await send(draftUrl, draft)).status).toBe(201);
  const second = await draftRule(ruleDrafts);
  caller.sub = holder;
  const publish = {
    rule_id: second.body.data.id,
    reviewed_version: 2,
    intent_id: randomUUID(),
  };
  const keep = {
    report_kind: 'finance.export',
    as_of_identity: exportId,
    intent_id: randomUUID(),
  };
  const end = { reason: 'Done', reviewed_version: 2, intent_id: randomUUID() };
  const writes = [
    [draftUrl, draft],
    [`${rulePath}/publish`, publish],
    [path, keep],
    [`${rulePath}/terminate`, end],
  ] as const;
  let report = '';
  for (const [url, body] of writes) {
    for (let n = 0; n < 2; n++) {
      const res = await send(url, body);
      expect(res.status).toBe(201);
      if (url === path) report = res.body.data.reportId;
    }
    expect((await postTo(url, body)).status).toBe(201);
  }
  expect(
    (await postTo(draftUrl, { ...draft, intent_id: end.intent_id })).status,
  ).toBe(409);
  expect(
    (await postTo(`${rulePath}/terminate`, { ...end, reason: 'Changed' }))
      .status,
  ).toBe(409);
  for (const acting of [school, sibling]) {
    leaf = acting;
    for (let n = 0; n < 2; n++) {
      const list = await get();
      expect(list.body.data.items).toHaveLength(acting === school ? 1 : 0);
      expect(list.body.data.exports).toHaveLength(acting === school ? 1 : 0);
      expect((await get(report)).status).toBe(acting === school ? 200 : 404);
      await settled(300);
      const state = await request(app.getHttpServer()).get(rulePath);
      expect(state.body.data.versions).toHaveLength(acting === school ? 2 : 0);
    }
  }
  for (const [url, body] of writes)
    expect((await send(url, body)).status).toBe(409);
  leaf = school;
  await prisma.sync_retained_reports.update({
    where: { id: report },
    data: { revoked_at: new Date() },
  });
  expect((await send(path, keep)).status).toBe(403);
  expect((await postTo(path, keep)).status).toBe(403);
  await prisma.sync_retained_reports.update({
    where: { id: report, tenant_id: tenantId, organization_id: school },
    data: {
      revoked_at: null,
      as_of_observed_at: new Date(0),
      expires_at: new Date(1),
    },
  });
  expect((await send(path, keep)).status).toBe(410);
  expect((await postTo(path, keep)).status).toBe(410);
});

it('AC1 refuses nonexistent and foreign exports and requires fresh proof', async () => {
  await rulePeople();
  const draft = await draftRule(ruleDrafts);
  await publishRule(draft.body.data.id, 1);
  expect((await keepReport(randomUUID())).status).toBe(404);
  caller.sub = await staff(permission, underlying);
  expect(
    (
      await postTo(path, {
        report_kind: 'finance.export',
        as_of_identity: exportId,
        intent_id: randomUUID(),
      })
    ).status,
  ).toBe(404);
  caller.sub = ruleDrafts;
  proven = false;
  expect((await request(app.getHttpServer()).get(rulePath)).status).toBe(403);
});
