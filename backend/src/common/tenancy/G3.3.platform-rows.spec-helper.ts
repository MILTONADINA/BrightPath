/**
 * INV-TENANCY-099: rows of platform (tenant-less) authority and of grant
 * issue. Where OWNER-GRANT-001 leaves a port that grants nothing, the refusal
 * of the shipped source is proven and the positive path binds a test source.
 */
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from '../../auth/role-grants/role-grant-module-adapters';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { SubscriptionCacheService } from '../../subscriptions/subscription-cache.service';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  DenyAllCohortProfilesCapabilityGrants,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import * as invitationIssue from '../../identity/identity-invitation-issue.helper';
import { IdentityInvitationsService } from '../../identity/identity-invitations.service';
import { PlatformAdministratorInvitationsController } from '../../identity/platform-administrator-invitations.controller';
import {
  actor,
  ADMIN,
  grantStoreFake,
  issueBody,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  STAFF,
  table,
  TENANT_A as GRANT_TENANT_A,
  TENANT_B as GRANT_TENANT_B,
} from '../../auth/role-grants/role-grants.spec-helper';
import { RoleGrantsController } from '../../auth/role-grants/role-grants.controller';
import { RoleGrantsService } from '../../auth/role-grants/role-grants.service';
import { liveOperatorReads } from '../../auth/live-operator.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { ReleaseControlController } from '../../release-control/release-control.controller';
import { ReleaseControlService } from '../../release-control/release-control.service';
import { ActivationOffersService } from '../../tenancy-lifecycle/activation-offers.service';
import { SubscriptionActivationService } from '../../tenancy-lifecycle/subscription-activation.service';
import {
  DenyAllTenancyLifecycleGrants,
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantRestrictionController } from '../../tenancy-lifecycle/tenant-restriction.controller';
import { TenantRestrictionService } from '../../tenancy-lifecycle/tenant-restriction.service';
import { TenantSubscriptionTermsController } from '../../tenancy-lifecycle/tenant-subscription-terms.controller';
import { TenantTrialService } from '../../tenancy-lifecycle/tenant-trial.service';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import * as typedOffline from '../capabilities/typed-offline.capabilities';
import { ErrorCode } from '../errors/error-codes';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  SESSION_ID,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import { bffSession } from './G3.3.step-up-rows.spec-helper';

const NOT_GRANTED = `403 ${ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED}`;
/** RolesGuard's refusal is a plain 403 body, not a DomainException. */
const NOT_PERMITTED = '403';

