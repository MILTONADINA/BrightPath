/**
 * PREFLIGHT G2.6 (docs/architecture/PREFLIGHT_CHECKLIST.md "Suspended/revoked
 * profiles prevent new effects ..."), BP-TENANT-RESTRICT-001 FR-023,
 * BP-REVOCATION-001 FR-003/FR-004, BP-GRANT-REVOKE-001.
 *
 * The V1 effectful HTTP routes are derived, not hand-picked: every
 * RELEASE_CATALOGUE_ENTRIES binding whose requirement is a FIRST_SCHOOL list A
 * row and whose effect class is not NONE. The list is pinned below so a new or
 * removed effect fails this spec. Ceremony bindings are classified separately
 * below. For EACH V1 principal-fenced route, the compiled handler is found
 * in the real AppModule graph and its own decorator metadata is read with the
 * real Nest Reflector:
 *
 *  - no route bypasses the global LifecycleBoundaryGuard / AuthorityGeneration
 *    guard (no @Public, no release probe, no retained lifecycle class), and both
 *    guards are registered as APP_GUARDs in AppModule;
 *  - the real LifecycleBoundaryGuard run against that handler refuses a NEW
 *    effect once the tenant is restricted or suspended, and admits it otherwise;
 *  - the real AuthorityGenerationGuard run against that handler refuses the
 *    next request after a principal revocation bump (no TTL window);
 *  - every route carries the session-authenticating SupabaseGuard and a guard
 *    that reads CURRENT role grants (or is the grant store's own controller);
 *    the shared SchoolCapabilityGuard refuses each of its routes once the grant
 *    has a revocation fact.
 *
 * The same checks run over every mutating handler that declares a list A
 * school capability but has no catalogue entry yet (pinned below), because the
 * catalogue is not yet total for list A.
 *
 * Reconciliation stays a separate, deny-by-default path: no V1 effect is a
 * retained class, a retained class needs an approved policy AND a separate
 * grant (both shipped as deny), and an initiated effect may continue only on
 * dispute/export/safety/reconciliation, never a new effect.
 */
