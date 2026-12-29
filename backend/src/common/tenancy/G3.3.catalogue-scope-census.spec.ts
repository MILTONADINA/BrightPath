/**
 * PREFLIGHT G3.3 (docs/architecture/PREFLIGHT_CHECKLIST.md "Current server
 * principal/capability and exact tenant/school/resource/relationship/purpose
 * authorization"; docs/release/V1_PREFLIGHT_GAPS.md: "a census spec over
 * RELEASE_CATALOGUE_ENTRIES asserting the scope predicates per handler").
 *
 * Derived, not hand-picked: every BUSINESS_HTTP catalogue entry of scope
 * TENANT_SCHOOL_RESOURCE is resolved to its one compiled handler in the real
 * AppModule graph, and its own decorator metadata is read with the real Nest
 * Reflector. Per handler:
 *  - it authenticates the session (SupabaseGuard) and is neither @Public nor a
 *    release probe; the guard that decides its authority is pinned;
 *  - for each handler decided by the shared SchoolCapabilityGuard, the REAL
 *    guard over a grant store that APPLIES the real Prisma where answers the
 *    positive case (live grant at school A1: admitted, scope exactly [A1]) and
 *    refuses every negative case: no grant, a role that lacks the declared
 *    capability, a named sibling school A2, a same-id grant in tenant B, a
 *    supplied foreign tenant, an impersonated subject; and, on the SAME guard
 *    and store, a revocation or expiry committed between two requests;
 *  - for every handler, the REAL AuthorityGenerationGuard admits a request and
 *    refuses the next one after a committed principal revocation.
 * Resource predicates inside each service (the Prisma where of the handler's
 * own read/write) are proven per route in G6.3 and the per-feature specs, not
 * here; this census does not claim them.
 */