/** A live user_roles world for the real RolesGuard: platform or tenant row. */
function roleWorld(tenantId: string | null) {
  const rows: Record<string, unknown>[] = [];
  const prisma = liveSnapshotPrisma(TENANT_A, {
    user_roles: table(rows, []),
    profiles: {
      findUnique: () =>
        Promise.resolve({
          tenant_id: tenantId,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
    },
    organizations: {
      findFirst: () => Promise.resolve(null),
      findMany: () => Promise.resolve([]),
    },
    schools: table([], []),
    // INV-AUTHZ-350: a platform label counts only for a tenant-less account
    // with a live operator grant.
    ...(tenantId === null ? liveOperatorReads(PRINCIPAL_A1) : {}),
  });
  const give = (role: string) =>
    rows.push({
      user_id: PRINCIPAL_A1,
      tenant_id: tenantId,
      role,
      organization_id: null,
    });
  return { rows, prisma, give };
}

const PLATFORM_USER: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
  params: { tenantId: TENANT_B, restrictionId: 'restriction-1' },
};

/** A source of `<actor>:<capability>` grants bound to a feature's own port. */
function grantSet(...held: string[]) {
  const set = new Set(held.map((c) => `${PRINCIPAL_A1}:${c}`));
  return {
    set,
    isGranted: (who: string, capability: string) =>
      Promise.resolve(set.has(`${who}:${capability}`)),
  };
}

/**
 * The real grant source over a world where the operator and a school account
 * each hold a live PLATFORM grant (INV-AUTHZ-355).
 */
function realGrantResolver(): RoleGrantResolver {
  const people = [
    [PRINCIPAL_A1, null],
    [ADMIN_A, TENANT_A],
  ] as const;
  return new RoleGrantResolver(
    asPrisma({
      profiles: table(
        people.map(([id, tenant_id]) => ({ id, tenant_id, status: 'active' })),
        [],
      ),
      access_grants: table(
        people.map(([principal_id]) => ({
          id: `grant-${principal_id}`,
          principal_id,
          tenant_id: null,
          organization_id: null,
          scope_kind: 'PLATFORM',
          role: 'platform_operator',
          status: 'ACTIVE',
          effective_from: new Date('2020-01-01T00:00:00.000Z'),
          effective_to: null,
        })),
        [],
      ),
      platform_grant_revocations: table([], []),
      access_grant_revocations: table([], []),
    }),
  );
}

/** A school account on its own session: the grant row must not admit it. */
const SCHOOL_ACCOUNT: Extra = {
  user: { sub: ADMIN_A, tenant_id: TENANT_A, sessionId: SESSION_ID },
};

async function lifecycleAuthority(
  grants: object | null,
  stepped: boolean,
): Promise<TenancyLifecycleAuthority> {
  return fromModule(TenancyLifecycleAuthority, {}, [
    grants
      ? { provide: TENANCY_LIFECYCLE_GRANTS, useValue: grants }
      : {
          provide: TENANCY_LIFECYCLE_GRANTS,
          useClass: DenyAllTenancyLifecycleGrants,
        },
    {
      provide: TENANCY_LIFECYCLE_STEP_UP,
      useValue: { hasFreshElevation: () => Promise.resolve(stepped) },
    },
  ]);
}

/** In-handler TenancyLifecycleAuthority of activation and its offer read. */
export const proveSubscriptionTerms: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(
    route,
    TenantSubscriptionTermsController,
    'activate',
    'activationChoices',
  );
  const activates = route.handler.name === 'activate';
  const decide = async (
    grants: object | null,
    extra: Extra = PLATFORM_USER,
    stepped = true,
  ) => {
    let target = '';
    const reach = (tenantId: string) => {
      target = tenantId;
      return Promise.resolve({});
    };
    const controller = await fromModule(TenantSubscriptionTermsController, {}, [
      {
        provide: TenancyLifecycleAuthority,
        useValue: await lifecycleAuthority(grants, stepped),
      },
      {
        provide: SubscriptionActivationService,
        useValue: { activate: reach },
      },
      { provide: TenantTrialService, useValue: {} },
      {
        provide: ActivationOffersService,
        useValue: { listForActivation: reach },
      },
      {
        provide: SubscriptionCacheService,
        useValue: { invalidateTenantCache: () => Promise.resolve() },
      },
    ]);
    const req = sessionRequest(route, extra) as never;
    return outcome(
      () =>
        activates
          ? controller.activate(TENANT_B, {} as never, req)
          : controller.activationChoices(TENANT_B, {}, req),
      () => `ADMIT:${target}`,
    );
  };
  const live = grantSet('saas.activate');
  const actual: Record<string, string> = {
    productionSource: await decide(null),
    positive: await decide(live),
    anotherPrincipal: await decide(live, {
      user: { sub: ADMIN_A, tenant_id: TENANT_A },
    }),
    otherCapability: await decide(grantSet('tenant.restrict')),
    impersonated: await decide(live, IMPERSONATED),
    withoutStepUp: await decide(live, PLATFORM_USER, false),
    beforeRevocation: await decide(live),
  };
  live.set.clear();
  actual.afterRevocation = await decide(live);
  const real = new RoleGrantTenancyLifecycleGrants(realGrantResolver());
  actual.realOperator = await decide(real);
  actual.schoolAccountWithGrant = await decide(real, SCHOOL_ACCOUNT);
  const admit = `ADMIT:${TENANT_B}`;
  return {
    actual,
    expected: {
      realOperator: admit,
      schoolAccountWithGrant: NOT_GRANTED,
      productionSource: NOT_GRANTED,
      positive: admit,
      anotherPrincipal: NOT_GRANTED,
      otherCapability: NOT_GRANTED,
      impersonated: '403',
      // The offer read changes nothing: the grant alone decides it in the
      // handler, and RecentReauthGuard is its step-up (STEP_UP rows).
      withoutStepUp: activates
        ? `403 ${ErrorCode.LIFECYCLE_STEP_UP_REQUIRED}`
        : admit,
      beforeRevocation: admit,
      afterRevocation: NOT_GRANTED,
    },
  };
};

