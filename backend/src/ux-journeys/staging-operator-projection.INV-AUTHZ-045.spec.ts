import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
/**
 * Feature 41 FR-009b / INV-AUTHZ-045 (PROVISIONAL, ledger BM-072): what a
 * staging stack publishes to the platform operator, over the real
 * GET /me/capabilities route and the module's own adapter factories. Replaced:
 * the database, authentication and the release inputs. Every published id is
 * then walked to the real guard or check that admits it.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { OperatorGrantPriceListAuthority } from '../platform-pricing/price-list-authority';
import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditSearchAuthorityGuard } from '../audit/audit-search-authority.guard';
import { AuditSearchSnapshotController } from '../audit/audit-search-snapshot.controller';
import { RolesGuard } from '../auth/roles.guard';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from '../auth/role-grants/role-grant-module-adapters';
import { grantorAuthorized } from '../auth/role-grants/role-grant-rules.helper';
import {
  livePlatformRoleGrants,
  RoleGrantResolver,
} from '../auth/role-grants/role-grant.resolver';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CohortProfilesAccessService } from '../cohort-profiles/cohort-profiles-access.service';
import { TenantProvisioningOperatorGuard } from '../domain-persistence/tenant-provisioning-operator.guard';
import { immutableSet } from '../identity/identity-requirement-gate';
import { PlatformInvitationGate } from '../identity/platform-administrator-invitations.controller';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import { buildProjectionAdmission } from '../release-authority/staging-projection-admission.helper';
import { PrincipalSessionRevokeController } from '../security/principal-session-revoke.controller';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantRestrictionController } from '../tenancy-lifecycle/tenant-restriction.controller';
import { FeatureCatalogueService } from '../tenancy-lifecycle/feature-catalogue.service';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { StagingUxReleaseCatalogue } from './staging-release-catalogue.adapter';
import { UxJourneysModule } from './ux-journeys.module';

jest.setTimeout(300_000);

import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { RosterCohortProfileLifecycleAuthority } from '../cohort-profiles/cohort-membership-roster.authority';
import { requireReader } from '../cohort-profiles/cohort-profile-lifecycle.helper';
import { isCatalogueOperator } from '../settings/country-profiles.helper';
import { OPERATOR_SCREEN_CAPABILITIES } from './operator-screen-admission';
import { ApiProviderObservabilityCapabilityGuard } from '../audit/api-provider-observability-capability.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { PlatformPerformanceDutyGuard } from '../platform-performance/platform-performance-duty.guard';
const secondFactorSnapshot = (subjectId: string) => ({
  kind: 'request' as const,
  subjectId,
  tenantId: null,
  leafSchoolId: null,
  userActive: true,
  tenantActive: true,
  subscriptionActive: true,
  revoked: false,
  assurance: 'aal2' as const,
  capabilities: new Set<string>(),
  takenAt: new Date().toISOString(),
  mfa: { sessionProven: true },
});
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const OPERATOR = '30000000-0000-4000-8000-000000000001';
const ADMIN = '30000000-0000-4000-8000-000000000002';
const APPROVER = '30000000-0000-4000-8000-000000000003';
const NOBODY = '30000000-0000-4000-8000-000000000004';
const PAST = new Date('2020-01-01T00:00:00Z');
const INVITE = 'identity.platform_administrator.invitation_issue';

/** Requirement ids as a staging manifest names them: BP ids only. */
const MANIFEST = [
  'BP-ACADEMIC-COHORT-001',
  'BP-AUDIT-SEARCH-001',
  'BP-ENROLMENT-CREATE-001',
  'BP-FIN-CORRECTION-001',
  'BP-GRANT-ISSUE-001',
  'BP-GRANT-REVOKE-001',
  'BP-INVITATION-ISSUE-001',
  'BP-OPS-SIGNAL-001',
  'BP-PAYMENT-REVERSAL-001',
  'BP-SAAS-ACTIVATE-001',
  'BP-SESSION-REVOKE-001',
  'BP-STATEMENT-VIEW-001',
  'BP-TENANT-PROVISION-001',
  'BP-TENANT-RESTRICT-001',
];

function staging(named: string[] = MANIFEST): ReleaseAdmissionSet {
  return {
    ...EMPTY_RELEASE_ADMISSION,
    admitted: immutableSet(named as never[]),
    cellOverrides: {},
    projection: buildProjectionAdmission(named),
  };
}