import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../errors/error-codes';
import { IS_PUBLIC_KEY } from '../../auth/public.decorator';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import {
  FIRST_SCHOOL_ROLES,
  rolesHolding,
  type RoleCapability,
} from '../../auth/role-grants/first-school-role.catalogue';
import { RoleGrantsController } from '../../auth/role-grants/role-grants.controller';
import { ApproverNominationsController } from '../../approver-grants/approver-nominations.controller';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { SchoolCapabilityGrantsController } from '../../school-capability-grants/school-capability-grants.controller';
import { FinanceCollectionCapabilityGuard } from '../../finance-collection/finance-collection-capability.guard';
import { FinanceAdjustmentsAdmissionGuard } from '../../finance-adjustments/finance-adjustments-admission.guard';
import { LocalePolicyCapabilityGuard } from '../../locale-policy/locale-policy-capability.guard';
import { TimetableCapabilityGuard } from '../../timetable/timetable-capability.guard';
import { AcademicPublicationReadsController } from '../../academic-publication/academic-publication-reads.controller';
import { FinanceRefundsController } from '../../finance/finance-refunds.controller';
import { FinanceGovernanceController } from '../../finance/finance-governance.controller';
import { ProcurementGovernanceController } from '../../finance/procurement-governance.controller';
import { CommDispatchCapabilityGuard } from '../../communication/outbox/comm-dispatch-capability.guard';
import { AssetJourneyAlertsController } from '../../assets/journeys/asj-alerts.controller';
import { AssetJourneyAdmissionGuard } from '../../assets/journeys/asj-admission.guard';
import { AssetStockLedgerController } from '../../assets/asset-stock-ledger.controller';
import { AcademicProgrammeController } from '../../institution-rules/academic-programme.controller';
import { InstitutionRulesCapabilityGuard } from '../../institution-rules/institution-rules-capability.guard';
import { ParticipationDefinitionController } from '../../analytics/participation-definition.controller';
import { TvetAssessorQualificationController } from '../../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../../tvet/tvet-placement-record.controller';
import { AlumniDirectoryDisclosurePolicyController } from '../../alumni/governed-policies/directory-disclosure-policy.controller';
import { AlumniCostApprovalController } from '../../alumni/governed-policies/cost-approval.controller';
import { AlumniWirePrerequisitesController } from '../../alumni-outcomes/alumni-wire-prerequisites.controller';
import type { PrismaService } from '../../prisma/prisma.service';
import { AuthorityGenerationGuard } from '../../tenancy-lifecycle/authority-generation.guard';
import {
  bumpPrincipalAuthority,
  type AuthorityBumpTx,
} from '../../tenancy-lifecycle/authority-generation-bump.helper';
import {
  ADMIN_A,
  LEAF_A1,
  LEAF_A2,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
  routeGuards,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';

/** Which guard decides each catalogued tenant route's authority (pinned). */
type Decider =
  | 'SchoolCapabilityGuard'
  | 'FinanceCollectionCapabilityGuard'
  | 'FinanceAdjustmentsAdmissionGuard'
  | 'LocalePolicyCapabilityGuard'
  // Versioned timetable (G2.1 slice B): the per-route grant proofs live in the timetable specs.
  | 'TimetableCapabilityGuard'
  // In-handler current-grant reads (no route-level capability guard):
  | 'RoleGrantsController' // grantor authority read by the issue/revoke helpers
  | 'AcademicHandlerAdmission' // admitAcademicOperation: schoolCapabilityGrants
  | 'AssetJourneyHandlerAdmission' // admission guard, then service's current admin role scope
  | 'AssetCapabilityHandler' // resolveAssetCapability: school-scoped role rows for one named capability
  | 'LegacyRefundDelegation' // LEGACY_REFUND_CAPABILITY grant-store source
  // Wave c1: no route capability grant; a school-named approver grant decides,
  // asked inside the handler's own service (feature 30 FR-025, FR-026).
  // reviewProducerRequest -> requireProducerApprover, on the writing tx:
  | 'TvetProducerNamedApprover'
  // requireIndependentApprover, then appendReceipt asks again on the writing tx:
  | 'AlumniPolicyNamedApprover'
  // publishWirePrerequisite -> assertNamedApprover, on the held guard tx:
  | 'WirePrerequisiteNamedApprover'
  // Path school guard, then the service's live school_administrator grant at
  // that school (assertNominationReader, nominationAuthority).
  | 'NominationIssuerAuthority'
  // Path school guard, then the live school_administrator grant at that school
  // re-read inside the grant transaction (capabilityIssuer).
  | 'CapabilityIssuerAuthority'
  | 'CommDispatchCapabilityGuard' // exact per-request source, denies all until admitted
  | 'InstitutionRulesCapabilityGuard' // live capability grant; leaf checked by rulesContextOf
  | 'NamedApproverOnWrite' // publish asks the school-named approver on its own transaction
  | 'ParticipationDefinitionApprover' // lifecycle service assertApprover in all four methods
  | 'FinanceGovernanceHandlerGrant' // role scope, then the service's current school grant
  | 'ProcurementRoleScope'; // role scope; publication also needs a school-named approver
// Merged-tree measurement: the original 89 tenant routes plus one dispatch
// and 13 timetable routes; this suite verifies the entire decider partition.
const DECIDER_COUNTS: Readonly<Record<Decider, number>> = {
  AcademicHandlerAdmission: 2,
  // asset.alert.list adds one service-authorized, admission-guarded stores read.
  AssetJourneyHandlerAdmission: 1,
  // asset.stock.lot.quarantine_expired: resolveAssetCapability('asset.stock.movement.append').
  AssetCapabilityHandler: 1,
  FinanceAdjustmentsAdmissionGuard: 29,
  FinanceCollectionCapabilityGuard: 20,
  LegacyRefundDelegation: 1,
  // Wiring wave a2 adds eight school-scoped routes, decided as named below.
  LocalePolicyCapabilityGuard: 7,
  // The three approver naming routes (feature-30 FR-039).
  NominationIssuerAuthority: 3,
  // School capability grant and withdrawal (feature-30 FR-086).
  CapabilityIssuerAuthority: 2,
  RoleGrantsController: 2,
  SchoolCapabilityGuard: 42,
  CommDispatchCapabilityGuard: 1,
  TimetableCapabilityGuard: 13,
  InstitutionRulesCapabilityGuard: 3,
  NamedApproverOnWrite: 1,
  ParticipationDefinitionApprover: 4,
  TvetProducerNamedApprover: 2,
  AlumniPolicyNamedApprover: 2,
  WirePrerequisiteNamedApprover: 1,
  // Feature 19: three fund/provider and three procurement routes, catalogued
  // DISABLED; their rows are in the G3.3 per-operation spec.
  FinanceGovernanceHandlerGrant: 3,
  ProcurementRoleScope: 3,
};
/**
 * Matched on the handler, not the controller: another resource route on the
 * same controller stays undecided until its own decider is named here.
 */
const NAMED_APPROVER_HANDLERS: ReadonlyArray<
  readonly [{ prototype: object }, string, Decider]
> = [
  [TvetAssessorQualificationController, 'review', 'TvetProducerNamedApprover'],
  [TvetPlacementRecordController, 'review', 'TvetProducerNamedApprover'],
  [
    AlumniDirectoryDisclosurePolicyController,
    'publish',
    'AlumniPolicyNamedApprover',
  ],
  [AlumniCostApprovalController, 'approve', 'AlumniPolicyNamedApprover'],
  [
    AlumniWirePrerequisitesController,
    'publish',
    'WirePrerequisiteNamedApprover',
  ],
];

function namedApproverDeciderOf(r: CompiledRoute): Decider | undefined {
  return NAMED_APPROVER_HANDLERS.find(
    ([controller, method]) =>
      r.controller === controller &&
      r.handler === Reflect.get(controller.prototype, method),
  )?.[2];
}
// asset.alert.list adds one TENANT_SCHOOL_RESOURCE read to the catalogue census.
// Draft #872 rebuild adds twelve SchoolCapabilityGuard TENANT_SCHOOL_RESOURCE
// bindings (three grade writes, three enrolment prerequisite writes, six
// attendance reads).
// Composed measurement: the quarantine effect adds one school-scoped route.
// Approver naming adds its three school-path routes: 119 -> 122 (measured).
// School capability grants add their two: 122 -> 124 (measured).
// Wiring wave a2 adds eight on top: 124 -> 132. Wave c1's five named-approver
// routes on top of that: 132 -> 137 (measured).
// Feature 19 adds its six governed finance routes: 137 -> 143 (measured).
const CATALOGUED_TENANT_ROUTES = 143;

const reflector = new Reflector();
const NOW = new Date('2026-11-28T12:00:00Z');

let routes: CompiledRoute[] = [];

const targets = (r: CompiledRoute) => [r.handler, r.controller];

function deciderOf(r: CompiledRoute): Decider | 'NONE' {
  const guards = routeGuards(r);
  if (guards.includes(SchoolCapabilityGuard)) return 'SchoolCapabilityGuard';
  if (guards.includes(FinanceCollectionCapabilityGuard))
    return 'FinanceCollectionCapabilityGuard';
  if (guards.includes(FinanceAdjustmentsAdmissionGuard))
    return 'FinanceAdjustmentsAdmissionGuard';
  if (guards.includes(LocalePolicyCapabilityGuard))
    return 'LocalePolicyCapabilityGuard';
  if (guards.includes(TimetableCapabilityGuard))
    return 'TimetableCapabilityGuard';
  if (r.controller === RoleGrantsController) return 'RoleGrantsController';
  if (
    r.controller === ApproverNominationsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'NominationIssuerAuthority';
  if (
    r.controller === SchoolCapabilityGrantsController &&
    guards.includes(ApproverPathSchoolGuard)
  )
    return 'CapabilityIssuerAuthority';
  if (r.controller === AcademicPublicationReadsController)
    return 'AcademicHandlerAdmission';
  if (
    r.controller === AssetJourneyAlertsController &&
    guards.includes(AssetJourneyAdmissionGuard)
  )
    return 'AssetJourneyHandlerAdmission';
  if (r.controller === AssetStockLedgerController)
    return 'AssetCapabilityHandler';
  if (r.controller === FinanceRefundsController)
    return 'LegacyRefundDelegation';
  if (r.controller === FinanceGovernanceController)
    return 'FinanceGovernanceHandlerGrant';
  if (r.controller === ProcurementGovernanceController)
    return 'ProcurementRoleScope';
  if (guards.includes(CommDispatchCapabilityGuard))
    return 'CommDispatchCapabilityGuard';
  if (guards.includes(InstitutionRulesCapabilityGuard))
    return 'InstitutionRulesCapabilityGuard';
  if (r.handler === AcademicProgrammeController.prototype.publish)
    return 'NamedApproverOnWrite';
  if (r.controller === ParticipationDefinitionController)
    return 'ParticipationDefinitionApprover';
  return namedApproverDeciderOf(r) ?? 'NONE';
}

// ---------------------------------------------------------------------------
// A grant store that APPLIES the where the backend sends (service_role
// bypasses RLS, so isolation is exactly that where).
// ---------------------------------------------------------------------------
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matchValue(actual: unknown, want: unknown): boolean {
  if (want === null) return actual === null || actual === undefined;
  if (want instanceof Date) return actual instanceof Date && +actual === +want;
  if (want && typeof want === 'object') {
    const w = want as Row;
    return Object.entries(w).every(([op, v]) => {
      if (op === 'in') return (v as unknown[]).includes(actual);
      if (op === 'gt') return (actual as Date) > (v as Date);
      if (op === 'lte') return (actual as Date) <= (v as Date);
      if (op === 'not') return !matchValue(actual, v);
      throw new Error(`unmodelled operator ${op}`);
    });
  }
  return actual === want;
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (key === 'AND')
      return [want as Where | Where[]].flat().every((w) => matches(row, w));
    return matchValue(row[key], want);
  });
}