import 'reflect-metadata';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ErrorCode } from '../common/errors/error-codes';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { BFF_ROUTE_MODE_KEY } from '../auth/bff-route-mode.decorator';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import {
  LIST_A_OPERATION_IDS,
  STAFF_ASSIST_OPERATION_IDS,
  rolesHolding,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { FinanceCollectionCapabilityGuard } from '../finance-collection/finance-collection-capability.guard';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments/finance-adjustments-admission.guard';
import { LocalePolicyCapabilityGuard } from '../locale-policy/locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from '../locale-policy/locale-policy-capability.service';
import { RoleGrantsController } from '../auth/role-grants/role-grants.controller';
import { RecoveryCeremonyController } from '../auth/web-ceremonies/recovery-ceremony.controller';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import { AuditSearchAuthorityGuard } from '../audit/audit-search-authority.guard';
import {
  LIFECYCLE_BOUNDARY_KEY,
  LifecycleBoundaryGuard,
} from './lifecycle-boundary.guard';
import {
  INITIATED_EFFECT_CONTINUATIONS,
  initiatedEffectMayContinue,
  LIFECYCLE_RETAINED_PATHS,
} from './lifecycle-boundary.helper';
import { AuthorityGenerationGuard } from './authority-generation.guard';
import { AuthorityGenerationService } from './authority-generation.service';
import { bumpPrincipalAuthority } from './authority-generation-bump.helper';
import {
  ADMIN_A,
  LEAF_A1,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  TENANT_A,
} from './testing/two-tenant.fixture';

/** The V1 effectful HTTP routes (list A requirement, effect class != NONE). */
const V1_EFFECTFUL_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ['BP-FIN-MANUAL-SETTLEMENT-001', 'POST /api/v1/finance/settlements/manual'],
  ['BP-FIN-CORRECTION-001', 'POST /api/v1/finance/corrections'],
  ['BP-FIN-CORRECTION-001', 'POST /api/v1/finance/corrections/:id/approve'],
  ['BP-FEE-ITEM-001', 'POST /api/v1/finance/fee-items'],
  ['BP-FEE-ITEM-001', 'POST /api/v1/finance/fee-items/:id/supersede'],
  ['BP-FEE-POLICY-DRAFT-001', 'POST /api/v1/finance/fee-policy-drafts'],
  ['BP-FEE-POLICY-DRAFT-001', 'PATCH /api/v1/finance/fee-policy-drafts/:id'],
  [
    'BP-FEE-POLICY-PUBLISH-001',
    'POST /api/v1/finance/fee-policy-drafts/:id/publish',
  ],
  ['BP-INVOICE-ISSUE-001', 'POST /api/v1/finance/obligation-batches'],
  [
    'BP-INVOICE-ISSUE-001',
    'POST /api/v1/finance/obligation-batches/:id/resume',
  ],
  [
    'BP-PAYMENT-ALLOCATE-001',
    'POST /api/v1/finance/settlements/:id/allocations',
  ],
  ['BP-PAYMENT-REVERSAL-001', 'POST /api/v1/finance/reversals'],
  ['BP-PAYMENT-REVERSAL-001', 'POST /api/v1/finance/reversals/:id/decision'],
  [
    'BP-SAAS-ACTIVATE-001',
    'POST /api/v1/platform/tenants/:tenantId/subscriptions',
  ],
  // OWNER-INVITE-002: the platform operator's tenant-administrator invitation.
  [
    'BP-INVITATION-ISSUE-001',
    'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
  ],
  ['BP-INVITATION-ISSUE-001', 'POST /api/v1/identity/invitations'],
  ['BP-INVITATION-REVOKE-001', 'POST /api/v1/identity/invitations/:id/revoke'],
  ['BP-GRANT-ISSUE-001', 'POST /api/v1/access/role-grants'],
  ['BP-GRANT-REVOKE-001', 'POST /api/v1/access/role-grants/:id/revocations'],
  [
    'BP-LEARNER-ONBOARD-001',
    'POST /api/v1/schools/:organizationId/learner-onboarding',
  ],
  ['BP-ACADEMIC-CALENDAR-001', 'POST /api/v1/academic/calendar-years'],
  ['BP-ACADEMIC-CALENDAR-001', 'POST /api/v1/academic/calendars'],
  ['BP-ACADEMIC-CALENDAR-001', 'POST /api/v1/academic/calendars/:id/publish'],
  ['BP-ACADEMIC-LEVEL-001', 'POST /api/v1/academic/level-structures'],
  [
    'BP-ACADEMIC-LEVEL-001',
    'POST /api/v1/academic/level-structures/:id/supersede',
  ],
  ['BP-ACADEMIC-SUBJECT-001', 'POST /api/v1/academic/subject-versions'],
  [
    'BP-ACADEMIC-SUBJECT-001',
    'POST /api/v1/academic/subject-versions/:id/supersede',
  ],
  [
    'BP-ACADEMIC-SUBJECT-001',
    'POST /api/v1/academic/subject-versions/:id/archive',
  ],
  ['BP-ACADEMIC-COHORT-001', 'POST /api/v1/academic/cohorts'],
  [
    'BP-ACADEMIC-COHORT-001',
    'POST /api/v1/academic/cohorts/:cohortKey/supersede',
  ],
  ['BP-ACADEMIC-ASSIGNMENT-001', 'POST /api/v1/academic/assignments'],
  [
    'BP-ACADEMIC-ASSIGNMENT-001',
    'POST /api/v1/academic/assignments/:assignmentKey/supersede',
  ],
  [
    'BP-ACADEMIC-ASSIGNMENT-001',
    'POST /api/v1/academic/assignments/:assignmentKey/end',
  ],
  // Row 21 prerequisite authorize, 2026-12-11 delegated decision (not owner-signed).
  ['BP-ENROLMENT-CREATE-001', 'POST /api/v1/enrolment-prerequisite-policies'],
  [
    'BP-ENROLMENT-CREATE-001',
    'POST /api/v1/enrolment-prerequisite-policies/:id/publish',
  ],
  ['BP-ENROLMENT-CREATE-001', 'POST /api/v1/enrolment-prerequisites'],
  ['BP-ENROLMENT-CREATE-001', 'POST /api/v1/enrolment-memberships'],
  ['BP-PROGRESSION-WITHDRAW-001', 'POST /api/v1/enrollments/:id/withdraw'],
  ['BP-ATTENDANCE-POLICY-001', 'POST /api/v1/attendance/policies'],
  ['BP-ATTENDANCE-POLICY-001', 'POST /api/v1/attendance/policies/:id/publish'],
  ['BP-ATTENDANCE-SESSION-001', 'POST /api/v1/attendance/configured-sessions'],
  [
    'BP-ATTENDANCE-COMMIT-001',
    'POST /api/v1/attendance/configured-sessions/:id/commits',
  ],
  [
    'BP-ATTENDANCE-CORRECT-001',
    'POST /api/v1/attendance/commits/:id/corrections',
  ],
  ['BP-ASSESSMENT-DEFINE-001', 'POST /api/v1/academic/assessments'],
  ['BP-ASSESSMENT-DEFINE-001', 'PUT /api/v1/academic/assessments/:id'],
  [
    'BP-GRADE-SUBMIT-001',
    'POST /api/v1/academic-publication/grades/submissions',
  ],
  [
    'BP-GRADE-CORRECT-001',
    'POST /api/v1/academic-publication/grades/:versionId/corrections',
  ],
  [
    'BP-GRADE-WITHDRAW-001',
    'POST /api/v1/academic-publication/grades/:versionId/withdrawal',
  ],
  // Rows 30, 32, 33: the grade writes behind the listed read-backs.
  [
    'BP-GRADE-DRAFT-001',
    'PUT /api/v1/academic-publication/grades/drafts/:assessmentId/:learnerId',
  ],
  [
    'BP-GRADE-APPROVE-001',
    'POST /api/v1/academic-publication/grades/:versionId/decision',
  ],
  [
    'BP-GRADE-PUBLISH-001',
    'POST /api/v1/academic-publication/grades/:versionId/publication',
  ],
  // Row 55, the separate enrolment batch (PRODUCT_SPEC BP-ENROLMENT-BATCH-001).
  ['BP-ENROLMENT-BATCH-001', 'POST /api/v1/enrolment-batches'],
  ['BP-ENROLMENT-BATCH-001', 'POST /api/v1/enrolment-batches/:batchId/commit'],
  ['BP-ENROLMENT-BATCH-001', 'POST /api/v1/enrolment-batches/:batchId/cancel'],
  // f72f82cb42 catalogued these existing operator transitions. Including them
  // here runs every lifecycle/principal fence proof over both handlers too.
  [
    'BP-TENANT-RESTRICT-001',
    'POST /api/v1/platform/tenants/:tenantId/restrictions',
  ],
  [
    'BP-TENANT-RESTRICT-001',
    'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
  ],
  // Feature 96 FR-013: the cohort-to-section link writes cite row 21, DISABLED.
  [
    'BP-ENROLMENT-CREATE-001',
    'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links',
  ],
  [
    'BP-ENROLMENT-CREATE-001',
    'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
  ],
];