/** A bootstrap operator's screens: no user_roles row, one PLATFORM grant. */
const BOOTSTRAP_OPERATOR = [
  'BP-AUDIT-SEARCH-001',
  'BP-GRANT-ISSUE-001',
  'BP-GRANT-REVOKE-001',
  'BP-OPS-SIGNAL-001',
  'BP-SAAS-ACTIVATE-001',
  'BP-TENANT-PROVISION-001',
  // J168: the operator's own duty rules.
  'access.duty_rules.platform.draft_list',
  INVITE,
  // operator claims and signals: J023–J027, rostered operator with a live grant.
  // J198, J202: governed retention.
  'ops.job_retention.manage',
  'ops.signal_inventory.approve',
  'ops.signal_inventory.draft',
  // Feature 55: the operation signals screen.
  'ops.signals.read',
  'ops.webhook_retention.manage',
  // J056: the platform performance duty.
  'platform.performance.read',
  // J111: rostered for either catalogue duty, with a live grant.
  'platform.feature_catalogue.list',
  // P5-44: the country profile catalogue, roster duty plus live grant.
  'platform.country_profile.publish',
  'profile.budget.record',
  'profile.claims.check',
  'profile.claims.tenant_read',
  'profile.locale.admit',
  'profile.locale.evidence_submit',
  'release.cohort_membership.draft_list',
  // Feature 94: the workflow evaluation and transition record screens.
  'workflow.outcome_admission.list',
  'workflow.transition_record.list',
];

type Row = Record<string, unknown>;

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]]
        .flat()
        .every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'has') return (value as unknown[]).includes(bound);
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt') return (value as Date) > (bound as Date);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });

const table = (rows: Row[] = []) => {
  const found = ({ where, take }: { where?: Row; take?: number } = {}) =>
    rows.filter((row) => matches(row, where)).slice(0, take);
  const first = (query?: { where?: Row }) =>
    Promise.resolve(found(query)[0] ?? null);
  return {
    findMany: (query?: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: first,
    findUnique: first,
  };
};

const grant = (principal_id: string, over: Row): Row => ({
  id: `grant-${principal_id}-${String(over.role)}`,
  principal_id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  operations: [],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: PAST,
  effective_to: null,
  ...over,
});

const operatorGrant = (over: Row = {}) =>
  grant(OPERATOR, {
    tenant_id: null,
    organization_id: null,
    scope_kind: 'PLATFORM',
    role: 'platform_operator',
    ...over,
  });

interface World {
  grants?: Row[];
  userRoles?: Row[];
}

function database({ grants, userRoles = [] }: World = {}) {
  const profile = (id: string, tenant_id: string | null) => ({
    id,
    tenant_id,
    organization_id: tenant_id ? SCHOOL : null,
    status: 'active',
    archived_at: null,
    updated_at: PAST,
    must_change_password: false,
  });
  return {
    access_grants: table(
      grants ?? [
        operatorGrant(),
        grant(ADMIN, { role: 'school_administrator' }),
        grant(APPROVER, { role: 'finance_approver' }),
      ],
    ),
    access_grant_revocations: table(),
    platform_grant_revocations: table(),
    organizations: table([
      {
        id: SCHOOL,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        schools: { tenant_id: TENANT, is_active: true },
        parent_organization_id: null,
        organizations: null,
      },
    ]),
    profiles: table([
      profile(OPERATOR, null),
      profile(ADMIN, TENANT),
      profile(APPROVER, TENANT),
      profile(NOBODY, null),
    ]),
    user_roles: table(userRoles),
    tenants: table([{ id: TENANT, status: 'active', is_active: true }]),
    tenant_security_settings: table(),
    // FR-009d: no owner record, so these cases are answered as before.
    tenant_owner_records: table(),
    public_users: table([
      { id: OPERATOR, tenant_id: null, status: 'active', deleted_at: null },
      { id: NOBODY, tenant_id: null, status: 'active', deleted_at: null },
    ]),
    user_sessions: table(),
    // FR-009b: the owner record the projection asks for an own session.
    tenant_owner_records: table(),
    user_mfa: table(),
    $queryRaw: () => Promise.resolve([]),
  };
}

interface Who {
  sub: string;
  tenant_id: string | null;
  actorSub?: string;
}
const operator: Who = { sub: OPERATOR, tenant_id: null };

describe('INV-AUTHZ-045 FR-009b the staging projection for the platform operator', () => {
  let app: INestApplication | undefined;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  /** FR-094: a signed roster naming the operator for each screen's capability. */
  const now = Date.now();
  const roster = rosterFixture({
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [
      {
        person_id: OPERATOR,
        capabilities: Object.values(OPERATOR_SCREEN_CAPABILITIES),
        effective_from: new Date(now - 60_000).toISOString(),
        expires_at: new Date(now + 3_600_000).toISOString(),
        revoked: false,
      },
    ],
  }).current();
  let marks = memoryRosterMark();
  // As an earlier write left it: a read admits only the recorded roster.
  beforeAll(async () => {
    const verified = verifyOperatorRoster(roster, new Date());
    if (!verified) throw new Error('the fixture roster must verify');
    await marks.raise(verified, {} as never);
  });
  let installed: typeof roster | null = roster;

  async function answered(
    who: Who,
    world: World = {},
    release: ReleaseAdmissionSet = staging(),
    /** Requirement ids a verified SCHOOL profile lists; absent: staging. */
    profile?: string[],
  ): Promise<string[]> {
    const module = await Test.createTestingModule({
      imports: [UxJourneysModule],
    })
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(database(world))
      .overrideProvider(ReleaseAuthorityProfileReader)
      .useValue({
        installed: () => profile !== undefined,
        admittedProfiles: () =>
          Promise.resolve({
            ok: true,
            profiles: [
              {
                surface: 'PORTAL',
                requirements: profile ?? [],
                scope: { kind: 'SCHOOL', leaf_school_id: SCHOOL },
              },
            ],
          }),
      })
      .overrideProvider(RELEASE_ADMISSION_SET)
      .useValue(release)
      .overrideProvider(OPERATOR_ROSTER_SOURCE)
      .useValue({ current: () => Promise.resolve(installed) })
      .overrideProvider(OPERATOR_ROSTER_MARK)
      .useValue(marks)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: Who }>().user = { ...who };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
    const response = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    ).get('/me/capabilities?surface=portal&limit=100');
    expect(response.status).toBe(200);
    return (response.body as { items: { operation_id: string }[] }).items
      .map((item) => item.operation_id)
      .sort();
  }

  it('FR-094 AS-R10-AC2: a live grant with no roster entry is answered no operator screen', async () => {
    installed = null;
    try {
      await expect(answered(operator)).resolves.toEqual(
        BOOTSTRAP_OPERATOR.filter(
          (id) => !(id in OPERATOR_SCREEN_CAPABILITIES),
        ),
      );
    } finally {
      installed = roster;
    }
  });

  it('FR-094 AS-R10-AC2: before any write records the roster, the write screens are answered, the read screen is not, and nothing is recorded', async () => {
    const recorded = marks;
    marks = memoryRosterMark();
    try {
      await expect(answered(operator)).resolves.toEqual(
        BOOTSTRAP_OPERATOR.filter(
          (id) =>
            id !== 'profile.claims.tenant_read' &&
            // Its duties admit only the recorded roster, like the read screen.
            id !== 'release.cohort_membership.draft_list' &&
            id !== 'platform.performance.read' &&
            id !== 'ops.signals.read' &&
            !id.startsWith('workflow.') &&
            id !== 'ops.job_retention.manage' &&
            id !== 'ops.webhook_retention.manage',
        ),
      );
      await expect(marks.read({} as never)).resolves.toBeNull();
    } finally {
      marks = recorded;
    }
  });

  it('FR-094 AS-R10-AC2: a support session of the rostered operator is answered no operator screen', async () => {
    const ids = await answered({ ...operator, actorSub: ADMIN });
    expect(ids.filter((id) => id in OPERATOR_SCREEN_CAPABILITIES)).toEqual([]);
  });

  it('INV-AUTHZ-045 FR-009b: a bootstrap operator is answered its own screens', async () => {
    await expect(answered(operator)).resolves.toEqual(BOOTSTRAP_OPERATOR);
  });

  it('J111: the plan list is answered to the holder of its stored duty, with no release row', async () => {
    const id = 'platform.plan_entitlements.list';
    const holder = {
      grants: [operatorGrant({ operations: ['saas.catalog.manage'] })],
    };
    const without = staging(['BP-ENROLMENT-CREATE-001']);
    await expect(answered(operator, holder, without)).resolves.toContain(id);
    await app?.close();
    const other = {
      grants: [operatorGrant({ operations: ['saas.catalog.approve'] })],
    };
    await expect(answered(operator, other)).resolves.not.toContain(id);
  });

  it('INV-AUTHZ-045 FR-009b: the role ids need no manifest naming, the invitation route id needs its requirement admitted', async () => {
    const without = staging(['BP-ENROLMENT-CREATE-001']);
    await expect(answered(operator, {}, without)).resolves.toEqual(
      BOOTSTRAP_OPERATOR.filter((id) => id !== INVITE),
    );
  });

  it('INV-AUTHZ-045 FR-009b: an operator the restriction route admits by role is answered the restriction id too', async () => {
    const userRoles = [
      { user_id: OPERATOR, tenant_id: null, role: 'platform_admin' },
    ];
    await expect(answered(operator, { userRoles })).resolves.toEqual(
      [...BOOTSTRAP_OPERATOR, 'BP-TENANT-RESTRICT-001'].sort(),
    );
  });

  it('INV-AUTHZ-045: the school administrator is answered what it was before and the pending ids (FR-009d)', async () => {
    await expect(answered({ sub: ADMIN, tenant_id: TENANT })).resolves.toEqual([
      'BP-ACADEMIC-COHORT-001',
      'BP-AUDIT-SEARCH-001',
      // Reason: FR-009d answers the administrator the pending hire and named ids.
      // Ledger BM-126, BM-139. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
      // supervisor ruling 2026-12-23, owner confirms before main
      'BP-EMPLOYMENT-HIRE-001',
      'BP-ENROLMENT-CREATE-001',
      'BP-GRANT-ISSUE-001',
      'BP-GRANT-REVOKE-001',
      'BP-INVITATION-ISSUE-001',
      'BP-NAMED-CAPABILITY-001',
      'BP-SESSION-REVOKE-001',
    ]);
  });

  it.each([
    ['a person with no grant', { sub: NOBODY, tenant_id: null }, {}],
    ['an impersonated session', { ...operator, actorSub: ADMIN }, {}],
    [
      'an ended operator grant',
      operator,
      { grants: [operatorGrant({ effective_to: PAST })] },
    ],
  ] as [string, Who, World][])(
    'INV-AUTHZ-045 FR-009b: %s is answered no operator id',
    async (_case, who, world) => {
      await expect(answered(who, world)).resolves.toEqual([]);
    },
  );

  it('INV-AUTHZ-045 FR-009b: in a release-restricted runtime the operator vocabulary is empty', async () => {
    const release = staging();
    const adapter = new StagingUxReleaseCatalogue(release.projection, release);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(adapter.currentPlatform()).resolves.toMatchObject({
        published: [],
      });
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  /* The walk: each id to what admits it, run as the guards run it. */
  const prisma = (world: World = {}) =>
    database(world) as unknown as PrismaService;
  const context = (who: Who, controller?: object, handler = '') =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          user: { ...who },
          headers: {},
          query: {},
          body: {},
          params: {},
        }),
      }),
      getClass: () => controller ?? Object,
      getHandler: () =>
        controller
          ? (Reflect.get(
              (controller as { prototype: object }).prototype,
              handler,
            ) as object)
          : () => undefined,
    }) as unknown as ExecutionContext;
  const admits = async (run: () => unknown): Promise<boolean> => {
    try {
      return (await run()) !== false;
    } catch {
      return false;
    }
  };
  const lifecycle = (world: World = {}) =>
    new TenancyLifecycleAuthority(
      new RoleGrantTenancyLifecycleGrants(new RoleGrantResolver(prisma(world))),
      { hasFreshElevation: () => Promise.resolve(true) },
    );
  const grantor = async (who: Who, world: World = {}) =>
    (await grantorAuthorized(prisma(world), {
      actorId: who.sub,
      role: 'school_administrator',
      tenantId: TENANT,
      organizationId: SCHOOL,
      sessionTenantId: '',
      now: new Date(),
    })) !== null;

  // J056: walked through the duty guard its routes run.
  const performanceDuty = (who: Who, world?: World) =>
    admits(() =>
      new PlatformPerformanceDutyGuard(
        new AuthoritySourceResolver(
          prisma(world),
          undefined,
          undefined,
          undefined,
          { current: () => Promise.resolve(roster) },
          marks,
        ),
      ).canActivate(context(who)),
    );
  // FR-094: each operator screen is walked through its route's own check.
  const screen =
    (capability: CohortProfileCapability) => (who: Who, world?: World) =>
      admits(() => {
        const sources = new AuthoritySourceResolver(
          prisma(world),
          undefined,
          undefined,
          undefined,
          { current: () => Promise.resolve(roster) },
          marks,
        );
        const access = new CohortProfilesAccessService(
          new RoleGrantCohortProfilesGrants(
            new RoleGrantResolver(prisma(world)),
            sources,
          ),
        );
        return capability === 'profile.claims.read'
          ? access.requireTenant(TENANT, who.sub, capability)
          : access.requirePlatform(who.sub, capability, 'another-drafter');
      });
  const WALK: Record<string, (who: Who, world?: World) => Promise<boolean>> = {
    ...Object.fromEntries(
      Object.entries(OPERATOR_SCREEN_CAPABILITIES).map(([id, capability]) => [
        id,
        screen(capability as CohortProfileCapability),
      ]),
    ),
    // Features 55 and 94: the duty guard their routes run. The workflow
    // routes also ask for a proven second factor at the route.
    ...Object.fromEntries(
      (
        [
          'ops.signals.read',
          'workflow.outcome_admission.list',
          'workflow.transition_record.list',
        ] as const
      ).map((id) => [
        id,
        (who: Who, world?: World) =>
          admits(() => {
            const request = {
              user: { ...who, sessionId: 'session-1' },
              headers: {},
            };
            attachSnapshot(request, secondFactorSnapshot(who.sub));
            return new ApiProviderObservabilityCapabilityGuard(
              {
                getAllAndOverride: () => [OPERATOR_SCREEN_CAPABILITIES[id]],
              } as never,
              prisma(world),
              { record: () => undefined } as never,
              { current: () => Promise.resolve(roster) },
              marks,
            ).canActivate({
              getHandler: () => undefined,
              getClass: () => undefined,
              switchToHttp: () => ({ getRequest: () => request }),
            } as never);
          }),
      ]),
    ),
    // J198, J202: GovernedStandingGuard's own question to the roster.
    ...Object.fromEntries(
      (
        ['ops.webhook_retention.manage', 'ops.job_retention.manage'] as const
      ).map((capability) => [
        capability,
        async (who: Who, world?: World) =>
          (await operatorRefusal(
            { roster: { current: () => Promise.resolve(roster) }, marks },
            {
              personId: who.sub,
              capability,
              now: new Date(),
              tx: prisma(world),
              records: false,
            },
          )) === null,
      ]),
    ),
    // J111: the plan list's own check, the stored duty of a live grant.
    'platform.plan_entitlements.list': (who, world) =>
      admits(() =>
        new OperatorGrantPriceListAuthority(prisma(world)).assert(
          who.sub,
          'saas.catalog.manage',
        ),
      ),
    // J111: the list's own check, the live grant and either signed duty.
    'platform.feature_catalogue.list': (who, world) =>
      admits(async () => {
        await new PlatformOperatorGrantGuard(prisma(world)).canActivate(
          context(who),
        );
        await new FeatureCatalogueService(
          Object.assign(prisma(world), {
            $queryRaw: () => Promise.resolve([]),
          }) as never,
          new AuthoritySourceResolver(
            prisma(world),
            undefined,
            undefined,
            undefined,
            { current: () => Promise.resolve(roster) },
            marks,
          ),
        ).list(who.sub, {});
      }),
    // Feature 11: the catalogue route's own duty question.
    'platform.country_profile.publish': (who, world) =>
      isCatalogueOperator(
        new AuthoritySourceResolver(
          prisma(world),
          undefined,
          undefined,
          undefined,
          { current: () => Promise.resolve(roster) },
          marks,
        ),
        who.sub,
      ),
    // FR-011: this screen's own check, the roster drafter or approver.
    'release.cohort_membership.draft_list': (who, world) =>
      admits(() =>
        requireReader(
          new RosterCohortProfileLifecycleAuthority(
            new AuthoritySourceResolver(
              prisma(world),
              undefined,
              undefined,
              undefined,
              { current: () => Promise.resolve(roster) },
              marks,
            ),
            prisma(world),
            {} as never,
          ),
          'release.cohort_membership',
          who.sub,
        ),
      ),
    'access.duty_rules.platform.draft_list': (who, world) =>
      admits(() =>
        new PlatformOperatorGrantGuard(prisma(world)).canActivate(context(who)),
      ),
    'platform.performance.read': performanceDuty,
    'BP-TENANT-PROVISION-001': (who, world) =>
      admits(() =>
        new TenantProvisioningOperatorGuard(prisma(world)).canActivate(
          context(who),
        ),
      ),
    'BP-TENANT-RESTRICT-001': (who, world) =>
      admits(async () => {
        await new RolesGuard(new Reflector(), prisma(world)).canActivate(
          context(who, TenantRestrictionController, 'restrict'),
        );
        await lifecycle(world).assert(who.sub, 'tenant.restrict');
      }),
    'BP-SAAS-ACTIVATE-001': (who, world) =>
      admits(() => lifecycle(world).assert(who.sub, 'saas.activate')),
    'BP-OPS-SIGNAL-001': (who, world) =>
      admits(() =>
        new CohortProfilesAccessService(
          new RoleGrantCohortProfilesGrants(
            new RoleGrantResolver(prisma(world)),
          ),
        ).requirePlatform(who.sub, 'ops.signal.read'),
      ),
    'BP-GRANT-ISSUE-001': grantor,
    'BP-GRANT-REVOKE-001': grantor,
    'BP-AUDIT-SEARCH-001': (who, world) =>
      admits(() =>
        new AuditSearchAuthorityGuard(
          new Reflector(),
          prisma(world),
        ).canActivate(context(who)),
      ),
    [INVITE]: async (who, world) =>
      (await admits(() =>
        new PlatformInvitationGate(staging()).canActivate(context(who)),
      )) &&
      (
        await livePlatformRoleGrants(prisma(world), {
          principalId: who.sub,
          now: new Date(),
        })
      ).length > 0,
  };

  const LABELLED: World = {
    userRoles: [{ user_id: OPERATOR, tenant_id: null, role: 'platform_admin' }],
  };

  it.each([
    ['a bootstrap operator', {}],
    ['an operator who also holds the platform role row', LABELLED],
  ] as [string, World][])(
    'INV-AUTHZ-045 FR-009b: for %s an id is published exactly when its guard admits it, and no published id admits a person with no grant',
    async (_case, world) => {
      const published = await answered(operator, world);
      expect(published.filter((id) => !(id in WALK))).toEqual([]);
      for (const [id, walk] of Object.entries(WALK)) {
        expect([id, await walk(operator, world)]).toEqual([
          id,
          published.includes(id),
        ]);
        const stranger = { sub: NOBODY, tenant_id: null };
        expect([id, await walk(stranger, world)]).toEqual([id, false]);
      }
    },
  );

  it('INV-AUTHZ-045 FR-009b: session revoke is withheld because its only route refuses the operator', async () => {
    await expect(
      admits(() =>
        new SchoolCapabilityGuard(new Reflector(), prisma()).canActivate(
          context(operator, PrincipalSessionRevokeController, 'revokeAll'),
        ),
      ),
    ).resolves.toBe(false);
  });

  it('INV-AUTHZ-045 FR-009b: nothing of the operator role enters a tenant school scope', async () => {
    const grants = [
      grant(ADMIN, {
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
      }),
    ];
    await expect(
      answered({ sub: ADMIN, tenant_id: TENANT }, { grants }),
    ).resolves.toEqual([]);
  });

  const APPROVER_SESSION: Who = { sub: APPROVER, tenant_id: TENANT };
  const APPROVES = [
    'BP-FIN-CORRECTION-001:APPROVE',
    'BP-PAYMENT-REVERSAL-001:APPROVE',
  ];

  it('INV-AUTHZ-045 FR-009c: a finance approver is answered the approve ids beside what it was answered before', async () => {
    await expect(answered(APPROVER_SESSION)).resolves.toEqual([
      ...APPROVES,
      'BP-STATEMENT-VIEW-001',
    ]);
  });

  it('INV-AUTHZ-045 FR-009c: an approve id follows its manifest row, and a preparer is never answered one', async () => {
    const onlyReversal = staging(['BP-PAYMENT-REVERSAL-001']);
    await expect(answered(APPROVER_SESSION, {}, onlyReversal)).resolves.toEqual(
      ['BP-PAYMENT-REVERSAL-001:APPROVE'],
    );
    const grants = [grant(APPROVER, { role: 'finance_preparer' })];
    await expect(answered(APPROVER_SESSION, { grants })).resolves.toEqual([
      'BP-FIN-CORRECTION-001',
      'BP-PAYMENT-REVERSAL-001',
      'BP-STATEMENT-VIEW-001',
    ]);
  });

  it.each([
    [
      'the profile lists the rows',
      ['BP-PAYMENT-REVERSAL-001', 'BP-FIN-CORRECTION-001'],
      ['BP-FIN-CORRECTION-001:APPROVE', 'BP-PAYMENT-REVERSAL-001:APPROVE'],
    ],
    [
      'the profile lists one row',
      ['BP-FIN-CORRECTION-001'],
      ['BP-FIN-CORRECTION-001:APPROVE'],
    ],
    [
      'the profile lists neither',
      ['BP-STATEMENT-VIEW-001'],
      ['BP-STATEMENT-VIEW-001'],
    ],
  ])(
    'INV-AUTHZ-045 FR-009c: on a verified release, when %s',
    async (_case, listed, expected) => {
      await expect(
        answered(APPROVER_SESSION, {}, EMPTY_RELEASE_ADMISSION, listed),
      ).resolves.toEqual(expected);
    },
  );

  it('INV-AUTHZ-045 FR-009c: with no signed input no approve id is answered', async () => {
    await expect(
      answered(APPROVER_SESSION, {}, EMPTY_RELEASE_ADMISSION),
    ).resolves.toEqual([]);
  });

  /* FR-009b: a support session is answered only what a guard admits it for: nothing. */
  const SUBJECTS: [string, string][] = [
    ['a school administrator', ADMIN],
    ['a finance approver', APPROVER],
  ];
  const RELEASES: [string, ReleaseAdmissionSet, string[] | undefined][] = [
    ['a staging stack', staging(), undefined],
    ['a verified release', EMPTY_RELEASE_ADMISSION, MANIFEST],
  ];

  it.each(
    SUBJECTS.flatMap(([who, sub]) =>
      RELEASES.map(
        ([where, release, listed]) =>
          [who, where, sub, release, listed] as const,
      ),
    ),
  )(
    'INV-AUTHZ-045 FR-009b: a support session on %s is answered no id on %s',
    async (_who, _where, sub, release, listed) => {
      const own: Who = { sub, tenant_id: TENANT };
      const own_ids = await answered(own, {}, release, listed);
      expect(own_ids.length).toBeGreaterThan(0);
      await app?.close();
      await expect(
        answered({ ...own, actorSub: OPERATOR }, {}, release, listed),
      ).resolves.toEqual([]);
    },
  );

  it('INV-AUTHZ-045 FR-009b: the school guards that admit a subject refuse a support session of that subject', async () => {
    const own: Who = { sub: ADMIN, tenant_id: TENANT };
    const support: Who = { ...own, actorSub: OPERATOR };
    const guards: [string, (who: Who) => Promise<boolean>][] = [
      [
        'school capability',
        (who) =>
          admits(() =>
            new SchoolCapabilityGuard(new Reflector(), prisma()).canActivate(
              context(who, PrincipalSessionRevokeController, 'revokeAll'),
            ),
          ),
      ],
      [
        'audit search',
        (who) =>
          admits(() =>
            new AuditSearchAuthorityGuard(
              new Reflector(),
              prisma(),
            ).canActivate(
              context(who, AuditSearchSnapshotController, 'search'),
            ),
          ),
      ],
    ];
    for (const [name, guard] of guards) {
      expect([name, await guard(own)]).toEqual([name, true]);
      expect([name, await guard(support)]).toEqual([name, false]);
    }
  });
});