interface GrantStore {
  prisma: PrismaService;
  grants: Row[];
  revocations: Row[];
}

function grantStore(): GrantStore {
  const grants: Row[] = [];
  const revocations: Row[] = [];
  const organizations: Row[] = [
    { id: LEAF_A1, tenant_id: TENANT_A, type: 'school', is_active: true },
    { id: LEAF_A2, tenant_id: TENANT_A, type: 'school', is_active: true },
  ];
  const table = (rows: Row[]) => ({
    findMany: (a?: { where?: Where; take?: number }) =>
      Promise.resolve(
        rows.filter((r) => matches(r, a?.where)).slice(0, a?.take),
      ),
  });
  const prisma = {
    access_grants: table(grants),
    access_grant_revocations: table(revocations),
    organizations: table(
      organizations.map((o) => ({ archived_at: null, ...o })),
    ),
    schools: table([]),
  } as object as PrismaService;
  return { prisma, grants, revocations };
}

let grantSeq = 0;
function grantAt(
  store: GrantStore,
  input: { tenant: string; school: string; role: string; until?: Date },
): string {
  grantSeq += 1;
  const id = `grant-${grantSeq}`;
  store.grants.push({
    id,
    tenant_id: input.tenant,
    scope_kind: 'SCHOOL',
    organization_id: input.school,
    principal_id: PRINCIPAL_A1,
    role: input.role,
    status: 'ACTIVE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: input.until ?? null,
  });
  return id;
}