/**
 * List A effect-bearing bindings that run BEFORE any principal exists (ADR-007
 * A5 setup completion from an invitation link). With no principal there is no
 * tenant for the global LifecycleBoundaryGuard to read, so the route is @Public
 * by design and is registered only while the BFF ceremony switches are on. Its
 * lifecycle fence is the acceptance transaction itself: acceptIdentityInvitation
 * re-reads the invitation tenant through tenantAcceptsInvitations ->
 * evaluateLifecycleBoundary (the guard's own rule), proven behaviourally by
 * platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts ("a tenant
 * restricted after issue refuses acceptance inside the transaction").
 */
const PRE_PRINCIPAL_EFFECTFUL_ROUTES: ReadonlyArray<
  readonly [string, string, typeof RecoveryCeremonyController, 'completeSetup']
> = [
  [
    'BP-INVITATION-ACCEPT-001',
    'POST /api/v1/auth/web-session/setup/complete',
    RecoveryCeremonyController,
    'completeSetup',
  ],
];

/**
 * INV-SEC-269 / ADR-005: authenticated BFF factor ceremonies, registered only
 * while the ceremony switches are on. Resolve their executable handlers
 * explicitly rather than through the default AppModule walk. These routes
 * deliberately skip idempotency: replay safety uses the enrolment intent and
 * single-use binding CAS, not the V1 principal-fenced route contract.
 */
const AUTHENTICATED_BFF_CEREMONY_EFFECTFUL_ROUTES: ReadonlyArray<
  readonly [
    string,
    string,
    typeof WebSessionMfaCeremonyController,
    'enroll' | 'replace',
  ]
> = [
  [
    'BP-IDENTITY-MFA-001',
    'POST /api/v1/auth/web-session/mfa/enroll',
    WebSessionMfaCeremonyController,
    'enroll',
  ],
  [
    'BP-IDENTITY-MFA-001',
    'POST /api/v1/auth/web-session/mfa/replace',
    WebSessionMfaCeremonyController,
    'replace',
  ],
];