/** RolesGuard(PLATFORM_ADMIN) and then the in-handler lifecycle grant. */
export const proveTenantRestriction: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(route, TenantRestrictionController, 'restrict', 'lift');
  const lifts = route.handler.name === 'lift';
  const capability = lifts ? 'tenant.restrict.lift' : 'tenant.restrict';
  const platform = roleWorld(null);
  platform.give('platform_admin');
  const school = roleWorld(TENANT_A);
  school.give('admin');
  const decide = async (
    world: ReturnType<typeof roleWorld>,
    grants: object | null,
    extra: Extra = PLATFORM_USER,
  ) => {
    let target = '';
    const reach = (tenantId: string) => {
      target = tenantId;
      return Promise.resolve({});
    };
    const roles = await fromModule(RolesGuard, world.prisma);
    const controller = await fromModule(TenantRestrictionController, {}, [
      {
        provide: TenancyLifecycleAuthority,
        useValue: await lifecycleAuthority(grants, true),
      },
      {
        provide: TenantRestrictionService,
        useValue: { restrict: reach, lift: reach },
      },
    ]);
    const req = sessionRequest(route, extra) as never;
    return outcome(
      async () => {
        await roles.canActivate(routeContext(route, req));
        return lifts
          ? controller.lift(TENANT_B, 'restriction-1', {} as never, req)
          : controller.restrict(TENANT_B, {} as never, req);
      },
      () => `ADMIT:${target}`,
    );
  };
  const live = grantSet(capability);
  const actual: Record<string, string> = {
    productionSource: await decide(platform, null),
    positive: await decide(platform, live),
    tenantPrincipal: await decide(school, live, {
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A, sessionId: SESSION_ID },
    }),
    impersonated: await decide(platform, live, IMPERSONATED),
    beforeRevocation: await decide(platform, live),
  };
  live.set.clear();
  actual.grantRevoked = await decide(platform, live);
  platform.rows.splice(0, platform.rows.length);
  actual.roleRevoked = await decide(platform, grantSet(capability));
  const admit = `ADMIT:${TENANT_B}`;
  return {
    actual,
    expected: {
      productionSource: NOT_GRANTED,
      positive: admit,
      tenantPrincipal: NOT_PERMITTED,
      impersonated: '403',
      beforeRevocation: admit,
      grantRevoked: NOT_GRANTED,
      // PS-AC1: the live stored operator grant admits without the label.
      roleRevoked: admit,
    },
  };
};

/**
 * RolesGuard(PLATFORM_ADMIN), the BFF channel check and the typed-offline
 * capability of the release-control handlers (nothing is granted today).
 */
export const proveReleaseControl: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    ReleaseControlController,
    'admit',
    'activate',
    'rollback',
    'emergencyDisable',
    'listReceipts',
  );
  const platform = roleWorld(null);
  platform.give('platform_admin');
  const school = roleWorld(TENANT_A);
  school.give('admin');
  const decide = async (
    world: ReturnType<typeof roleWorld>,
    tenantId: string | null,
    channel: 'bff' | 'bearer' = 'bff',
    actorSub?: string,
  ) => {
    let reached = false;
    const reach = () => {
      reached = true;
      return Promise.resolve({});
    };
    const roles = await fromModule(RolesGuard, world.prisma);
    const controller = await fromModule(ReleaseControlController, {}, [
      {
        provide: ReleaseControlService,
        useValue: {
          admit: reach,
          activate: reach,
          rollback: reach,
          emergencyDisable: reach,
          listReceipts: reach,
        },
      },
    ]);
    const req =
      channel === 'bff'
        ? await bffSession(tenantId, actorSub).request(route)
        : sessionRequest(route, {
            user: {
              sub: PRINCIPAL_A1,
              tenant_id: tenantId,
              sessionId: SESSION_ID,
            },
          });
    return outcome(
      async () => {
        await roles.canActivate(routeContext(route, req));
        const run: unknown = Reflect.apply(route.handler, controller, [
          req,
          {},
        ]);
        return run;
      },
      () => (reached ? 'ADMIT' : 'NOT_REACHED'),
    );
  };
  const actual: Record<string, string> = {
    productionGrants: await decide(platform, null),
  };
  const granted = jest
    .spyOn(typedOffline, 'hasTypedOfflineCapability')
    .mockImplementation((role) => role === 'platform_admin');
  try {
    actual.positive = await decide(platform, null);
    actual.bearerChannel = await decide(platform, null, 'bearer');
    actual.tenantPrincipal = await decide(school, TENANT_A);
    actual.impersonated = await decide(platform, null, 'bff', ADMIN_A);
    platform.rows.splice(0, platform.rows.length);
    actual.roleRevoked = await decide(platform, null);
  } finally {
    granted.mockRestore();
  }
  return {
    actual,
    expected: {
      productionGrants: `403 ${ErrorCode.AUTH_ROLE_INSUFFICIENT}`,
      positive: 'ADMIT',
      bearerChannel: '403',
      tenantPrincipal: NOT_PERMITTED,
      // Neither guard nor handler reads the impersonation claim.
      impersonated: 'ADMIT',
      roleRevoked: NOT_PERMITTED,
    },
  };
};