type Req = Record<string, unknown> & {
  organizationScope?: { tenantWide: boolean; organizationIds: string[] };
  tenantId?: string;
};

function request(extra: Partial<Req> = {}): Req {
  return {
    user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
    headers: {},
    params: {},
    query: {},
    body: {},
    ...extra,
  };
}

function declared(r: CompiledRoute): RoleCapability[] {
  return (
    reflector.getAllAndOverride<RoleCapability[] | undefined>(
      SCHOOL_CAPABILITY_KEY,
      targets(r),
    ) ?? []
  );
}

function holderRole(r: CompiledRoute): string {
  const role = rolesHolding(declared(r)[0]).find(
    (x) => x !== 'platform_operator',
  );
  if (!role) throw new Error(`${r.binding}: no school role holds it`);
  return role;
}

/** A school role holding NONE of the declared capabilities, if one exists. */
function lackingRole(r: CompiledRoute): string | undefined {
  const holders = new Set(declared(r).flatMap((c) => rolesHolding(c)));
  return FIRST_SCHOOL_ROLES.find(
    (x) => x !== 'platform_operator' && !holders.has(x),
  );
}

async function decide(
  store: GrantStore,
  r: CompiledRoute,
  req: Req,
): Promise<string> {
  const guard = new SchoolCapabilityGuard(reflector, store.prisma);
  try {
    return (await guard.canActivate(routeContext(r, req))) ? 'ADMIT' : 'FALSE';
  } catch (error) {
    if (error instanceof ForbiddenException) return '403';
    if (error instanceof NotFoundException) return '404';
    throw error;
  }
}