/**
 * Mutating handlers that declare a list A school capability but have no
 * release catalogue entry yet (UNMAPPED, so a release-restricted runtime
 * answers 404 RELEASE.OPERATION.DISABLED). They are fenced here too, because
 * the catalogue is not yet total for list A (G2.1).
 */
const UNCATALOGUED_LIST_A_CAPABILITY_ROUTES: readonly string[] = [
  'POST /api/v1/academic-publication/policy/drafts',
  'POST /api/v1/academic-publication/policy/drafts/:id/sign',
  'POST /api/v1/academic/assessment-policies',
  'POST /api/v1/academic/assessment-policies/:id/supersede',
  'POST /api/v1/academic/assessments/:id/preview',
  'POST /api/v1/audit/search/snapshots',
  'POST /api/v1/enrollments/:id/exit/corrections',
  'POST /api/v1/enrollments/batches',
  'POST /api/v1/enrollments/batches/:batchId/cancel',
  'POST /api/v1/enrollments/batches/:batchId/commit',
  'POST /api/v1/enrollments/batches/:batchId/items/:itemIndex/supersede',
  'POST /api/v1/finance/payment-reversals/:id/approve',
  'POST /api/v1/finance/payment-reversals/:id/reject',
  'POST /api/v1/finance/payments/:id/reversals',
  'POST /api/v1/imports/staff/assign-class-teacher',
  'POST /api/v1/security/sessions/:userId/revoke-all',
  'POST /api/v1/timetables/assign-teacher',
];

/** INV-SEC-221 / INV-AUTHZ-154: not list A, but still subject to every fence. */
const STAFF_ASSIST_EFFECTFUL_ROUTES: ReadonlyArray<readonly [string, string]> =
  [
    [
      'BP-INVITATION-REISSUE-001',
      'POST /api/v1/identity/invitations/:id/reissue',
    ],
    [
      'BP-IDENTITY-RECOVERY-ASSIST-001',
      'POST /api/v1/identity/users/:userId/recovery-link',
    ],
  ];

/** Guards that decide authority from CURRENT role grants on every request. */
const CURRENT_GRANT_GUARDS: readonly unknown[] = [
  SchoolCapabilityGuard,
  FinanceCollectionCapabilityGuard,
  FinanceAdjustmentsAdmissionGuard,
  LocalePolicyCapabilityGuard,
  // Extends SchoolCapabilityGuard for tenant principals; the operator lane
  // reads live platform grants (livePlatformRoleGrants).
  AuditSearchAuthorityGuard,
];

/**
 * Platform control-plane effects whose CURRENT-grant decision is made in the
 * service on every request rather than by a guard. Exact list; each entry names
 * where the live grant is read and the behavioural proofs.
 *  - administrator invitation (OWNER-INVITE-002): issue reads livePlatformRoleGrants
 *    in platform-administrator-invitation.helper.ts; proven by
 *    platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts FR-025
 *    (a non-operator is refused before any row) and FR-019 (an operator who lost
 *    the platform grant cannot complete the invitation).
 */
const IN_SERVICE_CURRENT_GRANT_ROUTES: readonly string[] = [
  // The handler calls TenancyLifecycleAuthority.assert('saas.activate') before
  // SubscriptionActivationService; tenancy-lifecycle-controllers.cov.spec.ts
  // asserts the authority call and subscription-activation-entitlement.FR-006
  // proves missing-grant refusal before any offer read or activation write.
  'POST /api/v1/platform/tenants/:tenantId/subscriptions',
  'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
  // Both handlers call TenancyLifecycleAuthority.assert before the writer;
  // role-grant-module-adapters.spec.ts proves the live platform grant source,
  // and tenancy-lifecycle-controllers.cov.spec.ts proves both denial paths.
  'POST /api/v1/platform/tenants/:tenantId/restrictions',
  'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
  // Feature 96 FR-013: CohortSectionLinkService asks the named-approver check
  // inside the writing transaction; G3.3 (section link rows) refuses a revoked
  // nomination, a sibling school and an impersonated session.
  'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
];

type Route = {
  requirement: string;
  binding: string;
  controller: any;
  handler: any;
};

let routes: Route[] = [];
let uncatalogued: Route[] = [];
let appGuards: unknown[] = [];
const reflector = new Reflector();

