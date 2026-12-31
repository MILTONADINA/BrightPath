import { randomUUID } from 'node:crypto';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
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
      leafSchoolId: school,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: proven ? 'aal2' : 'aal1',
      revoked: false,
      capabilities: new Set(),
      takenAt: new Date().toISOString(),
      sessionId: null,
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
beforeEach(() => {
  caller = { sub: holder, tenant_id: tenantId };
  proven = true;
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