const capabilityRoutes = () =>
  routes.filter((r) => deciderOf(r) === 'SchoolCapabilityGuard');

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  const compiled = compiledRoutesOf(loadAppModule({ fullSurface: true }));
  routes = RELEASE_CATALOGUE_ENTRIES.filter(
    (e) =>
      e.operation_class === 'BUSINESS_HTTP' &&
      e.scope_kind === 'TENANT_SCHOOL_RESOURCE',
  ).map((e) => {
    const hits = compiled.filter((r) => r.binding === e.binding);
    if (hits.length !== 1)
      throw new Error(`${e.binding}: ${hits.length} compiled handlers`);
    return hits[0];
  });
}, 180_000);

describe('PREFLIGHT G3.3 catalogue scope census: each catalogued tenant operation has a pinned authority decider', () => {
  it('G3.3 every BUSINESS_HTTP TENANT_SCHOOL_RESOURCE entry resolves to exactly one compiled handler', () => {
    expect(routes).toHaveLength(CATALOGUED_TENANT_ROUTES);
  });

  it('G3.3 no catalogued tenant operation is public or a release probe, and each authenticates the session', () => {
    const bypass = routes.filter(
      (r) =>
        reflector.getAllAndOverride(IS_PUBLIC_KEY, targets(r)) === true ||
        reflector.getAllAndOverride(RELEASE_AUTHORITY_PROBE_KEY, targets(r)) ===
          true,
    );
    expect(bypass.map((r) => r.binding)).toEqual([]);
    const unauthenticated = routes.filter(
      (r) => !routeGuards(r).includes(SupabaseGuard),
    );
    expect(unauthenticated.map((r) => r.binding)).toEqual([]);
  });

  it('G3.3 each catalogued tenant operation is decided by a current-grant guard, partition pinned', () => {
    const counts: Record<string, number> = {};
    for (const r of routes) {
      const d = deciderOf(r);
      counts[d] = (counts[d] ?? 0) + 1;
    }
    expect(
      routes.filter((r) => deciderOf(r) === 'NONE').map((r) => r.binding),
    ).toEqual([]);
    expect(counts).toEqual(DECIDER_COUNTS);
  });

  it('G3.3 every SchoolCapabilityGuard operation declares a capability a school role holds', () => {
    const undeclared = capabilityRoutes().filter(
      (r) =>
        declared(r).length === 0 ||
        rolesHolding(declared(r)[0]).every((x) => x === 'platform_operator'),
    );
    expect(undeclared.map((r) => r.binding)).toEqual([]);
  });
});