function walkModules(
  mod: any,
  seen: Set<unknown>,
  controllers: Set<unknown>,
): void {
  if (!mod) return;
  if (typeof mod === 'object' && typeof mod.forwardRef === 'function')
    mod = mod.forwardRef();
  if (typeof mod === 'object' && mod.module) {
    (mod.controllers ?? []).forEach((c: unknown) => controllers.add(c));
    (mod.imports ?? []).forEach((m: unknown) =>
      walkModules(m, seen, controllers),
    );
    mod = mod.module;
  }
  if (seen.has(mod)) return;
  seen.add(mod);
  ((Reflect.getMetadata('controllers', mod) as unknown[]) ?? []).forEach((c) =>
    controllers.add(c),
  );
  ((Reflect.getMetadata('imports', mod) as unknown[]) ?? []).forEach((m) =>
    walkModules(m, seen, controllers),
  );
}

beforeAll(() => {
  const forRoot = jest
    .spyOn(ConfigModule, 'forRoot')
    .mockReturnValue(Promise.resolve({ module: ConfigModule }) as never);
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  forRoot.mockRestore();
  appGuards = (
    Reflect.getMetadata('providers', AppModule) as Array<{
      provide?: unknown;
      useClass?: unknown;
    }>
  )
    .filter((p) => p.provide === APP_GUARD)
    .map((p) => p.useClass);
  const controllers = new Set<unknown>();
  walkModules(AppModule, new Set(), controllers);
  const byBinding = new Map<
    string,
    Array<{ controller: unknown; handler: unknown }>
  >();
  for (const d of discoverReleaseControllers([...controllers] as {
    prototype: object;
  }[])) {
    for (const handler of d.handlers) {
      for (const b of handlerBindings(d.metatype, handler)) {
        byBinding.set(b, [
          ...(byBinding.get(b) ?? []),
          { controller: d.metatype, handler },
        ]);
      }
    }
  }
  const effectful = [...V1_EFFECTFUL_ROUTES, ...STAFF_ASSIST_EFFECTFUL_ROUTES];
  const catalogued = effectful.map(([requirement, binding]) => {
    const hits = byBinding.get(binding) ?? [];
    if (hits.length !== 1)
      throw new Error(`${binding}: ${hits.length} compiled handlers`);
    return {
      requirement,
      binding,
      controller: hits[0].controller,
      handler: hits[0].handler,
    } as Route;
  });
  const catalogue = new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding));
  const listA = new Set<string>(LIST_A_OPERATION_IDS);
  uncatalogued = [...byBinding.entries()]
    .filter(
      ([binding]) => !binding.startsWith('GET ') && !catalogue.has(binding),
    )
    .flatMap(([binding, hits]) =>
      hits.map(
        (h) =>
          ({
            requirement: '',
            binding,
            controller: h.controller,
            handler: h.handler,
          }) as Route,
      ),
    )
    .filter((r) => {
      const caps =
        reflector.getAllAndOverride<string[] | undefined>(
          SCHOOL_CAPABILITY_KEY,
          targets(r),
        ) ?? [];
      r.requirement = caps.join('|');
      return caps.some((c) => listA.has(c.replace(/:APPROVE$/, '')));
    })
    .sort((a, b) => a.binding.localeCompare(b.binding));
  routes = [...catalogued, ...uncatalogued];
}, 180_000);

const targets = (r: Route) => [r.handler, r.controller];
const guardsOf = (r: Route): unknown[] => [
  ...((Reflect.getMetadata(GUARDS_METADATA, r.controller) as unknown[]) ?? []),
  ...((Reflect.getMetadata(GUARDS_METADATA, r.handler) as unknown[]) ?? []),
];

function ctxFor(r: Route, req: Record<string, unknown>): any {
  return {
    getType: () => 'http',
    getHandler: () => r.handler,
    getClass: () => r.controller,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
  };
}

const IN_FORCE = {
  id: 'restriction-1',
  state: 'in_force',
  effective_at: new Date('2026-01-01T00:00:00Z'),
  lift_effective_at: null,
};

function boundaryPrisma(restrictions: unknown[]) {
  const audits: any[] = [];
  const prisma: any = {
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    tenant_restrictions: {
      findMany: jest.fn().mockResolvedValue(restrictions),
    },
    entitlement_suspensions: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_cancellations: { findFirst: jest.fn().mockResolvedValue(null) },
    audit_logs: {
      create: jest.fn(async ({ data }) => (audits.push(data), data)),
    },
  };
  return { prisma, audits };
}

const user = (lifecycle: string) => ({
  user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A, tenant_lifecycle: lifecycle },
});