/** In-handler platform capability of the operator signal read. */
export const proveOpsSignal: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, OpsSignalsController, 'read');
  const held = new Set([`${PRINCIPAL_A1}:ops.signal.read`]);
  const source = {
    platformGranted: (who: string, capability: string) =>
      Promise.resolve(held.has(`${who}:${capability}`)),
    tenantGranted: () => Promise.resolve(true),
  };
  const real = new RoleGrantCohortProfilesGrants(realGrantResolver());
  const decide = async (
    extra: Extra = PLATFORM_USER,
    production = false,
    grants: object = source,
  ) => {
    const access = await fromModule(CohortProfilesAccessService, {}, [
      production
        ? {
            provide: COHORT_PROFILE_CAPABILITY_GRANTS,
            useClass: DenyAllCohortProfilesCapabilityGrants,
          }
        : { provide: COHORT_PROFILE_CAPABILITY_GRANTS, useValue: grants },
    ]);
    const controller = await fromModule(OpsSignalsController, {}, [
      { provide: CohortProfilesAccessService, useValue: access },
      {
        provide: OpsSignalsService,
        useValue: { readJourney: () => Promise.resolve({}) },
      },
    ]);
    const req = sessionRequest(route, extra);
    return outcome(() => controller.read(req, { journey: 'sign-in' }));
  };
  const actual: Record<string, string> = {
    productionSource: await decide(PLATFORM_USER, true),
    positive: await decide(),
    // Holds every tenant-scope grant of the source, no platform one.
    anotherPrincipal: await decide({
      user: { sub: ADMIN_A, tenant_id: TENANT_A },
    }),
    impersonated: await decide(IMPERSONATED),
    beforeRevocation: await decide(),
  };
  held.clear();
  actual.afterRevocation = await decide();
  actual.realOperator = await decide(PLATFORM_USER, false, real);
  actual.schoolAccountWithGrant = await decide(SCHOOL_ACCOUNT, false, real);
  const refused = `403 ${ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED}`;
  return {
    actual,
    expected: {
      realOperator: 'ADMIT',
      schoolAccountWithGrant: refused,
      productionSource: refused,
      positive: 'ADMIT',
      anotherPrincipal: refused,
      impersonated: '403',
      beforeRevocation: 'ADMIT',
      afterRevocation: refused,
    },
  };
};

