/**
 * J136 AC6: the published policy takes effect. On the replayed migration chain,
 * two operators made by the product writers draft and publish a tenant's
 * cancellation policy through the real routes; the recorded owner cancels and
 * gets that policy's notice, an effective time never before the paid period
 * ends, and export retained; after that time the export handler still runs
 * through the real boundary and subscription guards. Stand-ins: SupabaseGuard
 * (it only sets the signed-in principal), the BFF session lookup, the elevation
 * row (granted through the store, not the password ceremony), the signed roster
 * bytes and the roster order mark (recorded in memory, as an earlier write of
 * the deployment would have left it), and time (the schedule is moved into the
 * past). The other global guards and the export controller's own guards are not
 * exercised here.
 */
import { randomUUID } from 'node:crypto';
import {
  HttpException,
  Logger,
  type ExecutionContext,
  type INestApplication,
  type Provider,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { issuePlatformGrant } from '../auth/role-grants/platform-grant-issue.helper';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { RoleGrantsService } from '../auth/role-grants/role-grants.service';
import {
  providerSubject,
  signUp,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { CacheService } from '../cache/cache.service';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ExportStudentsController } from '../export/export-students.controller';
import { SetupType } from '../organization/dto/initialize-org.dto';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { LifecycleBoundaryGuard } from '../tenancy-lifecycle/lifecycle-boundary.guard';
import { SessionElevationTenancyLifecycleStepUp } from '../tenancy-lifecycle/session-elevation-step-up.adapter';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantCancellationController } from '../tenancy-lifecycle/tenant-cancellation.controller';
import {
  TENANT_BILLING_STOP,
  UnconfiguredTenantBillingStop,
} from '../tenancy-lifecycle/tenant-cancellation.helper';
import { TenantCancellationService } from '../tenancy-lifecycle/tenant-cancellation.service';
import { PrismaTrialDatabase } from '../tenancy-lifecycle/trial-lifecycle-sql.helper';
import { RosterCommercialPolicyAuthority } from './commercial-policy-authority';
import { liveRoster } from './commercial-policy-roster.spec-helper';
import { CommercialPolicyController } from './commercial-policy.controller';
import {
  COMMERCIAL_POLICY_AUTHORITY,
  type CommercialPolicyAuthority,
} from './commercial-policy.port';
import { CommercialPolicyService } from './commercial-policy.service';

jest.setTimeout(180_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const DAY_MS = 86_400_000;
const POLICIES = '/platform/commercial-policies/cancellation';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let factors: MfaBindingStore;
let elevations: SessionElevationStore;
const roster = liveRoster();
/** The session the BFF would have admitted for the next request. */
let acting: {
  userId: string;
  tenantId: string | null;
  sessionId: string;
  actorSub?: string;
} = { userId: '', tenantId: null, sessionId: '' };
let drafter: string;
let publisher: string;

/** A tenantless account, as a platform operator has. */
async function operatorAccount(): Promise<string> {
  const person = await providerSubject(prisma);
  await prisma.profiles.create({ data: { id: person.id, status: 'active' } });
  await prisma.public_users.create({
    data: {
      id: person.id,
      tenant_id: null,
      email: person.email,
      first_name: 'Fixture',
      last_name: 'Operator',
    },
  });
  return person.id;
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  db = await startWholeChain();
  prisma = db.prisma;
  factors = new MfaBindingStore(prisma);
  elevations = new SessionElevationStore(prisma);
  drafter = await operatorAccount();
  publisher = await operatorAccount();
  // The product writers: the first operator by bootstrap, the second by grant.
  await expect(
    bootstrapFirstPlatformOperator(prisma, {
      principalId: drafter,
      reason: 'first operator',
    }),
  ).resolves.toMatchObject({ ok: true });
  await issuePlatformGrant(
    prisma,
    { principalId: drafter, impersonated: false, aal2: true },
    { principal_id: publisher, reason: 'publisher', intent_id: randomUUID() },
  );
  await roster.install({
    [drafter]: ['saas.catalog.manage'],
    [publisher]: ['saas.catalog.approve'],
  });

  const roleGrants: Provider[] = Reflect.getMetadata(
    'providers',
    RoleGrantsModule,
  );
  const module = await Test.createTestingModule({
    controllers: [CommercialPolicyController, TenantCancellationController],
    providers: [
      ...roleGrants.filter((provider) => provider !== RoleGrantsService),
      TenancyLifecycleAuthority,
      SessionElevationTenancyLifecycleStepUp,
      PlatformOperatorGrantGuard,
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useExisting: RoleGrantTenancyLifecycleGrants,
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useExisting: SessionElevationTenancyLifecycleStepUp,
      },
      {
        provide: COMMERCIAL_POLICY_AUTHORITY,
        useClass: RosterCommercialPolicyAuthority,
      },
      {
        provide: CommercialPolicyService,
        inject: [PrismaService, COMMERCIAL_POLICY_AUTHORITY],
        useFactory: (d: PrismaService, authority: CommercialPolicyAuthority) =>
          new CommercialPolicyService(new PrismaTrialDatabase(d), authority),
      },
      TenantCancellationService,
      { provide: TENANT_BILLING_STOP, useClass: UnconfiguredTenantBillingStop },
      { provide: PrismaService, useValue: prisma },
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          context: {
            policy: { sessionHandle: () => 'handle' },
            store: {
              load: () =>
                Promise.resolve({ binding: { ...acting, generation: 1 } }),
            },
            crypto: { digestHandle: () => 'digest' },
          },
          purposeElevation: new PurposeElevationVerifier({
            bindings: factors,
            elevations,
            platformOperator: (userId: string) =>
              holdsLivePlatformOperator(prisma, userId),
          }),
        },
      },
    ],
  })
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue(roster.source)
    .overrideProvider(OPERATOR_ROSTER_MARK)
    .useValue(roster.mark)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest(), {
          __bff: true,
          user: {
            sub: acting.userId,
            id: acting.userId,
            userId: acting.userId,
            tenant_id: acting.tenantId,
            ...(acting.actorSub
              ? {
                  actorSub: acting.actorSub,
                  impersonationSessionId: acting.sessionId,
                }
              : {}),
          },
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  jest.restoreAllMocks();
});