describe('PREFLIGHT G2.6 the V1 effectful route set', () => {
  it('is exactly the list A, effect-bearing HTTP catalogue bindings, each with one compiled handler', () => {
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    const derived = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) =>
        listA.has(e.requirement_id) &&
        e.effect_class !== 'NONE' &&
        /^[A-Z]+ \//.test(e.binding),
    ).map((e) => [e.requirement_id, e.binding]);
    // Every derived binding is pinned in exactly one list, in catalogue order.
    const prePrincipal = new Set(
      PRE_PRINCIPAL_EFFECTFUL_ROUTES.map((r) => r[1]),
    );
    const authenticatedCeremonies = new Set(
      AUTHENTICATED_BFF_CEREMONY_EFFECTFUL_ROUTES.map((r) => r[1]),
    );
    const allPins = [
      ...V1_EFFECTFUL_ROUTES,
      ...PRE_PRINCIPAL_EFFECTFUL_ROUTES,
      ...AUTHENTICATED_BFF_CEREMONY_EFFECTFUL_ROUTES,
    ];
    for (const [, binding] of derived) {
      expect(allPins.filter((r) => r[1] === binding)).toHaveLength(1);
    }
    expect(
      derived.filter(
        ([, b]) => !prePrincipal.has(b) && !authenticatedCeremonies.has(b),
      ),
    ).toEqual(V1_EFFECTFUL_ROUTES);
    expect(derived.filter(([, b]) => prePrincipal.has(b))).toEqual(
      PRE_PRINCIPAL_EFFECTFUL_ROUTES.map(([requirement, binding]) => [
        requirement,
        binding,
      ]),
    );
    expect(derived.filter(([, b]) => authenticatedCeremonies.has(b))).toEqual(
      AUTHENTICATED_BFF_CEREMONY_EFFECTFUL_ROUTES.map(
        ([requirement, binding]) => [requirement, binding],
      ),
    );
  });

  it('each pre-principal effect binding is one public ceremony handler, outside the principal fences by design', () => {
    for (const [
      ,
      binding,
      controller,
      method,
    ] of PRE_PRINCIPAL_EFFECTFUL_ROUTES) {
      const handler = controller.prototype[method];
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(
        reflector.getAllAndOverride(IS_PUBLIC_KEY, [handler, controller]),
      ).toBe(true);
      // Never also pinned as a principal-fenced route.
      expect(V1_EFFECTFUL_ROUTES.map((r) => r[1])).not.toContain(binding);
    }
  });

  it('each authenticated BFF ceremony effect binding is one principal-only handler, separate from the other fence lists', () => {
    for (const [
      ,
      binding,
      controller,
      method,
    ] of AUTHENTICATED_BFF_CEREMONY_EFFECTFUL_ROUTES) {
      const handler = controller.prototype[method];
      const handlers = discoverReleaseControllers([controller]).flatMap((d) =>
        d.handlers.filter((h) =>
          handlerBindings(d.metatype, h).includes(binding),
        ),
      );
      expect(handlers).toEqual([handler]);
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(
        reflector.getAllAndOverride(BFF_ROUTE_MODE_KEY, [handler, controller]),
      ).toBe('principal');
      expect(
        reflector.getAllAndOverride(IS_PUBLIC_KEY, [handler, controller]),
      ).not.toBe(true);
      expect(
        guardsOf({ requirement: '', binding, controller, handler }),
      ).toContain(SupabaseGuard);
      expect(PRE_PRINCIPAL_EFFECTFUL_ROUTES.map((r) => r[1])).not.toContain(
        binding,
      );
      expect(V1_EFFECTFUL_ROUTES.map((r) => r[1])).not.toContain(binding);
    }
  });

  it('pins the separate staff-assist bindings without losing their lifecycle and revocation proofs', () => {
    const staffAssist = new Set<string>(STAFF_ASSIST_OPERATION_IDS);
    const derived = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => staffAssist.has(e.requirement_id) && e.effect_class !== 'NONE',
    ).map((e) => [e.requirement_id, e.binding]);
    expect(derived).toEqual(STAFF_ASSIST_EFFECTFUL_ROUTES);
  });

  it('the uncatalogued mutating list A capability handlers are pinned and also fenced below', () => {
    expect(uncatalogued.map((r) => r.binding)).toEqual(
      UNCATALOGUED_LIST_A_CAPABILITY_ROUTES,
    );
    expect(routes).toHaveLength(
      V1_EFFECTFUL_ROUTES.length +
        STAFF_ASSIST_EFFECTFUL_ROUTES.length +
        UNCATALOGUED_LIST_A_CAPABILITY_ROUTES.length,
    );
  });

  it('both fences are global APP_GUARDs, the boundary after the authority generation', () => {
    const generation = appGuards.indexOf(AuthorityGenerationGuard);
    const boundary = appGuards.indexOf(LifecycleBoundaryGuard);
    expect(generation).toBeGreaterThanOrEqual(0);
    expect(boundary).toBeGreaterThan(generation);
  });

  it('no V1 effect route bypasses the global fences (no @Public, probe or retained class)', () => {
    const bypass = routes.filter(
      (r) =>
        reflector.getAllAndOverride(IS_PUBLIC_KEY, targets(r)) === true ||
        reflector.getAllAndOverride(RELEASE_AUTHORITY_PROBE_KEY, targets(r)) ===
          true ||
        reflector.getAllAndOverride<{ retained?: string } | undefined>(
          LIFECYCLE_BOUNDARY_KEY,
          targets(r),
        )?.retained !== undefined,
    );
    expect(bypass.map((r) => r.binding)).toEqual([]);
  });

  it('every V1 effect route authenticates the session and reads current grants', () => {
    const unauthenticated = routes.filter(
      (r) => !guardsOf(r).includes(SupabaseGuard),
    );
    const noCurrentGrant = routes.filter(
      (r) =>
        r.controller !== RoleGrantsController &&
        !guardsOf(r).some((g) => CURRENT_GRANT_GUARDS.includes(g)),
    );
    expect(unauthenticated.map((r) => r.binding)).toEqual([]);
    // Without a current-grant guard, only the pinned in-service routes, exactly.
    expect(noCurrentGrant.map((r) => r.binding)).toEqual(
      IN_SERVICE_CURRENT_GRANT_ROUTES,
    );
  });
});