function operatorSnapshot(aal2: boolean): RequestAuthorizationSnapshot {
  return {
    kind: 'request',
    subjectId: OPERATOR,
    tenantId: null,
    leafSchoolId: null,
    userActive: true,
    tenantActive: false,
    subscriptionActive: false,
    assurance: aal2 ? 'aal2' : 'aal1',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    sessionId: SESSION_ID,
    profile: {
      found: true,
      status: 'active',
      tenantId: null,
      organizationId: null,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    principalTenantId: null,
    tenantState: null,
    roleRows: [],
    mfa: {
      requireMfa: false,
      factor: null,
      sessionProven: aal2,
      hasVerifiedFactor: aal2,
    },
    sessionRevoked: false,
  };
}

/** The live PLATFORM operator grant of the administrator invitation. */
export const provePlatformInvitation: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, PlatformAdministratorInvitationsController, 'issue');
  const db = grantStoreFake();
  const operatorGrant = seedOperator(db);
  seedGrant(db, {});
  const prisma = {
    ...db,
    tenants: table(
      [GRANT_TENANT_A, GRANT_TENANT_B].map((id) => ({
        id,
        status: 'active',
        is_active: true,
      })),
      [],
    ),
    tenant_restrictions: table([], []),
    entitlement_suspensions: table([], []),
    tenant_cancellations: table([], []),
  };
  const decide = async (
    leaf: string = SCHOOL_A,
    user: { sub: string; actorSub?: string } = { sub: OPERATOR },
    aal2 = true,
  ) => {
    let issued = '';
    const issue = jest
      .spyOn(invitationIssue, 'issueIdentityInvitation')
      .mockImplementation((_deps, ctx) => {
        issued = `${ctx.tenantId}:${ctx.scope.organizationIds.join(',')}`;
        return Promise.resolve({} as never);
      });
    try {
      const controller = await fromModule(
        PlatformAdministratorInvitationsController,
        prisma,
        [IdentityInvitationsService],
      );
      const req = { user: { tenant_id: null, ...user } };
      attachSnapshot(req, { ...operatorSnapshot(aal2), subjectId: user.sub });
      return await outcome(
        () =>
          controller.issue(
            GRANT_TENANT_A,
            {
              intent_id: '00000000-0000-4000-8000-0000000000ab',
              leaf_school_id: leaf,
              contact_email: 'first.admin@school.example',
            },
            req as never,
          ),
        () => `ADMIT:${issued}`,
      );
    } finally {
      issue.mockRestore();
    }
  };
  const saved = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = 'test-only-key';
  const actual: Record<string, string> = {
    positive: await decide(),
    // The operator chooses any leaf OF THE PATH TENANT, never another's.
    foreignTenantSchool: await decide(SCHOOL_B),
    schoolPrincipal: await decide(SCHOOL_A, { sub: ADMIN }),
    impersonated: await decide(SCHOOL_A, { sub: OPERATOR, actorSub: ADMIN }),
    withoutSecondFactor: await decide(SCHOOL_A, { sub: OPERATOR }, false),
    beforeRevocation: await decide(),
  };
  operatorGrant.status = 'REVOKED';
  actual.afterRevocation = await decide();
  if (saved === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = saved;
  const admit = `ADMIT:${GRANT_TENANT_A}:${SCHOOL_A}`;
  return {
    actual,
    expected: {
      positive: admit,
      foreignTenantSchool: `404 ${ErrorCode.ACCESS_GRANT_NOT_FOUND}`,
      schoolPrincipal: `403 ${ErrorCode.ACCESS_AUTHORITY_DENIED}`,
      impersonated: `403 ${ErrorCode.ACCESS_GRANT_SELF_ESCALATION}`,
      withoutSecondFactor: `403 ${ErrorCode.AUTH_MFA_REQUIRED}`,
      beforeRevocation: admit,
      afterRevocation: `403 ${ErrorCode.ACCESS_AUTHORITY_DENIED}`,
    },
  };
};

/** The grantor's live grant, read by the issue and revoke helpers. */
export const proveRoleGrant: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, RoleGrantsController, 'issue', 'revoke');
  const revokes = route.handler.name === 'revoke';
  const decide = async (
    options: {
      grantorTenant?: string;
      school?: string;
      impersonated?: boolean;
      revoked?: boolean;
    } = {},
  ) => {
    const db = grantStoreFake();
    const grantor = seedGrant(db, {
      tenant_id: options.grantorTenant ?? GRANT_TENANT_A,
    });
    const school = options.school ?? SCHOOL_A;
    const held = revokes
      ? seedGrant(db, {
          principal_id: STAFF,
          role: 'teacher',
          organization_id: school,
        })
      : null;
    if (options.revoked)
      db.access_grant_revocations.rows.push({
        tenant_id: GRANT_TENANT_A,
        grant_id: grantor.id,
      });
    const controller = await fromModule(RoleGrantsController, db, [
      RoleGrantsService,
    ]);
    const who = actor(ADMIN);
    const req = {
      user: {
        sub: who.principalId,
        tenant_id: who.tenantId,
        ...(options.impersonated ? { actorSub: ADMIN_A } : {}),
      },
    } as never;
    const answer = await outcome(() =>
      held
        ? controller.revoke(req, String(held.id), {
            intent_id: '00000000-0000-4000-8000-0000000000ac',
          })
        : controller.issue(req, issueBody({ organization_id: school })),
    );
    const effects = revokes
      ? db.access_grant_revocations.rows.length - (options.revoked ? 1 : 0)
      : db.access_grants.rows.length - 1;
    return `${answer.split(' ')[0]} effects=${effects}`;
  };
  const actual: Record<string, string> = {
    positive: await decide(),
    siblingSchool: await decide({ school: SCHOOL_A2 }),
    foreignTenantGrantor: await decide({ grantorTenant: GRANT_TENANT_B }),
    impersonated: await decide({ impersonated: true }),
    afterRevocation: await decide({ revoked: true }),
  };
  // A revoke of a grant the caller cannot see answers as an unknown id.
  const outside = revokes ? '404 effects=0' : '403 effects=0';
  return {
    actual,
    expected: {
      positive: 'ADMIT effects=1',
      siblingSchool: outside,
      foreignTenantGrantor: outside,
      impersonated: '403 effects=0',
      afterRevocation: outside,
    },
  };
};