describe('PREFLIGHT G3.3 per-operation positive and negative scope proofs (real SchoolCapabilityGuard, where applied)', () => {
  it('G3.3 positive: a live grant at school A1 admits and the request scope becomes exactly [A1] in tenant A', async () => {
    // Unconditional: the loop below proves nothing on an empty route set.
    const routes = capabilityRoutes();
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      const store = grantStore();
      grantAt(store, {
        tenant: TENANT_A,
        school: LEAF_A1,
        role: holderRole(r),
      });
      const req = request();
      expect([r.binding, await decide(store, r, req)]).toEqual([
        r.binding,
        'ADMIT',
      ]);
      expect([r.binding, req.tenantId, req.organizationScope]).toEqual([
        r.binding,
        TENANT_A,
        { tenantWide: false, organizationIds: [LEAF_A1] },
      ]);
    }
  });

  it('G3.3 negative: no grant, or only a role lacking the capability, is refused 403', async () => {
    let lackingCases = 0;
    for (const r of capabilityRoutes()) {
      expect([r.binding, await decide(grantStore(), r, request())]).toEqual([
        r.binding,
        '403',
      ]);
      const lacking = lackingRole(r);
      if (!lacking) continue;
      lackingCases += 1;
      const store = grantStore();
      grantAt(store, { tenant: TENANT_A, school: LEAF_A1, role: lacking });
      expect([r.binding, await decide(store, r, request())]).toEqual([
        r.binding,
        '403',
      ]);
    }
    expect(lackingCases).toBeGreaterThan(0);
  });

  it('G3.3 negative: a grant at A1 never authorizes a named sibling school A2 (query, body or header)', async () => {
    // Unconditional: the loop below proves nothing on an empty route set.
    const routes = capabilityRoutes();
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      for (const named of [
        { query: { organization_id: LEAF_A2 } },
        { body: { organization_id: LEAF_A2 } },
        { headers: { 'x-school-id': LEAF_A2 } },
      ]) {
        const store = grantStore();
        grantAt(store, {
          tenant: TENANT_A,
          school: LEAF_A1,
          role: holderRole(r),
        });
        expect([r.binding, await decide(store, r, request(named))]).toEqual([
          r.binding,
          '404',
        ]);
      }
    }
  });

  it('G3.3 negative: a same-principal grant in tenant B, a supplied foreign tenant and an impersonated subject are refused', async () => {
    // Unconditional: the loop below proves nothing on an empty route set.
    const routes = capabilityRoutes();
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      const role = holderRole(r);
      const foreign = grantStore();
      grantAt(foreign, { tenant: TENANT_B, school: LEAF_A1, role });
      expect([r.binding, await decide(foreign, r, request())]).toEqual([
        r.binding,
        '403',
      ]);
      const store = grantStore();
      grantAt(store, { tenant: TENANT_A, school: LEAF_A1, role });
      const spoof = request({ headers: { 'x-tenant-id': TENANT_B } });
      expect([r.binding, await decide(store, r, spoof)]).toEqual([
        r.binding,
        '403',
      ]);
      const impersonated = request({
        user: {
          sub: PRINCIPAL_A1,
          tenant_id: TENANT_A,
          actorSub: ADMIN_A,
          impersonationSessionId: 'imp-1',
        },
      });
      expect([r.binding, await decide(store, r, impersonated)]).toEqual([
        r.binding,
        '403',
      ]);
    }
  });

  it('G3.3 revocation between requests: the next request after a committed revocation or expiry is refused', async () => {
    // Unconditional: the loop below proves nothing on an empty route set.
    const routes = capabilityRoutes();
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      const store = grantStore();
      const id = grantAt(store, {
        tenant: TENANT_A,
        school: LEAF_A1,
        role: holderRole(r),
      });
      expect(await decide(store, r, request())).toBe('ADMIT');
      store.revocations.push({ tenant_id: TENANT_A, grant_id: id });
      expect([r.binding, await decide(store, r, request())]).toEqual([
        r.binding,
        '403',
      ]);
      const expiring = grantStore();
      grantAt(expiring, {
        tenant: TENANT_A,
        school: LEAF_A1,
        role: holderRole(r),
        until: new Date(NOW.getTime() + 60_000),
      });
      jest.useFakeTimers({ now: NOW, doNotFake: ['setImmediate', 'nextTick'] });
      try {
        expect(await decide(expiring, r, request())).toBe('ADMIT');
        jest.setSystemTime(new Date(NOW.getTime() + 120_000));
        expect([r.binding, await decide(expiring, r, request())]).toEqual([
          r.binding,
          '403',
        ]);
      } finally {
        jest.useRealTimers();
      }
    }
  });
});

describe('PREFLIGHT G3.3 principal revocation between requests (real AuthorityGenerationGuard, every catalogued tenant operation)', () => {
  it('G3.3 each operation admits a current principal and refuses the next request after a committed revocation', async () => {
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) {
      const db = makeTwoTenantDb();
      const guard = new AuthorityGenerationGuard(reflector, db.generations());
      const req = () => ({ user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A } });
      await expect(guard.canActivate(routeContext(r, req()))).resolves.toBe(
        true,
      );
      const transaction = db.prisma.$transaction as (
        fn: (tx: AuthorityBumpTx) => Promise<unknown>,
      ) => Promise<unknown>;
      await transaction((tx) =>
        bumpPrincipalAuthority(tx, {
          tenantId: TENANT_A,
          principalId: PRINCIPAL_A1,
          reason: 'ROLE',
          actorUserId: ADMIN_A,
        }),
      );
      await expect(
        guard.canActivate(routeContext(r, req())),
      ).rejects.toMatchObject({ code: ErrorCode.AUTHORITY_GENERATION_STALE });
    }
  });
});