describe('PREFLIGHT G2.6 tenant restriction / suspension (BP-TENANT-RESTRICT-001 FR-023)', () => {
  it('every V1 effect route is admitted for an active, unrestricted tenant (control)', async () => {
    expect(Array.from(routes).length).toBeGreaterThan(0);
    for (const r of routes) {
      const { prisma } = boundaryPrisma([]);
      const guard = new LifecycleBoundaryGuard(reflector, prisma);
      await expect(guard.canActivate(ctxFor(r, user('active')))).resolves.toBe(
        true,
      );
    }
  });

  it('every V1 effect route refuses a NEW effect under an in-force restriction and audits it without payload', async () => {
    expect(Array.from(routes).length).toBeGreaterThan(0);
    for (const r of routes) {
      const { prisma, audits } = boundaryPrisma([IN_FORCE]);
      const guard = new LifecycleBoundaryGuard(reflector, prisma);
      await expect(
        guard.canActivate(ctxFor(r, user('active'))),
      ).rejects.toMatchObject({
        code: ErrorCode.TENANT_RESTRICTED,
      });
      expect(audits).toEqual([
        expect.objectContaining({
          action: 'LIFECYCLE_BOUNDARY_DENIED',
          resource_id: IN_FORCE.id,
        }),
      ]);
      expect(JSON.stringify(audits[0].changes)).not.toContain(PRINCIPAL_A1);
    }
  });

  it('every V1 effect route refuses a NEW effect for a restricted or suspended tenant flag', async () => {
    expect(Array.from(routes).length).toBeGreaterThan(0);
    for (const r of routes) {
      for (const [flag, code] of [
        ['restricted', ErrorCode.TENANT_RESTRICTED],
        ['suspended', ErrorCode.TENANT_SUSPENDED],
      ] as const) {
        const { prisma } = boundaryPrisma([]);
        const guard = new LifecycleBoundaryGuard(reflector, prisma);
        await expect(
          guard.canActivate(ctxFor(r, user(flag))),
        ).rejects.toMatchObject({ code });
      }
    }
  });
});

describe('PREFLIGHT G2.6 principal revocation (BP-REVOCATION-001 FR-003)', () => {
  it('every V1 effect route refuses the next request after a committed principal revocation', async () => {
    const db = makeTwoTenantDb();
    const generations = new AuthorityGenerationService(db.prisma);
    expect(Array.from(routes).length).toBeGreaterThan(0);
    for (const r of routes) {
      const guard = new AuthorityGenerationGuard(reflector, generations);
      const req = () => ({ user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A } });
      await expect(guard.canActivate(ctxFor(r, req()))).resolves.toBe(true);
      await db.prisma.$transaction((tx: any) =>
        bumpPrincipalAuthority(tx, {
          tenantId: TENANT_A,
          principalId: PRINCIPAL_A1,
          reason: 'ROLE',
          actorUserId: ADMIN_A,
        }),
      );
      await expect(guard.canActivate(ctxFor(r, req()))).rejects.toMatchObject({
        code: ErrorCode.AUTHORITY_GENERATION_STALE,
      });
    }
  });
});