/** This person signs in and completes the step-up of their control plane. */
async function signIn(userId: string, tenantId: string | null): Promise<void> {
  acting = { userId, tenantId, sessionId: randomUUID() };
  if ((await factors.active(userId)).length === 0) {
    await prisma.mfa_factor_bindings.create({
      data: {
        user_id: userId,
        provider_factor_id: randomUUID(),
        status: 'ACTIVE',
        factor_version: 1,
        enrolment_session_id: acting.sessionId,
        enrolment_generation: 1,
        enrolment_handle_digest: 'digest',
        pending_expires_at: new Date(Date.now() + 600_000),
        activated_at: new Date(),
      },
    });
  }
  const [factor] = await factors.active(userId);
  await elevations.grant(
    {
      tenantId,
      userId,
      sessionId: acting.sessionId,
      sessionGeneration: 1,
    },
    tenantId ? 'TENANT_LIFECYCLE' : 'PLATFORM_TENANT_LIFECYCLE',
    { id: factor.providerFactorId, version: factor.factorVersion },
    'PASSWORD_TOTP',
    Date.now() - 1000,
  );
}

async function ok(path: string, body: object) {
  const response = await request(app.getHttpServer()).post(path).send(body);
  if (response.status >= 300) {
    throw new Error(`${response.status} ${JSON.stringify(response.body)}`);
  }
  return response.body;
}

/** A school whose policy two operators published, with a paid period. */
async function school(paidDays: number) {
  const made = await signUp(prisma, { setupType: SetupType.GROUP });
  await signIn(drafter, null);
  const draft = await ok(`${POLICIES}/tenants/${made.tenantId}/drafts`, {
    intent_id: randomUUID(),
    notice_period_days: 30,
    appeal_period_days: 14,
    reactivation_window_days: 90,
    retained_paths: ['security'],
    source_ref: 'agreement-7',
    reason: 'Published cancellation terms',
  });
  await signIn(publisher, null);
  const published = await ok(`${POLICIES}/drafts/${draft.id}/publication`, {
    intent_id: randomUUID(),
  });
  const paidThrough = new Date(Date.now() + paidDays * DAY_MS);
  const subscription = await prisma.tenant_subscription.create({
    data: {
      tenant_id: made.tenantId,
      status: 'active',
      current_period_end: paidThrough,
    },
  });
  const body = () => ({
    subscription_id: subscription.id,
    policy_version: published.version as number,
    requested_effective_at: new Date().toISOString(),
    reason: 'Closing the institution',
    intent_id: randomUUID(),
  });
  return { ...made, paidThrough, body };
}