describe('PREFLIGHT G2.6 grant revocation (BP-GRANT-REVOKE-001)', () => {
  function grantPrisma(role: string, revoked: boolean) {
    return {
      access_grants: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'grant-1', organization_id: LEAF_A1, role },
          ]),
      },
      access_grant_revocations: {
        findMany: jest
          .fn()
          .mockResolvedValue(revoked ? [{ grant_id: 'grant-1' }] : []),
      },
      organizations: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: LEAF_A1, type: 'school', is_active: true, archived_at: null },
          ]),
      },
    } as never;
  }

  it('the shared SchoolCapabilityGuard admits each of its V1 routes with a live grant and refuses it once revoked', async () => {
    const capabilityRoutes = routes.filter((r) =>
      guardsOf(r).includes(SchoolCapabilityGuard),
    );
    expect(capabilityRoutes.length).toBeGreaterThanOrEqual(40);
    for (const r of capabilityRoutes) {
      const declared = reflector.getAllAndOverride<RoleCapability[]>(
        SCHOOL_CAPABILITY_KEY,
        targets(r),
      );
      expect(declared?.length).toBeGreaterThan(0);
      const role = rolesHolding(declared[0]).find(
        (x) => x !== 'platform_operator',
      );
      expect(role).toBeDefined();
      const req = () => ({
        user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
        params: {},
        query: {},
        body: {},
      });
      const live = new SchoolCapabilityGuard(
        reflector,
        grantPrisma(role as string, false),
      );
      await expect(live.canActivate(ctxFor(r, req()))).resolves.toBe(true);
      const gone = new SchoolCapabilityGuard(
        reflector,
        grantPrisma(role as string, true),
      );
      await expect(gone.canActivate(ctxFor(r, req()))).rejects.toMatchObject({
        status: 403,
      });
    }
  });

  it('the grant read the finance guards share answers nothing for a revoked finance grant', async () => {
    for (const capability of [
      'BP-INVOICE-ISSUE-001',
      'BP-FIN-MANUAL-SETTLEMENT-001',
    ] as const) {
      const role = rolesHolding(capability).find(
        (x) => x !== 'platform_operator',
      ) as string;
      const input = {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        capabilities: [capability],
      };
      expect(
        await schoolCapabilityGrants(grantPrisma(role, false), input),
      ).toHaveLength(1);
      expect(
        await schoolCapabilityGrants(grantPrisma(role, true), input),
      ).toEqual([]);
    }
  });

  it('the shipped locale-policy capability source grants nothing (no grant can outlive revocation)', async () => {
    await expect(
      new LocalePolicyCapabilityService().organizationsWith(
        TENANT_A,
        PRINCIPAL_A1,
        'x' as never,
      ),
    ).resolves.toEqual([]);
  });
});

describe('PREFLIGHT G2.6 reconciliation is separate and least-privilege', () => {
  it('a retained class cannot carry a V1 effect and an initiated effect never continues as new work', () => {
    expect(INITIATED_EFFECT_CONTINUATIONS).toEqual([
      'billing_dispute',
      'export',
      'safety',
      'reconciliation',
    ]);
    expect(initiatedEffectMayContinue(undefined)).toBe(false);
    expect(
      LIFECYCLE_RETAINED_PATHS.filter((p) => initiatedEffectMayContinue(p)),
    ).toEqual(['billing_dispute', 'export', 'reconciliation', 'safety']);
  });

  it('a retained route under restriction is refused by the shipped deny-by-default policy and grants', async () => {
    const r = routes[0];
    const { prisma, audits } = boundaryPrisma([IN_FORCE]);
    const retainedReflector = {
      getAllAndOverride: (key: unknown, t: unknown[]) =>
        key === LIFECYCLE_BOUNDARY_KEY
          ? { operationId: 'RECONCILE_PROBE', retained: 'reconciliation' }
          : reflector.getAllAndOverride(key as string, t as never),
    } as never;
    const guard = new LifecycleBoundaryGuard(retainedReflector, prisma);
    await expect(
      guard.canActivate(ctxFor(r, user('active'))),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_RESTRICTED,
    });
    expect(audits[0]).toMatchObject({ action: 'LIFECYCLE_BOUNDARY_DENIED' });
  });
});