const cancelPath = (tenantId: string) =>
  `/platform/tenants/${tenantId}/cancellations`;

const daysFromNow = (value: string) =>
  Math.round((Date.parse(value) - Date.now()) / DAY_MS);

/** The two global guards, on the given handler, for the signed-in owner. */
async function throughGuards(
  handler: (...args: never[]) => unknown,
  who: { founder: string; tenantId: string },
): Promise<boolean> {
  const guards = await Test.createTestingModule({
    providers: [
      Reflector,
      LifecycleBoundaryGuard,
      SubscriptionGuard,
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: { isAvailable: () => false } },
    ],
  }).compile();
  const context = new ExecutionContextHost(
    [{ user: { sub: who.founder, tenant_id: who.tenantId }, headers: {} }, {}],
    ExportStudentsController,
    handler,
  );
  await guards.get(LifecycleBoundaryGuard).canActivate(context);
  return guards.get(SubscriptionGuard).canActivate(context);
}

const exportHandler = ExportStudentsController.prototype.exportStudents;
const otherHandler = () => undefined;

describe('J136 AC6 a published cancellation policy takes effect', () => {
  it('gives the published notice and ends no earlier than the paid period, export retained', async () => {
    const who = await school(200);
    await signIn(who.founder, who.tenantId);
    const row = await ok(cancelPath(who.tenantId), who.body());
    expect(daysFromNow(row.notice_ends_at)).toBe(30);
    expect(daysFromNow(row.appeal_ends_at)).toBe(14);
    expect(row.effective_at).toBe(who.paidThrough.toISOString());
    expect(daysFromNow(row.reactivation_eligible_until)).toBe(290);
    expect([...row.retained_paths].sort()).toEqual(['export', 'security']);
  });

  it('keeps the published notice when the paid period ends sooner', async () => {
    const who = await school(5);
    await signIn(who.founder, who.tenantId);
    const row = await ok(cancelPath(who.tenantId), who.body());
    expect(daysFromNow(row.effective_at)).toBe(30);
  });

  it('refuses another school and a support session, with no cancellation', async () => {
    const who = await school(30);
    const other = await school(30);
    await signIn(other.founder, other.tenantId);
    const foreign = await request(app.getHttpServer())
      .post(cancelPath(who.tenantId))
      .send(who.body());
    expect(foreign.status).toBe(403);
    await signIn(who.founder, who.tenantId);
    acting.actorSub = drafter;
    const support = await request(app.getHttpServer())
      .post(cancelPath(who.tenantId))
      .send(who.body());
    expect(support.status).toBe(403);
    await expect(
      prisma.tenant_cancellations.count({
        where: { tenant_id: who.tenantId },
      }),
    ).resolves.toBe(0);
  });

  it('still lets the school export its data after the end, and nothing else', async () => {
    const who = await school(30);
    await signIn(who.founder, who.tenantId);
    const row = await ok(cancelPath(who.tenantId), who.body());
    // Time passes: the whole schedule and the paid period are behind us.
    const past = new Date(Date.now() - DAY_MS);
    const ago = (value: string) => new Date(Date.parse(value) - 400 * DAY_MS);
    await prisma.tenant_cancellations.update({
      where: { id: row.id },
      data: {
        requested_at: ago(row.requested_at),
        notice_ends_at: ago(row.notice_ends_at),
        appeal_ends_at: ago(row.appeal_ends_at),
        effective_at: ago(row.effective_at),
        reactivation_eligible_until: ago(row.reactivation_eligible_until),
      },
    });
    await prisma.tenant_subscription.update({
      where: { tenant_id: who.tenantId },
      data: { status: 'expired', current_period_end: past },
    });
    await expect(throughGuards(exportHandler, who)).resolves.toBe(true);
    await expect(throughGuards(otherHandler, who)).rejects.toBeInstanceOf(
      HttpException,
    );
    await expect(
      prisma.audit_logs.count({
        where: {
          tenant_id: who.tenantId,
          action: 'LIFECYCLE_RETAINED_PATH_USED',
        },
      }),
    ).resolves.toBeGreaterThan(0);
  });
});
